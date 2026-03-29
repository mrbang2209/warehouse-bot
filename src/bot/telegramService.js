const TELEGRAM_API = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;

export async function sendMessage(chatId, text, options = {}) {
  const response = await fetch(`${TELEGRAM_API}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      ...options
    })
  });
  return response.json();
}

export async function sendConfirmKeyboard(chatId, text, pendingId) {
  return sendMessage(chatId, text, {
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ Xác nhận', callback_data: `confirm:${pendingId}` },
        { text: '❌ Huỷ', callback_data: `cancel:${pendingId}` }
      ]]
    }
  });
}
