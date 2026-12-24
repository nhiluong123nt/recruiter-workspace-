# 01 — System Context & Scope Boundary

**Document Layer**: Architecture Layer (Single Source of Truth)  
**Version**: 1.0  
**Last Updated**: 2026-12-24  
**References**: [BRD](../business/brd.md) | [Roadmap](../business/roadmap.md)  

---

## 1. System Boundary & Use Case Diagram

Sơ đồ dưới đây định nghĩa ranh giới bất biến của hệ thống **AI Recruiter Workspace**, các tác nhân (Actors) và các hệ thống bên ngoài tương tác trực tiếp:

```mermaid
flowchart LR
    subgraph Actors ["Tác nhân & Hệ thống ngoài"]
        HR["👤 Recruiter (Người dùng chính)"]
        GDocs["📄 Google Docs / Drive API"]
        AI["🤖 Gemini AI Engine"]
        DB["🗄️ Supabase (DB & Storage)"]
    end

    subgraph SystemBoundary ["Hệ thống: AI Recruiter Workspace (Vercel / Next.js)"]
        UC1["(Quản lý, Soạn thảo & Phân loại JD)"]
        UC2["(Đồng bộ / Nhập-Xuất Google Docs)"]
        UC3["(Tạo bài đăng Threads / FB / LinkedIn)"]
        UC4["(Tạo & Chỉnh sửa Poster tuyển dụng)"]
        UC5["(Đánh giá & Chấm điểm CV theo JD)"]
        UC6["(Phản hồi ứng viên & Sinh câu hỏi)"]
        UC7["(Ẩn danh hóa JD nguồn ngoài)"]
        UC8["(Lưu trữ & Theo dõi Hồ sơ Ứng viên)"]

        UC1 -.->|extend| UC2
        UC3 -.->|include| UC7
        UC4 -.->|include| UC7
        UC5 -.->|extend| UC6
        UC5 -.->|extend| UC8
    end

    HR --> UC1
    HR --> UC3
    HR --> UC4
    HR --> UC5
    HR --> UC6
    HR --> UC8

    UC1 <--> DB
    UC8 <--> DB
    UC2 <--> GDocs
    UC3 <--> AI
    UC5 <--> AI
    UC6 <--> AI
```

---

## 2. Danh sách Tác nhân & Vai trò (Actors)

| Tác nhân | Loại | Vai trò & Quyền hạn |
| :--- | :--- | :--- |
| **Recruiter (Chủ hệ thống)** | Người dùng (Human) | Toàn quyền tạo/sửa/xóa JD, đồng bộ Google Docs, tạo bài đăng, chỉnh sửa Poster, tải CV chấm điểm và quản lý phản hồi ứng viên. |
| **Google Docs / Drive** | Hệ thống ngoài (3rd-party) | Lưu trữ bản sao JD chuẩn định dạng Google Docs để chia sẻ hoặc chỉnh sửa trên hệ sinh thái Google; hỗ trợ nhập nội dung JD từ link Doc vào web. |
| **Gemini AI Engine** | Hệ thống ngoài (LLM) | Thực hiện bóc tách JD thô, viết bài tuyển dụng đa nền tảng, đọc & chấm điểm CV (`PDF/DOCX`), gợi ý trả lời ứng viên và sinh câu hỏi phỏng vấn. |
| **Supabase** | Hạ tầng dữ liệu | Lưu trữ dữ liệu cấu trúc (JD, phân loại, kết quả chấm CV, mẫu phản hồi, trạng thái ứng viên) và lưu file CV gốc / tài sản Brand Kit. |

---

## 3. Ranh giới Tích hợp & Nguyên tắc Bất biến (System Invariants)

1. **Nguyên tắc Bảo mật Bí mật (Secret Isolation):**
   - Mọi yêu cầu gọi tới **Gemini AI Engine** và **Google Docs API** bắt buộc đi qua tầng Server API của ứng dụng (Vercel Serverless / Next.js Route Handlers).
   - Không bao giờ để lộ `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, hay `GOOGLE_CLIENT_SECRET` ở phía trình duyệt (Client) hoặc trong mã nguồn GitHub.
2. **Nguyên tắc Tách lớp Dữ liệu Nguồn ngoài (Blind JD Invariant):**
   - Khi truyền dữ liệu JD sang `UC3 (Tạo bài đăng)` hoặc `UC4 (Tạo Poster)`, nếu JD thuộc loại `Nguồn ngoài` và đang bật chế độ ẩn danh, hệ thống **bắt buộc** chỉ gửi phần nội dung công khai, loại bỏ hoàn toàn trường thông tin nội bộ (tên đối tác, ghi chú hoa hồng/liên hệ).
3. **Nguyên tắc Độc lập Tải ảnh Poster (Client-side Rendering):**
   - Việc chỉnh sửa và xuất ảnh PNG ở `UC4 (Poster Studio)` được xử lý trực tiếp trên trình duyệt (Canvas) để giảm tải server và giữ chi phí vận hành bằng 0.
4. **Nguyên tắc Truy cập Cá nhân (Single-Owner Access Guard):**
   - Toàn bộ các trang quản trị và API của ứng dụng phải được bảo vệ bởi cơ chế đăng nhập dành riêng cho chủ sở hữu (Email whitelist / Supabase Auth) trước khi deploy công khai trên Vercel.
