/**
 * Tests for src/core/chart.js — DI wiring regression coverage.
 *
 * getVisibleRange(), scrollToDate(), and symbolInfo() previously called a
 * bare `evaluate` identifier that was never imported into this module
 * (only `evaluate as _evaluate` was imported), so every real call threw
 * `ReferenceError: evaluate is not defined`. These tests prove the fix by
 * injecting a mock evaluate via `_deps` — a ReferenceError would fail the
 * test just like it fails a live call.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleRange, scrollToDate, symbolInfo } from '../src/core/chart.js';

function mockDeps(evaluateImpl) {
  return { _deps: { evaluate: evaluateImpl } };
}

describe('getVisibleRange() — regression for missing evaluate binding', () => {
  it('resolves using the injected evaluate instead of throwing ReferenceError', async () => {
    const evaluate = async () => ({ visible_range: { from: 1, to: 2 }, bars_range: { from: 0, to: 100 } });
    const result = await getVisibleRange(mockDeps(evaluate));
    assert.equal(result.success, true);
    assert.deepEqual(result.visible_range, { from: 1, to: 2 });
  });
});

describe('scrollToDate() — regression for missing evaluate binding', () => {
  it('resolves using the injected evaluate instead of throwing ReferenceError', async () => {
    const calls = [];
    const evaluate = async (expr) => { calls.push(expr); return '60'; };
    const result = await scrollToDate({ date: '2025-01-15', _deps: { evaluate } });
    assert.equal(result.success, true);
    assert.equal(result.date, '2025-01-15');
    assert.ok(calls.length >= 2, 'expected resolution lookup + zoom evaluate calls');
  });
});

describe('symbolInfo() — regression for missing evaluate binding', () => {
  it('resolves using the injected evaluate instead of throwing ReferenceError', async () => {
    const evaluate = async () => ({
      symbol: 'BTCUSD', full_name: 'BYBIT:BTCUSD', exchange: 'Bybit',
      description: 'BTCUSD SPOT', type: 'spot', pro_name: 'BYBIT:BTCUSD',
      typespecs: [], resolution: '60', chart_type: 1,
    });
    const result = await symbolInfo(mockDeps(evaluate));
    assert.equal(result.success, true);
    assert.equal(result.exchange, 'Bybit');
    assert.equal(result.type, 'spot');
  });
});
