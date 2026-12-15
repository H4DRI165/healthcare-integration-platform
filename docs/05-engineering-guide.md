# Engineering Guide

Version 0.4 | 15 December 2026 | Status: Approved

Part of the Healthcare Integration Platform documentation set. See `00-index-and-roadmap.md` for the index.

## 1. SDLC and process

**Model.** Iterative and incremental delivery with a lightweight Agile approach suited to one person. Each phase of the roadmap is one iteration that ends with working, tested software. A stage gate sits between iterations: the next phase starts only after the author approves the current one.

| SDLC stage | What happens here | Output |
|---|---|---|
| Planning | Charter, scope, roadmap, risks | `01`, `00` |
| Requirements | PRD, user stories, acceptance criteria | `01` |
| Design | Architecture, data model, API, mappings | `02`, `03` |
| Implementation | Phases 1 to 7 of the roadmap | Source code in Git |
| Testing | Unit, integration and manual API tests | `04` and test code |
| Deployment | Local run instructions only; no cloud | README |
| Maintenance | Bug fixes and documentation updates after release | Git issues and tags |

**Working rhythm for each phase.**

1. Read the phase goal and the relevant requirements.
2. Learn the concept (explanation first, then code).
3. Implement in small steps, one Git branch per feature.
4. Test each step before starting the next.
5. Check the phase exit gate in `00-index-and-roadmap.md`.
6. Update documents if the design changed.
7. Request approval, then tag the release and move on.

**Tracking.** One GitHub Issue per functional requirement, grouped into a GitHub Project board with columns Backlog, In progress, Testing and Done. Each phase is a GitHub Milestone.

**Change control.** Any change to scope, technology or architecture is recorded as a new or amended ADR in `02-architecture.md` and in `CHANGELOG.md` before it is implemented.

## 2. Environment

Windows 10 or 11, Node.js LTS, npm, Git, PostgreSQL (latest stable), DCMTK for Windows with its `bin` folder on the PATH (or its location set in the `DCMTK_PATH` environment variable), Visual Studio Code and Postman.

Recorded versions (filled in during sub-phase 1.1 and 1.2):

| Tool | Version | Date checked |
|---|---|---|
| Node.js | v24.16.0 | 2026-12-11 |
| npm | 11.5.2 | 2026-12-11 |
| Git | 2.46.0.windows.1 | 2026-12-11 |
| PostgreSQL | 19.0 | 2026-12-11 |
| DCMTK | 3.7.1 (dcmdump, dcmodify and dcm2json, built 2026-10-15) | 2026-12-11 |
| Postman | 12.33.4 | 2026-12-11 |

DCMTK is found through the PATH on this machine, so the `DCMTK_PATH` environment variable is not needed here. The variable stays supported in the code for machines where DCMTK is not on the PATH (NFR-08).

## 3. Git workflow

GitHub Flow adapted for one person: `main` is always working; every task is done on a short-lived branch named `feature/short-name` or `fix/short-name`; work is merged into `main` through a pull request, even though the author reviews it alone, because the pull request history shows the process. Commits follow Conventional Commits (for example `feat: add ADT A04 parser`, `fix: reject duplicate MRN`, `docs: update API table`, `test: cover FHIR validator`). Each phase ends with a Git tag such as `v0.3.0`.

## 4. Code conventions

TypeScript strict mode. ESLint and Prettier, with `endOfLine: "auto"` in `backend/.prettierrc.json` and `frontend/.prettierrc.json` so Windows CRLF files pass `format:check`. File names in kebab-case, functions and variables in camelCase, types in PascalCase, database objects in snake_case. Comments explain why, not what. No `any` unless commented.

## 5. Planned dependencies

Only the following are planned. Anything else needs a recorded reason here before it is installed (NFR-09).

| Package | Used for | Reason |
|---|---|---|
| express | Web server | Required by the project |
| pg | PostgreSQL access | ADR-002 |
| multer | Multipart file uploads | Parsing uploads by hand is error-prone |
| dotenv | Loading `.env` | Standard configuration approach |
| cors | CORS headers | Frontend and API run on different ports |
| typescript, tsx, @types/* | Language tooling | Required by the project, ADR-012 |
| vitest, supertest | Tests | ADR-011 |
| @vitest/coverage-v8 | Coverage report | NFR-06 cannot be measured without it |
| eslint, prettier | Code quality | NFR-07 |
| @eslint/js, typescript-eslint | ESLint base rules and TypeScript parser and rules | ESLint cannot read TypeScript without them; needed for the strict lint rules (NFR-07) |
| eslint-config-prettier | Turns off ESLint rules that clash with Prettier | Avoids lint and format fighting each other |
| react, react-dom, react-router-dom, vite | Frontend | Required by the project, ADR-011 |
| @vitejs/plugin-react | JSX transform and fast refresh | Standard React support for Vite |
| @types/react, @types/react-dom | React types | TypeScript strict mode needs them (NFR-07) |
| eslint-plugin-react-hooks | Hook lint rules | Catches hook order and dependency bugs |

## 6. Definition of done

A task is done when: the code compiles with no TypeScript errors; lint passes; new logic has tests that pass; the relevant Postman request exists and passes; the change is merged through a pull request with a clear message; and any affected document in `docs/` is updated.
