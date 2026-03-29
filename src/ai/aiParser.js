import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.CLAUDE_API_KEY
});

const SYSTEM_PROMPT = `Bạn là AI phân tích tin nhắn tiếng Việt từ nhân viên kho công trường.

NHIỆM VỤ:
1. Phân loại intent: report_entry (báo cáo nhập kho), query_data (hỏi dữ liệu), confirm (xác nhận), cancel (hủy), unknown
2. Trích xuất entities: biển số xe, vật liệu, số lượng, đơn vị, thời gian

QUY TẮC:
- Biển số xe: format Việt Nam (VD: 51F-12345, 10L2222)
- Vật liệu: xi_mang, gach, cat, thep, da
- Đơn vị: tan, khoi, bao, cai, kg
- Xử lý typo: "xi mang"/"ximang" → "xi_mang", "gạch"/"gach" → "gach"
- Số lượng: parse cả số và chữ ("5 tấn", "năm tấn")

OUTPUT: JSON thuần, không markdown, không giải thích.`;

// Normalize material names
const MATERIAL_MAP = {
  'xi mang': 'xi_mang', 'ximang': 'xi_mang', 'xi măng': 'xi_mang',
  'gạch': 'gach', 'gach': 'gach',
  'cát': 'cat', 'cat': 'cat',
  'thép': 'thep', 'thep': 'thep',
  'đá': 'da', 'da': 'da'
};

// Normalize units
const UNIT_MAP = {
  'tấn': 'tan', 'tan': 'tan', 't': 'tan', 'T': 'tan',
  'khối': 'khoi', 'khoi': 'khoi', 'm3': 'khoi',
  'bao': 'bao',
  'cái': 'cai', 'cai': 'cai',
  'kg': 'kg', 'kí': 'kg', 'ki': 'kg'
};

export function normalizeMaterial(raw) {
  const lower = raw.toLowerCase().trim();
  return MATERIAL_MAP[lower] || lower.replace(/\s+/g, '_');
}

export function normalizeUnit(raw) {
  const lower = raw.toLowerCase().trim();
  return UNIT_MAP[lower] || lower;
}

export async function classifyIntent(text) {
  try {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 100,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: `Phân loại intent của tin nhắn này:\n"${text}"\n\nTrả về JSON: {"intent": "report_entry|query_data|confirm|cancel|unknown"}`
      }]
    });

    const result = JSON.parse(response.content[0].text);
    return result.intent;
  } catch (error) {
    console.error('classifyIntent error:', error);
    return 'unknown';
  }
}

export async function extractEntities(text) {
  try {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: `Trích xuất entities từ tin nhắn:\n"${text}"\n\nTrả về JSON:\n{"vehicles":[{"plate":"","count":1}],"materials":[{"name":"","quantity":0,"unit":""}],"timestamp":null,"warehouse":null}`
      }]
    });

    const raw = JSON.parse(response.content[0].text);

    // Normalize materials and units
    if (raw.materials) {
      raw.materials = raw.materials.map(m => ({
        name: normalizeMaterial(m.name),
        quantity: parseFloat(m.quantity),
        unit: normalizeUnit(m.unit)
      }));
    }

    return raw;
  } catch (error) {
    console.error('extractEntities error:', error);
    return { vehicles: [], materials: [], timestamp: null, warehouse: null };
  }
}
