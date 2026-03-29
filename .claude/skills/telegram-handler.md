Khi viết Telegram webhook handler:
1. Trả sendStatus(200) NGAY sau khi nhận request
2. Xử lý async AFTER trả 200
3. Luôn handle cả message và callback_query
4. Pending data → Redis với key `pending:{telegram_id}` TTL 10 phút
5. Audit log trước khi respond
```

Dùng trong session:
```
/write-sql  # gọi skill
hoặc Claude tự detect khi bạn hỏi về SQL