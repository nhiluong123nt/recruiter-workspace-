# Product Requirements Document (PRD): Release 2 (v2) — Multi-Workspace & Live Google Sheet Sync

**Document Layer**: Implementation Layer  
**Release**: release-2 (v2)  
**Version**: 2.0  
**Created Date**: 2026-12-26  
**Status**: Approved  

---

## 1. Mục tiêu Version 2 (v2)
Tách biệt hoàn toàn nghiệp vụ & số liệu báo cáo giữa **Công ty chính (`Công ty tôi`)** và các **nguồn CTV / Đối tác (`CTV Công ty A`, `CTV Công ty B`, ...)**, đồng thời tự động đồng bộ danh sách JD đang mở/mới từ **Google Sheet** theo thời gian thực mà **không bao giờ ghi đè** bản JD bạn đã tự biên tập lại.

---

## 2. 4 Yêu cầu Cốt lõi v2

1. **Tách biệt Không gian làm việc (Workspace Isolation):**
   - Mỗi không gian (`Công ty tôi`, `CTV Công ty A`, `CTV Công ty B`, `+ Thêm đối tác CTV`) tách biệt hoàn toàn: **Kho JD**, **Kho CV & Thư mục**, **Lịch Phỏng vấn**, **Báo cáo Tháng 1–12**, **Kho Bài đăng**, **Poster Studio**, và **Kho Lưu trữ CV**.
   - Có thêm chế độ **`Tất cả`** để xem tổng quan khi cần, gắn nhãn rõ không gian của từng bản ghi.
2. **Đồng bộ Google Sheet Thời gian thực (Live Sheet Sync):**
   - Mỗi không gian (Công ty tôi / từng CTV) gắn riêng 1 **Link Google Sheet**.
   - Tự động kéo danh sách job khi mở app + nút **`Đồng bộ ngay`** 1-click: job mới tự gắn nhãn **`Mới từ Sheet`**, job đóng/gấp tự cập nhật trạng thái.
3. **Bảo vệ Bản JD Đã Sửa (Dual-Layer JD Protection):**
   - JD từ bên CTV thường thiếu thông tin hoặc chứa thông tin nhạy cảm không thể đưa ra ngoài.
   - Hệ thống lưu tách biệt **`sheet_raw_content`** (bản gốc từ Google Sheet) và **`Bản JD của tôi`** (`content_markdown`, `benefits`, `working_hours`, `apply_instruction`).
   - Khi Google Sheet đồng bộ lại, **tuyệt đối không ghi đè** bản JD bạn đã sửa (`is_edited_by_me = true`).
4. **Hồ sơ Mẫu JD & Báo cáo riêng cho 2 vai trò:**
   - `Công ty tôi` dùng Email/Giờ làm/Đãi ngộ của công ty + Báo cáo riêng gửi Sếp (0% lẫn CV CTV).
   - Mỗi `CTV` tự động bật **Blind JD**, dùng Email/Zalo cá nhân của bạn + Báo cáo riêng từng đối tác CTV (số CV gửi, số người đi PV, đậu PV/thử việc).
