import fetch from 'node-fetch';
import pool from './src/db/db.js';
import redis from './src/db/redis.js';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TEST_CHAT_ID = process.env.TEST_CHAT_ID; // Your telegram chat ID for testing
const WEBHOOK_URL = process.env.WEBHOOK_URL || 'http://localhost:3000/webhook';

// Helper: Send message as Telegram would
async function simulateWebhook(message) {
  const update = {
    update_id: Date.now(),
    message: {
      message_id: Date.now(),
      from: { id: parseInt(TEST_CHAT_ID), username: 'test_user' },
      chat: { id: parseInt(TEST_CHAT_ID), type: 'private' },
      date: Math.floor(Date.now() / 1000),
      text: message
    }
  };

  const response = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update)
  });

  return response;
}

// Helper: Simulate callback query
async function simulateCallback(callbackData, messageId) {
  const update = {
    update_id: Date.now(),
    callback_query: {
      id: Date.now().toString(),
      from: { id: parseInt(TEST_CHAT_ID), username: 'test_user' },
      message: {
        message_id: messageId,
        chat: { id: parseInt(TEST_CHAT_ID) }
      },
      data: callbackData
    }
  };

  const response = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update)
  });

  return response;
}

// Test TC-01: Full entry
async function testFullEntry() {
  console.log('\n[TC-01] Testing full entry...');
  const response = await simulateWebhook('xe vào 1 chiếc biển 10L2222, xi măng 5 tấn gạch 2 tấn');
  console.log('Response status:', response.status);
  await new Promise(r => setTimeout(r, 3000));
  
  const result = await pool.query(
    'SELECT * FROM inventory_entries WHERE vehicle_id IN (SELECT id FROM vehicles WHERE license_plate = $1) ORDER BY created_at DESC LIMIT 1',
    ['10L2222']
  );
  console.log('DB record:', result.rows.length > 0 ? 'FOUND' : 'NOT FOUND');
  return result.rows.length > 0;
}

// Test TC-03: Invalid message
async function testInvalidMessage() {
  console.log('\n[TC-03] Testing invalid message...');
  const response = await simulateWebhook('hello bot');
  console.log('Response status:', response.status);
  await new Promise(r => setTimeout(r, 2000));
  return response.status === 200;
}

// Test TC-06: Manager query
async function testManagerQuery() {
  console.log('\n[TC-06] Testing manager query...');
  const response = await simulateWebhook('hôm nay nhập bao nhiêu?');
  console.log('Response status:', response.status);
  await new Promise(r => setTimeout(r, 5000));
  return response.status === 200;
}

// Test TC-10: Health check
async function testHealthCheck() {
  console.log('\n[TC-10] Testing health check...');
  const response = await fetch('http://localhost:3000/health');
  const data = await response.json();
  console.log('Health:', data);
  return data.status === 'ok' && data.db === 'ok' && data.redis === 'ok';
}

// Run all tests
async function runTests() {
  console.log('=== Integration Tests ===');
  console.log('TEST_CHAT_ID:', TEST_CHAT_ID);
  
  const results = [];
  
  try {
    results.push({ name: 'TC-01 Full Entry', pass: await testFullEntry() });
    results.push({ name: 'TC-03 Invalid Message', pass: await testInvalidMessage() });
    results.push({ name: 'TC-06 Manager Query', pass: await testManagerQuery() });
    results.push({ name: 'TC-10 Health Check', pass: await testHealthCheck() });
  } catch (error) {
    console.error('Test error:', error);
  }
  
  console.log('\n=== Results ===');
  results.forEach(r => console.log(`${r.pass ? '✅' : '❌'} ${r.name}`));
  
  await pool.end();
  await redis.quit();
}

runTests();
