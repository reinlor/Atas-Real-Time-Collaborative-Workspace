# Atas

Atas is a collaborative workspace built with TypeScript. It brings Markdown task and note editing, Kanban boards, teams and role-based access, activity history, real-time presence and notifications, and an AI task assistant into one responsive app.

## Features

- **Tasks and Markdown workspace:** Unified **Tasks** navigation, searchable card grid, status/sort/scope filters, and separate View and Edit modes with live Markdown preview. View mode suppresses a duplicate leading `# Title`. GFM, task lists, tables, blockquotes, KaTeX math, light/dark syntax highlighting, and fenced code blocks with language labels and copy buttons are supported. Tasks can be shared with teams and show live room presence.
- **Kanban boards:** Manage multiple boards with custom columns and drag-and-drop cards. Rename boards and columns, edit cards in a details modal with Markdown preview, share boards with teams, and see live board room presence. Permissions are enforced by role.
- **Real-time collaboration and notifications:** One authenticated Socket.IO client is shared across the app. Task and board rooms report presence; task edits and card moves synchronize live. New notifications arrive immediately and can be managed from the notification popover, including marking them read.
- **Activity log:** Filter by All, Tasks, Boards, or Teams. Entries use action-specific icons, relative times with full date/time tooltips, and a sticky Activity summary side rail.
- **Teams and access:** Create and manage teams, search users inline when inviting, and assign Editor or Viewer roles. Owners manage team membership and roles; non-owners see read-only guidance. The hierarchy is **Owner > Editor > Viewer**.
- **AI task assistant:** A floating assistant helps draft or revise task content in Markdown. It previews changes as a diff before applying them and uses the configured Gemini model.
- **UI, themes, and accessibility:** Dark/amber is the default, with a warm light theme. A pre-mount script prevents theme flash and `localStorage` persists the selection; Toastify follows the active theme. The desktop sidebar resizes from 200px to 360px, collapses, persists its state, and supports keyboard controls. Tailwind v4 cursor utilities, theme-aware scrollbars, focus-visible rings, and ARIA labels support consistent interaction.
- **Authentication and security:** JWT authentication uses HTTP-only cookies, Argon2id password hashing, Google OAuth, email verification, and password reset (`/forgot-pass` is an alias for the reset page). The API uses Zod validation, Helmet, credentialed CORS, Redis-backed rate limits and caching, and Pino logging.

## Tech stack

| Area | Libraries and tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Tailwind CSS v4, shadcn, React Markdown, remark-gfm, remark-math, rehype-highlight, rehype-katex, React Toastify |
| Backend | Node.js, TypeScript, Express 5, Mongoose, Zod, Argon2, jsonwebtoken, Google Auth Library, Nodemailer, Helmet, Pino |
| Database and cache | MongoDB, Redis |
| Real-time and AI | Socket.IO, Socket.IO Client, Google GenAI SDK (Gemini) |
| Tooling and testing | pnpm, TypeScript, Oxlint, Vitest, Jest, Supertest, Testing Library, tsx, tsup |

## Architecture

```text
AtasApp/
├── atas-app/          # React + TypeScript frontend
├── server/            # Express + TypeScript API and Socket.IO server
├── .coderabbit.yaml   # Code review settings
├── LICENSE            # Apache License 2.0
└── README.md
```

The frontend uses a `fetch`-based `apiClient.ts` with `credentials: 'include'`; it unwraps successful `{ success: true, data }` responses and handles `{ success: false, error }` envelopes. There is no Axios client. Socket.IO uses the same authenticated cookie lifecycle as HTTP. Clients join authorized `task:<taskId>` and `board:<boardId>` rooms; typed events include `join_task`, `leave_task`, `task_presence`, `task_editing`, `task_change`, `join_board`, `leave_board`, `board_presence`, `card_moved`, `card_moved_sync`, and `new_notification`. HTTP remains the persistence path for task and board changes.

```mermaid
flowchart LR
  Browser[React client] <-->|HTTP with cookie| API[Express API]
  Browser <-->|Authenticated Socket.IO| Realtime[Socket.IO server]
  API --> Mongo[(MongoDB)]
  API --> Redis[(Redis)]
  Realtime --> Mongo
```

## Local setup

### Prerequisites

- Node.js (a minimum version is not declared in the package manifests)
- pnpm 12.23.0
- MongoDB and Redis
- Google OAuth, SMTP email, and Gemini credentials: the server environment schema currently requires these values at startup

### Install and configure

```bash
cd server
pnpm install
cp .env.example .env

cd ../atas-app
pnpm install
cp .env.example .env
```

Set the server variables below in `server/.env`. The client variables are optional: the API URL defaults to `http://localhost:3000`, and Google sign-in needs the matching client ID.

**`server/.env`**

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP server port (default `3000`) |
| `NODE_ENV` | Runtime mode (default `production`; use `development` locally) |
| `ORIGIN_URI` | Allowed frontend origin (default `http://localhost:3000`) |
| `LOG_LEVEL` | Pino level (default `debug`) |
| `JWT_SECRET` | Session JWT secret, at least 32 characters |
| `JWT_FORGOT_PASS_SECRET` | Password reset token secret, at least 32 characters |
| `JWT_VERIFICATION_SECRET` | Email verification token secret, at least 32 characters |
| `MONGODB_URI` | MongoDB connection URI |
| `REDIS_URL` | Redis connection URI |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `EMAIL_USER` | SMTP/Gmail sender account |
| `EMAIL_PASS` | SMTP/Gmail app password |
| `GEMINI_API_KEY` | Gemini API credential |
| `GEMINI_MODEL` | Gemini model (default `gemini-2.5-flash`) |

Use safe local values and never commit credentials. The server schema requires the JWT secrets, database/cache URLs, Google credentials, email credentials, and Gemini API key.

**`atas-app/.env`**

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | API base URL (defaults to `http://localhost:3000`) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID for the browser sign-in flow (optional) |

### Run in development

Start each process from its package directory in a separate terminal:

```bash
cd server
pnpm dev
```

```bash
cd atas-app
pnpm dev
```

Vite prints its local URL on startup. The server defaults to port `3000`.

## Scripts

| Package | Command | Purpose |
| --- | --- | --- |
| `atas-app` | `pnpm dev` | Start Vite |
| `atas-app` | `pnpm build` | Type-check project references and create the production bundle |
| `atas-app` | `pnpm preview` | Preview the production bundle |
| `atas-app` | `pnpm test` | Run Vitest once |
| `atas-app` | `pnpm test:watch` | Run Vitest in watch mode |
| `atas-app` | `pnpm lint` | Run Oxlint |
| `atas-app` | `pnpm exec tsc -p tsconfig.test.json --noEmit` | Type-check the test TypeScript configuration |
| `server` | `pnpm dev` | Run the server with tsx watch |
| `server` | `pnpm build` | Bundle the server with tsup |
| `server` | `pnpm test` | Run Jest tests (including Supertest-based API coverage) |

## License

Licensed under the [Apache License 2.0](./LICENSE). Copyright 2026 Rehneil Lor.
