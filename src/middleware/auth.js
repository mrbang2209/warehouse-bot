import pool from '../db/db.js';

export async function authenticateUser(req, res, next) {
  try {
    const telegramId = req.body.message?.from?.id || req.body.callback_query?.from?.id;

    if (!telegramId) {
      return res.status(400).json({ error: 'Missing telegram_id' });
    }

    const result = await pool.query(
      'SELECT id, telegram_id, role, warehouse_id, is_active FROM users WHERE telegram_id = $1',
      [telegramId]
    );

    if (result.rows.length === 0 || !result.rows[0].is_active) {
      return res.status(403).json({ error: 'User not authorized' });
    }

    req.user = result.rows[0];
    next();
  } catch (error) {
    console.error('Auth error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}
