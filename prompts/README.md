# Kho quản lý phiên bản prompt

- [`system/`](system/) lưu các phiên bản prompt dùng trong thiết kế và đánh giá. Hai bản hiện có là [F02](system/F02_intent_sentiment_v2.txt) cho phân loại và [F04](system/F04_reply_generator_v1.txt) cho gợi ý trả lời. App Chương 6 định nghĩa prompt chạy thực tế trong [dịch vụ AI](../chapter-06-ai-for-software-development/replymind-app/src/lib/ai-service.ts).
- [`meta_agent/`](meta_agent/) lưu meta prompt, biên bản tương tác và quyết định theo chương. Bản chuẩn của minh chứng P6.1 và P6.2 nằm tại [`chapter_06/`](meta_agent/chapter_06/). Nhật ký dọn dẹp nằm tại [`codebase_cleanup_log.md`](meta_agent/codebase_cleanup_log.md).

Đặt tên prompt theo `snake_case`. Ghi rõ phiên bản, mục đích, schema đầu ra và tham số nội suy `{{TEN_THAM_SO}}`. Prompt suy luận tự động phải yêu cầu JSON khớp schema. Khi lưu minh chứng, giữ nguyên prompt gốc và biên bản phê duyệt.
