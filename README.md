# Memsystems

![Memsystems — a workspace for connected learning](docs/assets/banner.png)

**Your sources, conversations, and study materials in one workspace.**

English · [Español](README.es.md)

Memsystems is a study workspace for organizing sources into notebooks, asking questions grounded in those sources, and turning what you learn into study materials.

![Memsystems library](docs/assets/home.png)

## What you can do

- **Build a library:** organize notebooks and folders, and customize each notebook.
- **Bring your sources together:** add text, import web pages and supported files, or find sources through web search.
- **Ask grounded questions:** chat with your notebook, follow interactive citations back to source passages, and choose an available model.
- **Study your way:** create quizzes, flashcards, roadmaps, mind maps, presentations, and audio overviews. Presentations can be exported to PPTX.

### From sources to study materials

| Sources | Grounded chat | Quiz |
| --- | --- | --- |
| ![Source view](docs/assets/source.png) | ![Chat with sources](docs/assets/chat.png) | ![Quiz view](docs/assets/quiz.png) |

## Local development

Install Node.js (v22+), pnpm `12.5.1`, and either **Podman** or **Docker** (used only to run PostgreSQL with `pgvector`; the backend and frontend run natively on your host).

1. **Install dependencies and create your root `.env`:**

```bash
pnpm install
cp .env.example .env
```

Edit `.env` to add your external service keys (`AI_GATEWAY_API_KEY`, `VOYAGE_API_KEY`, `FIRECRAWL_API_KEY`, and Clerk keys if using authentication).

2. **Start PostgreSQL (pgvector) in a container:**

```bash
# With Podman
podman run -d --name memsystems-pdt-db --restart unless-stopped \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=superuser -e POSTGRES_DB=memsystems_pdt_dev \
  -p 127.0.0.1:5547:5432 -v memsystems-pdt-pgdata:/var/lib/postgresql/data:Z \
  docker.io/pgvector/pgvector:pg17

# Or with Docker
docker run -d --name memsystems-pdt-db --restart unless-stopped \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=superuser -e POSTGRES_DB=memsystems_pdt_dev \
  -p 127.0.0.1:5547:5432 -v memsystems-pdt-pgdata:/var/lib/postgresql/data \
  pgvector/pgvector:pg17
```

3. **Run migrations, seed sample data, and start the dev servers:**

```bash
pnpm --filter backend run db:migrate
pnpm --filter backend run db:seed
pnpm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to NestJS at `http://127.0.0.1:4687`.

### Running in local production mode

To start PostgreSQL automatically (via Docker or Podman), build both packages, and run the compiled backend + Vite preview in one command:

```bash
pnpm run prod               # Start DB if needed, build both packages, and run prod servers
pnpm run prod -- --no-build # Restart faster reusing existing dist builds
```

Use `pnpm run dev:backend` and `pnpm run dev:frontend` to start the packages separately in dev mode.

For audio overview speech, run `bash scripts/setup-kokoro.sh` and add the paths it prints to `.env`.

## AI and source configuration

Set provider credentials in `.env` as needed:

| Service | Used for |
| --- | --- |
| Vercel AI Gateway | Chat models and model catalog (`AI_GATEWAY_API_KEY`) |
| Voyage AI | Embeddings and retrieval (`VOYAGE_API_KEY`) |
| Firecrawl | Web acquisition and supported document extraction (`FIRECRAWL_API_KEY`) |

TXT and Markdown files are processed locally. Firecrawl handles PDF, EPUB, DOCX, PPTX/PPTM, XLSX, XLS, and CSV extraction.

## Development commands

```bash
pnpm run build         # Build both packages
pnpm run lint          # Lint
pnpm run typecheck     # Check TypeScript
pnpm run test          # Run tests
pnpm run format:check  # Check formatting
```

Backend tests require a separate PostgreSQL database with pgvector. Follow [the testing guide](docs/testing.md) for configuration and migration steps.

## Architecture

Memsystems is a pnpm monorepo. `frontend/` contains the React and Vite application; `backend/` contains the NestJS API, AI and source processing, and persistence. PostgreSQL with pgvector stores application data and supports retrieval; Drizzle manages the schema and migrations. Local disk storage is used by default in development.

## More information

- [Domain glossary](CONTEXT.md)
- [Testing guide](docs/testing.md)
- [REST API documentation](docs/agent-api.md)
- [Contributing](CONTRIBUTING.md) · [Support](SUPPORT.md) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

Memsystems is under active development. Licensed under the [Apache License 2.0](LICENSE).
