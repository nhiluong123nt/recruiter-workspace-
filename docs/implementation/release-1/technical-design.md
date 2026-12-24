# Technical Design & Feature Flows — Release 1 (MVP Core)

**Document Layer**: Implementation Layer  
**Release**: release-1  
**Version**: 1.1  
**Last Updated**: 2026-12-24  
**References**: [PRD](./prd.md) | [02-high-level-architecture.md](../../architecture/02-high-level-architecture.md) | [05-data-architecture.md](../../architecture/05-data-architecture.md)  

---

## 1. Bản đồ Màn hình & Điều hướng (Screen Map — Release 1)

Thanh điều hướng bên trái (Sidebar) gồm 6 khu vực làm việc rõ ràng:

```mermaid
flowchart LR
    Login["/login\nĐăng nhập chủ sở hữu"] --> Dash["/dashboard\nTổng quan & Nút tắt nhanh"]

    subgraph Sidebar ["Menu chính"]
        Dash
        JDs["/jds\nKho JD & Bộ lọc đa chiều"]
        CVs["/cvs\nKho CV theo Thư mục + Bảng + Xuất Excel"]
        Posts["/posts\nKho Bài đăng MXH + AI Tối ưu"]
        Replies["/replies\nKho Trả lời Ứng viên + AI Tối ưu"]
        Trash["/trash\nThùng rác & Khôi phục"]
    end

    JDs --> NewJD["/jds/new\nTạo JD mới"]
    JDs --> JDDetail["/jds/[id]\nChi tiết JD (3 Tab: JD | Bài đăng | CV)"]
```

---

## 2. Luồng Chốt Chức năng Chi tiết

### 2.1. Flow 1: Upload CV, AI Chấm điểm (Chống bịa) & Xếp Thư mục

```mermaid
sequenceDiagram
    actor HR as Recruiter
    participant UI as Kho CV (/cvs hoặc /jds/[id])
    participant API as POST /api/ai/evaluate-cv
    participant Store as Supabase Storage (cvs)
    participant DB as Supabase DB
    participant AI as Gemini API

    HR->>UI: Chọn JD, Thư mục (tùy chọn), Nguồn ứng viên (tùy chọn) & Upload CV (PDF/DOCX <= 5MB)
    UI->>API: FormData { file, jd_id, folder_id?, candidate_source? }
    API->>Store: Lưu file gốc vào {user_id}/{jd_id}/{timestamp}_{filename}
    API->>DB: Lấy thông tin JD
    API->>AI: Gửi JD + File CV + Prompt Rubric (Bắt buộc trả null nếu CV không có thông tin)

    AI-->>API: JSON { match_score, verdict, candidate_name?, birth_year?, age?, phone?, email?, living_location?, expected_salary?, experience_summary?, matched_criteria, missing_criteria, red_flags, summary, suggested_questions }

    Note over API: Nếu có birth_year và chưa có age -> tự tính age.<br/>Các mục không có trong CV giữ nguyên NULL.

    API->>DB: INSERT INTO cv_evaluations
    API-->>UI: Hiển thị Thẻ đánh giá + Mở sẵn form chỉnh sửa nhanh các ô trống nếu HR muốn điền tay
```

---

### 2.2. Flow 2: AI Tối ưu hóa Nội dung (Bài đăng & Tin nhắn Trả lời) — So sánh Trước / Sau

```mermaid
sequenceDiagram
    actor HR as Recruiter
    participant UI as Kho Bài đăng (/posts) hoặc Kho Trả lời (/replies)
    participant API as POST /api/ai/optimize-text
    participant AI as Gemini API
    participant DB as Supabase DB

    HR->>UI: Mở 1 bài đăng / mẫu trả lời → Chọn mục tiêu tối ưu (Ngắn gọn / Cuốn hơn / Chuẩn SEO / Khéo léo hơn / Tự nhập yêu cầu)
    UI->>API: POST /api/ai/optimize-text { type, original_text, platform?, instruction }
    API->>AI: Yêu cầu viết lại giữ đúng ý chính & áp dụng mục tiêu tối ưu
    AI-->>API: optimized_text
    API-->>UI: Hiển thị khung So sánh song song (Bản gốc vs Bản AI tối ưu)

    alt HR bấm "Áp dụng bản tối ưu"
        HR->>UI: Xác nhận Áp dụng
        UI->>DB: PATCH lưu content = optimized_text & previous_content = original_text
        UI-->>HR: Cập nhật thành công (có nút Hoàn tác nếu cần)
    else HR bấm "Giữ bản cũ"
        HR->>UI: Hủy bỏ → giữ nguyên bản gốc
    end
```

---

## 3. Danh sách API Routes Chuẩn (Release 1)

| Nhóm | Endpoint | Chức năng |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Keep-alive ping Supabase |
| **JD Hub** | `GET/POST /api/jds`, `GET/PATCH/DELETE /api/jds/[id]` | CRUD + Soft Delete JD |
| **Google Docs** | `POST /api/google-docs/import`, `POST /api/google-docs/export` | Nhập/Xuất Google Docs & fallback `.docx` |
| **CV Folders** | `GET/POST /api/cv-folders`, `PATCH/DELETE /api/cv-folders/[id]` | Quản lý cây thư mục CV riêng |
| **CV Manager** | `GET /api/cvs`, `PATCH/DELETE /api/cvs/[id]`, `GET /api/cvs/export` | Lọc theo thư mục/Đạt-Không đạt/%/thời gian, sửa tay các ô trống, xóa mềm, xuất CSV |
| **Social Posts** | `GET/POST /api/posts`, `PATCH/DELETE /api/posts/[id]` | Kho lưu trữ bài đăng (Copy / Sửa / Xóa mềm) |
| **Replies** | `GET/POST /api/replies`, `PATCH/DELETE /api/replies/[id]` | Kho mẫu trả lời ứng viên (Copy / Biến tự điền / Sửa / Xóa mềm) |
| **AI Engine** | `POST /api/ai/parse-jd`, `POST /api/ai/social-post`, `POST /api/ai/evaluate-cv`, `POST /api/ai/optimize-text` | Bóc tách JD, sinh bài MXH (có Blind JD Guard), chấm CV (chống bịa), tối ưu nội dung |
| **Trash** | `GET /api/trash`, `POST /api/trash/restore`, `DELETE /api/trash/purge` | Xem Thùng rác, khôi phục 1-click hoặc xóa vĩnh viễn |

---

## 4. Cấu trúc Thư mục Mã nguồn

```text
recruiter-workspace/
├── docs/                               ← Tài liệu 3 tầng (Single Source of Truth)
├── src/
│   ├── app/
│   │   ├── (auth)/login/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx              ← Sidebar 6 mục (Dashboard, JD, CV, Bài đăng, Trả lời, Thùng rác)
│   │   │   ├── dashboard/page.tsx      ← Tổng quan KPI & nút tắt nhanh
│   │   │   ├── jds/                    ← Kho JD, Tạo mới, Chi tiết 3 Tab
│   │   │   ├── cvs/page.tsx            ← Cây thư mục CV + Bảng quản lý + Form sửa nhanh + Xuất CSV
│   │   │   ├── posts/page.tsx          ← Kho Bài đăng + AI Tối ưu hóa (So sánh Trước/Sau)
│   │   │   ├── replies/page.tsx        ← Kho Trả lời ứng viên + Biến tự điền + AI Tối ưu hóa
│   │   │   └── trash/page.tsx          ← Thùng rác & Khôi phục
│   │   └── api/                        ← Toàn bộ Route Handlers bảo vệ bởi Single-Owner Auth
│   ├── components/                     ← UI, JD, CV, Posts, Replies, Trash
│   └── lib/                            ← supabase/, ai/ (gemini, prompts, blind-jd), google/, csv-export.ts
├── supabase/migrations/001_initial_schema.sql
└── .env.example
```
