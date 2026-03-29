# Local Testing với Ngrok - Step by Step

## Bước 1: Cài đặt dependencies

```bash
# Cài ngrok (macOS)
brew install ngrok

# Hoặc download từ https://ngrok.com/download

# Cài Node.js dependencies
npm install
```

## Bước 2: Setup database local

```bash
# Start PostgreSQL và Redis
docker-compose up -d postgres redis

# Đợi services khởi động
sleep 5

# Chạy migration
docker exec -i warehouse-bot-postgres-1 psql -U warehouse_user -d warehouse_bot < src/db/schema.sql
```

## Bước 3: Config môi trường

```bash
# Copy .env
cp .env.example .env

# Sửa .env với config local
cat > .env << 'EOF'
NODE_ENV=development
PORT=3000

TELEGRAM_BOT_TOKEN=your_bot_token_here
TELEGRAM_WEBHOOK_URL=https://your-ngrok-url.ngrok.io/webhook

CLAUDE_API_KEY=AIzaSyAepXgjWEYm6XbdP4HIL6sifpfJ9a46www

DB_HOST=localhost
DB_PORT=5432
DB_NAME=warehouse_bot
DB_USER=warehouse_user
DB_PASSWORD=change_this_password

REDIS_URL=redis://localhost:6379
EOF

# Thay your_bot_token_here và your_claude_api_key
```

## Bước 4: Start ngrok

```bash
# Terminal 1: Start ngrok
ngrok http 3000

# Copy HTTPS URL (ví dụ: https://abc123.ngrok.io)
```

## Bước 5: Update webhook URL

```bash
# Sửa .env với ngrok URL
nano .env
# TELEGRAM_WEBHOOK_URL=https://abc123.ngrok.io/webhook

# Hoặc dùng sed
sed -i '' 's|TELEGRAM_WEBHOOK_URL=.*|TELEGRAM_WEBHOOK_URL=https://abc123.ngrok.io/webhook|' .env
```

## Bước 6: Start app

```bash
# Terminal 2: Start Node.js app
npm start

# Đợi thấy: "Server running on port 3000"
```

## Bước 7: Set Telegram webhook

```bash
# Terminal 3: Set webhook
source .env
bash docker/setup-webhook.sh

# Kết quả: {"ok":true,"result":true,"description":"Webhook was set"}
```

## Bước 8: Test bot

```bash
# Mở Telegram, tìm bot của bạn
# Gửi tin nhắn: "xe vào biển 10L2222, xi măng 5 tấn"

# Check logs ở Terminal 2 để thấy request
```

## Bước 9: Verify database

```bash
# Check data đã vào DB
docker exec -it warehouse-bot-postgres-1 psql -U warehouse_user -d warehouse_bot

# SQL queries
SELECT * FROM users;
SELECT * FROM inventory_entries ORDER BY created_at DESC LIMIT 5;
SELECT * FROM entry_items ORDER BY created_at DESC LIMIT 5;
SELECT * FROM vehicles;

# Exit: \q
```

## Bước 10: Test health check

```bash
curl http://localhost:3000/health | jq
```

## Troubleshooting

### Bot không phản hồi
```bash
# Check webhook info
curl "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo"

# Check ngrok logs (Terminal 1)
# Check app logs (Terminal 2)
```

### Database connection error
```bash
# Check postgres running
docker ps | grep postgres

# Test connection
psql -h localhost -U warehouse_user -d warehouse_bot
```

### Redis error
```bash
# Check redis
docker exec -it warehouse-bot-redis-1 redis-cli ping
```
