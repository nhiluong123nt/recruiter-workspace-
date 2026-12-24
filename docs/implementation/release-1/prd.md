# Product Requirements Document (PRD): Release 1 — MVP Core

**Document Layer**: Implementation Layer  
**Release**: release-1  
**Version**: 1.1  
**Created Date**: 2026-12-24  
**Author**: Senior IT-BA  
**Status**: Approved  
**Quality Score**: 96/100  

---

## 1. Mục tiêu Release & Chỉ số Thành công

### 1.1. Mục tiêu Release 1
- **Tham chiếu Business Layer:** [BRD](../../business/brd.md) | [Roadmap](../../business/roadmap.md).
- **Giá trị bàn giao:** Hoàn thiện trọn bộ không gian làm việc hằng ngày cho Recruiter gồm: **(1) Dashboard Tổng quan**, **(2) Kho JD kiểu Google Docs**, **(3) Kho Bài đăng MXH + AI Viết & Tối ưu hóa**, **(4) Kho CV theo Thư mục + AI Đánh giá & Xuất Excel**, **(5) Kho Mẫu Trả lời Ứng viên + AI Tối ưu hóa**, và **(6) Thùng rác an toàn**.

### 1.2. Chỉ số Thành công (KPIs)
| Chỉ số (KPI) | Hiện trạng | Mục tiêu Release 1 | Cách đo |
| :--- | :--- | :--- | :--- |
| Tốc độ lọc tìm đúng JD / CV | 5–10 phút | < 15 giây | Lọc đa chiều & cây thư mục CV |
| Thời gian sinh & tối ưu bài 3 nền tảng | 30–45 phút | < 3 phút | Thao tác trên Kho Bài đăng |
| Thời gian chấm & lưu 1 CV | 5–10 phút | < 30 giây | Upload CV → nhận Match Score & lưu thư mục |
| Độ chính xác chống bịa dữ liệu CV | Dễ sai nếu AI tự đoán | 100% để trống nếu CV không ghi | Kiểm tra các trường nullable (Năm sinh, Lương, Nguồn...) |

---

## 2. Phạm vi Release 1 vs Release 2

- **In-Scope (Release 1 — Làm ngay):**
  - Đăng nhập chủ sở hữu (`Single-Owner Auth`) & Trang chủ **Dashboard Tổng quan**.
  - **Kho JD:** Soạn thảo rich-text kiểu Google Docs, phân loại đa chiều, **Blind JD** cho nguồn ngoài, AI bóc tách JD thô, Nhập/Xuất Google Docs (kèm fallback `.docx`).
  - **Kho Bài đăng MXH (Threads, Facebook, LinkedIn):** Lưu trữ toàn bộ bài đăng để mở copy bất cứ lúc nào, **Chỉnh sửa**, **Xóa**, và **AI Tối ưu hóa** (kèm so sánh *Trước / Sau*).
  - **Kho CV theo Thư mục & AI Đánh giá CV:** Upload `PDF/DOCX`, tự chấm `Đạt / Không đạt / Cần xem thêm` + `% đạt`, ghi nhận đủ bộ cột (*Thời gian, Họ tên, Năm sinh, Tuổi, SĐT/Email, Địa điểm sống, Mức lương mong muốn, Nguồn ứng viên, Kinh nghiệm, Thư mục, Trạng thái, Ghi chú*), **để trống những mục CV không có để nhập tay**, phân loại theo thư mục riêng, **Chỉnh sửa / Xóa / Xuất CSV-Excel**.
  - **Kho Mẫu Trả lời Ứng viên:** Lưu trữ mẫu phản hồi, hỗ trợ biến tự điền (`{{ten_ung_vien}}`, `{{vi_tri}}`...), **Copy 1-click**, **Chỉnh sửa**, **Xóa**, và **AI Tối ưu hóa tin nhắn** (so sánh *Trước / Sau*).
  - **Thùng rác (Soft Delete):** Khôi phục hoặc xóa vĩnh viễn cho JD, CV, Bài đăng, Mẫu trả lời.
- **Out-of-Scope (Release 2):**
  - Trình tạo & chỉnh sửa Poster tuyển dụng kéo-thả (Poster Studio + Brand Kit).
  - Chấm CV hàng loạt (Batch Screening 10–30 CV) & Reverse Matching kho CV cũ *(Release 3)*.

---

## 3. Yêu cầu Chức năng & Quy tắc Nghiệp vụ (Functional Requirements)

| Mã YC | Tên Chức năng | Mô tả Nghiệp vụ | Quy tắc Nghiệp vụ (Business Rules) | Ưu tiên |
| :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Đăng nhập & Dashboard | Bảo vệ truy cập cá nhân + Trang chủ tổng quan | Chỉ email chủ sở hữu được vào; Dashboard hiển thị JD đang mở/Gấp, tổng CV tuần (Đạt/Không đạt) & nút tắt nhanh | P0 |
| **FR-02** | Kho JD & Bộ lọc Đa chiều | Quản lý, lọc & tìm kiếm JD nhanh | Lọc theo: *Nguồn (Công ty / Ngoài)*, *Lĩnh vực*, *Ngành*, *Địa điểm*, *Kinh nghiệm*, *Trạng thái* | P0 |
| **FR-03** | Soạn JD, Blind JD & Google Docs | Editor giống Google Docs + Nhập/Xuất Google Docs | JD `Nguồn ngoài` bật `Ẩn danh` tuyệt đối không đưa tên công ty/ghi chú nội bộ sang AI; có nút xuất `.docx` dự phòng | P0 |
| **FR-04** | AI Bóc tách JD thô | Dán JD thô để AI tự điền trường phân loại | Luôn cho người dùng xem và sửa lại trước khi lưu | P1 |
| **FR-05** | Kho Bài đăng MXH + AI Tối ưu | Lưu trữ, copy, sửa, xóa & AI viết/tối ưu bài Threads, FB, LinkedIn | Có chế độ **AI Tối ưu hóa** (rút gọn, tăng hook, chuẩn SEO, đổi giọng văn) kèm **so sánh Trước / Sau** để áp dụng hoặc hoàn tác | P0 |
| **FR-06** | Kho CV theo Thư mục & AI Chấm CV | Upload CV (`PDF/DOCX ≤ 5MB`), chấm điểm & quản lý theo thư mục riêng | Phân loại `Đạt / Không đạt / Cần xem thêm`, `% đạt`, `Thời gian`; tách thư mục riêng theo JD/kết quả; lọc theo thư mục, kết quả, % điểm, khoảng thời gian | P0 |
| **FR-07** | Bộ cột CV & Quy tắc Để trống | Lưu đầy đủ: *Họ tên, Năm sinh, Tuổi, SĐT/Email, Địa điểm sống, Mức lương mong muốn, Nguồn, Kinh nghiệm, Trạng thái, Ghi chú* | **Bắt buộc:** Mục nào CV không ghi rõ thì AI trả về `trống (null)`, tuyệt đối không tự bịa; người dùng sửa/nhập tay bất cứ lúc nào | P0 |
| **FR-08** | Xuất Excel/CSV Danh sách CV | Xuất bảng CV theo bộ lọc/thư mục đang xem | Xuất file `.csv` (UTF-8 BOM mở chuẩn tiếng Việt trên Excel) gồm đầy đủ các cột quản lý | P1 |
| **FR-09** | Kho Trả lời Ứng viên + AI Tối ưu | Lưu trữ, copy, sửa, xóa mẫu tin nhắn & AI tối ưu câu trả lời | Hỗ trợ biến tự điền (`{{ten_ung_vien}}`, `{{vi_tri}}`...) từ hồ sơ CV + nút **AI Tối ưu hóa** kèm so sánh Trước / Sau | P0 |
| **FR-10** | Thùng rác An toàn (Soft Delete) | Khôi phục dữ liệu xóa nhầm | Bấm Xóa sẽ đưa vào Thùng rác (`deleted_at`); hỗ trợ Khôi phục 1-click hoặc Xóa vĩnh viễn | P0 |

---

## 4. Rào chắn Kiến trúc (Architecture Guardrails)

> ⛔ Tuân thủ nghiêm ngặt các tài liệu tầng Architecture:
- System Boundary & Secret Isolation: [01-system-context.md](../../architecture/01-system-context.md)
- High-Level Topology & Failure Modes: [02-high-level-architecture.md](../../architecture/02-high-level-architecture.md)
- Schema, Null Invariant, Soft Delete & RLS: [05-data-architecture.md](../../architecture/05-data-architecture.md)
