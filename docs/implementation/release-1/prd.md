# Product Requirements Document (PRD): Release 1 — MVP Core

**Document Layer**: Implementation Layer  
**Release**: release-1  
**Version**: 1.0  
**Created Date**: 2026-12-24  
**Author**: Senior IT-BA  
**Status**: Approved  
**Quality Score**: 92/100  

---

## 1. Mục tiêu Release & Bối cảnh Kinh doanh

### 1.1. Mục tiêu Release 1
- **Tham chiếu Business Layer:** Tuân thủ mục tiêu trong [BRD](../../business/brd.md) và lộ trình [Roadmap](../../business/roadmap.md).
- **Giá trị bàn giao trong Release 1:** Xây dựng xong lõi làm việc hằng ngày cho Recruiter gồm: **(1) Kho lưu trữ & phân loại JD kiểu Google Docs**, **(2) AI viết bài tuyển dụng chuẩn thuật toán cho Threads / Facebook / LinkedIn**, và **(3) AI đánh giá & chấm điểm CV theo JD** — sẵn sàng chạy miễn phí qua GitHub + Vercel + Supabase + Gemini.

### 1.2. Chỉ số Thành công (KPIs)
| Chỉ số (KPI) | Hiện trạng | Mục tiêu Release 1 | Cách đo |
| :--- | :--- | :--- | :--- |
| Tốc độ lọc tìm đúng JD | 5–10 phút | < 15 giây | Thao tác lọc theo Nguồn / Ngành / Địa điểm / Kinh nghiệm |
| Thời gian sinh bài đăng 3 nền tảng | 30–45 phút | < 3 phút | Bấm tạo bài từ JD đã lưu |
| Thời gian đọc & đánh giá sơ bộ 1 CV | 5–10 phút | < 30 giây | Upload 1 CV và nhận bảng điểm Match Score |
| Tỷ lệ lộ thông tin đối tác nguồn ngoài | Có nguy cơ sót thủ công | 0% | Kiểm tra chế độ Blind JD khi tạo bài đăng |

---

## 2. Người dùng Mục tiêu (Target Persona)

### Persona 1: Recruiter / HR Cá nhân
- **Vai trò:** Chủ sở hữu duy nhất của hệ thống.
- **Mục tiêu trong Release 1:** Lưu trữ gọn toàn bộ JD (nội bộ + nguồn ngoài), tìm lại tức thì khi cần, xuất bài đăng viral trên 3 mạng xã hội và chấm nhanh CV ứng viên gửi về.
- **Nỗi đau hiện tại:** Phải mở nhiều tab Google Drive, tự viết lại JD thành bài đăng nhiều lần, và đọc CV thủ công dễ bỏ sót yêu cầu bắt buộc.

---

## 3. Phạm vi & Ranh giới Hệ thống (Scope & System Boundary)

> **Đồng bộ kiến trúc:** Sơ đồ ranh giới tổng thể được khóa tại [01-system-context.md](../../architecture/01-system-context.md).

### 3.1. Sơ đồ Use Case — Release 1

```mermaid
flowchart LR
    subgraph Actors ["Tác nhân"]
        HR["👤 Recruiter"]
        GDocs["📄 Google Docs / Drive"]
        AI["🤖 Gemini AI"]
    end

    subgraph Release1 ["Phạm vi Release 1 (MVP)"]
        UC1["(Tạo / Sửa / Phân loại JD)"]
        UC2["(AI Bóc tách JD thô)"]
        UC3["(Nhập / Xuất Google Docs)"]
        UC4["(Ẩn danh hóa JD nguồn ngoài)"]
        UC5["(Tạo bài đăng Threads / FB / LinkedIn)"]
        UC6["(Upload & Chấm điểm CV theo JD)"]

        UC1 -.->|extend| UC2
        UC1 -.->|extend| UC3
        UC5 -.->|include| UC4
    end

    HR --> UC1
    HR --> UC5
    HR --> UC6
    UC2 <--> AI
    UC3 <--> GDocs
    UC5 <--> AI
    UC6 <--> AI
```

### 3.2. Định nghĩa Phạm vi
- **In-Scope (Cam kết bàn giao trong Release 1):**
  - Xác thực đăng nhập cá nhân (chỉ chủ sở hữu được truy cập).
  - Kho JD: trình soạn thảo rich-text giống Google Docs, gắn thẻ phân loại (*Nguồn, Lĩnh vực, Ngành, Địa điểm, Kinh nghiệm, Trạng thái*), bộ lọc & tìm kiếm nhanh.
  - Tách thông tin *Nội bộ* và *Bản công khai (Blind JD)* cho JD nguồn ngoài.
  - AI tự động bóc tách thông tin từ văn bản JD dán vào.
  - Nhập nội dung từ link Google Docs (hoặc file `.docx`) và Xuất/Đồng bộ JD sang Google Docs.
  - AI Viết bài tuyển dụng cho 3 nền tảng (**Threads**, **Facebook**, **LinkedIn**) kèm chọn góc tiếp cận và Copy 1-click.
  - AI Đánh giá CV (`PDF/DOCX`) gắn với 1 JD: Match Score (%), phân tích Đạt/Thiếu, Red flags, tóm tắt hồ sơ.
- **Out-of-Scope (Chuyển sang Release 2 & 3):**
  - Trình tạo & chỉnh sửa Poster tuyển dụng (Poster Studio) → *Release 2*.
  - Kho mẫu phản hồi ứng viên, AI gợi ý trả lời tin nhắn & sinh câu hỏi phỏng vấn theo CV → *Release 2*.
  - Bảng Kanban quản lý trạng thái ứng viên (Mini-Tracker) → *Release 2*.
  - Chấm CV hàng loạt (Batch Screening) & Reverse Matching kho CV cũ → *Release 3*.

---

## 4. Luồng Nghiệp vụ Cốt lõi (Core Workflows)

### 4.1. Luồng Tổng thể Release 1 (Happy Path & Xử lý Ngoại lệ)

```mermaid
flowchart TD
    Start(["Bắt đầu"]) --> Login{"Đã đăng nhập chủ sở hữu?"}
    Login -- Chưa --> Auth["Đăng nhập tài khoản cá nhân"]
    Auth --> Dashboard
    Login -- Rồi --> Dashboard["Màn hình Kho JD (Dashboard)"]

    Dashboard --> Action{"Chọn tác vụ"}

    %% Nhánh 1: Quản lý JD
    Action -- "1. Thêm / Quản lý JD" --> CreateMethod{"Cách nhập JD"}
    CreateMethod -- "Gõ trực tiếp" --> Editor["Soạn thảo trên Editor kiểu Google Docs"]
    CreateMethod -- "Dán văn bản thô" --> AIParse["AI tự bóc tách trường phân loại"]
    CreateMethod -- "Từ Google Docs" --> ImportGDoc["Kéo nội dung từ link Google Docs"]
    AIParse --> Editor
    ImportGDoc --> Editor

    Editor --> CheckSource{"JD thuộc Nguồn ngoài?"}
    CheckSource -- Có --> BlindField["Nhập riêng Thông tin nội bộ & bật chế độ Ẩn danh"]
    CheckSource -- Không --> SaveJD["Lưu JD vào Kho & tùy chọn Xuất Google Docs"]
    BlindField --> SaveJD
    SaveJD --> Dashboard

    %% Nhánh 2: Viết bài đăng
    Action -- "2. Viết bài 3 nền tảng" --> SelectJD1["Chọn JD từ Kho"]
    SelectJD1 --> ChoosePlatform["Chọn nền tảng (Threads / FB / LinkedIn) & Góc tiếp cận"]
    ChoosePlatform --> CallAI1["AI sinh bài viết (tự ẩn tên công ty nếu Blind JD)"]
    CallAI1 --> CheckAI1{"AI trả kết quả thành công?"}
    CheckAI1 -- Lỗi / Quá hạn mức --> Err1["Hiển thị thông báo lỗi & nút Thử lại"]
    Err1 --> ChoosePlatform
    CheckAI1 -- Thành công --> ReviewPost["Chỉnh sửa nhẹ & Copy 1-click / Lưu lịch sử"]
    ReviewPost --> End(["Hoàn tất"])

    %% Nhánh 3: Đánh giá CV
    Action -- "3. Đánh giá CV" --> SelectJD2["Chọn JD mục tiêu"]
    SelectJD2 --> UploadCV["Tải file CV (PDF / DOCX)"]
    UploadCV --> ValidateFile{"File hợp lệ và đọc được chữ?"}
    ValidateFile -- Không --> Err2["Báo lỗi định dạng / gợi ý tải PDF rõ chữ"]
    Err2 --> UploadCV
    ValidateFile -- Có --> CallAI2["AI chấm điểm Match Score, Đạt/Thiếu, Red flags"]
    CallAI2 --> CheckAI2{"AI xử lý thành công?"}
    CheckAI2 -- Lỗi --> Err3["Hiển thị lỗi an toàn & giữ nguyên file để thử lại"]
    Err3 --> CallAI2
    CheckAI2 -- Thành công --> ViewReport["Xem báo cáo đánh giá CV chi tiết"]
    ViewReport --> End
```

---

## 5. Yêu cầu Chức năng & Quy tắc Nghiệp vụ (Functional Requirements)

| Mã YC | Tên Chức năng | Mô tả Nghiệp vụ | Quy tắc Nghiệp vụ (Business Rules) | Ưu tiên |
| :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Đăng nhập Cá nhân | Bảo vệ toàn bộ web cho duy nhất chủ sở hữu | Chỉ cho phép email chủ sở hữu đã cấu hình; mọi truy cập chưa đăng nhập đều chuyển về trang Login | P0 (Must) |
| **FR-02** | Kho JD & Bộ lọc Đa chiều | Xem danh sách, tìm kiếm và lọc JD nhanh | Bắt buộc hỗ trợ lọc kết hợp theo: *Nguồn (Công ty / Nguồn ngoài)*, *Lĩnh vực*, *Ngành*, *Địa điểm*, *Kinh nghiệm*, *Trạng thái* | P0 (Must) |
| **FR-03** | Trình soạn thảo JD & Blind JD | Tạo/sửa JD định dạng văn bản sạch giống Google Docs | JD `Nguồn ngoài` có vùng nhập *Ghi chú nội bộ* riêng; khi bật `Ẩn danh`, phần này tuyệt đối không truyền vào bài đăng | P0 (Must) |
| **FR-04** | AI Bóc tách JD thô | Dán đoạn text JD bất kỳ để AI tự điền metadata & làm sạch format | Người dùng luôn được xem trước và chỉnh sửa lại trước khi bấm Lưu | P1 (Should) |
| **FR-05** | Nhập / Xuất Google Docs | Liên kết JD với file trên Google Docs thật | Lưu `google_doc_url` gắn với JD; hỗ trợ xuất file `.docx` làm phương án dự phòng nếu người dùng chưa bật Google OAuth | P1 (Should) |
| **FR-06** | AI Viết bài 3 Nền tảng | Sinh bài đăng tối ưu cho Threads, Facebook, LinkedIn từ 1 JD | Mỗi nền tảng có quy tắc định dạng riêng (Threads: ngắn/kéo reply; FB: dễ quét/tránh bóp reach; LinkedIn: chuyên nghiệp/hashtag SEO); lưu lại các bản đã tạo theo JD | P0 (Must) |
| **FR-07** | AI Đánh giá CV theo JD | Tải 1 file CV (`PDF/DOCX`) và đối chiếu với JD đã chọn | Trả về cấu trúc cố định: `Match Score (0–100%)`, `Tiêu chí Đạt`, `Tiêu chí Thiếu`, `Red flags`, `Tóm tắt 3–5 dòng`; từ chối file > 5MB hoặc sai định dạng | P0 (Must) |
| **FR-08** | Xử lý Lỗi & Hạn mức Free Tier | Thông báo thân thiện khi Gemini API chạm giới hạn phút/ngày | Không làm mất dữ liệu đang nhập; hiển thị rõ lý do và nút *Thử lại* | P0 (Must) |

> 💡 **Implementation Handoff:** Các yêu cầu `FR-01` đến `FR-08` sẽ được phân rã thành User Stories chuẩn INVEST + Given-When-Then tại `docs/implementation/release-1/backlog/` trước khi lập trình.

---

## 6. Rào chắn Kiến trúc cho Release 1 (Architecture Guardrails)

> ⛔ **Bắt buộc tuân thủ Single Source of Truth:** Khi thiết kế kỹ thuật và viết code cho Release 1, mọi quyết định phải bám sát tầng Architecture:

- **System Context & Boundaries:** Tuân thủ [01-system-context.md](../../architecture/01-system-context.md) — không mở rộng sang multi-tenant, không để lộ khóa API ở phía Client.
- **Data Architecture:** Sẽ được định nghĩa tại `docs/architecture/05-data-architecture.md` trước khi tạo bảng trên Supabase.
- **Security & Auth:** Tuân thủ nguyên tắc Single-Owner Access Guard và Blind JD Invariant trong [01-system-context.md](../../architecture/01-system-context.md).

---

## 7. Nhật ký Câu hỏi Mở (Open Questions Log)

| Mã OQ | Câu hỏi Nghiệp vụ | Người quyết định | Trạng thái | Kết luận (Resolution) |
| :--- | :--- | :--- | :--- | :--- |
| `OQ-01` | Quy trình lưu JD với Google Docs (Hybrid vs 100% Docs vs Export `.docx`)? | Owner | `[x] Resolved` | **Hybrid:** Lưu & soạn trên web để lọc/AI nhanh + hỗ trợ Nhập/Xuất Google Docs (kèm fallback `.docx`). |
| `OQ-02` | Quy tắc xử lý JD nguồn ngoài (ẩn danh tên công ty đối tác)? | Owner | `[x] Resolved` | Tách 2 lớp: Thông tin nội bộ & Bản công khai (tự động ẩn tên công ty khi viết bài/làm poster). |
| `OQ-03` | Có lưu lịch sử ứng viên sau khi chấm CV hay không? | Owner | `[x] Resolved` | Có lưu lịch sử chấm CV gắn với JD; bảng quản lý trạng thái đầy đủ (Mini-Tracker) triển khai ở Release 2. |
| `OQ-04` | Phạm vi Release 1 (MVP) gồm những phân hệ nào? | Owner | `[x] Resolved` | Release 1: Kho JD + AI Viết bài 3 kênh + AI Chấm CV. Release 2: Poster Studio + Giao tiếp & Lưu ứng viên. |

---

## 8. Kế hoạch Chuyển giao Bước tiếp theo (Handoff Plan)

1. **Thiết kế Kiến trúc Kỹ thuật & CSDL (`system-design`):** Tạo `docs/architecture/02-high-level-architecture.md` và `docs/architecture/05-data-architecture.md` (thiết kế bảng Supabase, luồng gọi Gemini & Google Docs).
2. **Phân rã Backlog (`user-story-ac-writer`):** Nếu cần chi tiết hóa tiêu chí kiểm thử từng màn hình vào `docs/implementation/release-1/backlog/`.
3. **Khởi tạo mã nguồn MVP (Next.js + Tailwind CSS + Supabase + Gemini)** ngay trong thư mục gốc repo này và deploy lên Vercel.
