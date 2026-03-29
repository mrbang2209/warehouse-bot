import express from 'express';
import { classifyIntent, extractEntities } from '../ai/aiParser.js';
import { executeQuery } from '../ai/queryEngine.js';
import { sendMessage, sendConfirmKeyboard } from './telegramService.js';
import { authenticateUser } from '../middleware/auth.js';
import pool from '../db/db.js';
import redis from '../db/redis.js';

const router = express.Router();

// Audit log helper
async function logAction(userId, action, details) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, details, created_at) VALUES ($1, $2, $3, NOW())',
      [userId, action, JSON.stringify(details)]
    );
  } catch (error) {
    console.error('Audit log error:', error);
  }
}

// Format entities for confirmation message
function formatConfirmation(entities) {
  let msg = '📋 Xác nhận thông tin nhập kho:\n\n';

  if (entities.vehicles?.length > 0) {
    msg += '🚛 Xe: ' + entities.vehicles.map(v => v.plate).join(', ') + '\n';
  }

  if (entities.materials?.length > 0) {
    msg += '📦 Vật liệu:\n';
    entities.materials.forEach(m => {
      msg += `  • ${m.name}: ${m.quantity} ${m.unit}\n`;
    });
  }

  return msg;
}

// Handle report_entry intent
async function handleReportEntry(chatId, text, user) {
  const entities = await extractEntities(text);

  if (!entities.materials || entities.materials.length === 0) {
    await sendMessage(chatId, '❌ Không tìm thấy thông tin vật liệu. Vui lòng thử lại.');
    return;
  }

  // Save to Redis with 5min TTL
  const pendingId = `pending:${user.telegram_id}:${Date.now()}`;
  await redis.setEx(pendingId, 300, JSON.stringify({ entities, userId: user.id, warehouseId: user.warehouse_id }));

  const confirmMsg = formatConfirmation(entities);
  await sendConfirmKeyboard(chatId, confirmMsg, pendingId);
  await logAction(user.id, 'report_entry_pending', { entities });
}

// Handle confirm callback
async function handleConfirm(chatId, pendingId, user) {
  const data = await redis.get(pendingId);
  if (!data) {
    await sendMessage(chatId, '❌ Dữ liệu đã hết hạn. Vui lòng nhập lại.');
    return;
  }

  const { entities, userId, warehouseId } = JSON.parse(data);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Insert or get vehicle
    let vehicleId = null;
    if (entities.vehicles?.length > 0) {
      const plate = entities.vehicles[0].plate;
      const vResult = await client.query(
        'INSERT INTO vehicles (license_plate) VALUES ($1) ON CONFLICT (license_plate) DO UPDATE SET last_seen = NOW() RETURNING id',
        [plate]
      );
      vehicleId = vResult.rows[0].id;
    }

    // Insert entry
    const entryResult = await client.query(
      'INSERT INTO inventory_entries (warehouse_id, user_id, vehicle_id, status) VALUES ($1, $2, $3, $4) RETURNING id',
      [warehouseId, userId, vehicleId, 'confirmed']
    );
    const entryId = entryResult.rows[0].id;

    // Insert items
    for (const m of entities.materials) {
      await client.query(
        'INSERT INTO entry_items (entry_id, material_name, quantity, unit) VALUES ($1, $2, $3, $4)',
        [entryId, m.name, m.quantity, m.unit]
      );
    }

    await client.query('COMMIT');
    await redis.del(pendingId);
    await sendMessage(chatId, '✅ Đã lưu phiếu nhập kho thành công!');
    await logAction(userId, 'entry_confirmed', { entryId, entities });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Confirm error:', error);
    await sendMessage(chatId, '❌ Lỗi khi lưu dữ liệu. Vui lòng thử lại.');
  } finally {
    client.release();
  }
}

// Handle cancel callback
async function handleCancel(chatId, pendingId, user) {
  await redis.del(pendingId);
  await sendMessage(chatId, '❌ Đã huỷ phiếu nhập kho.');
  await logAction(user.id, 'entry_cancelled', { pendingId });
}

// POST /webhook - main handler
router.post('/webhook', authenticateUser, async (req, res) => {
  // Return 200 immediately
  res.status(200).json({ ok: true });

  const { message, callback_query } = req.body;
  const user = req.user;

  try {
    // Handle callback (confirm/cancel)
    if (callback_query) {
      const chatId = callback_query.message.chat.id;
      const [action, pendingId] = callback_query.data.split(':');

      if (action === 'confirm') {
        await handleConfirm(chatId, `pending:${pendingId}`, user);
      } else if (action === 'cancel') {
        await handleCancel(chatId, `pending:${pendingId}`, user);
      }
      return;
    }

    // Handle text message
    if (message?.text) {
      const chatId = message.chat.id;
      const text = message.text;

      const intent = await classifyIntent(text);

      if (intent === 'report_entry') {
        await handleReportEntry(chatId, text, user);
      } else if (intent === 'query_data') {
        const userContext = { warehouse_id: user.warehouse_id, role: user.role };
        const response = await executeQuery(text, userContext);
        await sendMessage(chatId, response);
        await logAction(user.id, 'query_executed', { question: text });
      } else {
        await sendMessage(chatId, '❓ Không hiểu yêu cầu. Vui lòng thử lại.');
      }
    }
  } catch (error) {
    console.error('Webhook error:', error);
    if (message?.chat?.id) {
      await sendMessage(message.chat.id, '❌ Lỗi hệ thống. Vui lòng thử lại sau.');
    }
  }
});

export default router;



