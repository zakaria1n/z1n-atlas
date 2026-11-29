# Z1N Atlas

**Explore a codebase, follow its connections, and find the source behind an answer.**

Z1N Atlas is a read-only code exploration project. Open a public GitHub repository or a local folder to build an interactive map of its source code. Ask Atlas AI questions, inspect cited files, and explore how supported parts of a feature connect.

![Z1N Atlas exploring Field Shift, with a knowledge graph and an AI answer citing source code](docs/screenshots/workspace.png)

_A real analysis of [Field Shift](https://github.com/zakaria1n/field-shift). The assistant identifies supporting source locations and reports uncertainty when evidence is incomplete._

## What you can do

- **Explore the repository** — browse indexed files and open source code in the inspector.
- **Navigate the knowledge graph** — inspect files, symbols, routes, and supported relationships in an interactive view.
- **Ask Atlas AI** — investigate a codebase with read-only tools and follow citations back to source.
- **Trace a feature** — explore a Feature Journey using an AI-guided investigation or a static candidate path.
- **Choose your AI provider** — configure OpenAI, Google Gemini, or Anthropic in Settings. AI is optional for code exploration.

The graph is based on static analysis. Some relationships are heuristic, dynamic behavior may be missed, and a citation shows where evidence was found rather than proving that every interpretation is correct. Treat answers as a starting point for exploring the code.

## Getting started

**Requirements:** Node.js 22.12 or newer, pnpm 11, and internet access for dependency installation and GitHub imports.

```bash
git clone https://github.com/zakaria1n/z1n-atlas.git
cd z1n-atlas
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://localhost:3000**, select a public GitHub repository or a local folder, and let the analysis complete. The API listens on `127.0.0.1:4000` by default.

To ask questions with Atlas AI, open **Settings**, select a provider and model, and configure a key. Provider requests may incur charges. For local development, a backend-managed key is also supported: copy `apps/api/.env.example` to `apps/api/.env` and configure it there. Keep keys out of Git.

## How it works

```text
GitHub repository / local folder
              |
              v
       Import and analysis
              |
       +------+-------+
       v              v
 Knowledge graph   Source evidence
       |              |
       +------+-------+
              v
   Atlas AI and Feature Journey
```

- `apps/web` — Next.js interface, explorer, graph, inspector, and assistant.
- `apps/api` — Fastify API, imports, analysis jobs, and AI orchestration.
- `packages/analysis-core` — TypeScript, JavaScript, and Python static analysis.
- `packages/contracts` — shared API contracts and validation.

The project uses Graphology and Sigma.js for the main graph, React Flow for journey views, and LangGraph for agent orchestration. The analysis engine uses ts-morph for TypeScript/JavaScript and tree-sitter for Python.

## Privacy and coverage

- Imported source is analyzed **read-only**; project code is not executed.
- Local files selected for analysis are sent to the configured backend. Review its address and the sharing prompt if you use a remote backend.
- AI questions can send relevant source excerpts to the selected external provider after authorization. Review the provider's policies and your project before sharing. Common sensitive paths are filtered, but automatic filtering is not a guarantee.
- Provider keys entered in Settings are held in browser memory for the session; they are sent to the backend for provider requests. Do not put keys in the repository.
- Analysis is bounded to **2,000 files**, **256 KB per file**, and **10 MB total**. Indexing has separate limits; the interface reports skipped files and incomplete coverage.
- Support for frameworks and relationships is selective. Static relationships, inferred HTTP matches, and partial journeys should not be read as runtime execution traces.

## Development

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm format:check
pnpm build

# Browser tests (install Chromium first)
pnpm exec playwright install chromium
pnpm test:e2e
```

The regular automated tests use mocks for AI providers. Optional live tests require explicitly configured credentials and can incur charges; see `apps/api/.env.example` before running `pnpm test:llm:live`.

For a different backend, configure `NEXT_PUBLIC_API_URL` in `apps/web/.env.local`. The API listener and allowed frontend origin can be configured using `HOST`, `PORT`, and `WEB_ORIGIN`; see the environment examples. The default API binds to localhost. A public deployment requires appropriate authentication, rate limiting, and resource controls.
