Khi viết SQL query:
1. Luôn đọc src/db/schema.sql trước
2. Chỉ dùng parameterized queries ($1, $2)
3. Luôn có WHERE clause khi UPDATE/DELETE
4. Filter warehouse_id nếu đây là query của nhân viên
5. Test với EXPLAIN ANALYZE trước khi dùng