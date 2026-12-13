# Memsystems

![Memsystems — un espacio de trabajo para el aprendizaje conectado](docs/assets/banner.png)

**Tus fuentes, conversaciones y materiales de estudio en un solo espacio de trabajo.**

[English](README.md) · Español

Memsystems es un espacio de estudio para organizar fuentes en cuadernos, hacer preguntas fundamentadas en esas fuentes y transformar lo que aprendes en materiales de estudio.

![Biblioteca de Memsystems](docs/assets/home.png)

## Qué puedes hacer

- **Construye tu biblioteca:** organiza cuadernos y carpetas, y personaliza cada cuaderno.
- **Reúne tus fuentes:** agrega texto, importa páginas web y archivos compatibles, o busca fuentes en la web.
- **Haz preguntas fundamentadas:** chatea con tu cuaderno, sigue citas interactivas hacia los fragmentos originales y elige un modelo disponible.
- **Estudia a tu manera:** crea cuestionarios, tarjetas de estudio, hojas de ruta, mapas mentales, presentaciones y resúmenes de audio. Las presentaciones pueden exportarse a PPTX.

## Desarrollo local

Instala Node.js (v22+), pnpm `12.5.1` y **Podman** o **Docker** (solo se usa para ejecutar PostgreSQL con `pgvector`; el backend y el frontend corren de forma nativa en tu equipo).

1. **Instala las dependencias y crea tu archivo `.env` en la raíz:**

```bash
pnpm install
cp .env.example .env
```

Edita `.env` para agregar tus claves de servicios externos (`AI_GATEWAY_API_KEY`, `VOYAGE_API_KEY`, `FIRECRAWL_API_KEY`, y las claves de Clerk si usas autenticación).

2. **Inicia PostgreSQL (pgvector) en un contenedor:**

```bash
# Con Podman
podman run -d --name memsystems-pdt-db --restart unless-stopped \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=superuser -e POSTGRES_DB=memsystems_pdt_dev \
  -p 127.0.0.1:5547:5432 -v memsystems-pdt-pgdata:/var/lib/postgresql/data:Z \
  docker.io/pgvector/pgvector:pg17

# O con Docker
docker run -d --name memsystems-pdt-db --restart unless-stopped \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=superuser -e POSTGRES_DB=memsystems_pdt_dev \
  -p 127.0.0.1:5547:5432 -v memsystems-pdt-pgdata:/var/lib/postgresql/data \
  pgvector/pgvector:pg17
```

3. **Aplica migraciones, carga datos de ejemplo e inicia los servidores:**

```bash
pnpm --filter backend run db:migrate
pnpm --filter backend run db:seed
pnpm run dev
```

Abre `http://localhost:5173`. Vite redirige `/api` a NestJS en `http://127.0.0.1:4687`.

### Modo producción local

Para iniciar PostgreSQL automáticamente (con Docker o Podman), compilar ambos paquetes y ejecutar el backend compilado + Vite preview en un solo comando:

```bash
pnpm run prod               # Inicia la DB si es necesario, compila y ejecuta en modo producción
pnpm run prod -- --no-build # Reinicia más rápido reutilizando los builds existentes
```

## Comandos de desarrollo

```bash
pnpm run build         # Compilar ambos paquetes
pnpm run lint          # Linter
pnpm run typecheck     # Verificar TypeScript
pnpm run test          # Ejecutar pruebas
pnpm run format:check  # Verificar formato
```

Memsystems está en desarrollo activo. Licencia [Apache License 2.0](LICENSE).
