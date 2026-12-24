# Product Roadmap: AI Recruiter Workspace

**Document Layer**: Business Layer  
**Version**: 1.0  
**Created Date**: 2026-12-24  
**Aligned With**: [BRD](./brd.md)  

---

## Tổng quan Lộ trình Phát triển

Dự án được chia thành **3 đợt phát hành (Releases)** nhằm sớm đưa vào sử dụng thực tế, tránh quá tải phạm vi và tối ưu chi phí miễn phí:

```mermaid
flowchart LR
    R1["Release 1: MVP Core\n(Kho JD + AI Viết bài + AI Chấm CV)"] --> R2["Release 2: Visual & Comms\n(Poster Studio + Giao tiếp & Lưu Ứng viên)"]
    R2 --> R3["Release 3: Automation & Scale\n(Chấm hàng loạt + Talent Pool + Analytics)"]
```

---

## Release 1 — MVP Core (Ưu tiên triển khai ngay)

**Mục tiêu:** Dùng được ngay cho 3 tác vụ tốn thời gian nhất hằng ngày: lưu/lọc JD, viết bài tuyển dụng đa nền tảng và chấm CV.

- **Kho JD (JD Hub):**
  - Trình soạn thảo văn bản trực quan giống Google Docs.
  - Phân loại & bộ lọc đa chiều: *Nguồn (Công ty / Nguồn ngoài)*, *Lĩnh vực*, *Ngành*, *Địa điểm*, *Kinh nghiệm*, *Trạng thái*.
  - Tách 2 lớp thông tin *Nội bộ / Công khai (Blind JD)* cho nguồn ngoài.
  - AI bóc tách nhanh thông tin từ văn bản JD thô.
  - Kết nối Google Docs cơ bản (Nhập từ link / Xuất sang Google Docs hoặc `.docx`).
- **AI Viết bài Đa nền tảng (Social Post Studio):**
  - Sinh bài đăng chuẩn SEO & thuật toán cho **Threads**, **Facebook** (Wall/Group), **LinkedIn**.
  - Chọn góc tiếp cận (Lương thưởng / Cơ hội phát triển / Storytelling) + Copy 1-click.
- **AI Đánh giá CV (CV Screener — Cơ bản):**
  - Upload CV (`PDF/DOCX`) gắn với 1 JD.
  - AI chấm điểm phù hợp (*Match Score %*), tách rõ *Đạt / Thiếu / Red flags* và tóm tắt hồ sơ.

---

## Release 2 — Poster Studio & Candidate Experience

**Mục tiêu:** Hoàn thiện trọn bộ 5 yêu cầu ban đầu, tự động hóa thiết kế hình ảnh tuyển dụng và quy trình tương tác ứng viên.

- **Poster Studio (Chỉnh sửa trực tiếp):**
  - Đổ dữ liệu từ JD vào thư viện mẫu Poster tuyển dụng.
  - Chỉnh sửa trực tiếp trên trình duyệt (chữ, màu sắc, ảnh nền, logo, ẩn/hiện mức lương).
  - Tự động đổi tỷ lệ khung hình (`1:1` FB/LinkedIn, `4:5` Threads/IG, `9:16` Story) và xuất PNG.
  - Lưu sẵn Brand Kit (Logo + Bảng màu).
- **Trợ lý Giao tiếp Ứng viên (Candidate Comms):**
  - Thư viện mẫu phản hồi chuẩn (Mời phỏng vấn, Từ chối khéo, Nhắc lịch, Offer, Follow-up).
  - Dán tin nhắn ứng viên → AI gợi ý câu trả lời chuyên nghiệp theo ngữ cảnh.
  - AI sinh bộ câu hỏi sàng lọc & phỏng vấn cá nhân hóa từ cặp `JD + CV`.
- **Quản lý Hồ sơ Ứng viên theo JD (Mini-Tracker):**
  - Lưu lại danh sách ứng viên đã chấm CV gắn với từng JD.
  - Cập nhật trạng thái: `Mới` → `Đạt` → `Phỏng vấn` → `Offer` → `Nhận việc / Loại`.

---

## Release 3 — Tự động hóa & Khai thác Dữ liệu (Tương lai)

**Mục tiêu:** Khai thác lại kho dữ liệu cũ và tối ưu hiệu suất tuyển dụng số lượng lớn.

- **Chấm CV hàng loạt (Batch Screening):** Upload 10–30 CV cùng lúc và xếp hạng Top ứng viên cho 1 JD.
- **Kho ứng viên thông minh (Reverse Matching):** Khi thêm JD mới, tự động rà lại CV cũ trong kho để gợi ý ứng viên phù hợp.
- **Đồng bộ Google Docs 2 chiều tự động** theo cấu trúc thư mục trên Google Drive.
- **Thống kê hiệu quả nguồn đăng bài** (Threads vs Facebook vs LinkedIn).
