# 05 — Data Architecture & Database Schema

**Document Layer**: Architecture Layer (Single Source of Truth)  
**Version**: 1.1  
**Last Updated**: 2026-12-24  
**Database Engine**: PostgreSQL (Supabase Free Tier — 500MB DB + 1GB Storage)  

---

## 1. Sơ đồ Thực thể Quan hệ (ERD)

```mermaid
erDiagram
    JDS ||--o{ SOCIAL_POSTS : "generates"
    JDS ||--o{ CV_EVALUATIONS : "screens"
    JDS ||--o{ CV_FOLDERS : "organizes"
    CV_FOLDERS ||--o{ CV_EVALUATIONS : "contains"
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
        text public_company_alias
        text domain "Linh vuc"
        text industry "Nganh"
        text location "Dia diem"
        text experience_level "Kinh nghiem"
        text salary_range
        text status "urgent | open | on_hold | closed"
        jsonb content_json "Tiptap rich text"
        text content_markdown
        text google_doc_id
        text google_doc_url
        timestamptz last_synced_at
        timestamptz deleted_at "Soft delete (Thung rac)"
        timestamptz created_at
        timestamptz updated_at
    }

    CV_FOLDERS {
        uuid id PK
        uuid user_id
        uuid jd_id FK "nullable - thu muc chung hoac theo JD"
        text name "VD: Backend - Dat / Khong dat"
        text color
        timestamptz deleted_at
        timestamptz created_at
    }

    CV_EVALUATIONS {
        uuid id PK
        uuid jd_id FK
        uuid folder_id FK "nullable"
        uuid user_id
        text candidate_name "nullable"
        int birth_year "nullable - de trong neu CV khong co"
        int age "nullable - tu tinh tu birth_year hoac nhap tay"
        text candidate_phone "nullable"
        text candidate_email "nullable"
        text living_location "nullable - Dia diem song"
        text expected_salary "nullable - Muc luong mong muon"
        text candidate_source "nullable - Threads | FB | LinkedIn | Khac"
        text experience_summary "nullable - So nam & cap bac"
        text cv_file_path "Supabase Storage path"
        text cv_file_name
        text verdict "pass | fail | review (Dat | Khong dat | Xem them)"
        int match_score "0 - 100 (%)"
        jsonb matched_criteria
        jsonb missing_criteria
        jsonb red_flags
        text summary
        jsonb suggested_questions
        text stage "new | contacted | interview | offer | hired | rejected"
        text recruiter_notes "nullable"
        timestamptz deleted_at "Soft delete (Thung rac)"
        timestamptz created_at "Thoi gian nhan / cham CV"
        timestamptz updated_at
    }

    SOCIAL_POSTS {
        uuid id PK
        uuid jd_id FK "nullable"
        uuid user_id
        text title
        text platform "threads | facebook_wall | facebook_group | linkedin"
        text angle "balanced | salary | growth | storytelling"
        text content
        text previous_content "Luu ban truoc khi AI toi uu de hoan tac"
        text_array hashtags
        timestamptz deleted_at "Soft delete (Thung rac)"
        timestamptz created_at
        timestamptz updated_at
    }

    REPLY_TEMPLATES {
        uuid id PK
        uuid user_id
        text category "invite | reject | offer | followup | qa | custom"
        text title
        text body_template "Ho tro bien {{ten_ung_vien}}, {{vi_tri}}..."
        text previous_body "Luu ban truoc khi AI toi uu de hoan tac"
        timestamptz deleted_at "Soft delete (Thung rac)"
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
```

---

## 2. Quy tắc Dữ liệu Bất biến (Data Invariants)

### 2.1. Quy tắc Chống Bịa Thông tin CV (No-Hallucination Null Invariant)
Khi AI đọc file CV (`PDF/DOCX`) để điền các trường vào bảng `cv_evaluations`:
- Các trường **bắt buộc cho phép `NULL` (để trống):** `candidate_name`, `birth_year`, `age`, `candidate_phone`, `candidate_email`, `living_location`, `expected_salary`, `candidate_source`, `experience_summary`.
- **Quy tắc nghiêm ngặt:** Nếu thông tin nào **không có ghi rõ trong CV**, AI **bắt buộc trả về `null`** (hiển thị ô trống trên giao diện) — tuyệt đối không tự suy đoán hay điền giá trị giả.
- Nếu có `birth_year` mà CV không ghi tuổi, hệ thống tự tính `age = năm_hiện_tại - birth_year`.
- Người dùng có toàn quyền **chỉnh sửa / nhập tay bổ sung** mọi trường này bất cứ lúc nào khi có thông tin từ ứng viên.

### 2.2. Quy tắc Thư mục & Phân loại CV
- `verdict` chỉ nhận 3 giá trị: `'pass'` (**Đạt**), `'fail'` (**Không đạt**), `'review'` (**Cần xem thêm**). Mặc định AI gợi ý dựa trên `match_score` (≥ 75% → `pass`, 50–74% → `review`, < 50% → `fail`), người dùng có thể đổi tay bất kỳ lúc nào.
- Mỗi CV có thể gắn vào 1 `cv_folders` để tổ chức theo thư mục riêng (VD: `IT-Backend / Đạt`, `Sales-HCM / Không đạt`).
- File CV gốc trong Supabase Storage được lưu theo đường dẫn sạch: `{user_id}/{jd_id}/{verdict}/{timestamp}_{filename}`.

### 2.3. Quy tắc Bảo mật Nguồn ngoài (Blind JD Invariant)
- Khi `source_type = 'external'` và `is_blind = true`, mọi hàm đọc dữ liệu gửi sang AI viết bài hoặc tạo Poster **tuyệt đối không** truy cập `internal_company_name` và `internal_notes`.

### 2.4. Quy tắc Thùng rác An toàn (Soft Delete Invariant)
- Các bảng `jds`, `cv_folders`, `cv_evaluations`, `social_posts`, `reply_templates` đều có cột `deleted_at TIMESTAMPTZ NULL`.
- Thao tác **Xóa** trên giao diện chính chỉ cập nhật `deleted_at = now()` (chuyển vào Thùng rác). Người dùng có thể **Khôi phục** (`deleted_at = NULL`) hoặc **Xóa vĩnh viễn** từ màn hình Thùng rác.

---

## 3. Chỉ mục & Lưu trữ (Indexes & Storage Buckets)

- **Indexes:**
  - `jds`: Composite B-Tree `(user_id, deleted_at, status, source_type, domain, industry, location, experience_level)` + GIN full-text trên `title` và `content_markdown`.
  - `cv_evaluations`: Composite B-Tree `(user_id, deleted_at, jd_id, folder_id, verdict, match_score, created_at DESC)` để lọc nhanh theo thư mục, Đạt/Không đạt, % điểm và thời gian.
  - `social_posts` & `reply_templates`: B-Tree `(user_id, deleted_at, created_at DESC)`.
- **Storage Buckets (Private, Signed URL):**
  - `cvs`: tối đa 5 MB / file (`.pdf`, `.docx`).
  - `brand-assets`: tối đa 2 MB / file (`.png`, `.jpg`, `.svg`, `.webp`).
- **RLS Security:** Bật Row Level Security trên 100% bảng, khóa cứng chính sách `auth.uid() = user_id`.
