# TaskFlow — Design System & UI Tokens

**Phiên bản:** v1.1
**Cập nhật lần cuối:** 2026-04-20

Tài liệu này định nghĩa các tiêu chuẩn thiết kế (Design Tokens), hệ thống màu sắc, typography, spacing và danh sách các UI components cốt lõi cho dự án TaskFlow. Hệ thống được xây dựng trên nền tảng **Tailwind CSS** và **shadcn/ui**.

---

## 1. Nguyên tắc thiết kế (Design Principles)

- **Tốc độ & Rõ ràng (Speed & Clarity):** Ưu tiên sự rõ ràng hơn là nhồi nhét tính năng. Thao tác cốt lõi (tạo task, đổi status) không vượt quá 3 clicks.
- **Cá tính thẩm mỹ (Distinctive Aesthetic):** Tránh thiết kế "generic". Giao diện cần có điểm nhấn mượt mà, sử dụng khoảng trắng (negative space) hợp lý và phân cấp thông tin rõ ràng.
- **Progressive Disclosure:** Ẩn các cài đặt nâng cao, chỉ hiển thị khi người dùng thực sự cần.
- **Consistency over creativity:** Ưu tiên nhất quán trong component hơn sáng tạo tùy hứng trên từng màn hình.

> **MVP Budget Note:** Các hiệu ứng visual nâng cao (grain overlay, gradient mesh, staggered reveal) là **optional** và chỉ implement sau khi core functionality hoàn chỉnh. Đây không phải blocking requirement cho MVP 8 tuần.

---

## 2. Typography

Không dùng font mặc định như Arial hay Roboto. Cặp font sau tạo sự chuyên nghiệp với nét đặc trưng SaaS:

| Font | Vai trò | Cài đặt |
|---|---|---|
| **Plus Jakarta Sans** | Display/Heading | `next/font/google` → `headings` |
| **DM Sans** | Body/UI | `next/font/google` → `body` |

**Font Size Tokens (Tailwind):**

| Token | Kích thước | Dùng cho |
|---|---|---|
| `text-xs` | 12px | Metadata, timestamp, activity log label |
| `text-sm` | 14px | Body phụ, thông tin task, placeholder |
| `text-base` | 16px | Body chính, input text |
| `text-lg` | 18px | Sub-heading, tên project |
| `text-xl` | 20px | Tiêu đề form, header panel |
| `text-2xl` | 24px | Tiêu đề trang |
| `text-3xl` | 30px | Dashboard metrics số lớn |

**Font Weight:**
- `font-normal` (400): Body text
- `font-medium` (500): Labels, input value
- `font-semibold` (600): Sub-headings, button text
- `font-bold` (700): Page title, metric numbers

---

## 3. Hệ thống màu sắc (Color Tokens)

Sử dụng CSS Variables trong `globals.css` để quản lý màu sắc.

### 3.1 Cấu hình trong `tailwind.config.ts`

```ts
theme: {
  extend: {
    colors: {
      primary: { DEFAULT: '#0F172A', foreground: '#FFFFFF' },
      accent:  { DEFAULT: '#4F46E5', hover: '#4338CA' },
      success: { DEFAULT: '#10B981', light: '#D1FAE5' },
      warning: { DEFAULT: '#F59E0B', light: '#FEF3C7' },
      danger:  { DEFAULT: '#EF4444', light: '#FEE2E2' },
      muted:   { DEFAULT: '#F1F5F9', foreground: '#64748B' },
    }
  }
}
```

### 3.2 Semantic Colors

| Token | Hex | Dùng cho |
|---|---|---|
| `--primary` | `#0F172A` (Slate 900) | Nền sidebar, button primary, text heading |
| `--primary-foreground` | `#FFFFFF` | Text trên nền primary |
| `--accent` | `#4F46E5` (Indigo 600) | Viền active, icon highlight, link |
| `--accent-hover` | `#4338CA` | Hover state của accent |
| `--success` | `#10B981` (Emerald 500) | Status DONE |
| `--warning` | `#F59E0B` (Amber 500) | Status IN_REVIEW |
| `--danger` | `#EF4444` (Red 500) | Overdue, lỗi, destructive action |
| `--muted` | `#F1F5F9` (Slate 100) | Background phụ, divider |
| `--muted-foreground` | `#64748B` | Text phụ, placeholder |

### 3.3 Status Badge Colors

| Status | Background | Text |
|---|---|---|
| TODO | `bg-slate-100` | `text-slate-600` |
| IN_PROGRESS | `bg-blue-100` | `text-blue-700` |
| IN_REVIEW | `bg-amber-100` | `text-amber-700` |
| DONE | `bg-emerald-100` | `text-emerald-700` |

### 3.4 Priority Badge Colors

| Priority | Class (Tailwind) |
|---|---|
| URGENT | `bg-rose-600 text-white` |
| HIGH | `bg-orange-500 text-white` |
| MEDIUM | `bg-sky-500 text-white` |
| LOW | `bg-slate-400 text-white` |

### 3.5 Role Badge Colors

| Role | Class (Tailwind) |
|---|---|
| ADMIN | `bg-violet-100 text-violet-700 font-bold` |
| MANAGER | `bg-indigo-100 text-indigo-700` |
| MEMBER | `bg-slate-100 text-slate-600` |

---

## 4. Spacing, Layout & Border Radius

### 4.1 Border Radius

| Token | Giá trị | Dùng cho |
|---|---|---|
| `radius-sm` | 4px | Checkbox, small badge |
| `radius-md` | 8px | Input, button, card |
| `radius-lg` | 12px | Modal, slide-over panel, dialog |
| `radius-xl` | 16px | Dropdown lớn |

### 4.2 Layout Constraints

```css
/* Mobile */
min-width: 375px;

/* Desktop main content */
max-width: 1440px;
padding: 0 32px; /* px-8 */

/* Sidebar */
width: 240px; /* fixed */

/* Main area */
calc(100vw - 240px); /* remaining after sidebar */
```

### 4.3 Spacing Scale

Dùng 4px base scale của Tailwind. Các giá trị hay dùng:

| Token | Giá trị |
|---|---|
| `p-2` | 8px — padding nhỏ (badge, tag) |
| `p-4` | 16px — padding chuẩn (card, input) |
| `p-6` | 24px — padding trang |
| `gap-3` | 12px — gap giữa items trong list |
| `gap-4` | 16px — gap giữa cards |
| `gap-6` | 24px — gap giữa sections |

---

## 5. UI Components (shadcn/ui)

Danh sách components **bắt buộc** install và customize. Chạy `npx shadcn@latest add <component>`.

### 5.1 Button

```tsx
// Variants:
<Button variant="default">Tạo Task</Button>        // primary action
<Button variant="outline">Hủy</Button>              // secondary
<Button variant="ghost">Xem thêm</Button>           // tertiary
<Button variant="destructive">Xóa</Button>          // danger
```

**Rules bắt buộc:**
- Luôn có `disabled` state khi đang loading
- Hiển thị `<Loader2 className="animate-spin" />` thay text khi API đang gọi (> 300ms)
- Nút submit form phải có `type="submit"`

### 5.2 Input & Textarea

```tsx
<Input placeholder="Tên task..." maxLength={200} />
<Textarea placeholder="Mô tả..." maxLength={5000} />
```

**Rules:**
- Focus ring: `ring-2 ring-accent`
- Error state: `border-danger` + error message bên dưới
- Textarea: hỗ trợ markdown khi render (dùng `react-markdown`)

### 5.3 Sheet (Slide-over Panel)

Dùng cho: Task Detail, Create Task Form.

```tsx
<Sheet open={open} onOpenChange={setOpen}>
  <SheetContent side="right" className="w-[480px] sm:max-w-[480px]">
    {/* Task detail content */}
  </SheetContent>
</Sheet>
```

**Rules:**
- Trượt từ right, overlay `bg-black/60 backdrop-blur-sm`
- Close được bằng Escape key hoặc click overlay

### 5.4 Toast (Sonner)

Dùng `sonner` (được shadcn/ui recommend).

```tsx
import { toast } from 'sonner';

toast.success('Task đã được tạo thành công!');
toast.error('Có lỗi xảy ra. Vui lòng thử lại.');
```

**Rules bắt buộc:**
- Vị trí: `bottom-right`
- Auto-dismiss: **đúng 4 giây** (`duration: 4000`)
- Chỉ có 2 variants: `success` và `error`
- Không stack quá 3 toast cùng lúc

### 5.5 Badge

```tsx
// Priority badge
<Badge className="bg-rose-600 text-white">URGENT</Badge>

// Status badge
<Badge className="bg-blue-100 text-blue-700">IN PROGRESS</Badge>

// Overdue badge
<Badge className="bg-red-500 text-white">Quá hạn</Badge>
```

### 5.6 Avatar

```tsx
<Avatar>
  <AvatarImage src={user.avatarUrl} />
  <AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
</Avatar>
```

**Rules:** Fallback là 2 chữ đầu của tên (tiếng Việt: lấy 2 ký tự đầu không phân biệt hoa thường).

### 5.7 DropdownMenu

Dùng cho: User settings, Kanban filter, Task action menu (3-dot menu).

```tsx
<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="ghost" size="sm"><MoreHorizontal /></Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end">
    <DropdownMenuItem>Chỉnh sửa</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem className="text-destructive">Xóa</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
```

### 5.8 Dialog (Confirm)

Dùng cho: Confirm xóa project, xóa member, archive.

```tsx
<AlertDialog>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Xác nhận xóa project?</AlertDialogTitle>
      <AlertDialogDescription>
        Hành động này không thể hoàn tác. Task trong project vẫn được giữ lại.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Hủy</AlertDialogCancel>
      <AlertDialogAction className="bg-destructive">Xóa</AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

### 5.9 Skeleton (Loading State)

Dùng `Skeleton` của shadcn/ui cho danh sách và Kanban board (thay Spinner tròn).

```tsx
// TaskCard skeleton
<div className="flex flex-col gap-2 p-4">
  <Skeleton className="h-4 w-3/4" />
  <Skeleton className="h-3 w-1/2" />
  <div className="flex gap-2 mt-2">
    <Skeleton className="h-5 w-16" />
    <Skeleton className="h-5 w-20" />
  </div>
</div>
```

**Rule:** Luôn render skeleton với số item phù hợp ngữ cảnh (3 items cho list, 4 columns cho Kanban).

---

## 6. Motion & Micro-interactions

> **Priority:** Core functionality trước. Chỉ thêm animation sau khi UI hoạt động đúng.

### 6.1 CSS Transitions (Bắt buộc)

```css
/* Áp dụng cho tất cả interactive elements */
.transition-standard {
  transition: all 150ms ease-in-out;
}

/* Button hover/active */
button:hover  { opacity: 0.85; }
button:active { transform: scale(0.97); }

/* Card hover */
.task-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.1);
  border-color: var(--accent);
}
```

### 6.2 Slide-over Panel Animation

```css
/* Sheet animation (shadcn/ui default — giữ nguyên) */
/* data-[state=open]: translate-x-0 */
/* data-[state=closed]: translate-x-full */
transition: transform 300ms cubic-bezier(0.32, 0.72, 0, 1);
```

### 6.3 Optimistic UI Rollback

Khi kéo thả task Kanban bị API reject:
1. Rollback task về cột cũ ngay lập tức
2. Hiển thị toast error: `"Không thể đổi trạng thái. Đã hoàn tác."`
3. Animation: task card "slides back" với `transition: transform 300ms`

### 6.4 Optional Enhancements (làm sau MVP)

- Staggered reveals khi trang load (delay 50–200ms)
- Grain overlay texture (opacity 0.03–0.05)
- Gradient mesh ở góc màn hình

---

## 7. Trạng thái đặc biệt (States)

### 7.1 Empty States

**Nguyên tắc bắt buộc:** Không bao giờ để trang trắng. Luôn có: Icon + Message + CTA Button.

| Màn hình | Icon | Message | CTA |
|---|---|---|---|
| My Tasks trống | `ClipboardList` | "Bạn chưa có task nào. Hãy liên hệ Manager để được assign công việc." | — |
| Projects trống | `FolderOpen` | "Chưa có project nào. Tạo project đầu tiên để bắt đầu." | "Tạo Project" |
| Members (chỉ có mình) | `UserPlus` | "Bạn đang là thành viên duy nhất. Mời đồng nghiệp vào workspace." | "Mời thành viên" |
| Kanban trống | `LayoutDashboard` | "Chưa có task nào. Tạo task đầu tiên cho team." | "Tạo Task" |
| Search không có kết quả | `Search` | "Không tìm thấy task nào với từ khóa này." | — |

### 7.2 Loading States

| Component | Loading Type |
|---|---|
| TaskList / KanbanBoard | `Skeleton` (3–4 items placeholder) |
| Reports chart | `Skeleton` hình chữ nhật full-width |
| Button đang submit | `<Loader2 className="animate-spin" />` thay text |
| Page đang fetch data | `Skeleton` toàn page layout |

### 7.3 Error States

```tsx
// Error Boundary fallback
function ErrorFallback({ error, retry }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16">
      <AlertTriangle className="w-12 h-12 text-warning" />
      <p className="text-muted-foreground">Có lỗi xảy ra khi tải dữ liệu.</p>
      <Button variant="outline" onClick={retry}>
        <RefreshCw className="w-4 h-4 mr-2" />
        Thử lại
      </Button>
    </div>
  );
}
```

**Áp dụng ErrorBoundary tại:** KanbanBoard, TaskList, ProjectList, MemberList, Reports, Notifications.

---

## 8. Spatial Composition (Bố cục)

### 8.1 Layout chính (Desktop ≥ 1024px)

```
┌─────────────────────────────────────────────────────┐
│  Header (64px): Logo | Nav | Search | Notif | Avatar│
├──────────┬──────────────────────────────────────────┤
│ Sidebar  │  Main Content Area                        │
│ (240px)  │  (max-w-1440px, px-8)                   │
│          │                                           │
│ My Tasks │  Page title                               │
│ Team     │  Page content                             │
│ Projects │                                           │
│ Reports  │                                           │
│ Settings │                                           │
└──────────┴──────────────────────────────────────────┘
```

### 8.2 Layout Mobile (375px–1023px)

- Sidebar thu gọn thành hamburger menu (Sheet từ left)
- Header: Logo + Hamburger + Notification bell

### 8.3 Kanban Board Layout

```
┌─ Column: TO DO ──┐ ┌─ Column: IN PROGRESS ─┐ ┌─ IN REVIEW ─┐ ┌─ DONE ─┐
│  TaskCard        │ │  TaskCard              │ │  TaskCard   │ │ Task.. │
│  TaskCard        │ │                        │ │             │ │        │
│  + Add task      │ │                        │ │             │ │        │
└──────────────────┘ └────────────────────────┘ └─────────────┘ └────────┘
```

- Mỗi cột: `min-w-[280px]` (horizontal scroll nếu cần)
- Task card: `width: 100%`, drag handle ở left

---

## 9. Navigation Structure (từ PRD)

```
/login                  → Login page
/register               → Register page
/onboarding             → Tạo workspace (sau register lần đầu)
/invite?token=xxx       → Accept invite (public)

/app/my-tasks           → My Tasks (Member default)
/app/team               → Team Kanban (Manager/Admin only)
/app/projects           → Danh sách project
/app/projects/:id       → Chi tiết project + task list
/app/reports            → Báo cáo (Manager/Admin only)
/app/settings           → Workspace settings (Admin only)
/app/settings/members   → Member management
```

**Route guards:**
- `/app/*`: Redirect về `/login` nếu chưa auth
- `/app/*`: Redirect về `/onboarding` nếu auth nhưng chưa có workspace
- `/app/team`: Hiển thị `"Không có quyền truy cập"` nếu role = MEMBER
- `/app/reports`: Hiển thị `"Không có quyền truy cập"` nếu role = MEMBER
- `/app/settings`: Hiển thị `"Không có quyền truy cập"` nếu role ≠ ADMIN

---

## 10. Wireframes & Giao diện mẫu (ASCII Mockups)

Mục này mô phỏng cấu trúc giao diện cho các đường dẫn (routes) cốt lõi của TaskFlow, dựa trên yêu cầu từ PRD (\`PRD.md\`).

### 10.1 My Tasks (`/app/my-tasks`)
Giao diện quản lý công việc cá nhân dành cho mọi thành viên.
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ ☰ TaskFlow   [Search task...]                🔔 (2)   [Avatar: Minh]    │
├──────────┬──────────────────────────────────────────────────────────────┤
│ 👤 My Tasks│ ❖ My Tasks                                                     │
│ 👥 Team    │ [Filter: All ▾] [Filter: Status ▾]                         │
│ 📁 Projects│                                                              │
│ 📊 Reports │ 🔴 Overdue                                                   │
│ ⚙️ Settings│ ▢ [URGENT] Fix auth bug (Due: Hôm qua)       Project A       │
│          │                                                              │
│          │ 📅 Today                                                     │
│          │ ▢ [HIGH] Viết API login (Due: Hôm nay)         Project A       │
│          │                                                              │
│          │ 🗓️ Upcoming                                                    │
│          │ ▢ [MEDIUM] Design DB schema (Due: 12/05)       Project B       │
└──────────┴──────────────────────────────────────────────────────────────┘
```

### 10.2 Team Kanban (`/app/team`)
Giao diện quản lý toàn bộ task của team dành cho Manager/Admin.
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ ☰ TaskFlow   [Search task...]                🔔 (0)   [Avatar: Minh]    │
├──────────┬──────────────────────────────────────────────────────────────┤
│ 👤 My Tasks│ ❖ Team Board   [Assignee ▾] [Project ▾] [Priority ▾]           │
│ 👥 Team    │                                                              │
│ 📁 Projects│ ┌─ TO DO (2) ───┐ ┌─ IN PROGRESS (1)┐ ┌─ IN REVIEW (1)┐    │
│ 📊 Reports │ │ [High] Task 1   │ │ [Med] Task 3    │ │ [Low] Task 4    │    │
│ ⚙️ Settings│ │ 👤 Tuan         │ │ 👤 Lan          │ │ 👤 Minh         │    │
│          │ ├───────────────┤ ├───────────────┤ ├───────────────┤    │
│          │ │ [Low] Task 2    │ │                 │ │                 │    │
│          │ │ 👤 (Unassigned) │ │                 │ │                 │    │
│          │ └───────────────┘ └───────────────┘ └───────────────┘    │
└──────────┴──────────────────────────────────────────────────────────────┘
```

### 10.3 Reports (`/app/reports`)
Trang báo cáo thống kê cho Manager.
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ ☰ TaskFlow   [Search task...]                🔔 (0)   [Avatar: Minh]    │
├──────────┬──────────────────────────────────────────────────────────────┤
│ 👤 My Tasks│ ❖ Team Reports                                                 │
│ 👥 Team    │                                                              │
│ 📁 Projects│ 📊 Tasks Completed (4 weeks)                                 │
│ 📊 Reports │   [ █ T1 ] [ ██ T2 ] [ ███ T3 ] [ █ T4 ]                     │
│ ⚙️ Settings│                                                              │
│          │ 📋 Member Performance                                          │
│          │ | Member | Assigned | Completed | Overdue | Completion % |   │
│          │ |--------|----------|-----------|---------|--------------|   │
│          │ | 👤 Tuan|       10 |         8 |       1 |          80% |   │
│          │ | 👤 Lan |        5 |         5 |       0 |         100% |   │
└──────────┴──────────────────────────────────────────────────────────────┘
```

### 10.4 Workspace Members (`/app/settings/members`)
Quản lý thành viên workspace dành cho Admin.
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ ☰ TaskFlow   [Search task...]                🔔 (0)   [Avatar: Minh]    │
├──────────┬──────────────────────────────────────────────────────────────┤
│ 👤 My Tasks│ ⚙️ Workspace Settings > Members                                │
│ 👥 Team    │                                                              │
│ 📁 Projects│ [✉️ Email address.......] [ Send Invite ]                      │
│ 📊 Reports │                                                              │
│ ⚙️ Settings│ | User             | Role      | Status   | Actions        |   │
│          │ |------------------|-----------|----------|----------------|   │
│          │ | 👤 admin@...     | [ ADMIN ▾]| Active   | [⋯]            |   │
│          │ | 👤 lan@...       | [MEMBER ▾]| Active   | [⋯]            |   │
│          │ | ✉️ tuan@...      | [MEMBER ▾]| Pending  | [Resend][Drop] |   │
└──────────┴──────────────────────────────────────────────────────────────┘
```

### 10.5 Task Detail Panel (Slide-over)
Bảng thông tin chi tiết của task (trượt từ phải sang). Xuất hiện khi bấm vào bất kỳ task nào (slide-over theo PRD 12.3).
```text
┌───────────────────────────────────────────────┬─────────────────────────┐
│                                               │ ✕ Close                 │
│                                               │                         │
│                                               │ [TO DO ▾]               │
│                                               │                         │
│                                               │ ❖ Tên công việc (Title) │
│               Lớp overlay mờ                  │                         │
│               (Backdrop blur)                 │ Project:  [Project A ▾] │
│                                               │ Assignee: [👤 Tuan ▾]   │
│                                               │ Priority: [🚨 High ▾]   │
│                                               │ Due date: [📅 15/05 ▾]  │
│                                               │                         │
│                                               │ 📝 Description          │
│                                               │ Nội dung chi tiết task  │
│                                               │ ...                     │
│                                               │                         │
│                                               │ 💬 Activity & Comments  │
│                                               │ [Nhập comment...] [Gửi] │
│                                               │ - 👤 Minh created task  │
│                                               │ - 👤 Tuan: ok a         │
└───────────────────────────────────────────────┴─────────────────────────┘
```