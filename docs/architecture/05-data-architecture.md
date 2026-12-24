# 05 — Data Architecture & Database Schema

**Document Layer**: Architecture Layer (Single Source of Truth)  
**Version**: 1.0  
**Last Updated**: 2026-12-24  
**Database Engine**: PostgreSQL (Supabase Free Tier — 500MB DB + 1GB Storage)  

---

## 1. Sơ đồ Thực thể Quan hệ (ERD)

Thiết kế lược đồ sẵn sàng cho cả **Release 1** (bảng lõi `jds`, `social_posts`, `cv_evaluations`) và **Release 2** (`poster_designs`, `brand_kits`, `reply_templates`) để không phải đập đi xây lại bảng cũ khi nâng cấp:

```mermaid
erDiagram
    JDS ||--o{ SOCIAL_POSTS : "generates"
    JDS ||--o{ CV_EVALUATIONS : "screens"
    JDS ||--o{ POSTER_DESIGNS : "visualizes (R2)"
    BRAND_KITS ||--o{ POSTER_DESIGNS : "styles (R2)"

    JDS {
        uuid id PK
        uuid user_id
        text title
        text source_type "internal | external"
        boolean is_blind "true = an ten cong ty"
        text internal_company_name "chi luu noi bo"
        text internal_notes "chi luu noi bo"
        text public_company_alias "VD: Cong ty Fintech top dau"
        text domain "Linh vuc"
        text industry "Nganh"
        text location "Dia diem"
        text experience_level "Kinh nghiem"
        text salary_range "Muc luong"
        text status "urgent | open | on_hold | closed"
        jsonb content_json "Tiptap rich text"
        text content_markdown "Noi dung sach cho AI & Search"
        text google_doc_id
        text google_doc_url
        timestamptz last_synced_at
        timestamptz created_at
        timestamptz updated_at
    }

    SOCIAL_POSTS {
        uuid id PK
        uuid jd_id FK
        uuid user_id
        text platform "threads | facebook_wall | facebook_group | linkedin"
        text angle "balanced | salary | growth | storytelling"
        text content
        text_array hashtags
        timestamptz created_at
    }

    CV_EVALUATIONS {
        uuid id PK
        uuid jd_id FK
        uuid user_id
        text candidate_name
        text candidate_contact
        text cv_file_path "Supabase Storage path"
        text cv_file_name
        int match_score "0 - 100"
        jsonb matched_criteria
        jsonb missing_criteria
        jsonb red_flags
        text summary
        jsonb suggested_questions
        text stage "new | shortlisted | interview | offer | hired | rejected"
        text recruiter_notes
        timestamptz created_at
        timestamptz updated_at
    }

    BRAND_KITS {
        uuid id PK
        uuid user_id
        text name
        text logo_path
        text primary_color
        text secondary_color
        text font_family
        timestamptz created_at
    }

    POSTER_DESIGNS {
        uuid id PK
        uuid jd_id FK
        uuid brand_kit_id FK
        uuid user_id
        text template_key
        text aspect_ratio "1:1 | 4:5 | 9:16"
        jsonb canvas_state
        timestamptz updated_at
    }

    REPLY_TEMPLATES {
        uuid id PK
        uuid user_id
        text category "invite | reject | offer | followup | custom"
        text title
        text body_template
        timestamptz created_at
    }
```

---

## 2. Chi tiết Các Bảng Release 1 (Core Schema Invariants)

### 2.1. Bảng `jds` (Kho JD)
- **Mục đích:** Lưu trữ toàn bộ JD công ty và JD nguồn ngoài, tối ưu cho lọc đa chiều và chế độ ẩn danh (`Blind JD`).
- **Quy tắc dữ liệu bắt buộc:**
  - `source_type` chỉ nhận giá trị `'internal'` hoặc `'external'`.
  - `status` chỉ nhận giá trị `'urgent'`, `'open'`, `'on_hold'`, `'closed'`.
  - Khi `source_type = 'external'` và `is_blind = true`, các hàm đọc dữ liệu cho AI/Poster **chỉ được đọc** `public_company_alias` + `content_markdown`, **tuyệt đối không** đọc `internal_company_name` và `internal_notes`.
- **Chỉ mục (Indexes):**
  - Composite B-Tree index trên `(user_id, status, source_type, domain, industry, location, experience_level)` để bộ lọc đa chiều chạy dưới 15ms.
  - GIN index (`to_tsvector`) trên `title` + `content_markdown` cho tìm kiếm từ khóa nhanh.

### 2.2. Bảng `social_posts` (Lịch sử bài đăng MXH)
- **Mục đích:** Lưu lại các bài tuyển dụng AI đã sinh cho từng JD theo nền tảng (`threads`, `facebook_wall`, `facebook_group`, `linkedin`) và góc tiếp cận (`balanced`, `salary`, `growth`, `storytelling`).
- **Quan hệ:** `jd_id` tham chiếu `jds(id)` với `ON DELETE CASCADE`.

### 2.3. Bảng `cv_evaluations` (Lịch sử Đánh giá CV & Ứng viên)
- **Mục đích:** Lưu kết quả chấm điểm CV gắn với từng JD, đồng thời chuẩn bị sẵn cột `stage` và `suggested_questions` để mở rộng mượt sang Release 2 (Mini-Tracker & Phỏng vấn).
- **Cấu trúc JSONB chuẩn:**
  - `matched_criteria`: mảng chuỗi các kỹ năng/kinh nghiệm ứng viên đáp ứng tốt.
  - `missing_criteria`: mảng chuỗi các tiêu chí bắt buộc/ưu tiên còn thiếu.
  - `red_flags`: mảng chuỗi các điểm cần xác minh (nhảy việc ngắn, khoảng trống thời gian, lệch cấp bậc...).
  - `suggested_questions`: mảng 3–5 câu hỏi phỏng vấn xoáy đúng CV.
- **Quan hệ:** `jd_id` tham chiếu `jds(id)` với `ON DELETE CASCADE`.

---

## 3. Lưu trữ Tệp tin (Supabase Storage Buckets)

| Bucket Name | Quyền truy cập | Giới hạn file | Định dạng cho phép | Mục đích |
| :--- | :--- | :--- | :--- | :--- |
| `cvs` | **Private** (Signed URL) | Tối đa 5 MB / file | `.pdf`, `.docx` | Lưu file CV gốc ứng viên gắn với `cv_evaluations` |
| `brand-assets` | **Private** (Signed URL) | Tối đa 2 MB / file | `.png`, `.jpg`, `.svg`, `.webp` | Lưu Logo & ảnh nền cho Poster Studio (Release 2) |

---

## 4. Chính sách Bảo mật Dữ liệu (RLS Invariant)

- **Bật Row Level Security (RLS)** trên **100% các bảng** trong Supabase.
- Chính sách duy nhất cho Single-Owner: mọi thao tác `SELECT / INSERT / UPDATE / DELETE` chỉ hợp lệ khi `auth.uid() = user_id`.
- Không mở quyền `anon` (truy cập ẩn danh) cho bất kỳ bảng hoặc bucket nào.
