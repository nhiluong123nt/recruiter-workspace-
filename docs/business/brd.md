# Business Requirements Document (BRD): AI Recruiter Workspace

**Document Layer**: Business Layer  
**Version**: 1.0  
**Created Date**: 2026-12-24  
**Owner**: Recruiter / Product Owner  
**Status**: Approved (Baseline)  

---

## 1. Bối cảnh & Bài toán Nghiệp vụ (Problem Statement)

Người làm tuyển dụng cá nhân (In-house HR hoặc Recruiter kiêm nguồn ngoài/Headhunt) hiện phải thao tác rời rạc trên nhiều công cụ cho mỗi vị trí tuyển dụng:
- **Lưu trữ JD phân mảnh:** JD nội bộ công ty và JD từ nguồn đối tác bên ngoài nằm rải rác trên Google Drive, tin nhắn, file Word/PDF — khó lọc nhanh theo *Lĩnh vực, Ngành, Địa điểm, Kinh nghiệm*.
- **Viết bài đăng tốn thời gian:** Phải tự viết lại cùng một JD cho nhiều nền tảng (Threads, Facebook, LinkedIn), khó tối ưu văn phong chuẩn SEO và hợp thuật toán để tăng tương tác tự nhiên (viral).
- **Thiết kế Poster thủ công:** Mất thời gian chỉnh sửa ảnh tuyển dụng mỗi khi đổi vị trí, mức lương hoặc địa điểm.
- **Đánh giá CV & phản hồi ứng viên thủ công:** Đọc từng CV đối chiếu JD dễ sót tiêu chí bắt buộc; trả lời ứng viên và chuẩn bị câu hỏi phỏng vấn lặp đi lặp lại.

---

## 2. Tầm nhìn & Mục tiêu (Vision & Goals)

Xây dựng một **AI Recruiter Workspace** chạy web cá nhân (vận hành **100% miễn phí** qua GitHub + Vercel + Supabase + Google Docs + Gemini Free Tier), tập trung toàn bộ chu trình tuyển dụng vào một nơi duy nhất:
1. **Kho JD thông minh (Hybrid Google Docs):** Lưu trữ, phân loại đa chiều và đồng bộ 2 chiều cơ bản với Google Docs.
2. **Tăng tốc truyền thông tuyển dụng:** Tự động tạo bài đăng chuẩn thuật toán cho Threads, Facebook, LinkedIn và tạo Poster chỉnh sửa trực tiếp.
3. **Nâng cao chất lượng sàng lọc & trải nghiệm ứng viên:** AI đánh giá CV theo Rubric minh bạch, lưu hồ sơ theo JD và hỗ trợ mẫu phản hồi + câu hỏi phỏng vấn.

---

## 3. Chỉ số Thành công (KPIs & Success Metrics)

| Chỉ số (KPI) | Hiện trạng (Baseline) | Mục tiêu (Target) | Cách đo lường |
| :--- | :--- | :--- | :--- |
| Thời gian tìm & phân loại 1 JD | 5–10 phút tìm thủ công | < 15 giây qua bộ lọc đa chiều | Trải nghiệm thực tế |
| Thời gian viết bài đăng 3 nền tảng | 30–45 phút / JD | < 3 phút / JD (bao gồm rà soát) | Thời gian tạo bài trên hệ thống |
| Thời gian sàng lọc sơ bộ 1 CV | 5–10 phút đọc thủ công | < 30 giây (AI chấm + tóm tắt) | Log chấm CV trên hệ thống |
| Chi phí hạ tầng vận hành | 0 VNĐ | 0 VNĐ (Free Tier trọn bộ) | Hạn mức Vercel / Supabase / Gemini |

---

## 4. Chân dung Người dùng (Target Persona)

### Persona chính: Recruiter / HR Cá nhân (Chủ sở hữu hệ thống)
- **Vai trò:** Người dùng duy nhất (Admin & End User).
- **Mục tiêu:** Quản lý đồng thời JD nội bộ công ty và JD nguồn ngoài; đẩy nhanh tốc độ đăng bài, làm poster, lọc CV và chăm sóc ứng viên chuyên nghiệp.
- **Yêu cầu cốt lõi:** Giao diện gọn, mở được trên máy tính/điện thoại, dữ liệu tập trung, bảo mật thông tin đối tác nguồn ngoài, không phát sinh chi phí thuê server.

---

## 5. Phạm vi Tổng thể (High-Level Scope)

### 5.1. 5 Phân hệ Cốt lõi (In-Scope)
1. **Kho JD & Đồng bộ Google Docs (JD Hub):** Trình soạn thảo giống Google Docs, phân loại theo *Nguồn (Công ty / Nguồn ngoài), Lĩnh vực, Ngành, Địa điểm, Kinh nghiệm, Trạng thái*, hỗ trợ AI bóc tách JD thô và Nhập/Xuất Google Docs.
2. **AI Viết bài Đa nền tảng (Social Post Studio):** Sinh nội dung tuyển dụng chuẩn SEO & thuật toán cho **Threads**, **Facebook** (Wall & Group), **LinkedIn**.
3. **Trình tạo & Chỉnh sửa Poster (Poster Studio):** Tự đổ dữ liệu từ JD vào mẫu Poster, cho phép chỉnh sửa chữ, màu, ảnh nền, logo, tỷ lệ (`1:1`, `4:5`, `9:16`) và xuất PNG.
4. **AI Đánh giá CV (CV Screener):** Tải CV (`PDF/DOCX`) gắn vào JD, chấm Match Score (%), phân tích tiêu chí Đạt/Thiếu, chỉ ra Red flags và tóm tắt hồ sơ.
5. **Trợ lý Giao tiếp Ứng viên & Lưu hồ sơ (Candidate Comms & Mini-Tracker):** Quản lý mẫu phản hồi, AI gợi ý trả lời theo ngữ cảnh, sinh câu hỏi phỏng vấn theo CV, lưu trạng thái ứng viên theo JD.

### 5.2. Ngoài Phạm vi (Out-of-Scope)
- Không xây dựng sàn tuyển dụng công khai (Job Board) cho ứng viên tự đăng ký tài khoản.
- Không hỗ trợ đa công ty / đa tài khoản thuê bao (Multi-tenant SaaS) hay thanh toán.
- Không tự động đăng bài qua API chính thức của Facebook/Threads/LinkedIn (tránh rủi ro khóa tài khoản — chỉ hỗ trợ Copy 1-click & tải ảnh).

---

## 6. Quy tắc Nghiệp vụ Cốt lõi (Core Business Rules)

1. **Quy tắc Bảo mật Nguồn ngoài (Blind JD Rule):** Mọi JD được gắn nhãn `Nguồn ngoài` bắt buộc hỗ trợ tách 2 lớp thông tin: *Thông tin nội bộ* (tên công ty đối tác, liên hệ, ghi chú riêng) và *Bản công khai* (tự động ẩn tên công ty/thông tin nhạy cảm khi đưa sang AI viết bài hoặc tạo Poster).
2. **Quy tắc Hybrid Google Docs:** Dữ liệu JD gốc được lưu trong cơ sở dữ liệu web để tìm kiếm và cho AI xử lý tức thời; người dùng có thể chủ động bấm *Xuất/Đồng bộ sang Google Docs* hoặc *Nhập từ link Google Docs* bất kỳ lúc nào.
3. **Quy tắc Miễn phí & An toàn khóa API:** Toàn bộ mã nguồn lưu trên GitHub (Private), chạy trên Vercel + Supabase Free Tier; mọi khóa API (Gemini, Google OAuth) chỉ được lưu ở biến môi trường máy chủ, tuyệt đối không đưa vào mã nguồn công khai.
