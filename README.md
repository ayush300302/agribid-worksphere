# AgriBid WorkSphere

**AgriBid WorkSphere** is an internal project management, Agile sprint tracking, and engineering collaboration platform built with **Next.js (React 19 + TypeScript)**, **FastAPI**, and **PostgreSQL 17**. Designed to unify the software development lifecycle (inspired by Jira, Linear, and ClickUp), it enforces backend Role-Based Access Control (RBAC), state-machine ticket workflows, threaded `@mention` collaboration, real-time Server-Sent Events (SSE) notifications, Google Calendar OAuth 2.0 sync, GitHub webhook linking, and live analytics/CSV reporting.

---

## Table of Contents

1. [Tech Stack](#1-tech-stack)
2. [User Roles & RBAC Permission Matrix](#2-user-roles--rbac-permission-matrix)
3. [Functional Requirements (FR)](#3-functional-requirements-fr)
4. [Non-Functional Requirements (NFR)](#4-non-functional-requirements-nfr)
5. [High-Level Design (HLD)](#5-high-level-design-hld)
6. [Data Flow Diagrams (DFD)](#6-data-flow-diagrams-dfd)
7. [Low-Level Design (LLD)](#7-low-level-design-lld)
8. [End-to-End Lifecycle & Specification Notes](#8-end-to-end-lifecycle--specification-notes)
9. [Local Setup & Run Guide](#9-local-setup--run-guide)
10. [Verification & Health Checks](#10-verification--health-checks)

---

## 1. Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js `16.4.6` (App Router), React `19.3.0`, TypeScript `5`, Tailwind CSS `4.3.3` |
| **State, Forms & Validation** | TanStack React Query `5.108.4`, Axios (with automatic cookie-refresh interceptor), React Hook Form `7.92.0`, Zod `4.6.7` |
| **UI, Rich Text & UX** | shadcn/ui primitives, Lucide React `1.86.0`, Tiptap `3.35.2` (`StarterKit`, `Placeholder`, `Link`), DOMPurify `3.5.1`, Sonner `2.0.8` |
| **Backend** | Python `3.12+`, FastAPI `0.165.0`, SQLAlchemy `2.1.9`, Alembic `1.20.1`, Pydantic `2.14.4`, Uvicorn `0.54.0` |
| **Auth & Security** | `HttpOnly` JWT Access/Refresh Cookies (`PyJWT`), Argon2 password hashing (`pwdlib`), `HMAC-SHA256` GitHub webhooks |
| **Database** | PostgreSQL `17` (`psycopg` `3.3.9`), managed via Docker Compose (`localhost:5433`) |
| **Testing** | Playwright (`@playwright/test 1.66.1`) browser E2E suite (`11` specs), TypeScript + ESLint |
| **Integrations** | Google Calendar API (OAuth 2.0 via `httpx`), GitHub Webhooks (`push` / `pull_request`), optional SMTP (`STARTTLS`) |

---

## 2. User Roles & RBAC Permission Matrix

WorkSphere enforces permissions at **both** the Next.js UI layer and FastAPI API dependencies (`require_roles` and service-level authorization guards). Hiding buttons in the UI is never treated as authorization.

| Capability | Admin | Project Manager (PM) | Developer | Tester / QA |
| :--- | :---: | :---: | :---: | :---: |
| **Manage Users & Assign Roles** | Yes | No | No | No |
| **Create / Manage Teams** | Yes | Permission-based | No | No |
| **Create Projects** | Yes | Permission-based | No | No |
| **Manage Assigned Project Members** | Yes | Yes (assigned projects) | No | No |
| **Create Tickets** | Yes | Yes | Permission-based (`can_create_tickets`) | Permission-based (`can_create_tickets`) |
| **Assign / Reassign Tickets** | Yes | Yes | No | No |
| **Update Ticket Status** | Full workflow | Management transitions | Dev transitions (`To Do` / `In Progress` / `In Review` / `Blocked` / `Reopened`) | QA transitions (`Testing -> Done` / `In Progress` / `Reopened` / `Blocked`) |
| **Add Comments & Upload Attachments** | Yes | Yes (assigned projects) | Yes (assigned projects) | Yes (assigned projects) |
| **Delete / Restore Tickets** | Yes | Yes (assigned projects) | No | No |
| **View Reports & CSV Export** | All projects | Assigned projects | Scoped view | Scoped view |
| **GitHub Webhook / Activity View** | Yes | Assigned projects | Assigned projects | Assigned projects |

---

## 3. Functional Requirements (FR)

Mapped to the project specification modules (`Task-one.pdf`, Modules 1–19):

### FR-1: Authentication, Session Security & User Management (Module 1)
- **FR-1.1:** Credential login via `HttpOnly` JWT access (`5 min`) and rotating refresh (`7 day`) cookies backed by `refresh_tokens`, plus single-session/token logout revocation.
- **FR-1.2:** Account deactivation checks preventing inactive users from authenticating or accessing protected routes.
- **FR-1.3:** Self-service **Forgot Password** (`/forgot-password`) and **Reset Password** (`/reset-password`) issuing 15-minute single-use `SHA-256` hashed tokens (`password_reset_tokens`), optional SMTP email delivery with dev-console fallback, and old-password reuse rejection.
- **FR-1.4:** Admin **User Management** (`/dashboard/users`) to create accounts, update roles, and activate/deactivate users, plus user **Account Settings** (`/dashboard/settings`) to edit profile details and change passwords.

### FR-2: Team Management (Module 2)
- **FR-2.1:** Team creation with Tiptap rich-text descriptions, Team Lead assignment, and multi-member/multi-team membership (`teams`, `team_members`, `team_permissions`).
- **FR-2.2:** Removing a member from a team preserves historical ticket creator and assignment records.

### FR-3: Project Management (Module 3)
- **FR-3.1:** Project CRUD (`/dashboard/projects`, `/dashboard/projects/[id]`) with unique uppercase Project Key, Project Manager ownership, assigned team/members, start/end dates, and statuses (`Planning`, `Active`, `On Hold`, `Completed`, `Archived`).
- **FR-3.2:** Project Detail Overview (`/projects/{id}/overview`) summarizing total/completed/pending/overdue tickets, progress metrics, recent activities, members, and project-level file attachments.
- **FR-3.3:** Granular per-member `can_create_tickets` toggle (`PATCH /projects/{id}/members/{user_id}`) managed by Admins and assigned Project Managers.

### FR-4: Ticket & Task Management & Workflow Engine (Module 4)
- **FR-4.1:** Support 7 ticket types (**Epic**, **Story**, **Task**, **Subtask**, **Bug**, **Improvement**, **Technical Debt**), 4 priorities (**Low**, **Medium**, **High**, **Critical**), sequential project-scoped ticket keys (`KEY-N`), Epic parent linking, effort estimates, labels, and start/due date constraints.
- **FR-4.2:** Server-enforced status workflow across 9 statuses (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`):
  - **Default flow:** `Backlog -> To Do -> In Progress -> In Review -> Testing -> Done`
  - Skipping steps (e.g., dragging `In Progress -> Done` directly) or unauthorized transitions (e.g., Developer attempting `Testing -> Done`) are rejected by the backend and snapped back in the Kanban UI.
- **FR-4.3:** Soft deletion (`is_deleted`) and authorized ticket restoration while preserving full audit history.

### FR-5: Comments, `@mentions` & Activity Audit Trail (Modules 5 & 13)
- **FR-5.1:** Threaded comments and nested replies inside `/dashboard/tickets/[id]` with Tiptap rich-text formatting, edit/delete ownership rules, and `Enter`-to-submit shortcut.
- **FR-5.2:** `@mention` autocomplete covering project members **and** the project's Project Manager, persisting `TicketCommentMention` rows and dispatching linked notifications.
- **FR-5.3:** Automatic audit trails (`TicketActivity`, `TicketStatusHistory`, `TicketAssignmentHistory`) tracking actor, action, timestamp, and old/new metadata across ticket lifecycle events.

### FR-6: File & Attachment Management (Module 6)
- **FR-6.1:** Multi-file uploads on projects and tickets supporting `JPG`, `JPEG`, `PNG`, `WEBP`, `GIF`, `PDF`, `XLS`, `XLSX`, `CSV`, `DOC`, `DOCX`, `PPT`, `PPTX`, `TXT`, and `ZIP` up to `10 MB` per file.
- **FR-6.2:** Server-side extension allowlist, MIME/magic-byte & Office-archive validation, generated UUID storage keys preventing path traversal, local disk storage (`backend/uploads/`) outside DB binary columns, access-controlled inline preview (images & PDF) and download, and permission-checked soft deletion.

### FR-7: Centralized Notifications & Live SSE Stream (Module 7)
- **FR-7.1:** Persisted notifications for ticket assignment/reassignment, status/priority changes, comments, `@mentions`, project membership updates, and scheduled deadline/overdue batch reminders (`POST /notifications/reminders/run`).
- **FR-7.2:** Notification inbox (`/dashboard/notifications`) with unread count badge, mark-read / mark-all-read, deep resource links, and per-category user preferences (`notify_assignments`, `notify_status_changes`, `notify_comments_mentions`, `notify_deadlines`, `notify_project_updates`).
- **FR-7.3:** Real-time **Server-Sent Events (SSE)** stream (`/api/v1/notifications/stream`) delivering instant live push notifications and clickable Sonner toasts, backed by `45s` React Query fallback polling.

### FR-8: Role Dashboards & Mandatory Views (Module 8)
- **FR-8.1:** Live PostgreSQL-backed KPI dashboards tailored per role on `/dashboard/overview` and `/dashboard/my-work`.
- **FR-8.2:** All 5 core work views implemented:
  1. **Kanban Board** (`/dashboard/tickets` -> Board): Status columns, drag-and-drop transitions, search/sprint/assignee filters, and viewport-pinned horizontal scrollbar.
  2. **List View** (`/dashboard/tickets` -> List): Compact Linear-style table with ticket key, type, title, labels, project, status, priority, assignee, due date, sorting, filters, and pagination.
  3. **Calendar View** (`/dashboard/calendar`): Monthly/Weekly due-date grid with overdue indicators + **Google Calendar OAuth 2.0 sync** extension.
  4. **Project Overview** (`/dashboard/projects/[id]`): Progress, ticket distribution, members, attachments, and activity feed.
  5. **Backlog View** (`/dashboard/backlog`): Unassigned/sprint-ready backlog grooming and sprint assignment.

### FR-9: Sprint & Backlog Management (Module 9)
- **FR-9.1:** Sprint CRUD (`/dashboard/sprints`) with goals, validated start/end date ranges, backlog assignment/removal, and `Planning -> Active -> Completed` lifecycle transitions.
- **FR-9.2:** Completing a sprint prompts to move incomplete tickets back to the Backlog or into the next `Planning` sprint.

### FR-10: Search, Multi-Filters & Sorting (Module 10)
- **FR-10.1:** Permission-scoped **Global Search** (`/api/v1/search`) in the top bar across projects, tickets (key & title), users, and teams.
- **FR-10.2:** Combinable ticket filters (project, status, priority, type, assignee, reporter, label, sprint, overdue/deleted toggles) and sorting (`created_at`, `updated_at`, `due_date`, `priority`) with server pagination.

### FR-11: Reports, Analytics & Google Calendar Extension (Module 11)
- **FR-11.1:** **Reports & Analytics** (`/dashboard/reports`): Status/priority/type breakdowns, sprint velocity/completion rate, team member workload, project progress, and authorized **CSV export** (`/api/v1/reports/export`).
- **FR-11.2:** **Google Calendar Integration:** OAuth 2.0 connect/disconnect, automatic token refresh, header popover on `/dashboard/calendar`, live calendar event listing, and ticket due-date event push (`google_integrations`).

### FR-12: GitHub Webhooks & Development Activity (Module 12)
- **FR-12.1:** Signed webhook ingestion (`POST /api/v1/webhooks/github`) for `push` and `pull_request` events, parsing `KEY-ID` references from branch names, commit messages, and PR titles to link code activity directly to tickets (`github_activities`).
- **FR-12.2:** Live stakeholder notifications on PR events and a `/dashboard/github` activity timeline + webhook payload simulator.

---

## 4. Non-Functional Requirements (NFR)

- **NFR-1 (Security & Data Protection — Module 16):**
  - Passwords hashed using Argon2 (`pwdlib`); password-reset tokens persisted strictly as `SHA-256` hashes with 15-minute expiry and stripped from browser history on load via `window.history.replaceState`.
  - Access/refresh JWTs transmitted via `HttpOnly` cookies (never stored in browser `localStorage`); CORS middleware configured for `http://localhost:3000` with `allow_credentials=True`.
  - Rich-text HTML sanitized with `DOMPurify` prior to rendering; SQLAlchemy ORM prevents SQL injection; GitHub webhooks verified with constant-time `hmac.compare_digest` (`HMAC-SHA256`).
- **NFR-2 (Database Efficiency & Connection Pool Safety — Modules 15 & 17):**
  - SSE streams authenticate inside a short-lived `SessionLocal()` context and close the PostgreSQL session immediately before opening the event generator, preventing connection-pool exhaustion regardless of open client tabs.
  - Read queries apply `selectinload` eager loading to eliminate N+1 query cascades, alongside server-side pagination and PostgreSQL indexes/foreign keys/UTC timestamps.
- **NFR-3 (Transactional Consistency & Reliability):**
  - Real-time SSE events are staged in `db.info` and emitted strictly inside SQLAlchemy's `after_commit` listener (discarded on `after_rollback`), ensuring subscribers never fetch uncommitted state.
  - Scheduled deadline and assignment notifications use `dedup_key` idempotency to avoid duplicate alerts.
- **NFR-4 (Usability & Responsiveness — Module 14):**
  - Collapsible `sidebar-07` icon-rail shell (`Ctrl+B`), mobile drawer navigation, Light & Dark mode theme persistence, loading/empty/error states, confirmation dialogs, and viewport-pinned Kanban horizontal scrollbars.
- **NFR-5 (Maintainability & Schema Governance):**
  - Strict separation across `routes -> schemas -> services -> models`, typed Axios API modules on the frontend, and versioned Alembic migrations (`188c26e1ea33 (head)`).

---

## 5. High-Level Design (HLD)

```mermaid
flowchart LR
    User["Browser Client (Next.js 16 + React Query)"]
    Auth["Auth & Session Layer (HttpOnly JWT + Axios Refresh)"]
    API["FastAPI Application (/api/v1 — 74 Endpoints)"]
    Services["Domain Services (Auth, Projects, Tickets, Sprints, Reports, Integrations)"]
    Broker["NotificationBroker (Thread-Safe asyncio Pub/Sub)"]
    DB[("PostgreSQL 17 (22 ORM Tables / Alembic)")]
    Files["Local Upload Storage (backend/uploads)"]
    GCal["Google Calendar API (OAuth 2.0)"]
    GitHub["GitHub Webhooks (HMAC-SHA256)"]
    SMTP["SMTP Server (Optional STARTTLS)"]

    User <-->|"REST JSON & FormData"| API
    User <-->|"SSE Stream (/notifications/stream)"| Broker
    User --- Auth
    Auth <-->|"HttpOnly Cookies"| API
    API --> Services
    Services <-->|"SQLAlchemy 2.1"| DB
    Services <-->|"Read / Write"| Files
    Services -->|"after_commit events"| Broker
    Services <-->|"httpx"| GCal
    GitHub -->|"POST /webhooks/github"| API
    Services -.->|"Password Reset Links"| SMTP
```

---

## 6. Data Flow Diagrams (DFD)

### Level 0 — Context Diagram

```mermaid
flowchart LR
    Users["Admin / PM / Developer / Tester"]
    System(("AgriBid WorkSphere Platform"))
    Google["Google Calendar OAuth2"]
    GitHub["GitHub Repository Webhooks"]
    Mail["SMTP Mail Server"]

    Users -->|"Auth, Projects, Tickets, Sprints, Attachments"| System
    System -->|"Dashboards, Kanban, Reports CSV, Live SSE"| Users
    System <-->|"OAuth Tokens & Calendar Events"| Google
    GitHub -->|"Push / Pull Request Payloads"| System
    System -->|"Password Reset Emails"| Mail
```

### Level 1 — Core Subsystems

```mermaid
flowchart TD
    Client["Next.js Frontend"]

    subgraph AuthFlow["1. Auth & Password Reset"]
        P1["1.0 Authenticate & Rotate Refresh Cookies"]
        P2["1.1 Forgot/Reset Token Flow (SHA-256)"]
    end

    subgraph WorkFlow["2. Project, Ticket & Sprint Engine"]
        P3["2.0 Enforce RBAC & Project Permissions"]
        P4["2.1 Ticket Workflow, Comments, Files & Audit Log"]
        P5["2.2 Sprint Lifecycle & Reports CSV Aggregation"]
    end

    subgraph EventFlow["3. Real-Time & External Integrations"]
        P6["3.0 Google Calendar OAuth & Sync"]
        P7["3.1 GitHub Webhook Parser (KEY-ID Linker)"]
        P8["3.2 after_commit -> NotificationBroker -> SSE"]
    end

    DB[("PostgreSQL 17")]

    Client --> P1 --> DB
    Client --> P2 --> DB
    Client --> P3 --> P4 --> DB
    P4 --> P5 --> DB
    P4 -->|"Persisted Alerts"| P8
    P5 -->|"Sprint Events"| P8
    Client <--> P6 <--> DB
    P7 --> DB
    P7 --> P8
    P8 -->|"EventSource Push + Toast"| Client
```

---

## 7. Low-Level Design (LLD)

### Repository Structure

```text
Agribid_worksphere/
├── .github/workflows/ci.yml         # CI pipeline (backend OpenAPI + frontend typecheck/lint/build)
├── CONTRIBUTING.md                  # Branching strategy, commit convention & PR checklist
├── docker-compose.yml               # PostgreSQL 17 container (host port 5433)
├── docs/
│   ├── architecture.md              # Architecture overview
│   ├── deployment.md                # Production deployment & reverse-proxy SSE guide
│   ├── er-diagram.md                # Full 24-table Mermaid ER diagram
│   └── testing-report.md            # Backend, static & Playwright E2E test report
├── backend/
│   ├── .env.example                 # Backend environment template
│   ├── alembic/versions/            # Versioned migrations (head: 188c26e1ea33)
│   ├── app/
│   │   ├── main.py                  # FastAPI entrypoint, CORS, /api/v1 & /health
│   │   ├── core/                    # config.py (Pydantic Settings), security.py (JWT/Argon2)
│   │   ├── db/                      # session.py (Engine, SessionLocal, get_db)
│   │   ├── models/                  # 22 SQLAlchemy 2.0 ORM model files
│   │   ├── schemas/                 # Pydantic v2 request/response contracts
│   │   ├── services/                # Business rules, attachment_storage.py, notification_stream.py
│   │   └── api/
│   │       ├── dependencies.py      # Cookie JWT extraction & require_roles RBAC guard
│   │       ├── router.py            # Central /api/v1 router
│   │       └── routes/              # 15 domain FastAPI route modules
│   ├── create_admin.py              # Initial Admin bootstrap script
│   └── requirements.txt
└── frontend/
    ├── app/
    │   ├── globals.css              # Tailwind v4 + Light/Dark CSS tokens + Tiptap styles
    │   ├── icon.svg                 # AgriBid leaf favicon
    │   ├── login/, forgot-password/, reset-password/
    │   └── dashboard/               # overview, my-work, notifications, projects, teams,
    │                                # tickets, backlog, sprints, calendar, reports, github,
    │                                # users, settings
    ├── components/
    │   ├── auth/, calendar/, hooks/, layout/, tickets/, ui/
    │   ├── providers.tsx            # ThemeProvider + QueryClientProvider + Sonner Toaster
    │   └── theme-provider.tsx
    ├── e2e/                         # Playwright E2E tests (auth, RBAC, tickets/Kanban, sprints, smoke)
    ├── playwright.config.ts         # Playwright Chromium runner + Next.js webServer config
    └── lib/api/                     # Typed Axios domain clients
```

### Database Schema Summary (`22` ORM Model Modules)
- **Identity & Security:** `role.py` (`Role`), `user.py` (`User`), `refresh_token.py` (`RefreshToken`), `password_reset_token.py` (`PasswordResetToken`)
- **Organization & Governance:** `team.py` (`Team`), `team_member.py` (`TeamMember`), `team_permission.py` (`TeamPermission`), `project.py` (`Project`), `project_member.py` (`ProjectMember` with `can_create_tickets`), `project_attachment.py` (`ProjectAttachment`)
- **Work Tracking & Audit:** `ticket.py` (`Ticket`), `label.py` (`Label`, `TicketLabel`), `ticket_comment.py` (`TicketComment`), `ticket_comment_mention.py` (`TicketCommentMention`), `ticket_attachment.py` (`TicketAttachment`), `ticket_status_history.py` (`TicketStatusHistory`), `ticket_assignment_history.py` (`TicketAssignmentHistory`), `ticket_activity.py` (`TicketActivity`)
- **Planning, Alerts & Integrations:** `sprint.py` (`Sprint`), `notification.py` (`Notification`, `NotificationPreference`), `google_integration.py` (`GoogleIntegration`), `github_activity.py` (`GitHubActivity`)

### Role-Gated Ticket State Machine (`services/ticket.py`)

```mermaid
stateDiagram-v2
    [*] --> Backlog
    Backlog --> ToDo: "Admin / PM"
    ToDo --> InProgress: "Admin / PM / Dev"
    InProgress --> InReview: "Admin / PM / Dev"
    InReview --> Testing: "Admin / PM"
    Testing --> Done: "Admin / Tester"
    Testing --> InProgress: "Admin / PM / Tester (fail)"
    Testing --> Reopened: "Admin / PM / Tester (fail)"
    Done --> Reopened: "Admin / PM / Tester"
    ToDo --> Blocked: "Admin / PM / Dev"
    InProgress --> Blocked: "Admin / PM / Dev"
    Blocked --> InProgress: "Admin / PM / Dev"
    Blocked --> Testing: "Admin / PM / Tester"
```
*(Note: `Admin` and `PM` may also transition active states to `Cancelled` and recover from `Cancelled -> Backlog / To Do / Reopened`.)*

### Real-Time Notification Pipeline (`after_commit` -> SSE)

```mermaid
sequenceDiagram
    participant Service as FastAPI Service (Threadpool)
    participant DB as PostgreSQL (SQLAlchemy Session)
    participant Broker as NotificationBroker (asyncio)
    participant Browser as Next.js EventSource (useNotificationStream)

    Service->>DB: create_notifications_for_users() + flush()
    Service->>DB: stage payloads in db.info + db.commit()
    DB-->>Broker: after_commit -> loop.call_soon_threadsafe()
    Broker-->>Browser: event: notification (JSON payload)
    Browser->>Browser: invalidateQueries(["notifications"]) + toast.info()
```

### API Route Groups (`74` OpenAPI Paths under `/api/v1`)
> Full endpoint & schema contract: [`docs/api-contract.md`](./docs/api-contract.md) | Machine-readable spec: [`docs/openapi.json`](./docs/openapi.json)

- `/auth/*` — Login, cookie refresh, logout, `PATCH /me` profile update, password change, forgot/reset password
- `/users/*` — Admin user listing, creation, edits, status & role updates
- `/teams/*` — Team CRUD, member assignment, Team Lead toggles, permissions
- `/projects/*` — Project CRUD, archive/restore, member sync, `can_create_tickets` toggle, `/overview`, project attachments
- `/tickets/*` — Multi-filtered paginated listing, CRUD, soft-delete/restore, status workflow transitions, threaded comments & `@mentions`, attachments (preview/download/delete), activity history
- `/sprints/*` — Sprint CRUD, start/complete lifecycle, ticket assignment
- `/notifications/*` — Inbox, unread badge, mark read/read-all, preferences, deadline reminder job, SSE `/stream`
- `/dashboard/*` & `/search/*` — Role KPIs, My Work, Global Search
- `/reports/*` — Analytics overview & CSV export
- `/integrations/google/*` — OAuth connect/callback, status, disconnect, events, deadline sync
- `/webhooks/github` & `/github/*` — `HMAC-SHA256` webhook ingestion, activity feed, simulator

---

## 8. End-to-End Lifecycle & Specification Notes

### 6-Stage End-to-End Workflow (`Task-one.pdf`, Section 23)
1. **Admin Setup:** Admin signs in, creates users, assigns roles, creates teams, and assigns team members.
2. **Project Setup:** Admin/PM creates a project with a unique Project Key, assigns PM & members, and sets `can_create_tickets` permissions.
3. **Ticket Creation:** PM creates an Epic and child Story/Task/Bug with priority, due date, assignee, and QA tester -> sequential key (`KEY-N`) is issued and assignee receives live notification.
4. **Development:** Developer views `/dashboard/my-work`, moves ticket to `In Progress`, pushes branch/PR with `KEY-N` (linked via GitHub webhook), comments with `@mentions`, and moves to `In Review`.
5. **Review & Testing:** PM moves to `Testing` -> Tester verifies and either returns to `In Progress`/`Reopened` or marks `Done`.
6. **Completion & Reporting:** Audit logs, project/sprint progress, role dashboards, and `/dashboard/reports` CSV totals update automatically.

### Spec vs. Implementation Notes
- **Redis & Real-Time Delivery:** Following `Task-one.pdf` Sec 1.2 & Project Analysis Sec 4 (*"introduce Redis only where a concrete requirement and measured benefit justify it"*), live notifications use an in-process thread-safe `NotificationBroker` (`asyncio.Queue` SSE pub/sub) plus PostgreSQL persistence—avoiding extra infrastructure overhead for single-instance deployment.
- **File Storage:** Attachments are stored locally in `backend/uploads/` with UUID storage keys and PostgreSQL metadata rather than external S3 object storage.
- **GitHub & Audit Scope:** GitHub integration implements signed webhook ingestion (`push`, `pull_request`), automatic `KEY-ID` ticket linking, activity feeds, and an in-app simulator; a full GitHub App OAuth installer and a standalone system-wide Admin audit-log viewer screen remain future extensions alongside the existing per-ticket `TicketActivity`, status, and assignment histories.
- **Implemented Extensions:** Added **Google Calendar OAuth 2.0 sync**, **Light/Dark Mode**, **Real-time SSE push**, and a **Compact Linear-style UI**.

---

## 9. Local Setup & Run Guide

### Prerequisites
- Python `3.12+`
- Node.js `20+` & `pnpm`
- Docker Desktop (for PostgreSQL `17`)

### 1. Start PostgreSQL
From the repository root:
```bat
docker compose up -d
```

### 2. Configure & Start Backend
Create `backend\.env`:
```env
DATABASE_URL=postgresql+psycopg://worksphere_user:worksphere_dev_password@localhost:5433/worksphere_db
FRONTEND_URL=http://localhost:3000
SECRET_KEY=replace-with-strong-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=5
REFRESH_TOKEN_EXPIRE_DAYS=7

# Optional — Google Calendar OAuth 2.0
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/integrations/google/callback

# Optional — GitHub Webhook Secret & SMTP
GITHUB_WEBHOOK_SECRET=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
```

From `backend\`, install dependencies, migrate the database, optionally bootstrap the initial Admin, and start FastAPI:
```bat
.venv\Scripts\pip.exe install -r requirements.txt
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\python.exe create_admin.py
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
*(Interactive OpenAPI docs are served at `http://localhost:8000/docs`.)*

### 3. Configure & Start Frontend
From `frontend\`:
```bat
pnpm install
pnpm dev
```
*(Application runs at `http://localhost:3000`.)*

---

## 10. Verification & Health Checks

Run from `backend\`:
```bat
.venv\Scripts\python.exe -c "from app.main import app; print('OpenAPI paths:', len(app.openapi()['paths']))"
.venv\Scripts\alembic.exe current
```

Run from `frontend\`:
```bat
pnpm exec tsc --noEmit
pnpm lint
pnpm test:e2e
```

*(Ensure Docker PostgreSQL and FastAPI on `:8000` are running before executing `pnpm test:e2e`; Playwright auto-starts Next.js on `:3000` if needed and runs all `11` Chromium end-to-end tests across auth, password toggle, RBAC, Teams directory, Tickets List/Kanban workflow, Sprint lifecycle, and workspace module smoke checks.)*
