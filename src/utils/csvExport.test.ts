import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCsvContent, escapeCsvCell } from './csvExport.ts';

test('escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
  assert.equal(escapeCsvCell('+254713833814'), `"'+254713833814"`);
  assert.equal(escapeCsvCell('-100'), `"'-100"`);
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), `"'@SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('\tmalicious'), `"'\tmalicious"`);
});

test('buildCsvContent prepends UTF-8 BOM and quotes values safely', () => {
  const csv = buildCsvContent(
    ['Order #', 'Customer', 'Total'],
    [['LDF-1001', 'Jane "Mama" Doe', 1500]]
  );
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"Order #","Customer","Total"'));
  assert.ok(csv.includes('"LDF-1001","Jane ""Mama"" Doe","1500"'));
});
