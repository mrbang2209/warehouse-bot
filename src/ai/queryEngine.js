import Anthropic from '@anthropic-ai/sdk';
import pool from '../db/db.js';
import redis from '../db/redis.js';
import crypto from 'crypto';

const client = new Anthropic({
  apiKey: process.env.CLAUDE_API_KEY
});

const SCHEMA_CONTEXT = `
-- Warehouses
warehouses: id, name, location, created_at

-- Users
users: id, telegram_id, username, role (manager/staff), warehouse_id, is_active

-- Vehicles
vehicles: id, license_plate, first_seen, last_seen

-- Inventory entries
inventory_entries: id, warehouse_id, user_id, vehicle_id, entry_date, status (pending/confirmed/rejected), notes, created_at, confirmed_at

-- Entry items
entry_items: id, entry_id, material_name, quantity, unit (tan/khoi/bao/cai/kg), created_at
`;

// Validate SQL safety
function validateSQL(sql) {
  const forbidden = ['UPDATE', 'DELETE', 'DROP', 'INSERT', 'ALTER', 'CREATE', 'TRUNCATE', 'GRANT', 'REVOKE'];
  const upper = sql.toUpperCase();

  for (const keyword of forbidden) {
    if (upper.includes(keyword)) {
      throw new Error(`Forbidden SQL keyword: ${keyword}`);
    }
  }

  if (!upper.includes('SELECT')) {
    throw new Error('Only SELECT queries allowed');
  }

  return true;
}

// Build SQL from natural language
export async function buildQuery(userQuestion, userContext) {
  const { warehouse_id, role } = userContext;

  const systemPrompt = `Bạn là SQL generator cho hệ thống kho công trường.

DATABASE SCHEMA:
${SCHEMA_CONTEXT}

QUY TẮC:
- CHỈ tạo câu SELECT, không UPDATE/DELETE/DROP
- LUÔN filter theo warehouse_id = ${warehouse_id} (nếu user là staff)
- Manager (role=manager) có thể xem tất cả kho
- LIMIT 100 rows
- Trả về SQL thuần, không markdown, không giải thích

VÍ DỤ:
"Hôm nay nhập bao nhiêu?" → SELECT SUM(quantity) FROM entry_items ei JOIN inventory_entries ie ON ei.entry_id = ie.id WHERE ie.warehouse_id = ${warehouse_id} AND DATE(ie.entry_date) = CURRENT_DATE AND ie.status = 'confirmed'`;

  try {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 300,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: userQuestion
      }]
    });

    let sql = response.content[0].text.trim();
    sql = sql.replace(/```sql\n?/g, '').replace(/```/g, '').trim();

    validateSQL(sql);
    return sql;
  } catch (error) {
    console.error('buildQuery error:', error);
    throw error;
  }
}

// Format query results for Telegram
export function formatResult(rows, originalQuestion) {
  if (!rows || rows.length === 0) {
    return '📭 Chưa có dữ liệu cho khoảng thời gian này.';
  }

  // Single value result
  if (rows.length === 1 && Object.keys(rows[0]).length === 1) {
    const value = Object.values(rows[0])[0];
    return `📊 Kết quả: ${value || 0}`;
  }

  // Table result
  let result = '📊 Kết quả:\n\n';
  const keys = Object.keys(rows[0]);

  // Header
  result += '```\n';
  result += keys.join(' | ') + '\n';
  result += keys.map(() => '---').join('|') + '\n';

  // Rows
  rows.forEach(row => {
    result += keys.map(k => String(row[k] || '')).join(' | ') + '\n';
  });

  result += '```';
  return result;
}

// Execute query with Redis cache
export async function executeQuery(userQuestion, userContext) {
  try {
    const sql = await buildQuery(userQuestion, userContext);

    // Check cache
    const cacheKey = `query:${crypto.createHash('md5').update(sql).digest('hex')}`;
    const cached = await redis.get(cacheKey);

    if (cached) {
      return formatResult(JSON.parse(cached), userQuestion);
    }

    // Execute query
    const result = await pool.query(sql);

    // Cache for 5 minutes
    await redis.setEx(cacheKey, 300, JSON.stringify(result.rows));

    return formatResult(result.rows, userQuestion);
  } catch (error) {
    console.error('executeQuery error:', error);
    return '❌ Không thể xử lý câu hỏi. Vui lòng thử lại hoặc diễn đạt khác.';
  }
}



