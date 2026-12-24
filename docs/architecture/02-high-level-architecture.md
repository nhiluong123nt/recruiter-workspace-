# 02 — High-Level System Architecture

**Document Layer**: Architecture Layer (Single Source of Truth)  
**Version**: 1.0  
**Last Updated**: 2026-12-24  
**References**: [01-system-context.md](./01-system-context.md) | [05-data-architecture.md](./05-data-architecture.md)  

---

## 1. Ước lượng Quy mô & Ràng buộc (BOTEC Sizing)

Hệ thống phục vụ **1 người dùng duy nhất (Single-Owner)** trên hạ tầng **100% Free Tier**:

| Thông số | Ước lượng thực tế | Hạn mức Free Tier | Đánh giá |
| :--- | :--- | :--- | :--- |
| Người dùng đồng thời | 1 người (PC / Mobile) | Vercel Hobby: 100GB bandwidth/tháng | Dư > 99% |
| Số lượng JD / năm | 100 – 300 JD (~5–10 KB/JD) | Supabase DB: 500 MB | < 1% dung lượng |
| File CV tải lên / năm | 300 – 600 CV (~0.5–1 MB/CV) | Supabase Storage: 1 GB | ~30–60% (có thể dọn CV cũ > 1 năm) |
| Lượt gọi AI / ngày | 10 – 40 request (Viết bài + Chấm CV) | Gemini API Free Tier | Dư thoải mái hằng ngày |
| Độ trễ mục tiêu | Lọc JD < 300ms; AI sinh bài/chấm CV: 3–12s | Vercel Serverless timeout (10–60s) | Đáp ứng tốt (dùng streaming nếu cần) |

---

## 2. Kiến trúc Tổng thể (System Topology)

```mermaid
flowchart TB
    subgraph Client ["Trình duyệt (PC / Mobile)"]
        UI["Next.js App Router UI\n(Tailwind CSS + shadcn/ui)"]
        Editor["Tiptap Rich-Text Editor\n(Soạn JD kiểu Google Docs)"]
        Canvas["Konva Canvas Studio (R2)\n(Chỉnh sửa & Xuất PNG Poster)"]
    end

    subgraph Server ["Vercel Serverless (Next.js Route Handlers)"]
        AuthGuard["Single-Owner Auth Middleware\n(Supabase Session + Email Whitelist)"]
        JDAPI["/api/jds/*\n(CRUD, Lọc, Blind JD Filter)"]
        AIAPI["/api/ai/*\n(Parse JD, Social Post, CV Screener)"]
        GDocAPI["/api/google-docs/*\n(Import / Export Google Docs)"]
        Cron["/api/health\n(Keep-alive ping Supabase)"]
    end

    subgraph External ["Dịch vụ Hạ tầng & Bên thứ 3 (Free Tier)"]
        SupaAuth["Supabase Auth"]
        SupaDB["Supabase PostgreSQL\n(RLS Enabled)"]
        SupaStore["Supabase Storage\n(Private Bucket: CVs & Assets)"]
        Gemini["Google Gemini API\n(gemini-2.5-flash)"]
        GDocs["Google Docs & Drive API"]
    end

    UI --> Editor
    UI --> Canvas
    UI <--> AuthGuard

    AuthGuard --> JDAPI
    AuthGuard --> AIAPI
    AuthGuard --> GDocAPI

    AuthGuard <--> SupaAuth
    JDAPI <--> SupaDB
    AIAPI <--> SupaDB
    AIAPI <--> SupaStore
    AIAPI <--> Gemini
    GDocAPI <--> GDocs
    Cron --> SupaDB
```

---

## 3. Phân tích Đánh đổi Kiến trúc (Trade-Off Matrix)

| Quyết định | Giải quyết được gì (Solves) | Đánh đổi / Hạn chế (Worsens) | Khi nào cần đổi (Change it when) |
| :--- | :--- | :--- | :--- |
| **Next.js Fullstack Monolith trên Vercel** *(thay vì tách React + FastAPI)* | 1 repo duy nhất, deploy miễn phí 1-click từ GitHub, không phải quản lý 2 server hay CORS | Giới hạn thời gian chạy Serverless function (10s–60s) nếu xử lý hàng loạt quá nặng | Khi làm Batch Screening > 20 CV cùng lúc → tách worker queue (Inngest / FastAPI) |
| **Supabase PostgreSQL + Storage** *(thay vì SQLite / Google Sheets)* | Lọc đa chiều cực nhanh, hỗ trợ JSONB + Full-Text Search + Auth + Lưu file CV đồng bộ mọi thiết bị | Gói Free tự tạm ngủ nếu 7 ngày không có traffic | Gắn Cron ping 4 ngày/lần hoặc nâng cấp Pro khi thương mại hóa |
| **Hybrid JD Storage (DB + Google Docs Sync)** *(thay vì 100% Google Docs)* | Lọc JD tức thì (< 300ms), AI đọc ngay không bị chậm do Google API, vẫn có bản Google Docs để chia sẻ | Cần đồng bộ thủ công theo nút bấm (không real-time 2 chiều từng ký tự) | Khi cần nhiều người cùng sửa 1 JD đồng thời trên Google Docs → thêm webhook đồng bộ |
| **Poster Canvas phía Client (Konva.js - R2)** *(thay vì render ảnh trên server)* | Kéo-thả mượt tức thì, không tốn tài nguyên server Vercel, xuất PNG sắc nét 0đ | Phụ thuộc font web tải trên trình duyệt | Khi cần xuất hàng trăm Poster tự động qua API |

---

## 4. Kịch bản Lỗi & Phương án Dự phòng (Failure Modes & Degradation)

| Điểm lỗi tiềm ẩn | Hậu quả nếu không xử lý | Phương án phòng thủ & Hạ cấp an toàn |
| :--- | :--- | :--- |
| **Gemini API trả lỗi `429` (Chạm hạn mức Free Tier)** | Người dùng mất nội dung đang thao tác hoặc treo màn hình | Giữ nguyên form/file đã tải; hiển thị thông báo rõ *"AI đang chạm giới hạn phút, thử lại sau 30 giây"* + nút Thử lại; không retry vòng lặp vô hạn. |
| **Supabase Free tự ngủ sau 7 ngày không dùng** | Lần mở đầu tiên bị lỗi timeout kết nối DB | Thiết lập Vercel Cron Job gọi `/api/health` nhẹ 4 ngày/lần để giữ DB luôn thức. |
| **Google Docs OAuth chưa cấu hình hoặc hết hạn token** | Không thể lưu/lấy JD từ Google Docs | JD vẫn lưu bình thường trong Supabase; cung cấp sẵn nút **Xuất file `.docx`** và **Dán văn bản** làm đường dự phòng không phụ thuộc Google OAuth. |
| **File CV dạng PDF scan (ảnh chụp, không có lớp text)** | Thư viện đọc text thông thường trả về rỗng | Truyền trực tiếp file PDF (multimodal) sang Gemini API để AI đọc thẳng nội dung từ trang PDF; nếu vẫn lỗi thì báo người dùng tải file rõ nét hơn. |
| **Lộ thông tin công ty nguồn ngoài khi tạo bài đăng** | Vi phạm bảo mật với đối tác tuyển dụng | Áp dụng hàm lọc **Blind JD Sanitizer** ở tầng Server trước khi ghép prompt gửi Gemini: nếu `source_type = 'external'` và `is_blind = true`, tuyệt đối không đọc `internal_company_name` và `internal_notes`. |

---

## 5. Tóm tắt Giao diện API (API Surface Summary)

Tất cả API đều nằm dưới `/api/*`, yêu cầu phiên đăng nhập chủ sở hữu hợp lệ (`Single-Owner Auth`) và trả JSON thống nhất `{ data, error }`:

| Nhóm | Method & Path | Chức năng chính | Release |
| :--- | :--- | :--- | :--- |
| **JD Hub** | `GET /api/jds` | Lấy danh sách JD kèm bộ lọc (`source`, `domain`, `industry`, `location`, `exp`, `status`, `q`) | R1 |
| **JD Hub** | `POST /api/jds` | Tạo JD mới (hỗ trợ cả Nội bộ & Nguồn ngoài) | R1 |
| **JD Hub** | `GET / PATCH / DELETE /api/jds/[id]` | Xem chi tiết, cập nhật, xóa JD | R1 |
| **Google Docs** | `POST /api/google-docs/import` | Nhập nội dung từ link Google Docs vào trình soạn thảo | R1 |
| **Google Docs** | `POST /api/google-docs/export` | Tạo/cập nhật file Google Docs thật từ JD (hoặc tải `.docx`) | R1 |
| **AI Studio** | `POST /api/ai/parse-jd` | Bóc tách văn bản JD thô thành các trường phân loại chuẩn | R1 |
| **AI Studio** | `POST /api/ai/social-post` | Sinh bài đăng chuẩn SEO/thuật toán (Threads, FB Wall/Group, LinkedIn) | R1 |
| **CV Screener** | `POST /api/ai/evaluate-cv` | Tải CV (`PDF/DOCX`) + `jd_id` → chấm Match Score, Đạt/Thiếu, Red flags & lưu lịch sử | R1 |
| **CV Tracker** | `GET / PATCH /api/evaluations/[id]` | Xem lịch sử chấm CV & cập nhật trạng thái ứng viên | R1/R2 |
| **Comms & Poster** | `/api/templates/*`, `/api/ai/reply-assist`, `/api/posters/*` | Mẫu phản hồi, gợi ý trả lời/câu hỏi, lưu trạng thái Poster | R2 |
