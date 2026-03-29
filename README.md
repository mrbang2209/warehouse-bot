# Warehouse Bot - Telegram Bot quản lý kho công trường

## Quick Start

### 1. Setup môi trường
```bash
cp .env.example .env
# Sửa các giá trị trong .env
```

### 2. Deploy với Docker
```bash
docker-compose up -d
```

### 3. Setup Telegram webhook
```bash
source .env
bash docker/setup-webhook.sh
```

### 4. Kiểm tra health
```bash
curl http://localhost/health
```

## Deploy lên VPS

### Yêu cầu
- VPS $10/tháng (2GB RAM, 1 CPU)
- Ubuntu 22.04
- Domain đã trỏ về VPS

### Các bước

1. Cài Docker:
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```

2. Clone repo và setup:
```bash
git clone <repo-url>
cd warehouse-bot
cp .env.example .env
nano .env  # Sửa config
```

3. Start services:
```bash
docker-compose up -d
```

4. Setup webhook:
```bash
bash docker/setup-webhook.sh
```

## Backup không dùng Docker (PM2)

```bash
npm install
npm install -g pm2
pm2 start ecosystem.config.json
pm2 save
pm2 startup
```

## Monitoring

- Health: `curl http://localhost/health`
- Logs: `docker-compose logs -f app`
- PM2: `pm2 logs warehouse-bot`
