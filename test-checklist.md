# End-to-End Test Checklist - Warehouse Telegram Bot

## Pre-deployment Testing

### Setup
- [ ] Test bot token hoạt động
- [ ] Database có seed data (2 kho, 3 users)
- [ ] Redis đang chạy
- [ ] Claude API key valid

---

## NHÂN VIÊN (Staff Role)

### TC-01: Nhập kho đầy đủ thông tin
**Input:** "xe vào 1 chiếc biển 10L2222, xi măng 5 tấn gạch 2 tấn"
- [ ] Bot trả về inline keyboard với thông tin đúng
- [ ] Bấm "Xác nhận" → thông báo thành công
- [ ] Check DB: `inventory_entries` có record mới với status='confirmed'
- [ ] Check DB: `entry_items` có 2 rows (xi_mang, gach)
- [ ] Check DB: `vehicles` có biển số 10L2222

### TC-02: Nhập kho thiếu biển số
**Input:** "nhập 3 tấn cát sáng nay"
- [ ] Bot vẫn extract được materials
- [ ] Inline keyboard hiển thị, không có thông tin xe
- [ ] Confirm thành công, vehicle_id = NULL

### TC-03: Tin nhắn sai định dạng
**Input:** "hello bot"
- [ ] Bot không crash
- [ ] Trả về "❓ Không hiểu yêu cầu"

### TC-04: Bấm Huỷ sau extract
**Input:** "xe vào biển 50C, thép 4 tấn" → Bấm "❌ Huỷ"
- [ ] Bot thông báo "Đã huỷ phiếu nhập kho"
- [ ] Check Redis: key `pending:*` đã bị xóa
- [ ] Check DB: không có record mới trong `inventory_entries`

### TC-05: User không có quyền
**Telegram ID:** 999999999 (không có trong DB)
- [ ] Webhook trả 403
- [ ] Bot không phản hồi gì

---

## QUẢN LÝ (Manager Role)

### TC-06: Query hôm nay
**Input:** "hôm nay nhập bao nhiêu?"
- [ ] Bot trả về số liệu (hoặc "Chưa có dữ liệu")
- [ ] Không crash nếu kết quả rỗng

### TC-07: Query theo vật liệu
**Input:** "tuần này xi măng nhập tổng bao nhiêu tấn?"
- [ ] SQL được generate đúng (filter material_name, date range)
- [ ] Kết quả format đẹp

### TC-08: Query kết quả rỗng
**Input:** "tháng trước nhập bao nhiêu?" (giả sử chưa có data)
- [ ] Bot trả "📭 Chưa có dữ liệu cho khoảng thời gian này"
- [ ] Không crash

---

## EDGE CASES

### TC-09: Claude API timeout
**Setup:** Tạm thời block Claude API endpoint
- [ ] Bot trả "❌ Không thể xử lý câu hỏi"
- [ ] Process không crash
- [ ] Webhook vẫn trả 200

### TC-10: Database down
**Setup:** Stop postgres container
- [ ] Health check trả `status: "degraded"`
- [ ] Bot báo lỗi hệ thống
- [ ] Process không crash

### TC-11: Message quá dài (>4096 chars)
**Setup:** Query trả về 200 rows
- [ ] Bot cắt message hoặc báo "Kết quả quá lớn"
- [ ] Không bị Telegram reject

### TC-12: Duplicate update từ Telegram
**Setup:** Gửi cùng 1 update_id 2 lần
- [ ] Chỉ insert 1 record vào DB
- [ ] Idempotent behavior

---

## Performance

- [ ] Response time < 3s cho report_entry
- [ ] Response time < 5s cho query_data
- [ ] Redis cache hoạt động (query lần 2 nhanh hơn)
