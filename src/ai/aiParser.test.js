import { jest } from '@jest/globals';
import { classifyIntent, extractEntities, normalizeMaterial, normalizeUnit } from './aiParser.js';

// Mock Anthropic SDK
jest.mock('@anthropic-ai/sdk', () => {
  return {
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn()
      }
    }))
  };
});

describe('aiParser - Normalize Functions', () => {
  test('normalizeMaterial handles typos', () => {
    expect(normalizeMaterial('xi mang')).toBe('xi_mang');
    expect(normalizeMaterial('ximang')).toBe('xi_mang');
    expect(normalizeMaterial('xi măng')).toBe('xi_mang');
    expect(normalizeMaterial('gạch')).toBe('gach');
  });

  test('normalizeUnit handles variations', () => {
    expect(normalizeUnit('tấn')).toBe('tan');
    expect(normalizeUnit('T')).toBe('tan');
    expect(normalizeUnit('khối')).toBe('khoi');
    expect(normalizeUnit('m3')).toBe('khoi');
    expect(normalizeUnit('kí')).toBe('kg');
  });
});

describe('aiParser - classifyIntent', () => {
  let mockCreate;

  beforeEach(() => {
    const Anthropic = (await import('@anthropic-ai/sdk')).default;
    const instance = new Anthropic();
    mockCreate = instance.messages.create;
  });

  test('classifies report_entry correctly', async () => {
    mockCreate.mockResolvedValue({
      content: [{ text: '{"intent":"report_entry"}' }]
    });

    const intent = await classifyIntent('xe vào 1 chiếc biển 10L2222, xi măng 5 tấn');
    expect(intent).toBe('report_entry');
  });

  test('classifies query_data correctly', async () => {
    mockCreate.mockResolvedValue({
      content: [{ text: '{"intent":"query_data"}' }]
    });

    const intent = await classifyIntent('hôm nay nhập bao nhiêu?');
    expect(intent).toBe('query_data');
  });

  test('returns unknown on error', async () => {
    mockCreate.mockRejectedValue(new Error('API error'));
    const intent = await classifyIntent('invalid');
    expect(intent).toBe('unknown');
  });
});

describe('aiParser - extractEntities', () => {
  let mockCreate;

  beforeEach(() => {
    const Anthropic = (await import('@anthropic-ai/sdk')).default;
    const instance = new Anthropic();
    mockCreate = instance.messages.create;
  });

  test('extracts full entry with vehicle and materials', async () => {
    mockCreate.mockResolvedValue({
      content: [{ text: JSON.stringify({
        vehicles: [{ plate: '10L2222', count: 1 }],
        materials: [
          { name: 'xi măng', quantity: 5, unit: 'tấn' },
          { name: 'gạch', quantity: 2, unit: 'tấn' }
        ],
        timestamp: null,
        warehouse: null
      })}]
    });

    const result = await extractEntities('xe vào 1 chiếc biển 10L2222, xi măng 5 tấn gạch 2 tấn');
    expect(result.vehicles).toHaveLength(1);
    expect(result.materials).toHaveLength(2);
    expect(result.materials[0].name).toBe('xi_mang');
    expect(result.materials[0].unit).toBe('tan');
  });

  test('handles missing vehicle plate', async () => {
    mockCreate.mockResolvedValue({
      content: [{ text: JSON.stringify({
        vehicles: [],
        materials: [{ name: 'cát', quantity: 3, unit: 'tấn' }],
        timestamp: null,
        warehouse: null
      })}]
    });

    const result = await extractEntities('nhập 3 tấn cát sáng nay');
    expect(result.vehicles).toHaveLength(0);
    expect(result.materials[0].name).toBe('cat');
  });

  test('handles multiple vehicles', async () => {
    mockCreate.mockResolvedValue({
      content: [{ text: JSON.stringify({
        vehicles: [
          { plate: '50C', count: 1 },
          { plate: '60B', count: 1 }
        ],
        materials: [{ name: 'thép', quantity: 8, unit: 'tấn' }],
        timestamp: null,
        warehouse: null
      })}]
    });

    const result = await extractEntities('2 xe tải, xe 1 biển 50C, xe 2 biển 60B, mỗi xe 4 tấn sắt');
    expect(result.vehicles).toHaveLength(2);
  });

  test('handles unusual units', async () => {
    mockCreate.mockResolvedValue({
      content: [{ text: JSON.stringify({
        vehicles: [],
        materials: [
          { name: 'xi măng', quantity: 100, unit: 'bao' },
          { name: 'cát', quantity: 5, unit: 'khối' }
        ],
        timestamp: null,
        warehouse: null
      })}]
    });

    const result = await extractEntities('100 bao xi măng 50kg, 5 khối cát');
    expect(result.materials[0].unit).toBe('bao');
    expect(result.materials[1].unit).toBe('khoi');
  });

  test('returns empty on error', async () => {
    mockCreate.mockRejectedValue(new Error('API error'));
    const result = await extractEntities('invalid');
    expect(result.vehicles).toEqual([]);
    expect(result.materials).toEqual([]);
  });
});


