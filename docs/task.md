# TaskFlow — Implementation Plan

**Phiên bản:** v1.2
**Cập nhật lần cuối:** 2026-04-20
**Nguồn truth:** `docs/PRD.md` v1.0

> **Mục đích:** Đây là implementation plan dạng milestone cho team thật (dev + PM + QA). Mỗi milestone có deliverables rõ ràng, FR/NFR mapping, acceptance gate và blocking assumptions.

**Quy tắc thực thi (Bắt buộc):**
- **Nguyên tắc tuần tự tuyệt đối:** Implement theo thứ tự milestone (M0 → M1 → ...). Chỉ khi Milestone hiện tại đã hoàn thành 100% và pass Acceptance Gate mới được chuyển sang bước tiếp theo. **Tuyệt đối không nhảy cóc.**
- **Nguyên tắc "Đúng rồi mới đi tiếp":** Mỗi tác vụ nhỏ trong milestone phải được kiểm tra (verify) kỹ lưỡng. Nếu có lỗi, phải fix xong mới làm việc khác.
- Không dùng mock data. Mỗi file cần: DB Query → API Route → UI Component → Error Handling.
- PRD > requirements.md > AGENTS.md khi có mâu thuẫn.

---

## 🤖 Hướng dẫn cho AI Coding Agent (System Prompt)

> **Role-play:** Bạn là một **Senior Fullstack Developer** dày dạn kinh nghiệm, có tư duy logic chặt chẽ và cực kỳ cẩn thận.
>
> **Nhiệm vụ:** Thực thi dự án TaskFlow dựa trên tệp `docs/task.md` này.
>
> **Cách làm việc:**
> 1. **Context First:** Luôn đọc và hiểu sâu `AGENTS.md`, `docs/PRD.md`, `docs/requirements.md` và `docs/design-system.md` trước khi viết code. Các file này là nguồn tri thức (context) bắt buộc.
> 2. **Sequential Only:** Làm việc tuần tự từng bước một theo Milestone. Không làm song song, không bỏ sót bước nào.
> 3. **Validation:** Mỗi khi xong một milestone, phải tự kiểm tra lại các "Acceptance Gate".
> 4. **Communication:** Giải thích ngắn gọn lý do tại sao làm như vậy dựa trên specs đã cho.

---

## Tóm tắt Milestone

| Milestone | Tuần | Deliverables chính | FR/NFR |
|---|---|---|---|
| **M0: Setup & Schema** | W1 | Repo, CI/CD, DB, Auth | FR-01, NFR-03, NFR-04, NFR-07 |
| **M1: Workspace & Task** | W2–W3 | Workspace, Members, Projects, Tasks CRUD | FR-02, FR-03, FR-04, FR-05 |
| **M2: Collaboration** | W4 | Comment, Activity Log, Notification, Email | FR-06, FR-09, FR-10 |
| **M3: Dashboards** | W5–W6 | My Tasks, Kanban Board, Reports | FR-07, FR-08, FR-11 |
| **M4: Polish & QA** | W7 | Search, Edge Cases, a11y, Performance | FR-12, NFR-01~08 |
| **M5: Deploy MVP** | W8 | Production deploy, demo, sign-off | Toàn bộ |

---

## M0: Setup & Core Database (W1)

**Owner:** Tech Lead  
**Blocking Assumption:** Neon DB đã được provisioned, Railway app đã tạo, Vercel project đã tạo, domain đã set.

### Deliverables

- [ ] Khởi tạo monorepo: `backend/` (Express + TypeScript) + `frontend/` (Next.js 16)
- [ ] Thiết lập `.gitignore` gốc và thư mục con, bảo đảm `.env` tuyệt đối không bao giờ được push lên Git (Security NFR-03)
- [ ] Cấu hình CI/CD: GitHub Actions (lint + typecheck + test on PR, deploy on merge to `main`)
- [ ] Cài đặt Prisma + kết nối Neon, tạo migration đầu tiên
- [ ] Implement Prisma Schema đầy đủ 10 models (xem `requirements.md` mục 3.2)
  - `users` (có `failed_login_attempts`, `account_locked_until`)
  - `workspaces`, `workspace_members`, `projects`, `tasks`, `comments`
  - `activity_logs` (append-only)
  - `notifications`, `invite_tokens`, `refresh_tokens`
- [ ] Soft delete: `deleted_at` trên `tasks` và `projects`
- [ ] Row-level isolation: `workspace_id` có mặt và index ở mọi bảng liên quan
- [ ] `.env.example` với đủ biến: `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, `FRONTEND_URL`, `PORT`

### FR/NFR Mapping

| Deliverable | FR/NFR |
|---|---|
| DB Schema users (security fields) | NFR-03 |
| Soft delete tasks/projects | NFR-07 |
| Row-level isolation indexes | NFR-03, NFR-04 |
| Refresh token model | NFR-03 (JWT rotation) |

### Acceptance Gate M0

- [ ] `npx prisma migrate dev` chạy không lỗi trên Neon
- [ ] `npx prisma studio` hiển thị đủ 10 bảng
- [ ] Backend `npm run dev` khởi động tại `localhost:5000` không crash
- [ ] Frontend `npm run dev` khởi động tại `localhost:3000` không crash
- [ ] CI pipeline pass (lint + typecheck)

---

## M1: Workspace, Members, Projects & Tasks (W2–W3)

**Blocking Assumption:** M0 acceptance gate đã pass.

### 1.1 Authentication (FR-01)

**Yêu cầu bắt buộc:**
- [ ] `POST /api/auth/register` → tạo user, set access_token + refresh_token vào httpOnly cookie, trả `needsOnboarding: true`
- [ ] `POST /api/auth/login` → xác thực, cấp tokens, trả workspace info
- [ ] `POST /api/auth/refresh` → rotate refresh token, cấp access token mới
- [ ] `POST /api/auth/logout` → revoke refresh token, xóa cookie
- [ ] bcrypt cost factor ≥ 12
- [ ] Account lock: sai 5 lần → lock 15 phút, trả `lockedUntil` timestamp
- [ ] Frontend: `/login`, `/register` dùng React Hook Form + Zod
- [ ] Frontend: `/onboarding` — form tạo workspace sau register

**Edge Cases (PRD 10.2):**
- [ ] Đăng ký email đã tồn tại → `409 "Email này đã được đăng ký."`
- [ ] Token hết hạn giữa session → auto refresh, nếu fail → redirect `/login`
- [ ] Đăng nhập sai 5 lần → countdown timer trên UI
- [ ] Logout tab A → tab B tự redirect login (BroadcastChannel)

**FR/NFR:** FR-01, NFR-03 (bcrypt, JWT), NFR-05 (loading state, 3-click)

### 1.2 Workspace & Members (FR-02, US-04)

**Yêu cầu bắt buộc:**
- [ ] `POST /api/workspaces` → tạo workspace, add creator là ADMIN
- [ ] `GET /api/workspaces/current` → workspace info + myRole
- [ ] `PATCH /api/workspaces/current` → sửa tên (Admin only)
- [ ] Member invite flow:
  - `POST /api/workspaces/:wid/members/invite` → tạo `invite_tokens`, gửi email Brevo (link `/invite?token=xxx`, hết hạn 48h)
  - `GET /api/invites/:token` → xem invite info
  - `POST /api/invites/:token/accept` → user authenticated join workspace
- [ ] `GET /api/workspaces/:wid/members` → danh sách members (có badge PENDING)
- [ ] `PATCH /api/workspaces/:wid/members/:userId/role` → đổi role (Admin only)
- [ ] `DELETE /api/workspaces/:wid/members/:userId` → xóa member (Admin only)
- [ ] Frontend: Settings > Members page, InviteMemberDialog

**Edge Cases:**
- [ ] Email đã là member → `409`
- [ ] Email đang có invite PENDING → `409`
- [ ] Link invite > 48h → show "Link mời đã hết hạn"
- [ ] Member tự xóa mình → blocked
- [ ] Admin nhận notification in-app khi invite được accept

**FR/NFR:** FR-02, US-04, NFR-03 (row isolation)

### 1.3 Projects (FR-03)

- [ ] `GET /api/projects` → danh sách, filter `workspace_id`
- [ ] `POST /api/projects` → tạo (Admin/Manager)
- [ ] `PATCH /api/projects/:id` → sửa name/desc/color
- [ ] `PATCH /api/projects/:id/archive` → archive/unarchive
- [ ] `DELETE /api/projects/:id` → soft delete
- [ ] Frontend: `/app/projects` — Grid card view, show taskStats (total/done)
- [ ] Empty state: "Chưa có project nào. Tạo project đầu tiên." + nút "Tạo Project"

**Edge Cases:**
- [ ] Archive project: task cũ vẫn edit được, không cho tạo task mới

**FR/NFR:** FR-03, NFR-05 (empty state), NFR-07 (soft delete)

### 1.4 Tasks CRUD & Status (FR-04, FR-05, US-01, US-02)

- [ ] `POST /api/tasks` → tạo task, auto log `CREATED`, trigger notification nếu có assignee
- [ ] `GET /api/tasks` → list với query params: `projectId`, `assigneeId`, `status`, `priority`, `search`
- [ ] `GET /api/tasks/my-tasks` → task của user, sort overdue lên đầu
- [ ] `GET /api/tasks/:id` → chi tiết task
- [ ] `PATCH /api/tasks/:id` → edit fields
- [ ] `PATCH /api/tasks/:id/status` → đổi status (Assignee/Manager/Admin), auto log `STATUS_CHANGED`
- [ ] `DELETE /api/tasks/:id` → soft delete (Manager/Admin)
- [ ] Frontend: "+ New Task" button mở Sheet slide-over
- [ ] Validation: title required+max 200, description max 5000, due date cho phép quá khứ
- [ ] Optimistic UI cho status change, rollback nếu API lỗi
- [ ] Disable status button + tooltip nếu không có quyền

**Edge Cases:**
- [ ] `<script>` trong title → sanitize, lưu plain text
- [ ] Due date quá khứ → badge "Overdue" ngay lập tức
- [ ] Assignee bị xóa → hiển thị `[Removed User]`, Manager nhận notification re-assign

**FR/NFR:** FR-04, FR-05, US-01, US-02, NFR-03 (sanitize), NFR-05 (optimistic UI, 3-click)

### Acceptance Gate M1

- [ ] Tạo task end-to-end: register → onboarding → tạo project → tạo task → assign → đổi status ✅
- [ ] Invite member: Admin invite → member nhận email → click link → join → thấy task được assign ✅
- [ ] Permission: Member không thể đổi status task không được assign cho mình ✅
- [ ] API auth: access token expired → auto refresh → retry request ✅
- [ ] Row isolation: user workspace A không thấy data workspace B ✅

---

## M2: Collaboration (W4)

**Blocking Assumption:** M1 acceptance gate đã pass. Task CRUD hoạt động đúng.

### 2.1 Activity Log (FR-10)

- [ ] `activity-logger.ts`: utility function `logActivity(taskId, userId, workspaceId, type, fields)` — append-only
- [ ] Auto trigger: Create task → `CREATED`, Edit task fields → `EDITED` (ghi old/new value), Status change → `STATUS_CHANGED`, Comment → `COMMENTED`, Assign → `ASSIGNED`
- [ ] `GET /api/tasks/:id/activities` → timeline, sort newest-first
- [ ] Frontend: Tab "Activity" trong Task Detail Slide-over, dạng timeline với icon + text + timestamp
- [ ] **Không có API xóa activity log** (NFR-07)

**FR/NFR:** FR-10, NFR-07

### 2.2 Comments (FR-06)

- [ ] `POST /api/tasks/:id/comments` → thêm comment, parse `@username` regex, trigger MENTIONED notification
- [ ] `GET /api/tasks/:id/comments` → danh sách, sort oldest-first
- [ ] Frontend: Comment section bên dưới Task Detail
- [ ] Highlight `@username` trong render (bold/accent color)
- [ ] Không trigger notification nếu comment chính mình

**FR/NFR:** FR-06, NFR-05

### 2.3 In-App Notifications (FR-09)

- [ ] Trigger notification khi:
  - Task được assign → ASSIGNED to assignee
  - Comment vào task → COMMENTED to task owner (không kể tự comment)
  - @mention trong comment → MENTIONED to mentioned user
  - Due date < 24h → DUE_SOON (cron job mỗi giờ check)
- [ ] `GET /api/notifications` → danh sách, có phân trang
- [ ] `GET /api/notifications/count` → unread count (polling mỗi 10s)
- [ ] `PATCH /api/notifications/:id/read` → mark 1 as read
- [ ] `PATCH /api/notifications/read-all` → mark all as read
- [ ] Frontend: Notification bell icon ở header, badge counter, dropdown list
- [ ] TanStack Query polling mỗi 10 giây cho `/count` endpoint

**FR/NFR:** FR-09, NFR-01 (polling thay WebSocket — PRD Risk R-06)

### 2.4 Email Service (Brevo)

- [ ] `brevo.ts`: Brevo SDK wrapper với hàm `sendInviteEmail(to, inviteLink, workspaceName)`
- [ ] Email template: HTML email với link invite rõ ràng
- [ ] BREVO_SENDER_EMAIL phải là email đã **verified** trong Brevo Dashboard
- [ ] Test email flow staging trước khi demo

**FR/NFR:** FR-02 (invite email), NFR-04 (R-04 SPF/DKIM)

### Acceptance Gate M2

- [ ] Comment có @mention → người được mention nhận notification in-app ✅
- [ ] Activity log ghi đủ: created, status changed, commented ✅
- [ ] Notification bell cập nhật badge sau 10s polling ✅
- [ ] Email invite gửi thành công (Brevo dashboard confirm) ✅
- [ ] Không thể xóa activity log qua API ✅

---

## M3: Dashboards (W5–W6)

**Blocking Assumption:** M2 acceptance gate đã pass.

### 3.1 My Tasks Dashboard (FR-07, US-03)

- [ ] Route `/app/my-tasks` — fetch `GET /api/tasks/my-tasks`
- [ ] Sort algorithm: Overdue tasks (due_date < today) lên đầu + badge đỏ → rồi sort by due_date ASC → task không có due_date xuống cuối
- [ ] Filter: All / To Do / In Progress
- [ ] Empty state: "Bạn chưa có task nào. Hãy liên hệ Manager để được assign công việc."
- [ ] Loading: Skeleton 5 items

**FR/NFR:** FR-07, US-03, NFR-05

### 3.2 Team Kanban Board (FR-08)

> **Lưu ý:** Chỉ Manager và Admin có quyền xem Kanban Board (theo PRD FR-08). Member bị redirect về My Tasks với thông báo.

- [ ] Route `/app/team` — Guard: redirect nếu role = MEMBER
- [ ] 4 cột: TODO / IN_PROGRESS / IN_REVIEW / DONE
- [ ] Drag-and-drop bằng `@dnd-kit/core`
- [ ] Keyboard navigation (Tab, Arrow keys, Space to drop — NFR-06)
- [ ] Fallback mobile: click dropdown để đổi status (không bắt buộc drag — PRD Risk R-03)
- [ ] Filter: Assignee, Project, Priority, Due date range
- [ ] Search: task title (debounce 300ms) — reuse API `GET /api/tasks?search=xxx`
- [ ] Optimistic UI khi drag + rollback nếu API lỗi

**FR/NFR:** FR-08, NFR-05, NFR-06

### 3.3 Reports (FR-11, US-05)

> **Lưu ý:** Chỉ Manager và Admin (theo PRD FR-11, US-05). Member bị redirect.

- [ ] Route `/app/reports` — Guard: redirect nếu role = MEMBER
- [ ] Bar chart: `GET /api/reports/weekly-completion` — 4 tuần gần nhất (dùng `recharts`)
- [ ] Table: `GET /api/reports/member-stats` — Member | Assigned | Completed | Overdue | Completion Rate
- [ ] Click vào member → lọc My Tasks của member đó (read-only Manager view)
- [ ] Loading: Skeleton chart + Skeleton table

**FR/NFR:** FR-11, US-05, NFR-05

### Acceptance Gate M3

- [ ] My Tasks: task overdue hiện top + badge đỏ, sort đúng ✅
- [ ] Kanban: kéo thả Task từ TODO → IN_PROGRESS → activity log ghi lại ✅
- [ ] Kanban: Member bị chặn truy cập, thấy thông báo rõ ràng ✅
- [ ] Reports: bar chart và table render đúng data ✅
- [ ] Filter Kanban: filter theo assignee hoạt động ✅

---

## M4: Polish & QA (W7)

**Blocking Assumption:** M3 acceptance gate đã pass.

### 4.1 Global Search (FR-12)

- [ ] `GET /api/search?q=xxx&limit=10` → tìm task theo title trong workspace
- [ ] Permission scope: Member chỉ thấy task liên quan đến mình, Manager/Admin thấy tất cả
- [ ] Frontend: Search input ở Header, debounce 300ms, kết quả dropdown tối đa 10 items
- [ ] Loading: Spinner trong dropdown
- [ ] Không tìm task đã soft delete

**FR/NFR:** FR-12, NFR-01 (p95 < 500ms)

### 4.2 Edge Cases (PRD Section 10)

- [ ] Network offline: banner cảnh báo top của trang
- [ ] API 500: Toast error "Có lỗi xảy ra. Thử lại?" + nút Retry
- [ ] Upload ảnh > 5MB trong description: báo lỗi trước khi upload
- [ ] 2 user edit title cùng lúc: last-write-wins, không conflict merge
- [ ] Trang load nhưng API trả lỗi quyền: "Không có quyền truy cập" (không trang trắng)

### 4.3 Error Boundaries

- [ ] Wrap KanbanBoard, TaskList, ProjectList, Reports, MemberList bằng `<ErrorBoundary>`
- [ ] Fallback: icon + message + nút "Thử lại"

### 4.4 Performance

- [ ] Lighthouse score: LCP < 2.5s trên 4G emulation
- [ ] API p95 response time: < 500ms đọc, < 1s ghi
- [ ] Database indexes verify: `workspace_id`, `assignee_id`, `status`, `project_id`

### 4.5 Accessibility (NFR-06)

- [ ] Tất cả form element có `<label>` rõ ràng
- [ ] Kanban board keyboard navigation (Tab + Arrow + Space)
- [ ] Color contrast WCAG 2.1 AA check (priority badge, status badge)

### 4.6 Browser Compatibility (NFR-08)

- [ ] Test trên Chrome ≥ 110, Firefox ≥ 110, Safari ≥ 16, Edge ≥ 110

### Acceptance Gate M4

- [ ] Lighthouse LCP < 2.5s ✅
- [ ] Tất cả edge cases trong PRD Section 10 đều có behavior đúng ✅
- [ ] Không có trang trắng ở bất kỳ empty/error state nào ✅
- [ ] WCAG 2.1 AA pass cho core components ✅
- [ ] All FR-01 đến FR-12 pass QA checklist ✅

---

## M5: Production Deploy (W8)

**Blocking Assumption:** M4 acceptance gate đã pass. Không còn Severity 1 hoặc 2 bug.

### Deploy Checklist

- [ ] Backend deploy lên Railway (production environment)
- [ ] Neon production database provisioned, migration đã run
- [ ] Frontend deploy lên Vercel
- [ ] Environment variables production đã cấu hình (secrets không commit)
- [ ] CORS: `FRONTEND_URL` đúng production domain
- [ ] Brevo: sender email verified, SPF/DKIM cấu hình đúng
- [ ] Sentry: error tracking bật ở production
- [ ] Database backup: Neon auto-backup bật (30 ngày retention — NFR-07)
- [ ] Uptime monitor: Railway health checks bật
- [ ] Test toàn bộ invite flow trên production

### Acceptance Gate M5

- [ ] Stakeholder sign-off: PM + Tech Lead + End User đại diện ✅
- [ ] Uptime > 99% trong 7 ngày staging (NFR-02) ✅
- [ ] Page load < 2s trên production (NFR-01) ✅
- [ ] Demo session với end user thành công ✅

---

## FR/NFR Coverage Matrix

| FR/NFR | Milestone | Status |
|---|---|---|
| FR-01 Authentication | M0, M1 | — |
| FR-02 Workspace & Members | M1 | — |
| FR-03 Project Management | M1 | — |
| FR-04 Task Create/Edit | M1 | — |
| FR-05 Task Status Change | M1 | — |
| FR-06 Comments | M2 | — |
| FR-07 My Tasks Dashboard | M3 | — |
| FR-08 Team Kanban (Manager only) | M3 | — |
| FR-09 In-App Notifications | M2 | — |
| FR-10 Activity Log | M2 | — |
| FR-11 Reports (Manager only) | M3 | — |
| FR-12 Global Search | M4 | — |
| NFR-01 Performance | M4, M5 | — |
| NFR-02 Availability | M5 | — |
| NFR-03 Security (JWT rotate, bcrypt, rate limit) | M0, M1 | — |
| NFR-04 Scalability (indexes, workspace isolation) | M0 | — |
| NFR-05 Usability (3-click, loading, empty state) | M1–M4 | — |
| NFR-06 Accessibility | M4 | — |
| NFR-07 Data Integrity (soft delete, append-only) | M0, M1 | — |
| NFR-08 Browser Support | M4 | — |

---

## Context cho Coding Agent

Nếu bạn là AI Coding Agent nhận task từ file này, đọc theo thứ tự:

1. `AGENTS.md` — Tech stack và coding conventions bắt buộc
2. `docs/PRD.md` — Nguồn truth duy nhất cho business requirements
3. `docs/requirements.md` — Auth contract, DB schema, API spec, permission matrix
4. `docs/design-system.md` — UI tokens, components, layout

