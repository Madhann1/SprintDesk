# SprintDesk — Team Task & Issue Management Platform

SprintDesk is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) team task, project, and bug management platform built with a clean modular JavaScript architecture, JWT authentication, role-based access control (RBAC), and live Recharts analytics.

---

## 1. Project Overview

SprintDesk provides software engineering teams with a centralized workspace to plan projects, assign and track deliverables across table and Kanban views, log and triage bugs, collaborate through task comments, and monitor delivery progress through real-time backend-aggregated dashboards.

---

## 2. Problem Statement

Growing engineering teams frequently struggle with fragmented task lists, untracked bug reports, unclear ownership across projects, and a lack of real-time visibility into overdue work or bottlenecks. SprintDesk solves this by unifying:
- Structured **Project Management** with timelines, managers, and member access control.
- Actionable **Task Tracking** with priorities, due dates, table filtering, and drag-and-drop Kanban workflows.
- Integrated **Bug Reporting** with severity triage, developer assignment, and lifecycle status tracking.
- **Auditability & Collaboration** via task comments, activity logs, and role-scoped analytics.

---

## 3. Features

- **Authentication & Security**: User registration, login, persistent JWT session verification (`/api/auth/me`), `bcryptjs` password hashing, `helmet` security headers, `cors` origin restriction, and auth rate limiting.
- **Role-Based Access Control (RBAC)**: Three system roles (`Admin`, `Project Manager`, `Developer`) enforced at both API middleware and React route/UI levels.
- **Dashboard Analytics**: Live KPI cards (Total Projects, Total Tasks, Completed Tasks, Pending Tasks, Overdue Tasks, Open Bugs), Recharts Task Status Distribution & Project Completion Progress bar charts, Upcoming Deadlines, Recent Tasks, and Recent Activity.
- **Project Management**: Full CRUD (`POST`, `GET`, `PUT`/`PATCH`, `DELETE`) with cascade cleanup of tasks, bugs, and comments, team member assignments, search, status filter, sorting, and pagination.
- **Task Management**: Full CRUD, priority (`Low`, `Medium`, `High`, `Critical`), status transitions (`Todo`, `In Progress`, `In Review`, `Done`), assignee auto-membership, table view with multi-filters & pagination, and HTML5 drag-and-drop Kanban board.
- **Task Comments & Activity History**: Threaded comments stored in MongoDB (`Comment`) plus automated `Activity` audit entries for task creation, assignment, status transitions, and comments.
- **Bug Tracker**: Bug reporting by project members, severity (`Low`, `Medium`, `High`, `Critical`), status workflow (`Open`, `Investigating`, `Resolved`, `Closed`), developer assignment, dedicated Bug Details view with activity history, search/filters, and Admin/PM deletion.
- **Team & Profile Management**: Admin/PM team directory with search/role/status filters, Admin role updates & account activation/deactivation, plus personal profile & password updates.

---

## 4. Technologies

### Backend
- **Runtime & Framework**: Node.js, Express.js (`^4.21.2`)
- **Database & ODM**: MongoDB, Mongoose (`^8.9.5`)
- **Authentication & Security**: `jsonwebtoken` (`^9.0.2`), `bcryptjs` (`^2.4.3`), `helmet` (`^8.0.0`), `cors` (`^2.8.5`), `express-rate-limit` (`^7.5.0`), `express-validator` (`^7.2.1`), `dotenv` (`^16.4.7`)
- **Testing & Dev**: `jest` (`^29.7.0`), `supertest` (`^7.0.0`), `nodemon` (`^3.1.9`)

### Frontend
- **UI & Build**: React (`^18.3.1`), Vite (`^5.4.21`), Tailwind CSS (`^3.4.17`)
- **Routing, HTTP & State**: React Router DOM (`^6.28.1`), Axios (`^1.7.9`), React Context API (`AuthContext`, `ToastContext`)
- **Icons & Charts**: `lucide-react` (`^0.469.0`), `recharts` (`^2.15.0`)
- **Testing**: Vitest (`^2.1.8`), `@testing-library/react` (`^16.1.0`), `@testing-library/user-event` (`^14.5.2`), `jsdom` (`^25.0.1`)

---

## 5. Application Architecture

```text
+-------------------------------------------------------------------+
|                     React + Vite Frontend                         |
|  Pages -> Context (Auth/Toast) -> Axios (Bearer JWT Interceptor)  |
+---------------------------------+---------------------------------+
                                  | HTTP/JSON (/api/*)
                                  v
+-------------------------------------------------------------------+
|                    Express.js REST API Server                     |
|  Helmet & CORS -> Routes -> Auth/Role/Validation Middleware ->    |
|  Controllers -> Activity Service -> Mongoose Models               |
+---------------------------------+---------------------------------+
                                  | Mongoose ODM
                                  v
+-------------------------------------------------------------------+
|                     MongoDB (sprintdesk)                          |
|     users | projects | tasks | bugs | comments | activities       |
+-------------------------------------------------------------------+
```

---

## 6. Folder Structure

```text
SprintDesk/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── seed/
│   │   └── seedData.js
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── bugController.js
│   │   │   ├── commentController.js
│   │   │   ├── dashboardController.js
│   │   │   ├── projectController.js
│   │   │   ├── taskController.js
│   │   │   └── userController.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   ├── errorMiddleware.js
│   │   │   ├── roleMiddleware.js
│   │   │   └── validateMiddleware.js
│   │   ├── models/
│   │   │   ├── Activity.js
│   │   │   ├── Bug.js
│   │   │   ├── Comment.js
│   │   │   ├── Project.js
│   │   │   ├── Task.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── bugRoutes.js
│   │   │   ├── commentRoutes.js
│   │   │   ├── dashboardRoutes.js
│   │   │   ├── projectRoutes.js
│   │   │   ├── taskRoutes.js
│   │   │   └── userRoutes.js
│   │   ├── services/
│   │   │   └── activityService.js
│   │   └── utils/
│   │       ├── accessControl.js
│   │       └── apiResponse.js
│   └── tests/
│       ├── auth.test.js
│       ├── modules.test.js
│       └── workflow.test.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── api/
        │   ├── authApi.js
        │   ├── axiosInstance.js
        │   ├── bugApi.js
        │   ├── dashboardApi.js
        │   ├── projectApi.js
        │   ├── taskApi.js
        │   └── userApi.js
        ├── components/
        │   ├── common/ (Avatar, Badge, Card, ConfirmDialog, DataTable, EmptyState, FormFields, Loader, Modal, Pagination)
        │   ├── layout/ (DashboardLayout, Sidebar, Topbar)
        │   └── tasks/ (TaskModal)
        ├── context/ (AuthContext, ToastContext)
        ├── pages/ (BugDetailsPage, BugTrackerPage, DashboardPage, KanbanBoardPage, LoginPage, ProfilePage, ProjectDetailsPage, ProjectsPage, RegisterPage, TaskDetailsPage, TasksPage, TeamMembersPage)
        ├── routes/ (ProtectedRoute)
        ├── tests/ (setup.js, authAndDashboard.test.jsx, pages.test.jsx)
        └── utils/ (constants, formatDate)
```

---

## 7. MongoDB Database Design

| Collection / Model | Key Fields | Relationships |
|---|---|---|
| `User` | `name`, `email` (unique), `password` (bcrypt, `select: false`), `role` (`Admin`, `Project Manager`, `Developer`), `isActive`, `jobTitle` | Referenced by `Project`, `Task`, `Bug`, `Comment`, `Activity` |
| `Project` | `name`, `description`, `manager`, `members[]`, `startDate`, `dueDate`, `status` (`Planning`, `Active`, `Completed`, `On Hold`), `createdBy` | `manager` & `members[]` → `User`; 1:N → `Task`, `Bug` |
| `Task` | `title`, `description`, `project`, `assignedTo`, `createdBy`, `updatedBy`, `priority` (`Low`, `Medium`, `High`, `Critical`), `status` (`Todo`, `In Progress`, `In Review`, `Done`), `dueDate` | `project` → `Project`; `assignedTo`/`createdBy`/`updatedBy` → `User`; 1:N → `Comment`, `Activity` |
| `Bug` | `title`, `description`, `project`, `reportedBy`, `assignedTo`, `severity` (`Low`, `Medium`, `High`, `Critical`), `status` (`Open`, `Investigating`, `Resolved`, `Closed`) | `project` → `Project`; `reportedBy`/`assignedTo` → `User` |
| `Comment` | `task`, `author`, `content` | `task` → `Task`; `author` → `User` |
| `Activity` | `user`, `action`, `entityType`, `entityId`, `project`, `task`, `description`, `metadata` | `user` → `User`; `project` → `Project`; `task` → `Task` |

---

## 8. API Documentation

Base URL: `http://localhost:5000/api` (protected endpoints require `Authorization: Bearer <token>`).

### Health & Authentication
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server & environment health check |
| `POST` | `/api/auth/register` | Public | Register a new `Developer` account and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Fetch logged-in user profile |
| `PATCH` | `/api/auth/me` | Authenticated | Update name, job title, or password |

### Users & Dashboard
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/users` | Admin, Project Manager | Search/filter/paginate users |
| `GET` | `/api/users/:id` | Admin | Fetch user by ID |
| `PATCH` | `/api/users/:id` | Admin | Update user role, name, or job title |
| `PATCH` | `/api/users/:id/status` | Admin | Activate or deactivate user account |
| `GET` | `/api/dashboard/stats` | Authenticated | Aggregated KPIs, status distribution, project progress, recent tasks, deadlines |
| `GET` | `/api/dashboard/activity` | Authenticated | Recent workspace activity feed |

### Projects, Tasks, Comments & Bugs
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/projects` | Authenticated | List accessible projects (search, status, sort, pagination) |
| `POST` | `/api/projects` | Admin, Project Manager | Create project |
| `GET` | `/api/projects/:id` | Project Member / Manager / Admin | Get project details, tasks, and bugs |
| `PUT` / `PATCH` | `/api/projects/:id` | Project Manager (owner) / Admin | Update project details, dates, status, or members |
| `DELETE` | `/api/projects/:id` | Project Manager (owner) / Admin | Delete project and cascade tasks, bugs, and comments |
| `GET` | `/api/tasks` | Authenticated | List accessible tasks (search, project, status, priority, `myTasks`, pagination) |
| `POST` | `/api/tasks` | Project Manager (owner) / Admin | Create task (auto-adds assignee to project members) |
| `GET` | `/api/tasks/:id` | Assignee / Project Member / Admin | Get task details, comments, and activity history |
| `PUT` | `/api/tasks/:id` | Project Manager (owner) / Admin | Update task details, assignee, priority, or status |
| `PATCH` | `/api/tasks/:id/status` | Assignee / Project Member / Admin | Update task workflow status |
| `DELETE` | `/api/tasks/:id` | Project Manager (owner) / Admin | Delete task and its comments |
| `GET` / `POST` | `/api/tasks/:id/comments` | Assignee / Project Member / Admin | List or add comments on a task |
| `GET` | `/api/bugs` | Authenticated | List accessible bugs (search, project, severity, status, pagination) |
| `POST` | `/api/bugs` | Project Member / Manager / Admin | Report a bug |
| `GET` | `/api/bugs/:id` | Reporter / Assignee / Member / Admin | Get bug details and bug activity history |
| `PUT` | `/api/bugs/:id` | Reporter / Managing PM / Admin | Update bug details, severity, status, or assignment (Admin/PM) |
| `PATCH` | `/api/bugs/:id/status` | Reporter / Assignee / Managing PM / Admin | Update bug status |
| `DELETE` | `/api/bugs/:id` | Managing PM / Admin | Delete bug report |

---

## 9. Installation Instructions

### Prerequisites
- **Node.js** v18+ (verified on v22.12.0) and **npm**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

### Install Dependencies
```bash
cd SprintDesk/backend
npm install

cd ../frontend
npm install
```

---

## 10. Environment Configuration

Create `SprintDesk/backend/.env` from `SprintDesk/backend/.env.example`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/sprintdesk
JWT_SECRET=replace_with_secure_secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

Create `SprintDesk/frontend/.env` from `SprintDesk/frontend/.env.example`:
```env
VITE_API_URL=http://localhost:5000/api
```

> **Security check**: `.gitignore` excludes `.env`, `.env.*`, `node_modules/`, `dist/`, `build/`, and `logs/` while keeping `.env.example` templates tracked.

---

## 11. How to Run the Application

1. **Ensure MongoDB is running** on `127.0.0.1:27017` (or set `MONGO_URI` in `backend/.env`).
2. *(Optional)* **Seed sample data** (Admin, Project Manager, Developers, sample projects, tasks, bugs, comments, activities):
   ```bash
   cd SprintDesk/backend
   npm run seed
   ```
   Seeded demo accounts (`Password@123`):
   - **Admin**: `admin@sprintdesk.dev`
   - **Project Manager**: `pm@sprintdesk.dev`
   - **Developer**: `dev1@sprintdesk.dev` / `dev2@sprintdesk.dev`
3. **Start the Backend API** (`http://localhost:5000`):
   ```bash
   cd SprintDesk/backend
   npm run dev
   ```
4. **Start the Frontend** (`http://localhost:5173`):
   ```bash
   cd SprintDesk/frontend
   npm run dev
   ```

---

## 12. Testing Instructions and Actual Results

### Backend Integration Tests (Jest + Supertest + Live MongoDB)
```bash
cd SprintDesk/backend
npm test
```
**Actual observed result**:
- `PASS tests/auth.test.js`
- `PASS tests/workflow.test.js`
- `PASS tests/modules.test.js`
- **Test Suites**: `3 passed, 3 total` | **Tests**: `13 passed, 13 total`

### Frontend Component Tests (Vitest + React Testing Library, mocked API modules)
```bash
cd SprintDesk/frontend
npm test
```
**Actual observed result**:
- `PASS src/tests/authAndDashboard.test.jsx` (`6 tests`)
- `PASS src/tests/pages.test.jsx` (`5 tests`)
- **Test Files**: `2 passed, 2 total` | **Tests**: `11 passed, 11 total`

### Frontend Production Build
```bash
cd SprintDesk/frontend
npm run build
```
**Actual observed result**:
- `✓ 2276 modules transformed`
- `✓ built in 25.91s` (`dist/` generated cleanly)

---

## 13. Screenshots

Place captured UI screenshots inside `docs/screenshots/` using these filenames:

- `docs/screenshots/login.png` — Login page
- `docs/screenshots/dashboard.png` — Dashboard analytics & charts
- `docs/screenshots/projects.png` — Projects overview
- `docs/screenshots/tasks.png` — Task management table
- `docs/screenshots/kanban.png` — Drag-and-drop Kanban board
- `docs/screenshots/bug-tracker.png` — Bug tracker view

*(Note: Automated browser screenshot capture could not run because Chrome remote debugging was not active in the environment; capture and save these screenshots into `docs/screenshots/` before pushing to GitHub.)*

---

## 14. Known Limitations

- Updates are fetched on page load and user actions rather than pushed in real time over WebSockets.
- Frontend Vitest tests mock API modules (`authApi`, `projectApi`, `taskApi`, `bugApi`, `dashboardApi`, `userApi`), while end-to-end persistence is verified in the backend Jest integration suite against MongoDB.
- Automated end-to-end Chrome browser execution was not run in this environment due to Chrome DevTools remote debugging being disabled.
- Kanban drag-and-drop uses native HTML5 drag events (optimized for desktop browsers), paired with an accessible status dropdown fallback on every card for touch/keyboard users.

---

## 15. Future Improvements

- Real-time collaboration updates via Socket.io when tasks or bugs move across columns.
- Dedicated Sprint/Cycle model with burndown and velocity trend charts.
- File/image attachments on bug reports and task comments.
- Email/in-app notifications for task assignments and `@mentions`.
- Automated Playwright E2E test suite in CI.

---

## 16. Code0 AI-Assisted Development Experience

Use this template to document your own Code0-assisted workflow (replace placeholders with your actual prompts, iterations, and verification notes):

### Activity 1: [Architecture & Schema Design]
- **Prompt / Goal**: `[Describe what you asked Code0 to plan or design]`
- **What Code0 Generated**: `[Summarize the generated architecture/models]`
- **Manual Review & Adjustments**: `[Explain what you refined, validated, or corrected]`

### Activity 2: [Backend API & RBAC Implementation]
- **Prompt / Goal**: `[Describe the backend routes, middleware, or auth task]`
- **What Code0 Generated**: `[Summarize controllers, validation, or RBAC middleware]`
- **Manual Review & Adjustments**: `[Note edge cases or security checks you verified]`

### Activity 3: [Frontend UI & State Integration]
- **Prompt / Goal**: `[Describe the React pages, components, or API wiring task]`
- **What Code0 Generated**: `[Summarize pages, components, and Recharts/Axios integration]`
- **Manual Review & Adjustments**: `[Note styling, responsiveness, or UX fixes you applied]`

### Activity 4: [Testing, Debugging & Documentation]
- **Prompt / Goal**: `[Describe debugging, test execution, or documentation review]`
- **What Code0 Generated**: `[Summarize test cases, bug fixes, and README structure]`
- **Manual Review & Adjustments**: `[Document how you verified tests and reviewed final outputs]`
