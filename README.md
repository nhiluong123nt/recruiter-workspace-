# AI Recruiter Workspace

Công cụ quản lý tuyển dụng cá nhân tích hợp AI (vận hành miễn phí qua GitHub + Vercel + Supabase + Google Docs + Gemini Free Tier).

## Cấu trúc Tài liệu 3 Tầng (Single Source of Truth)

> Đọc các file dưới đây ở đầu mỗi phiên làm việc để nắm đầy đủ ngữ cảnh dự án mà không tốn token giải thích lại:

- **Tầng Business (Mục tiêu & Lộ trình):**
  - [BRD — Bài toán, KPIs & Quy tắc nghiệp vụ](./docs/business/brd.md)
  - [Roadmap — Lộ trình Release 1 / 2 / 3](./docs/business/roadmap.md)
- **Tầng Architecture (Kiến trúc & CSDL bất biến):**
  - [01 — System Context & Use Case Boundary](./docs/architecture/01-system-context.md)
  - [02 — High-Level System Architecture & Trade-Offs](./docs/architecture/02-high-level-architecture.md)
  - [05 — Data Architecture & PostgreSQL ERD](./docs/architecture/05-data-architecture.md)
- **Tầng Implementation (Đặc tả & Luồng kỹ thuật theo Release):**
  - [Release 1 PRD — MVP Core (Kho JD + AI Viết bài + AI Chấm CV)](./docs/implementation/release-1/prd.md)
  - [Release 1 Technical Design — Bản đồ màn hình, Luồng Sequence & Cấu trúc thư mục](./docs/implementation/release-1/technical-design.md)
  - [Release 2 (v2) PRD — Multi-Workspace (Công ty vs CTV) & Live Google Sheet Sync](./docs/implementation/release-2/prd.md)
