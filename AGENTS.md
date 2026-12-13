# Memsystems — Agent Instructions

Memsystems is a study workspace for collecting sources, chatting with grounded citations, and generating study materials.
`pnpm` monorepo with two packages: `frontend/` (Vite + React 19) and `backend/` (NestJS 11 + Drizzle + PostgreSQL/pgvector).

## Verification & Quality Gate

- Run tests only after modifying code or when explicitly requested by the user.
- Verify code changes in order: `pnpm run lint` -> `pnpm run typecheck` -> targeted Vitest run on modified files only (`pnpm --filter <frontend|backend> exec vitest run <path>`).
- Both backend and frontend read configuration from the single root `.env` file (see `.env.example`). PostgreSQL (`pgvector/pgvector:pg17`) runs in a local Podman or Docker container.

## Context Pointers

Load these files only when your task touches their branch:

- **Frontend UI, components, styling, or mobile work**: read [frontend/AGENTS.md](frontend/AGENTS.md).
- **Backend modules, Drizzle schema, or API routes**: read [backend/AGENTS.md](backend/AGENTS.md).
- **Writing, debugging, or running tests**: read [docs/testing.md](docs/testing.md).
- **Domain vocabulary and naming**: read [CONTEXT.md](CONTEXT.md).

<!-- context7 -->
Use Context7 MCP to fetch current documentation whenever the user asks about a library, framework, SDK, API, CLI tool, or cloud service — even well-known ones like React, Next.js, Prisma, Express, Tailwind, Django, or Spring Boot. This includes API syntax, configuration, version migration, porting code between libraries, platforms, or SQL dialects, library-specific debugging, setup instructions, and CLI tool usage. Use even when you think you know the answer — your training data may not reflect recent changes. Prefer this over web search for library docs.

Do not use for: refactoring, debugging, or reviewing code that does not depend on a library or platform API, or general programming concepts.

## Steps

1. Always start with `resolve-library-id` using the library name and what to look up in the library's documentation, unless the user provides an exact library ID in `/org/project` format
2. Pick the best match (ID format: `/org/project`) by: exact name match, description relevance, code snippet count, source reputation (High/Medium preferred), and benchmark score (higher is better). If results don't look right, try alternate names or queries (e.g., "next.js" not "nextjs", or rephrase the question). Use version-specific IDs when the user mentions a version
3. `query-docs` with the selected library ID and what to look up in the library's documentation (not single words), scoped to a single concept. If the question spans multiple distinct concepts (e.g. routing and auth and caching), make a separate `query-docs` call per concept with the same library ID, unless the question is about how the concepts interact — combined queries dilute ranking and return shallow results for each topic
4. Answer using the fetched docs
<!-- context7 -->
