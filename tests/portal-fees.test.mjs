import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFeeSummary } from '../lib/portal/protocol.mjs';

test('fee summary reads the feeHeads rows JIIT now sends', () => {
  const result = normalizeFeeSummary({
    feeHeads: [
      { stynumber: 1, stytypedesc: 'Regular', academicyear: '2025-26', feeamount: 100, receiveamount: 60, dueamount: 40 },
      { stynumber: 2, stytypedesc: 'Regular', academicyear: '2025-26', feeamount: 50, receiveamount: 50, dueamount: 0 },
    ],
  });
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].semester, 'Semester 1');
  assert.deepEqual(result.totals, { amount: 150, received: 110, due: 40 });
});

test('fee summary still reads the older feesummarydata rows', () => {
  const result = normalizeFeeSummary({ feesummarydata: [{ semestercode: '2025ODDSEM', feeamount: 10, receiveamount: 10, dueamount: 0 }] });
  assert.equal(result.rows[0].semester, '2025ODDSEM');
});
