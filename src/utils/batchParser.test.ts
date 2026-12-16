import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDelimiter,
  extractItemsFromCsv,
  parseCsvString,
  parseMultilineText,
  sanitizeFileName,
} from './batchParser';

test('parseMultilineText splits newlines into distinct codes and skips blank lines', () => {
  const input = 'SKU-001\n\n  SKU-002  \r\nSKU-003\n   \nSKU-002';
  const all = parseMultilineText(input, { deduplicate: false });
  assert.equal(all.length, 4);
  assert.deepEqual(
    all.map((i) => i.value),
    ['SKU-001', 'SKU-002', 'SKU-003', 'SKU-002']
  );

  const unique = parseMultilineText(input, { deduplicate: true });
  assert.equal(unique.length, 3);
  assert.deepEqual(
    unique.map((i) => i.value),
    ['SKU-001', 'SKU-002', 'SKU-003']
  );
});

test('parseCsvString handles quoted fields with commas and escaped quotes', () => {
  const csvText = [
    'code,description,bin',
    '"SN-100","Valve, 24V ""Pro""","A-1"',
    'SN-101,Motor Controller,B-2',
  ].join('\n');

  assert.equal(detectDelimiter(csvText), ',');
  const parsed = parseCsvString(csvText, 'parts.csv');
  assert.deepEqual(parsed.headers, ['code', 'description', 'bin']);
  assert.equal(parsed.rows.length, 3);
  assert.equal(parsed.rows[1][1], 'Valve, 24V "Pro"');

  const items = extractItemsFromCsv(parsed, {
    hasHeader: true,
    valueColumnIndex: 0,
    labelColumnIndex: 1,
  });
  assert.equal(items.length, 2);
  assert.equal(items[0].value, 'SN-100');
  assert.equal(items[0].label, 'Valve, 24V "Pro"');
  assert.equal(items[1].value, 'SN-101');
  assert.equal(items[1].label, 'Motor Controller');
});

test('parseCsvString detects semicolon-delimited European CSVs', () => {
  const csvText = 'id;name\n1001;Alpha\n1002;Beta';
  assert.equal(detectDelimiter(csvText), ';');
  const parsed = parseCsvString(csvText);
  const items = extractItemsFromCsv(parsed, {
    hasHeader: true,
    valueColumnIndex: 0,
    labelColumnIndex: null,
  });
  assert.equal(items.length, 2);
  assert.equal(items[0].value, '1001');
  assert.equal(items[1].value, '1002');
});

test('sanitizeFileName produces deterministic safe filenames', () => {
  assert.equal(
    sanitizeFileName('https://example.org/item?a=1&b=2', 0, 'png'),
    '001_https_example.org_item_a_1_b_2.png'
  );
  assert.equal(sanitizeFileName('SKU-42', 11, 'svg'), '012_SKU-42.svg');
});
