# Technical Design & Feature Flows — Release 1 (MVP Core)

**Document Layer**: Implementation Layer  
**Release**: release-1  
**Version**: 1.0  
**Last Updated**: 2026-12-24  
**References**: [PRD](./prd.md) | [02-high-level-architecture.md](../../architecture/02-high-level-architecture.md) | [05-data-architecture.md](../../architecture/05-data-architecture.md)  

---

## 1. Bản đồ Màn hình & Điều hướng (Screen Map — Release 1)

Giao diện tối giản, tập trung thao tác nhanh trên 1 thanh điều hướng bên trái (Sidebar):

```mermaid
flowchart LR
    Login["/login\nĐăng nhập chủ sở hữu"] --> JDs["/jds\nKho JD & Bộ lọc đa chiều"]
    JDs --> NewJD["/jds/new\nTạo JD mới (Editor / AI Parse / Google Docs)"]
    JDs --> Detail["/jds/[id]\nKhông gian làm việc của 1 JD"]

    subgraph Workspace ["3 Tab bên trong /jds/[id]"]
        Tab1["Tab 1: Chi tiết & Soạn thảo JD\n(Editor kiểu Google Docs + Đồng bộ Docs)"]
        Tab2["Tab 2: Viết bài Đa nền tảng\n(Threads / Facebook / LinkedIn)"]
        Tab3["Tab 3: Đánh giá CV\n(Upload PDF/DOCX + Bảng điểm + Lịch sử)"]
    end

    Detail --> Tab1
    Detail --> Tab2
    Detail --> Tab3
```

---

## 2. Luồng Chốt Chức năng Chi tiết (Sequence Diagrams)

### 2.1. Flow 1: Tạo JD, AI Bóc tách & Đồng bộ Google Docs

```mermaid
sequenceDiagram
    actor HR as Recruiter
    participant UI as Next.js UI (/jds/new)
    participant API as Server API (/api/jds & /api/ai)
    participant AI as Gemini API
    participant DB as Supabase DB
    participant GDoc as Google Docs API

    alt Nhập từ văn bản thô (AI Parse)
        HR->>UI: Dán văn bản JD thô & bấm "AI Bóc tách"
        UI->>API: POST /api/ai/parse-jd { rawText }
        API->>AI: Prompt bóc tách JSON (Title, Domain, Industry, Location, Exp, Salary, Clean MD)
        AI-->>API: Structured JSON
        API-->>UI: Điền sẵn vào form & Editor để HR kiểm tra
    else Nhập từ Google Docs
        HR->>UI: Dán link Google Docs & bấm "Nhập"
        UI->>API: POST /api/google-docs/import { docUrl }
        API->>GDoc: Đọc nội dung tài liệu theo docId
        GDoc-->>API: Nội dung tài liệu
        API-->>UI: Đổ vào Editor để HR phân loại
    end

    HR->>UI: Chọn Nguồn (Nội bộ / Ngoài), bật Ẩn danh nếu cần & bấm "Lưu JD"
    UI->>API: POST /api/jds { metadata, content_json, content_markdown }
    API->>DB: INSERT INTO jds
    DB-->>API: Trả về bản ghi JD mới
    API-->>UI: Chuyển sang trang /jds/[id]

    opt HR bấm "Xuất sang Google Docs"
        HR->>UI: Bấm nút "Đồng bộ Google Docs"
        UI->>API: POST /api/google-docs/export { jd_id }
        API->>GDoc: Tạo / Cập nhật Google Doc & nhận link
        API->>DB: UPDATE jds SET google_doc_id, google_doc_url, last_synced_at
        API-->>UI: Hiển thị nút "Mở trên Google Docs"
    end
```

---

### 2.2. Flow 2: AI Viết bài Đa nền tảng (kèm Lớp bảo vệ Blind JD)

```mermaid
sequenceDiagram
    actor HR as Recruiter
    participant UI as Tab "Viết bài MXH" (/jds/[id])
    participant API as POST /api/ai/social-post
    participant DB as Supabase DB
    participant AI as Gemini API

    HR->>UI: Chọn nền tảng (Threads / FB Wall / FB Group / LinkedIn) & Góc tiếp cận
    UI->>API: POST /api/ai/social-post { jd_id, platform, angle }
    API->>DB: SELECT * FROM jds WHERE id = jd_id

    Note over API: BLIND JD GUARD (Bắt buộc)<br/>Nếu source_type='external' & is_blind=true:<br/>Loại bỏ internal_company_name & internal_notes,<br/>chỉ truyền public_company_alias + content_markdown

    API->>AI: Gửi Prompt chuyên biệt theo thuật toán từng nền tảng
    alt AI thành công
        AI-->>API: Bài viết chuẩn định dạng + Hashtags
        API->>DB: INSERT INTO social_posts
        API-->>UI: Hiển thị bài viết + Nút Copy 1-click + Lưu lịch sử
    else AI lỗi / 429 Rate Limit
        AI-->>API: Error 429 / 5xx
        API-->>UI: Thông báo lỗi thân thiện + Nút "Thử lại" (không mất chọn lựa)
    end
```

---

### 2.3. Flow 3: Tải lên & AI Đánh giá CV theo JD

```mermaid
sequenceDiagram
    actor HR as Recruiter
    participant UI as Tab "Đánh giá CV" (/jds/[id])
    participant API as POST /api/ai/evaluate-cv
    participant Store as Supabase Storage (cvs)
    participant DB as Supabase DB
    participant AI as Gemini API

    HR->>UI: Chọn file CV (PDF / DOCX <= 5MB) & bấm "Đánh giá CV"
    UI->>API: FormData { file, jd_id }

    Note over API: Validate định dạng (.pdf/.docx) & dung lượng (<= 5MB)

    API->>Store: Upload file gốc vào bucket private "cvs"
    API->>DB: Lấy tiêu chí & nội dung JD (jds)
    API->>AI: Gửi nội dung JD + File CV (PDF multimodal hoặc DOCX text) + Rubric chấm điểm

    AI-->>API: JSON { candidate_name, match_score, matched_criteria, missing_criteria, red_flags, summary, suggested_questions }

    API->>DB: INSERT INTO cv_evaluations (stage = 'new')
    API-->>UI: Hiển thị Thẻ điểm (Match Score %), Đạt/Thiếu, Red flags, Tóm tắt & Câu hỏi gợi ý
```

---

## 3. Cấu trúc Thư mục Mã nguồn Chuẩn (Next.js App Router)

Tuân thủ nguyên tắc gọn, tách lớp rõ ràng (UI / API Route / Service Logic):

```text
recruiter-workspace/
├── docs/                               ← Tài liệu 3 tầng (Single Source of Truth)
├── src/
│   ├── app/
│   │   ├── (auth)/login/page.tsx       ← Màn hình đăng nhập chủ sở hữu
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx              ← Sidebar điều hướng chung
│   │   │   └── jds/
│   │   │       ├── page.tsx            ← Kho JD + Bộ lọc đa chiều
│   │   │       ├── new/page.tsx        ← Tạo JD mới + AI Parse + Import Docs
│   │   │       └── [id]/page.tsx       ← Chi tiết JD (3 Tab: JD / MXH / Chấm CV)
│   │   └── api/
│   │       ├── health/route.ts         ← Keep-alive ping Supabase
│   │       ├── jds/                    ← CRUD JD
│   │       ├── ai/                     ← parse-jd, social-post, evaluate-cv
│   │       └── google-docs/            ← import, export (.docx / Google Docs)
│   ├── components/
│   │   ├── ui/                         ← Component cơ bản (Button, Badge, Card, Input...)
│   │   ├── jd/                         ← JdEditor, JdFilterBar, JdCard
│   │   ├── social/                     ← SocialPostStudio
│   │   └── cv/                         ← CvScreenerPanel, EvaluationReportCard
│   └── lib/
│       ├── supabase/                   ← client.ts, server.ts, middleware.ts
│       ├── ai/                         ← gemini.ts, prompts.ts, blind-jd.ts
│       └── google/                     ← docs.ts, docx-export.ts
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql      ← SQL khởi tạo bảng + Index + RLS
└── .env.example                        ← Mẫu biến môi trường (không chứa key thật)
```

---

## 4. Checklist Chốt Trước Khi Code Release 1

- [x] Khóa mô hình dữ liệu 6 bảng (`jds`, `social_posts`, `cv_evaluations` cho R1; `brand_kits`, `poster_designs`, `reply_templates` sẵn sàng cho R2).
- [x] Khóa lớp bảo vệ **Blind JD Guard** cho nguồn tuyển dụng bên ngoài.
- [x] Khóa luồng 3 màn hình chính (`/login`, `/jds`, `/jds/new`, `/jds/[id]` gồm 3 tab).
- [x] Khóa phương án dự phòng miễn phí (Cron giữ Supabase thức + xuất `.docx` nếu chưa nối Google OAuth).
