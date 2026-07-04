/**
 * Tests for src/core/data.js — quote_get symbol handling.
 *
 * Regression coverage for the bug where getQuote({ symbol }) echoed the
 * requested symbol string back in the `symbol` field while silently
 * returning bars/description/exchange from the active chart, regardless
 * of whether the requested symbol matched what was on screen.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getQuote } from '../src/core/data.js';

function mockEvaluate({ activeSymbol, description, exchange, type, last }) {
  const calls = [];
  const fn = async (expr) => {
    calls.push(expr);
    // First call in getQuote only reads api.symbol() for the symbol check.
    if (expr.includes('activeSymbol: activeSymbol')) {
      return { activeSymbol, requested: '' };
    }
    // Second call builds the full quote payload.
    return {
      symbol: activeSymbol,
      time: 1700000000,
      open: last, high: last, low: last, close: last, last,
      volume: 1,
      description,
      exchange,
      type,
    };
  };
  fn.calls = calls;
  return fn;
}

describe('getQuote() — active-chart-only symbol contract', () => {
  it('returns quote data for the active chart when symbol is omitted', async () => {
    const evaluate = mockEvaluate({
      activeSymbol: 'BYBIT:BTCUSD', description: 'BTCUSD SPOT', exchange: 'Bybit', type: 'spot', last: 62396.2,
    });
    const result = await getQuote({ _deps: { evaluate } });
    assert.equal(result.success, true);
    assert.equal(result.symbol, 'BYBIT:BTCUSD');
    assert.equal(result.description, 'BTCUSD SPOT');
    assert.equal(result.last, 62396.2);
  });

  it('returns quote data when the requested symbol matches the active chart (with/without exchange prefix)', async () => {
    const evaluate = mockEvaluate({
      activeSymbol: 'BYBIT:BTCUSD', description: 'BTCUSD SPOT', exchange: 'Bybit', type: 'spot', last: 62396.2,
    });
    const result = await getQuote({ symbol: 'BTCUSD', _deps: { evaluate } });
    assert.equal(result.success, true);
    assert.equal(result.symbol, 'BYBIT:BTCUSD');
  });

  it('rejects a requested symbol that differs from the active chart instead of echoing wrong data', async () => {
    const evaluate = async (expr) => {
      if (expr.includes('activeSymbol: activeSymbol')) {
        return { activeSymbol: 'BYBIT:BTCUSD', requested: 'BYBIT:ETHUSD' };
      }
      throw new Error('should not reach the data-fetch evaluate call after a symbol mismatch');
    };
    await assert.rejects(
      () => getQuote({ symbol: 'BYBIT:ETHUSD', _deps: { evaluate } }),
      /only supports the symbol currently active on the chart/,
    );
  });

  it('never returns a mismatched symbol/description pair (no silent echo)', async () => {
    // Guards against the original bug: passing a different symbol must not
    // yield a response whose `symbol` field is the request while `description`/
    // `exchange`/prices still belong to the active BTC chart.
    const evaluate = async (expr) => {
      if (expr.includes('activeSymbol: activeSymbol')) {
        return { activeSymbol: 'BYBIT:BTCUSD', requested: 'BYBIT:ETHUSD' };
      }
      return {
        symbol: 'BYBIT:ETHUSD', // what the old buggy code would have echoed
        description: 'BTCUSD SPOT', // but data still from the active chart
        exchange: 'Bybit',
        last: 62396.2,
      };
    };
    await assert.rejects(() => getQuote({ symbol: 'BYBIT:ETHUSD', _deps: { evaluate } }));
  });
});
