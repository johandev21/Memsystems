import { NestFactory } from '@nestjs/core';
import {
  json,
  urlencoded,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { gzipSync } from 'node:zlib';
import { AppModule } from './app.module';
import { DomainExceptionFilter } from './common/filters/domain-exception.filter';
import { configureOpenApi } from './common/openapi/configure-openapi';

function parseAllowedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function responseHeadersAndCompression(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
  if (!acceptEncoding.includes('gzip')) {
    return next();
  }

  const originalJson = res.json as (this: Response, body?: unknown) => Response;
  res.json = ((body: unknown) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      originalJson.apply(res, [body]);
      return res;
    }
    const serialized = JSON.stringify(body);
    if (!serialized || serialized.length < 1024) {
      originalJson.apply(res, [body]);
      return res;
    }
    const compressed = gzipSync(serialized, { level: 6 });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Length', String(compressed.byteLength));
    return res.end(compressed);
  }) as Response['json'];

  return next();
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
  });

  const expressApp = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
  };
  expressApp.disable?.('x-powered-by');
  app.use(responseHeadersAndCompression);

  app.use(json({ limit: '20mb' }));
  app.use(urlencoded({ extended: true, limit: '20mb' }));

  app.setGlobalPrefix('api', {
    exclude: ['llms.txt', 'llms-full.txt'],
  });

  const configuredOrigins = parseAllowedOrigins(process.env.CLIENT_URL);
  app.enableCors({
    origin:
      configuredOrigins.length > 0
        ? configuredOrigins
        : [
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost:4173',
            'http://127.0.0.1:4173',
          ],
    credentials: true,
    exposedHeaders: ['X-Request-Id', 'X-Generation-Request-Id'],
  });

  app.useGlobalFilters(new DomainExceptionFilter());

  configureOpenApi(app);

  const port = Number(process.env.PORT) || 4687;
  await app.listen(port, '0.0.0.0');
  console.log(`NestJS backend listening on http://127.0.0.1:${port}/api`);
}
void bootstrap();
