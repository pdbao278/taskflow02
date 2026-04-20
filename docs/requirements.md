# Tài liệu Đặc tả Kỹ thuật (Technical Requirements) — TaskFlow

**Dự án:** TaskFlow MVP
**Phiên bản:** v1.2
**Cập nhật lần cuối:** 2026-04-20
**Mục đích:** Đặc tả chi tiết Kiến trúc, Database, API và Cấu trúc thư mục để đảm bảo tính nhất quán trong quá trình phát triển.

> **Deviation Notice:** Tài liệu này đặt tả kỹ thuật dựa trên PRD v1.0. Mọi điểm khác biệt so với PRD phải được ghi nhãn `[Deviation from PRD]` kèm justification.

---

## 1. Kiến trúc Tổng thể (System Architecture)

Dự án áp dụng kiến trúc **Monorepo** với 2 package riêng biệt: `backend/` (Express API) và `frontend/` (Next.js UI), giao tiếp qua REST API.

### 1.1 Tech Stack

| Lớp | Công nghệ | Ghi chú |
|---|---|---|
| **Frontend Framework** | Next.js 16 (App Router) + TypeScript | Server Components by default |
| **UI Components** | shadcn/ui + Tailwind CSS | |
| **Client State** | Zustand | Sidebar, modal open/close |
| **Server State** | TanStack Query | Caching, polling, optimistic updates |
| **Form & Validation** | React Hook Form + Zod | Client-side only |
| **Drag & Drop** | @dnd-kit/core | Kanban Board |
| **Backend Runtime** | Node.js + Express | |
| **ORM** | Prisma | |
| **Database** | Neon (Serverless PostgreSQL ≥ 14) | |
| **Authentication** | JWT + bcrypt (cost factor ≥ 12) | httpOnly cookie transport |
| **Email Service** | Brevo | `[Deviation from PRD]` PRD đề xuất Resend; chuyển sang Brevo vì free tier 300 emails/ngày phù hợp hơn với budget $0–$20/tháng và có SMTP fallback. |

### 1.2 Core Architecture Patterns

- **Server Components by Default:** Fetch data trên server, chỉ dùng `'use client'` với Form, Kanban, Modal.
- **Optimistic UI:** Áp dụng cho status change (kéo thả Kanban). Rollback nếu API lỗi.
- **Row-Level Isolation:** Mọi query phải filter qua `workspace_id` của user đang đăng nhập.
- **Slide-over Panel:** Chi tiết task mở từ phải, không navigate sang trang mới.
- **Toast auto-dismiss:** 4 giây.

---

## 2. Cấu trúc Thư mục (Codebase Structure)

```
taskflow02/
├── backend/                    # Express API Server (Deploy: Railway)
│   ├── prisma/
│   │   └── schema.prisma      # Database Schema
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.routes.ts           # /api/auth/*
│   │   │   ├── workspace.routes.ts      # /api/workspaces/*
│   │   │   ├── member.routes.ts         # /api/workspaces/:wid/members/*
│   │   │   ├── project.routes.ts        # /api/projects/*
│   │   │   ├── task.routes.ts           # /api/tasks/*
│   │   │   ├── comment.routes.ts        # /api/tasks/:id/comments
│   │   │   ├── activity.routes.ts       # /api/tasks/:id/activities
│   │   │   ├── notification.routes.ts   # /api/notifications/*
│   │   │   ├── report.routes.ts         # /api/reports/*
│   │   │   └── search.routes.ts         # /api/search
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts       # JWT verify từ cookie, attach user + workspaceId
│   │   │   ├── role.middleware.ts       # requireRole(ADMIN | MANAGER | MEMBER)
│   │   │   ├── rate-limit.middleware.ts # 100 req/phút per IP
│   │   │   └── error.middleware.ts      # Global error → không lộ stack trace
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── task.service.ts
│   │   │   ├── project.service.ts
│   │   │   ├── notification.service.ts
│   │   │   └── activity-logger.ts       # Append-only
│   │   ├── lib/
│   │   │   ├── prisma.ts               # Prisma Client singleton
│   │   │   ├── sanitize.ts             # XSS/HTML sanitization (DOMPurify server-side)
│   │   │   └── brevo.ts                # Brevo SDK email client
│   │   ├── types/
│   │   │   └── index.ts                # ApiResponse<T>, Express augmented types
│   │   └── app.ts                      # Express setup (CORS, JSON parser, routes)
│   ├── tests/
│   ├── .env.example
│   ├── tsconfig.json
│   └── package.json
│
├── frontend/                   # Next.js 16 App Router (Deploy: Vercel)
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   │   ├── login/page.tsx
│   │   │   │   ├── register/page.tsx
│   │   │   │   └── layout.tsx
│   │   │   ├── (dashboard)/
│   │   │   │   ├── my-tasks/page.tsx    # FR-07
│   │   │   │   ├── team/page.tsx        # FR-08 — Manager only
│   │   │   │   ├── projects/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── [id]/page.tsx
│   │   │   │   ├── reports/page.tsx     # FR-11 — Manager/Admin only
│   │   │   │   ├── settings/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── members/page.tsx
│   │   │   │   └── layout.tsx
│   │   │   ├── invite/page.tsx          # Accept invite (public)
│   │   │   ├── onboarding/page.tsx      # Tạo workspace sau register
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx                 # Redirect
│   │   ├── components/ui/
│   │   ├── features/
│   │   │   ├── tasks/
│   │   │   │   ├── components/          # TaskCard, TaskSlideOver, KanbanBoard
│   │   │   │   ├── hooks/               # useTasks, useUpdateTaskStatus
│   │   │   │   ├── services/            # API fetcher functions
│   │   │   │   ├── types/
│   │   │   │   └── schemas/             # Zod schemas
│   │   │   ├── auth/
│   │   │   ├── projects/
│   │   │   ├── workspace/
│   │   │   ├── notifications/
│   │   │   ├── reports/
│   │   │   └── search/
│   │   ├── lib/
│   │   │   ├── api-client.ts            # fetch wrapper → NEXT_PUBLIC_API_URL
│   │   │   └── utils.ts
│   │   ├── store/                       # Zustand stores
│   │   └── types/
│   ├── .env.example
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── package.json
│
├── AGENTS.md
└── docs/
    ├── PRD.md
    ├── requirements.md       # File này
    ├── design-system.md
    └── task.md
```

### 2.1 Giao tiếp Frontend ↔ Backend

- Frontend gọi API qua `NEXT_PUBLIC_API_URL` (dev: `http://localhost:5000/api`).
- Backend CORS chỉ cho phép `FRONTEND_URL` (dev: `http://localhost:3000`).
- Authentication: JWT access token + refresh token, cả hai set vào **httpOnly cookie** (SameSite=Lax, Secure ở production).
- Mọi request phải gửi kèm `credentials: 'include'`.

---

## 3. Đặc tả Database (Prisma Schema)

Sử dụng Prisma + Neon (Serverless PostgreSQL). Có 10 models bắt buộc.

### 3.1 Naming Conventions & Rules

- Tên bảng: số nhiều, snake_case (`users`, `workspace_members`).
- Mọi FK phải có `@@index`.
- `tasks` và `projects`: soft delete qua `deleted_at`.
- `activity_logs`: append-only — không có DELETE endpoint.
- Mọi bảng liên quan đến workspace phải có `workspace_id` để đảm bảo row-level isolation.

### 3.2 Prisma Models (Đầy đủ)

```prisma
// schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")  // Neon serverless connection
}

enum Role {
  ADMIN
  MANAGER
  MEMBER
}

enum TaskStatus {
  TODO
  IN_PROGRESS
  IN_REVIEW
  DONE
}

enum Priority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

enum ActivityType {
  CREATED
  STATUS_CHANGED
  ASSIGNED
  EDITED
  COMMENTED
  PRIORITY_CHANGED
  DUE_DATE_CHANGED
}

enum NotificationType {
  ASSIGNED
  MENTIONED
  DUE_SOON
  COMMENTED
}

enum InviteStatus {
  PENDING
  ACCEPTED
  EXPIRED
}

model User {
  id                   String    @id @default(uuid())
  email                String    @unique
  name                 String
  password_hash        String
  failed_login_attempts Int      @default(0)
  account_locked_until DateTime?
  created_at           DateTime  @default(now())
  updated_at           DateTime  @updatedAt

  workspaces_created   Workspace[]
  memberships          WorkspaceMember[]
  tasks_assigned       Task[]           @relation("TaskAssignee")
  tasks_created        Task[]           @relation("TaskCreator")
  comments             Comment[]
  activity_logs        ActivityLog[]
  notifications        Notification[]
  refresh_tokens       RefreshToken[]

  @@map("users")
}

model Workspace {
  id         String   @id @default(uuid())
  name       String
  created_by String
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  creator    User              @relation(fields: [created_by], references: [id])
  members    WorkspaceMember[]
  projects   Project[]
  tasks      Task[]
  comments   Comment[]
  activity_logs ActivityLog[]
  notifications Notification[]
  invite_tokens InviteToken[]

  @@map("workspaces")
}

model WorkspaceMember {
  workspace_id String
  user_id      String
  role         Role     @default(MEMBER)
  joined_at    DateTime @default(now())

  workspace    Workspace @relation(fields: [workspace_id], references: [id], onDelete: Cascade)
  user         User      @relation(fields: [user_id], references: [id], onDelete: Cascade)

  @@id([workspace_id, user_id])
  @@index([workspace_id])
  @@index([user_id])
  @@map("workspace_members")
}

model Project {
  id           String    @id @default(uuid())
  workspace_id String
  name         String
  description  String?
  color        String    @default("#4F46E5")
  archived_at  DateTime?
  deleted_at   DateTime?
  created_at   DateTime  @default(now())
  updated_at   DateTime  @updatedAt

  workspace    Workspace @relation(fields: [workspace_id], references: [id], onDelete: Cascade)
  tasks        Task[]

  @@index([workspace_id])
  @@map("projects")
}

model Task {
  id           String     @id @default(uuid())
  workspace_id String
  project_id   String
  title        String     @db.VarChar(200)
  description  String?    @db.Text
  status       TaskStatus @default(TODO)
  priority     Priority   @default(MEDIUM)
  assignee_id  String?
  due_date     DateTime?
  created_by   String
  created_at   DateTime   @default(now())
  updated_at   DateTime   @updatedAt
  deleted_at   DateTime?

  workspace    Workspace   @relation(fields: [workspace_id], references: [id], onDelete: Cascade)
  project      Project     @relation(fields: [project_id], references: [id], onDelete: Restrict)
  assignee     User?       @relation("TaskAssignee", fields: [assignee_id], references: [id], onDelete: SetNull)
  creator      User        @relation("TaskCreator", fields: [created_by], references: [id])
  comments     Comment[]
  activity_logs ActivityLog[]
  notifications Notification[]

  @@index([workspace_id])
  @@index([project_id])
  @@index([assignee_id])
  @@index([status])
  @@map("tasks")
}

model Comment {
  id           String   @id @default(uuid())
  workspace_id String
  task_id      String
  user_id      String
  content      String   @db.Text
  created_at   DateTime @default(now())
  updated_at   DateTime @updatedAt

  workspace    Workspace @relation(fields: [workspace_id], references: [id], onDelete: Cascade)
  task         Task      @relation(fields: [task_id], references: [id], onDelete: Cascade)
  user         User      @relation(fields: [user_id], references: [id])

  @@index([task_id])
  @@index([workspace_id])
  @@map("comments")
}

model ActivityLog {
  id            String       @id @default(uuid())
  workspace_id  String
  task_id       String
  user_id       String
  action_type   ActivityType
  field_changed String?
  old_value     String?
  new_value     String?
  created_at    DateTime     @default(now())

  workspace     Workspace @relation(fields: [workspace_id], references: [id], onDelete: Cascade)
  task          Task      @relation(fields: [task_id], references: [id], onDelete: Cascade)
  user          User      @relation(fields: [user_id], references: [id])

  @@index([task_id])
  @@index([workspace_id])
  @@map("activity_logs")
}

model Notification {
  id           String           @id @default(uuid())
  workspace_id String
  user_id      String
  type         NotificationType
  reference_id String           // task_id liên quan
  message      String           // Text hiển thị trong dropdown
  read_at      DateTime?
  created_at   DateTime         @default(now())

  workspace    Workspace @relation(fields: [workspace_id], references: [id], onDelete: Cascade)
  user         User      @relation(fields: [user_id], references: [id], onDelete: Cascade)
  task         Task      @relation(fields: [reference_id], references: [id], onDelete: Cascade)

  @@index([user_id, read_at])
  @@index([workspace_id])
  @@map("notifications")
}

model InviteToken {
  id           String      @id @default(uuid())
  workspace_id String
  email        String
  role         Role        @default(MEMBER)
  token        String      @unique
  status       InviteStatus @default(PENDING)
  expires_at   DateTime
  accepted_at  DateTime?
  invited_by   String
  created_at   DateTime    @default(now())

  workspace    Workspace @relation(fields: [workspace_id], references: [id], onDelete: Cascade)

  @@index([token])
  @@index([workspace_id])
  @@map("invite_tokens")
}

model RefreshToken {
  id         String   @id @default(uuid())
  user_id    String
  token_hash String   @unique    // Lưu hash của token, không lưu plain text
  expires_at DateTime
  revoked_at DateTime?
  created_at DateTime @default(now())

  user       User @relation(fields: [user_id], references: [id], onDelete: Cascade)

  @@index([user_id])
  @@map("refresh_tokens")
}
```

---

## 4. Auth Contract Chi tiết (CRIT-01, CRIT-03)

### 4.1 Cơ chế xác thực

| Thành phần | Giá trị |
|---|---|
| **Access Token** | JWT, ký bằng `JWT_ACCESS_SECRET`, TTL 15 phút |
| **Refresh Token** | Opaque UUID v4, lưu hash SHA-256 vào DB (`refresh_tokens`), TTL 7 ngày |
| **Transport** | Cả 2 token set vào `httpOnly cookie` (SameSite=Lax, Secure=production) |
| **Cookie access_token** | `httpOnly`, `Secure`, `SameSite=Lax`, `Max-Age=900` (15 phút) |
| **Cookie refresh_token** | `httpOnly`, `Secure`, `SameSite=Lax`, `Max-Age=604800` (7 ngày), `Path=/api/auth/refresh` |

> **Lý do TTL ngắn cho access token:** Access token 15 phút + refresh rotation bảo vệ tốt hơn trường hợp token bị lấy. PRD ghi "session kéo dài 7 ngày" — requirement này được đáp ứng bởi refresh token 7 ngày.

### 4.2 Luồng refresh token

```
1. Client gọi API → nhận 401 Unauthorized
2. api-client.ts tự động gọi POST /api/auth/refresh (kèm refresh_token cookie)
3. Backend:
   a. Đọc refresh_token từ cookie
   b. Hash token → tra DB → kiểm tra revoked_at và expires_at
   c. Nếu hợp lệ: tạo access_token mới + refresh_token mới (rotation)
   d. Set cả 2 cookie mới, revoke token cũ (cập nhật revoked_at)
4. Client retry request gốc với access_token mới
5. Nếu refresh cũng lỗi → redirect /login
```

### 4.3 Logout

```
POST /api/auth/logout
→ Revoke refresh_token hiện tại trong DB (set revoked_at = now())
→ Xóa cả 2 cookie (set Max-Age=0)
→ FE: xóa cache TanStack Query, redirect /login
```

### 4.4 Multi-tab logout

- Khi logout ở 1 tab → các tab khác phát hiện bằng `storage event` (BroadcastChannel API)
- FE lắng nghe event `auth:logout` → redirect về login tự động

---

## 5. Luồng Onboarding (CRIT-02)

### Quyết định: Register → Onboarding Screen

`[Deviation from PRD]` PRD không chỉ định rõ flow. Quyết định: **User đăng ký xong được redirect đến `/onboarding` để tạo workspace**, thay vì tự động tạo workspace trong register. Lý do: UX rõ hơn, tên workspace do user tự đặt.

### 5.1 Luồng chi tiết

```
1. POST /api/auth/register { email, name, password }
   → Tạo User, set cookies (access/refresh)
   → Trả về { needsOnboarding: true }

2. FE redirect → /onboarding

3. POST /api/workspaces { name: "My Team" }
   → Tạo Workspace
   → Tạo WorkspaceMember { role: ADMIN }
   → Trả về workspace object

4. FE redirect → /app/my-tasks
```

### 5.2 Guard logic

- Nếu user đã có workspace → skip `/onboarding`, redirect thẳng về `/app/my-tasks`
- Nếu user chưa có workspace mà cố truy cập `/app/*` → redirect về `/onboarding`

---

## 6. Phân quyền (Permission Matrix) (CRIT-04)

> **Sửa lỗi tài liệu cũ:** Tài liệu trước tự ý mở quyền xem Team Kanban cho Member. Theo PRD FR-08 rõ ràng: "Manager xem tất cả task của team trên Kanban board". Matrix dưới đây tuân thủ PRD.

| Tính năng | Admin | Manager | Member |
|---|:---:|:---:|:---:|
| Tạo/xóa workspace | ✅ | ❌ | ❌ |
| Mời/xóa member | ✅ | ❌ | ❌ |
| Đổi role member | ✅ | ❌ | ❌ |
| Tạo/archive project | ✅ | ✅ | ❌ |
| Xem tất cả task (Team Kanban) | ✅ | ✅ | ❌ |
| Tạo task | ✅ | ✅ | ✅ |
| Xem My Tasks | ✅ | ✅ | ✅ |
| Đổi status task (của mình) | ✅ | ✅ | ✅ (chỉ task được assign) |
| Đổi status task (bất kỳ) | ✅ | ✅ | ❌ |
| Comment | ✅ | ✅ | ✅ |
| Xem activity log | ✅ | ✅ | ✅ (chỉ task mình liên quan) |
| Xem Reports | ✅ | ✅ | ❌ |
| Soft delete task | ✅ | ✅ | ❌ |
| Restore task (30 ngày) | ✅ | ✅ | ❌ |

---

## 7. Đặc tả API Đầy đủ (API Specifications)

### 7.1 Chuẩn Response

```typescript
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string; // Message hiển thị cho user
}
```

**HTTP Status codes:**
- `200` OK, `201` Created, `204` No Content
- `400` Bad Request (validation fail), `401` Unauthorized, `403` Forbidden
- `404` Not Found, `409` Conflict, `422` Unprocessable Entity, `500` Server Error

### 7.2 Authentication (`/api/auth/*`)

---

#### `POST /api/auth/register`

**Request:**
```json
{ "email": "bao@example.com", "name": "Bảo Phan", "password": "Str0ng!Pass" }
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "user": { "id": "uuid", "email": "bao@example.com", "name": "Bảo Phan" },
    "needsOnboarding": true
  }
}
```

**Set-Cookie:** `access_token` (15m), `refresh_token` (7d, Path=/api/auth/refresh)

**Errors:** `409` email đã tồn tại → `"Email này đã được đăng ký."`

---

#### `POST /api/auth/login`

**Request:**
```json
{ "email": "bao@example.com", "password": "Str0ng!Pass" }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "user": { "id": "uuid", "email": "bao@example.com", "name": "Bảo Phan" },
    "workspace": { "id": "uuid", "name": "My Team", "role": "ADMIN" }
  }
}
```

**Errors:**
- `401` sai password (còn lần thử)
- `423` bị lock: `{ "error": "Tài khoản tạm khóa.", "lockedUntil": "ISO8601" }`

---

#### `POST /api/auth/refresh`

_Cookie: `refresh_token` (httpOnly)_

**Response 200:** Tạo token mới, set cookie mới.
```json
{ "success": true, "data": { "user": { ... } } }
```

**Errors:** `401` token hết hạn hoặc đã bị revoke → FE redirect /login

---

#### `POST /api/auth/logout`

**Response 200:**
```json
{ "success": true }
```
→ Revoke refresh token, xóa cookies.

---

### 7.3 Workspaces (`/api/workspaces/*`)

| Method | Endpoint | Role | Mô tả |
|---|---|---|---|
| POST | `/api/workspaces` | Authenticated | Tạo workspace (onboarding) |
| GET | `/api/workspaces/current` | Member+ | Thông tin workspace hiện tại |
| PATCH | `/api/workspaces/current` | Admin | Cập nhật tên workspace |
| DELETE | `/api/workspaces/:id` | Admin | Xóa workspace |

> `[CRIT-FIX]` Đã chuẩn hóa: `PATCH /api/workspaces/current` thay cho `/api/workspaces/update`.

**GET /api/workspaces/current → Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "My Team",
    "memberCount": 5,
    "myRole": "ADMIN"
  }
}
```

---

### 7.4 Members (`/api/workspaces/:workspaceId/members/*`)

> `[CRIT-FIX]` Đã đổi sang nested resource `/api/workspaces/:workspaceId/members` để resource-oriented rõ hơn.

| Method | Endpoint | Role | Mô tả |
|---|---|---|---|
| GET | `/api/workspaces/:wid/members` | Member+ | Danh sách thành viên |
| POST | `/api/workspaces/:wid/members/invite` | Admin | Gửi lời mời |
| PATCH | `/api/workspaces/:wid/members/:userId/role` | Admin | Đổi role |
| DELETE | `/api/workspaces/:wid/members/:userId` | Admin | Xóa thành viên |
| GET | `/api/invites/:token` | Public | Xem thông tin invite |
| POST | `/api/invites/:token/accept` | Authenticated | Chấp nhận lời mời |

**POST `.../invite` Request:**
```json
{ "email": "linh@example.com", "role": "MEMBER" }
```

**POST `.../invite` Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "linh@example.com",
    "status": "PENDING",
    "expires_at": "2026-04-22T10:00:00Z"
  }
}
```

**Errors (invite):**
- `409` Email đã là member
- `409` Email đang có invite PENDING chưa hết hạn

---

### 7.5 Projects (`/api/projects/*`)

| Method | Endpoint | Role | Mô tả |
|---|---|---|---|
| GET | `/api/projects` | Member+ | Danh sách project (filter workspace) |
| POST | `/api/projects` | Admin/Manager | Tạo project |
| GET | `/api/projects/:id` | Member+ | Chi tiết project |
| PATCH | `/api/projects/:id` | Admin/Manager | Sửa name/desc/color |
| PATCH | `/api/projects/:id/archive` | Admin/Manager | Archive/unarchive |
| DELETE | `/api/projects/:id` | Admin/Manager | Soft delete |

**POST /api/projects Request:**
```json
{
  "name": "Website Redesign",
  "description": "Thiết kế lại toàn bộ website",
  "color": "#4F46E5"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Website Redesign",
    "color": "#4F46E5",
    "archived_at": null,
    "taskStats": { "total": 0, "done": 0 }
  }
}
```

---

### 7.6 Tasks (`/api/tasks/*`)

| Method | Endpoint | Role | Mô tả |
|---|---|---|---|
| POST | `/api/tasks` | Member+ | Tạo task (auto log CREATED) |
| GET | `/api/tasks` | Member+ | List/Kanban. Query: `projectId`, `assigneeId`, `status`, `priority`, `search` |
| GET | `/api/tasks/my-tasks` | Member+ | Task của user, sort overdue trước |
| GET | `/api/tasks/:id` | Member+ | Chi tiết task |
| PATCH | `/api/tasks/:id` | Member+ | Sửa title/desc/priority/due_date/assignee |
| PATCH | `/api/tasks/:id/status` | Assignee/Manager/Admin | Đổi status (auto log STATUS_CHANGED) |
| DELETE | `/api/tasks/:id` | Manager/Admin | Soft delete |

**POST /api/tasks Request:**
```json
{
  "projectId": "uuid",
  "title": "Thiết kế màn hình login",
  "description": "## Yêu cầu\n- Responsive\n- Dark mode",
  "priority": "HIGH",
  "assigneeId": "uuid",
  "dueDate": "2026-05-01T00:00:00Z"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "title": "Thiết kế màn hình login",
    "status": "TODO",
    "priority": "HIGH",
    "assignee": { "id": "uuid", "name": "Linh Trần", "email": "linh@example.com" },
    "project": { "id": "uuid", "name": "Website Redesign", "color": "#4F46E5" },
    "dueDate": "2026-05-01T00:00:00Z",
    "createdAt": "2026-04-20T10:00:00Z"
  }
}
```

**PATCH /api/tasks/:id/status Request:**
```json
{ "status": "IN_PROGRESS" }
```

**Response 200:**
```json
{
  "success": true,
  "data": { "id": "uuid", "status": "IN_PROGRESS", "updatedAt": "..." }
}
```

**Errors:**
- `403` Không phải assignee hoặc Manager → `"Chỉ assignee hoặc Manager mới có thể đổi trạng thái."`

---

### 7.7 Comments & Activity (`/api/tasks/:id/*`)

| Method | Endpoint | Role | Mô tả |
|---|---|---|---|
| GET | `/api/tasks/:id/comments` | Member+ | Danh sách comments |
| POST | `/api/tasks/:id/comments` | Member+ | Thêm comment (parse @mention) |
| GET | `/api/tasks/:id/activities` | Member+ | Timeline hoạt động |

**POST `.../comments` Request:**
```json
{ "content": "Bạn @linh xem lại phần này nhé!" }
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "content": "Bạn @linh xem lại phần này nhé!",
    "mentions": ["linh"],
    "user": { "id": "uuid", "name": "Bảo Phan" },
    "createdAt": "2026-04-20T10:05:00Z"
  }
}
```

**GET `.../activities` Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "actionType": "STATUS_CHANGED",
      "fieldChanged": "status",
      "oldValue": "TODO",
      "newValue": "IN_PROGRESS",
      "user": { "id": "uuid", "name": "Linh Trần" },
      "createdAt": "2026-04-20T09:30:00Z"
    },
    {
      "id": "uuid",
      "actionType": "CREATED",
      "user": { "id": "uuid", "name": "Bảo Phan" },
      "createdAt": "2026-04-20T09:00:00Z"
    }
  ]
}
```

---

### 7.8 Notifications (`/api/notifications/*`) (CRIT-06)

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/notifications` | Lấy thông báo chưa đọc, có phân trang |
| GET | `/api/notifications/count` | Lấy số lượng chưa đọc (polling) |
| PATCH | `/api/notifications/:id/read` | Mark 1 notification as read |
| PATCH | `/api/notifications/read-all` | Mark tất cả as read |

**GET /api/notifications Response 200:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "type": "ASSIGNED",
        "message": "Bảo Phan đã assign task \"Thiết kế màn hình login\" cho bạn.",
        "referenceId": "task-uuid",
        "readAt": null,
        "createdAt": "2026-04-20T09:00:00Z"
      }
    ],
    "unreadCount": 3,
    "total": 10,
    "page": 1,
    "pageSize": 20
  }
}
```

**GET /api/notifications/count Response 200:**
```json
{ "success": true, "data": { "unreadCount": 3 } }
```

**Polling strategy:** FE dùng TanStack Query polling mỗi **10 giây** (theo PRD R-06).

**Notification message templates:**

| Type | Message |
|---|---|
| ASSIGNED | `"{actor} đã assign task "{taskTitle}" cho bạn."` |
| COMMENTED | `"{actor} đã comment vào task "{taskTitle}" của bạn."` |
| MENTIONED | `"{actor} đã nhắc đến bạn trong task "{taskTitle}".` |
| DUE_SOON | `"Task "{taskTitle}" sẽ đến hạn trong 24 giờ."` |

---

### 7.9 Reports (`/api/reports/*`) (CRIT-06)

> Chỉ Manager/Admin mới có quyền truy cập.

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/reports/weekly-completion` | Bar chart 4 tuần |
| GET | `/api/reports/member-stats` | Bảng stats theo member |

**GET /api/reports/weekly-completion Response 200:**
```json
{
  "success": true,
  "data": {
    "weeks": [
      { "label": "14/04–20/04", "startDate": "2026-04-14", "endDate": "2026-04-20", "completed": 12 },
      { "label": "07/04–13/04", "startDate": "2026-04-07", "endDate": "2026-04-13", "completed": 8 },
      { "label": "31/03–06/04", "startDate": "2026-03-31", "endDate": "2026-04-06", "completed": 15 },
      { "label": "24/03–30/03", "startDate": "2026-03-24", "endDate": "2026-03-30", "completed": 6 }
    ]
  }
}
```

**GET /api/reports/member-stats Response 200:**
```json
{
  "success": true,
  "data": {
    "members": [
      {
        "userId": "uuid",
        "name": "Linh Trần",
        "assigned": 10,
        "completed": 8,
        "overdue": 1,
        "completionRate": 80.0
      }
    ]
  }
}
```

---

### 7.10 Search (`/api/search`) (CRIT-06)

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/search?q={query}&limit=10` | Tìm task theo title |

**Quy tắc:**
- Chỉ tìm trong workspace của user hiện tại (row-level isolation)
- Permission: Member chỉ thấy task của mình + task của project mình thuộc; Manager/Admin thấy tất cả
- Debounce 300ms ở FE (theo PRD FR-12)
- Tối đa 10 kết quả
- Không tìm task đã soft delete (`deleted_at IS NOT NULL`)

**GET /api/search?q=login Response 200:**
```json
{
  "success": true,
  "data": {
    "tasks": [
      {
        "id": "uuid",
        "title": "Thiết kế màn hình login",
        "status": "IN_PROGRESS",
        "priority": "HIGH",
        "project": { "id": "uuid", "name": "Website Redesign", "color": "#4F46E5" },
        "assignee": { "id": "uuid", "name": "Linh Trần" }
      }
    ],
    "total": 1
  }
}
```

---

## 8. Cấu hình Biến môi trường

> **[CẢNH BÁO BẢO MẬT]** Cấu hình nhạy cảm tuyệt đối không được commit lên GitHub. Bắt buộc phải có file `.gitignore` chứa dòng `.env`, `.env.*` tại thư mục gốc và cả 2 thư mục `backend/`, `frontend/`. Chỉ được phép commit file `.env.example`.

### 8.1 Backend `.env.example`

```dotenv
# === DATABASE (Neon Serverless PostgreSQL) ===
DATABASE_URL="postgresql://user:pass@ep-xxx.neon.tech/taskflow?sslmode=require"
DIRECT_URL="postgresql://user:pass@ep-xxx.neon.tech/taskflow?sslmode=require"

# === AUTH ===
JWT_ACCESS_SECRET="your-access-secret-min-32-chars"       # Access token signing key
JWT_REFRESH_SECRET="your-refresh-secret-min-32-chars"     # Refresh token signing key
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# === EMAIL (Brevo) ===
BREVO_API_KEY="xkeysib-..."
BREVO_SENDER_NAME="TaskFlow"
BREVO_SENDER_EMAIL="noreply@yourdomain.com"   # PHẢI là email đã xác thực (verified) trong Brevo Dashboard. Nếu chưa verify → lỗi SENDER_NOT_VERIFIED.

# === SERVER ===
PORT=5000
FRONTEND_URL="http://localhost:3000"          # CORS origin
NODE_ENV="development"
```

### 8.2 Frontend `.env.example`

```dotenv
NEXT_PUBLIC_API_URL="http://localhost:5000/api"
```

---

## 9. Security & Error Handling

### 9.1 Danh sách ràng buộc bắt buộc

| Requirement | Chi tiết |
|---|---|
| JWT phải lưu trong httpOnly cookie | Không dùng localStorage |
| bcrypt cost factor | ≥ 12 |
| Rate limiting | 100 req/phút per IP (express-rate-limit) |
| Input sanitization | DOMPurify (server-side) trước khi lưu DB |
| Row-level isolation | Mọi query phải có `WHERE workspace_id = $1` |
| HTTPS | Bắt buộc ở production (TLS 1.2+) |
| Không lộ stack trace | 500 errors chỉ trả `"Đã có lỗi xảy ra từ máy chủ"` |
| Sentry | Log lỗi 500 + context (user, endpoint) |

### 9.2 Error Boundary (Frontend)

```tsx
// Áp dụng tại: KanbanBoard, TaskList, ProjectList, Reports
<ErrorBoundary fallback={<RetryFallback message="Có lỗi xảy ra" />}>
  <Component />
</ErrorBoundary>
```

### 9.3 API call interceptor (Frontend)

```typescript
// api-client.ts
async function fetchWithRefresh(url, options) {
  let res = await fetch(url, { ...options, credentials: 'include' });
  if (res.status === 401) {
    const refreshed = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
    if (refreshed.ok) {
      res = await fetch(url, { ...options, credentials: 'include' }); // retry
    } else {
      window.location.href = '/login'; // refresh also failed
    }
  }
  return res;
}
```

---

## 10. UI/UX Constraints (bắt buộc từ PRD)

| Constraint | Chi tiết |
|---|---|
| Loading state | Hiển thị khi API call > 300ms (Skeleton hoặc Spinner) |
| Toast auto-dismiss | 4 giây |
| Empty state | Luôn có icon + message + CTA button |
| Thao tác cốt lõi | Tạo task, đổi status ≤ 3 click |
| Slide-over panel | Task detail mở từ phải (không navigate) |
| Optimistic UI | Đổi status cập nhật ngay, rollback nếu API lỗi |
| Offline banner | Phát hiện offline → banner top → "Bạn đang offline." |
| Multi-tab logout | BroadcastChannel lắng nghe `auth:logout` event |

---

## 11. Edge Cases Bắt buộc Implement (PRD Section 10)

| Case | Requirement |
|---|---|
| Assignee bị xóa khỏi workspace | Task giữ nguyên. Assignee hiển thị `[Removed User]`. Manager phải re-assign. |
| Project archived có task open | Không cho tạo task mới. Task cũ vẫn update được. |
| 2 user cùng edit title | Last-write-wins. Activity log ghi từng lần save. |
| Due date quá khứ | Cho phép tạo. Task ngay lập tức có badge "Overdue". |
| `<script>` trong title | Sanitize, lưu plain text. Không render HTML. |
| Member tự xóa mình | Blocked. Chỉ Admin xóa được member. |
| Đăng nhập sai 5 lần | Lock 15 phút. Hiển thị countdown. |
| Token hết hạn giữa session | Intercept 401, auto refresh. Nếu refresh fail → redirect login. |
| Mở 2 tab, logout 1 | Tab còn lại tự redirect về login (BroadcastChannel). |
| Mất kết nối internet | Banner cảnh báo offline. Không crash app. |
| API 500 | Toast error "Có lỗi xảy ra. Thử lại?" kèm nút Retry. |
| File ảnh > 5MB | Báo lỗi trước khi upload. |