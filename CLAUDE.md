# Warehouse AI Chatbot — Project Context

## Stack & Architecture
- Runtime: Node.js 20 + Express
- Database: PostgreSQL 15 (schema ở `src/db/schema.sql`)
- Cache: Redis 7 (session + query cache, TTL 5 phút)
- AI: Claude API via `@anthropic-ai/sdk`
- Bot: Telegram Bot API (webhook mode, NOT polling)
- Language: Tiếng Việt cho user messages, English cho code/comments

## Business Rules (KHÔNG được sai)
- Nhân viên CHỈ được nhập kho của mình (filter by warehouse_id)
- Quản lý CHỈ được đọc (SELECT), KHÔNG bao giờ INSERT/UPDATE/DELETE
- Mọi nhập kho PHẢI qua xác nhận 2 bước trước khi INSERT vào DB
- Inline keyboard confirm phải lưu pending data vào Redis, key = `pending:{telegram_id}`
- Audit log PHẢI ghi trước khi trả response về user

## Code Conventions
- Async/await, không dùng callbacks
- Error handling: try/catch ở mọi DB call và API call
- Env vars: đọc từ process.env, không hardcode
- SQL: parameterized queries ($1, $2...), tuyệt đối không string concat
- File naming: camelCase cho files, UPPER_SNAKE cho constants

## Key Files
- `src/ai/aiParser.js` — intent + entity extraction (gọi Claude API)
- `src/ai/queryEngine.js` — NL → SQL cho manager queries
- `src/bot/botHandler.js` — webhook handler chính
- `src/db/db.js` — pg Pool connection
- `src/middleware/auth.js` — xác thực telegram_id

## Anti-hallucination Rules
- KHÔNG tự đoán schema — luôn đọc `src/db/schema.sql` trước khi viết SQL
- KHÔNG tự đoán biến môi trường — luôn xem `.env.example`
- KHÔNG tạo file mới khi chưa hỏi — chỉ edit file đã có
- Nếu không chắc về một API — hỏi lại, đừng đoán

## Current Sprint (MVP)
- [x] Database schema
- [ ] aiParser.js — đang làm
- [ ] botHandler.js
- [ ] queryEngine.js
- [ ] Docker deploy

## Do NOT
- Dùng `require()` — dùng `import/export` (ESM)
- Dùng `var` — chỉ `const`/`let`
- Commit `.env` file
- Dùng polling mode cho Telegram

## Trước khi viết code, AI PHẢI:
- [ ] Đọc file liên quan trước (schema, existing code)
- [ ] Hỏi nếu không chắc về requirement
- [ ] Không đoán tên biến env — xem .env.example
- [ ] Không tự tạo file mới — hỏi trước
- [ ] Verify import paths thực sự tồn tại

## Khi viết SQL:
- [ ] Đọc schema.sql
- [ ] Parameterized query, không concat string
- [ ] Có transaction nếu nhiều hơn 1 INSERT/UPDATE

## Khi gọi Telegram API:
- [ ] Xem telegramService.js đã có chưa trước khi viết mới
- [ ] Trả 200 ngay, xử lý async sau