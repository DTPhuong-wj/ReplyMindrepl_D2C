# Nhật ký dọn dẹp cấu trúc ReplyMind

Ngày thực hiện **01/12/2026**. Phạm vi theo danh sách kiểm toán đã được phê duyệt.

## Tệp đã loại bỏ hoặc hợp nhất

| Đường dẫn | Kết quả |
|---|---|
| `replymind-app/.next/` | Xóa 86 tệp từ các lần chạy cũ và bỏ theo dõi 93 đường dẫn trong Git. Bản build kiểm chứng được sinh lại và nằm dưới ignore. |
| `replymind-app/node_modules/` | Xóa 14.160 tệp cài đặt cũ và bỏ theo dõi toàn bộ các đường dẫn tương ứng trong Git. Sau đó cài lại từ lockfile để kiểm chứng. |
| `replymind-app/tsconfig.tsbuildinfo` và `replymind-app/next-env.d.ts` | Xóa bản cũ. TypeScript và Next.js sinh lại các tệp cần thiết dưới ignore. |
| `replymind-app/src/lib/utils.ts` | Xóa mô-đun không còn caller. Gỡ `clsx` và `tailwind-merge` khỏi manifest và lockfile. |
| `.npmrc` ở gốc | Chuyển cấu hình cài đặt cần thiết sang `replymind-app/.npmrc`, cạnh lockfile. |
| `chapter-06-ai-for-software-development/prompts/01_p6.1_implementation_log.md` | Bỏ bản sao sau khi đối chiếu SHA-256. Giữ [bản chuẩn](chapter_06/01_p6.1_implementation_log.md) và liên kết từ chỉ mục Chương 6. |
| `chapter-06-ai-for-software-development/prompts/02_p6.2_upgrade_3_deliverables.md` | Bỏ bản sao sau khi đối chiếu SHA-256. Giữ [bản chuẩn](chapter_06/02_p6.2_upgrade_3_deliverables.md) và liên kết từ chỉ mục Chương 6. |

Tổng cộng **14.253 đường dẫn sinh tự động** được bỏ theo dõi trong Git. Các thay đổi này nằm trong index, chưa commit. Ứng dụng gốc cũ, schema gốc, seed gốc, runner Chương 2 và test stub đã vắng mặt trước đợt dọn. Các tài liệu và prompt lịch sử đã được Git lưu từ trước vẫn có thể tra cứu trong lịch sử. Trạng thái thiếu ảnh được liệt kê trong `evidence/README_EVIDENCE.md` của Chương 6 có từ trước đợt dọn.

## Cấu trúc và ranh giới hiện hành

- App Router, lockfile, Prisma MySQL, seed và tệp mẫu môi trường cùng nằm trong `chapter-06-ai-for-software-development/replymind-app/`. Ứng dụng dùng một tệp `.env` cục bộ đã được ignore.
- Hợp đồng tin nhắn, đính kèm, thẻ đơn và bản nháp nằm trong `src/types/chat.ts`. Luồng lưu và bổ sung phân tích tin nhắn nằm trong `src/services/chat.service.ts`. Logic MySQL dùng chung cho đơn và giao dịch tạo phiếu hoàn tiền nằm trong `src/services/db/order.service.ts`.
- Các URL hiện hành được giữ. `/customer` là cửa hàng và chat widget. `/workspace`, `/kb` và `/dashboard` là các trang hỗ trợ và quản trị của MVP. `/login` tiếp tục là điểm vào. Bản nháp AI chỉ được gửi qua thao tác của nhân viên.
- [README gốc](../../README.md) và [hướng dẫn cài đặt](../../SETUP_GUIDE.md) dùng cùng cấu trúc và quy trình thiết lập. OpenAPI Chương 5 vẫn là tài liệu thiết kế lịch sử.

```text
replymind/
├── .gitignore
├── AGENTS.md
├── README.md
├── SETUP_GUIDE.md
├── chapter-01-ai-in-software-engineering/
│   └── docs/
├── chapter-02-prompt-engineering/
│   └── docs/
├── chapter-03-ai-for-requirements-product-analysis/
│   └── docs/
├── chapter-04-ai-for-product-design/
│   ├── design/concepts/
│   ├── docs/
│   └── prototype/
├── chapter-05-ai-for-software-design-architecture/
│   ├── design/
│   ├── docs/decisions/
│   └── evidence/
├── chapter-06-ai-for-software-development/
│   ├── docs/
│   ├── evidence/
│   ├── prompts/README.md
│   └── replymind-app/
│       ├── .env.example
│       ├── .npmrc
│       ├── next.config.mjs
│       ├── package.json
│       ├── package-lock.json
│       ├── postcss.config.mjs
│       ├── tailwind.config.ts
│       ├── tsconfig.json
│       ├── prisma/
│       │   ├── schema.prisma
│       │   └── seed.ts
│       └── src/
│           ├── app/
│           │   ├── api/
│           │   ├── customer/
│           │   ├── dashboard/
│           │   ├── kb/
│           │   ├── login/
│           │   ├── workspace/
│           │   ├── globals.css
│           │   ├── layout.tsx
│           │   └── page.tsx
│           ├── components/chat/
│           ├── lib/
│           ├── services/
│           │   ├── chat.service.ts
│           │   └── db/order.service.ts
│           └── types/chat.ts
└── prompts/
    ├── README.md
    ├── meta_agent/
    │   ├── chapter_01/ … chapter_06/
    │   └── codebase_cleanup_log.md
    └── system/
```

Cây trên thể hiện cấu trúc mã nguồn và tài liệu, bỏ qua Git metadata và các tệp cục bộ dưới ignore.

## Kết quả kiểm chứng

| Kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` | Đạt. |
| `npx tsc --noEmit --noUnusedLocals --noUnusedParameters --incremental false` | Đạt. |
| `npm run build` | Đạt với Next.js 14.2.35. Sandbox chặn thao tác ghi build lần đầu. Lần chạy được cấp quyền tạo đủ 19 trang và route trong báo cáo build. |
| `npx prisma validate` | Đạt với schema MySQL của Chương 6. |
| Smoke test trên build production qua loopback | `/` trả 307 đến `/login`. `/login`, `/customer`, `/workspace`, `/kb` và `/dashboard` trả 200. `/store` và `/admin` trả 404 theo cấu trúc route từ trước. |
| HTTP API AI | Phân tích chạy được bằng fallback khi khóa LLM để trống. Endpoint gợi ý trả 400 cho payload thiếu ID hội thoại. |
| AI Tool Calling với Prisma giả lập | Nhận diện mã đơn, chuẩn hóa và lọc theo thương hiệu, bỏ mục đơn không hợp lệ và đưa mã vận đơn vào bản nháp. |

Chưa kiểm tra đăng nhập bằng tài khoản thật, giao dịch MySQL trực tiếp hoặc gọi nhà cung cấp LLM. Không chạy đẩy schema, seed hay gửi tin nhắn trong lượt kiểm chứng này.
