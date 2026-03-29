#!/bin/bash

set -e

if [ -z "$TELEGRAM_BOT_TOKEN" ] || [ -z "$TELEGRAM_WEBHOOK_URL" ]; then
  echo "Error: TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_URL must be set"
  exit 1
fi

echo "Setting Telegram webhook to: $TELEGRAM_WEBHOOK_URL"

curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"${TELEGRAM_WEBHOOK_URL}\"}"

echo ""
echo "Webhook set successfully!"
