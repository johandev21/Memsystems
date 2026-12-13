import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const backendDir = resolve(rootDir, 'backend');
const frontendDir = resolve(rootDir, 'frontend');
const pnpmBin = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

const args = new Set(process.argv.slice(2));
if (args.has('--help') || args.has('-h')) {
  console.log(`Usage: pnpm run prod [-- --no-build] [-- --skip-db]

Starts Memsystems locally in production mode in a single command:
  1. Ensures PostgreSQL (pgvector) is running via Docker or Podman if not already reachable.
  2. Builds backend and frontend (unless --no-build is passed and dist outputs exist).
  3. Runs the compiled NestJS backend (NODE_ENV=production) and Vite preview server together.

Options:
  --no-build   Reuse existing backend/dist and frontend/dist without rebuilding.
  --skip-db    Skip checking/starting the local PostgreSQL container.
  -h, --help   Show this help message.`);
  process.exit(0);
}

const skipBuildRequested = args.has('--no-build');
const skipDb = args.has('--skip-db');

function parseEnvFile(filePath) {
  const values = new Map();
  if (!existsSync(filePath)) return values;
  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex < 1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}

function getConfig() {
  const rootEnv = parseEnvFile(resolve(rootDir, '.env'));

  const backendPort = Number(
    process.env.PORT || rootEnv.get('PORT') || '4687',
  );
  const rawClientUrl =
    process.env.CLIENT_URL ||
    rootEnv.get('CLIENT_URL') ||
    'http://localhost:5173';
  const primaryClientUrl =
    rawClientUrl
      .split(',')
      .map((entry) => entry.trim())
      .find(Boolean) || 'http://localhost:5173';

  let parsedClientUrl;
  try {
    parsedClientUrl = new URL(primaryClientUrl);
  } catch {
    parsedClientUrl = new URL('http://localhost:5173');
  }

  const frontendHost =
    process.env.VITE_HOST ||
    rootEnv.get('VITE_HOST') ||
    parsedClientUrl.hostname ||
    'localhost';
  const frontendPort = Number(
    process.env.VITE_PORT ||
      rootEnv.get('VITE_PORT') ||
      parsedClientUrl.port ||
      '5173',
  );

  const databaseUrl =
    process.env.DATABASE_URL ||
    rootEnv.get('DATABASE_URL') ||
    'postgresql://postgres:superuser@127.0.0.1:5547/memsystems_pdt_dev';

  let parsedDbUrl;
  try {
    parsedDbUrl = new URL(databaseUrl);
  } catch {
    parsedDbUrl = new URL(
      'postgresql://postgres:superuser@127.0.0.1:5547/memsystems_pdt_dev',
    );
  }

  return {
    backendPort,
    frontendHost,
    frontendPort,
    appOrigin: `${parsedClientUrl.protocol}//${parsedClientUrl.hostname}:${frontendPort}`,
    dbHost: parsedDbUrl.hostname || '127.0.0.1',
    dbPort: Number(parsedDbUrl.port) || 5432,
    dbName: parsedDbUrl.pathname.replace(/^\//u, '') || 'memsystems_pdt_dev',
    dbUser: decodeURIComponent(parsedDbUrl.username || 'postgres'),
    dbPassword: decodeURIComponent(parsedDbUrl.password || 'superuser'),
  };
}

function isTcpReachable(host, port, timeoutMs = 500) {
  return new Promise((resolvePromise) => {
    const socket = createConnection({ host, port });
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

function canBindPort(host, port) {
  return new Promise((resolvePromise) => {
    const server = createServer();
    server.unref();
    server.once('error', () => {
      resolvePromise(false);
    });
    server.once('listening', () => {
      server.close(() => resolvePromise(true));
    });
    server.listen({ host, port, exclusive: true });
  });
}

async function isPortInUse(bindHost, probeHost, port) {
  if (!(await canBindPort(bindHost, port))) {
    return true;
  }
  return isTcpReachable(probeHost, port, 300);
}

async function assertPortsAvailable(config) {
  const frontendProbeHost =
    config.frontendHost === '0.0.0.0' ? '127.0.0.1' : config.frontendHost;

  const [backendInUse, frontendInUse] = await Promise.all([
    isPortInUse('0.0.0.0', '127.0.0.1', config.backendPort),
    isPortInUse(config.frontendHost, frontendProbeHost, config.frontendPort),
  ]);

  if (!backendInUse && !frontendInUse) {
    return;
  }

  if (backendInUse) {
    console.error(
      `[prod] Port ${config.backendPort} is already in use (NestJS backend).`,
    );
    console.error(
      `       Stop the process using port ${config.backendPort}, or set PORT=<free-port>.`,
    );
  }
  if (frontendInUse) {
    console.error(
      `[prod] Port ${config.frontendPort} is already in use (Vite preview on ${config.frontendHost}:${config.frontendPort}).`,
    );
    console.error(
      `       Stop the process using port ${config.frontendPort} (for example, an existing \`pnpm run dev\` or \`pnpm run prod\` session), or set VITE_PORT=<free-port> and matching CLIENT_URL.`,
    );
  }
  process.exit(1);
}

function hasCommand(cmd) {
  const probe = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
  return !probe.error && probe.status === 0;
}

async function waitForTcp(host, port, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isTcpReachable(host, port, 500)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function ensureDatabase(config) {
  if (skipDb) {
    console.log('[prod] Skipping PostgreSQL check (--skip-db).');
    return;
  }

  if (await isTcpReachable(config.dbHost, config.dbPort)) {
    console.log(
      `[prod] PostgreSQL already reachable at ${config.dbHost}:${config.dbPort}.`,
    );
    return;
  }

  const isLocalHost =
    config.dbHost === '127.0.0.1' ||
    config.dbHost === 'localhost' ||
    config.dbHost === '::1';

  if (!isLocalHost) {
    console.error(
      `[prod] PostgreSQL is not reachable at ${config.dbHost}:${config.dbPort}.`,
    );
    process.exit(1);
  }

  const bindHost = config.dbHost === 'localhost' ? '127.0.0.1' : config.dbHost;
  const containerName = 'memsystems-pdt-db';

  if (hasCommand('docker')) {
    const inspect = spawnSync('docker', ['container', 'inspect', containerName], {
      stdio: 'ignore',
    });

    if (!inspect.error && inspect.status === 0) {
      console.log(
        `[prod] Starting existing Docker container "${containerName}" (${bindHost}:${config.dbPort})...`,
      );
      const start = spawnSync('docker', ['start', containerName], {
        cwd: rootDir,
        stdio: 'inherit',
      });
      if (start.error || start.status !== 0) {
        console.error(
          `\n[prod] Could not start Docker container "${containerName}".`,
        );
        process.exit(start.status ?? 1);
      }
    } else {
      console.log(
        `[prod] Creating and starting PostgreSQL via Docker (${bindHost}:${config.dbPort}, db=${config.dbName})...`,
      );
      const run = spawnSync(
        'docker',
        [
          'run',
          '-d',
          '--name',
          containerName,
          '--restart',
          'unless-stopped',
          '-e',
          `POSTGRES_USER=${config.dbUser}`,
          '-e',
          `POSTGRES_PASSWORD=${config.dbPassword}`,
          '-e',
          `POSTGRES_DB=${config.dbName}`,
          '-p',
          `${bindHost}:${config.dbPort}:5432`,
          '-v',
          'memsystems-pdt-pgdata:/var/lib/postgresql/data',
          'pgvector/pgvector:pg17',
        ],
        { cwd: rootDir, stdio: 'inherit' },
      );
      if (run.error || run.status !== 0) {
        console.error(
          `\n[prod] Could not start PostgreSQL with Docker. Start Docker (or PostgreSQL on ${config.dbHost}:${config.dbPort}) and try again.`,
        );
        process.exit(run.status ?? 1);
      }
    }

    const ready = await waitForTcp(config.dbHost, config.dbPort, 30000);
    if (!ready) {
      console.error(
        `[prod] Timed out waiting for PostgreSQL at ${config.dbHost}:${config.dbPort}.`,
      );
      process.exit(1);
    }
    return;
  }

  if (hasCommand('podman')) {
    const exists = spawnSync('podman', ['container', 'exists', containerName], {
      stdio: 'ignore',
    });

    if (!exists.error && exists.status === 0) {
      console.log(
        `[prod] Starting existing Podman container "${containerName}" (${bindHost}:${config.dbPort})...`,
      );
      const start = spawnSync('podman', ['start', containerName], {
        cwd: rootDir,
        stdio: 'inherit',
      });
      if (start.error || start.status !== 0) {
        console.error(
          `\n[prod] Could not start Podman container "${containerName}".`,
        );
        process.exit(start.status ?? 1);
      }
    } else {
      console.log(
        `[prod] Creating and starting PostgreSQL via Podman (${bindHost}:${config.dbPort}, db=${config.dbName})...`,
      );
      const run = spawnSync(
        'podman',
        [
          'run',
          '-d',
          '--name',
          containerName,
          '-e',
          `POSTGRES_USER=${config.dbUser}`,
          '-e',
          `POSTGRES_PASSWORD=${config.dbPassword}`,
          '-e',
          `POSTGRES_DB=${config.dbName}`,
          '-p',
          `${bindHost}:${config.dbPort}:5432`,
          '-v',
          'memsystems-pdt-pgdata:/var/lib/postgresql/data',
          'docker.io/pgvector/pgvector:pg17',
        ],
        { cwd: rootDir, stdio: 'inherit' },
      );
      if (run.error || run.status !== 0) {
        console.error(
          `\n[prod] Could not create/start PostgreSQL with Podman.`,
        );
        process.exit(run.status ?? 1);
      }
    }

    const ready = await waitForTcp(config.dbHost, config.dbPort, 30000);
    if (!ready) {
      console.error(
        `\n[prod] PostgreSQL container started, but ${config.dbHost}:${config.dbPort} did not become reachable in time.`,
      );
      process.exit(1);
    }
    return;
  }

  console.error(
    `\n[prod] Neither Docker nor Podman was found. Install Docker or Podman (or start PostgreSQL on ${config.dbHost}:${config.dbPort}) and try again.`,
  );
  process.exit(1);
}

function ensureBuild() {
  const backendEntry = resolve(backendDir, 'dist/main.js');
  const frontendEntry = resolve(frontendDir, 'dist/index.html');
  const hasArtifacts = existsSync(backendEntry) && existsSync(frontendEntry);

  if (skipBuildRequested && hasArtifacts) {
    console.log(
      '[prod] Skipping build (--no-build); using existing dist artifacts.',
    );
    return;
  }

  if (skipBuildRequested && !hasArtifacts) {
    console.log(
      '[prod] Build artifacts are missing; running build despite --no-build...',
    );
  } else {
    console.log('[prod] Building backend and frontend...');
  }

  const build = spawnSync(pnpmBin, ['run', 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
  });

  if (build.error || build.status !== 0) {
    console.error('[prod] Build failed.');
    process.exit(build.status ?? 1);
  }
}

async function waitForHttp(url, child, label, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `${label} exited before becoming ready (code=${child.exitCode}, signal=${child.signalCode}).`,
      );
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1000);
      try {
        await fetch(url, { signal: controller.signal });
        return;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`${label} did not respond at ${url} within ${timeoutMs}ms.`);
}

async function main() {
  const config = getConfig();

  await assertPortsAvailable(config);
  await ensureDatabase(config);
  ensureBuild();

  const children = [];
  let shuttingDown = false;

  const stopAll = (exitCode) => {
    if (shuttingDown) return;
    shuttingDown = true;

    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGTERM');
      }
    }

    const forceTimer = setTimeout(() => {
      for (const child of children) {
        if (child.exitCode === null && child.signalCode === null) {
          child.kill('SIGKILL');
        }
      }
      process.exit(exitCode);
    }, 3000);
    forceTimer.unref();

    Promise.all(
      children.map(
        (child) =>
          new Promise((resolveExit) => {
            if (child.exitCode !== null || child.signalCode !== null) {
              resolveExit();
            } else {
              child.once('exit', () => resolveExit());
            }
          }),
      ),
    ).then(() => {
      clearTimeout(forceTimer);
      process.exit(exitCode);
    });
  };

  process.once('SIGINT', () => {
    console.log('\n[prod] Stopping servers...');
    stopAll(0);
  });
  process.once('SIGTERM', () => {
    console.log('\n[prod] Stopping servers...');
    stopAll(0);
  });

  const apiUrl = `http://127.0.0.1:${config.backendPort}/api`;
  console.log(`[prod] Starting NestJS production backend on ${apiUrl}...`);

  const backend = spawn(process.execPath, ['dist/main.js'], {
    cwd: backendDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
    },
  });
  children.push(backend);

  backend.once('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `[prod] Backend exited unexpectedly (code=${code}, signal=${signal}).`,
      );
      stopAll(code || 1);
    }
  });

  try {
    await waitForHttp(apiUrl, backend, 'Backend', 30000);
  } catch (error) {
    console.error(`[prod] ${error instanceof Error ? error.message : error}`);
    stopAll(1);
    return;
  }

  console.log(
    `[prod] Starting Vite preview server on http://${config.frontendHost}:${config.frontendPort}...`,
  );

  const viteBin = resolve(frontendDir, 'node_modules/vite/bin/vite.js');
  const frontend = existsSync(viteBin)
    ? spawn(
        process.execPath,
        [
          viteBin,
          'preview',
          '--host',
          config.frontendHost,
          '--port',
          String(config.frontendPort),
        ],
        {
          cwd: frontendDir,
          stdio: 'inherit',
          env: {
            ...process.env,
            NESTJS_BACKEND_URL: `http://127.0.0.1:${config.backendPort}`,
          },
        },
      )
    : spawn(
        pnpmBin,
        [
          '--filter',
          'frontend',
          'run',
          'preview',
          '--',
          '--host',
          config.frontendHost,
          '--port',
          String(config.frontendPort),
        ],
        {
          cwd: rootDir,
          stdio: 'inherit',
          env: {
            ...process.env,
            NESTJS_BACKEND_URL: `http://127.0.0.1:${config.backendPort}`,
          },
        },
      );
  children.push(frontend);

  frontend.once('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `[prod] Frontend exited unexpectedly (code=${code}, signal=${signal}).`,
      );
      stopAll(code || 1);
    }
  });

  const probeHost =
    config.frontendHost === '0.0.0.0' ? '127.0.0.1' : config.frontendHost;
  try {
    await waitForHttp(
      `http://${probeHost}:${config.frontendPort}`,
      frontend,
      'Frontend',
      15000,
    );
  } catch (error) {
    console.error(`[prod] ${error instanceof Error ? error.message : error}`);
    stopAll(1);
    return;
  }

  console.log(`\n[prod] Memsystems is ready in local production mode:`);
  console.log(`       App: ${config.appOrigin}`);
  console.log(`       API: ${apiUrl}`);
  console.log(`       Press Ctrl+C to stop both servers.\n`);
}

void main();
