import assert from 'node:assert/strict';
import { calculateFinancials } from './src/financial-engine.js';
const result = calculateFinancials(
  [{ currency:'USD', quantity:5, buyPrice:10, currentPrice:12 }],
  [
    { id:'1', date:'2026-01-01', type:'Buy', holdingId:'a', currency:'USD', quantity:10, price:10 },
    { id:'2', date:'2026-01-02', type:'Sell', holdingId:'a', currency:'USD', quantity:4, price:12 },
    { id:'3', date:'2026-01-03', type:'Dividend', currency:'USD', price:5 },
    { id:'4', date:'2026-01-04', type:'Fee', currency:'USD', price:2 },
    { id:'5', date:'2026-01-05', type:'Deposit', currency:'USD', price:100 },
    { id:'6', date:'2026-01-06', type:'Withdrawal', currency:'USD', price:20 }
  ]
);
const usd = result.currencies[0];
assert.equal(usd.realized, 8);
assert.equal(usd.unrealized, 10);
assert.equal(usd.dividends, 5);
assert.equal(usd.fees, 2);
assert.equal(usd.netProfit, 21);
assert.equal(usd.cashNetFlow, 31);
assert.equal(result.unmatchedSales, 0);
console.log('Financial engine tests passed.');

// Multiple buys must use moving weighted-average cost, and partial sells match only available units.
const weighted = calculateFinancials([], [
  { id:'a', date:'2026-02-01', type:'Buy', holdingId:'h1', currency:'TZS', quantity:10, price:100 },
  { id:'b', date:'2026-02-02', type:'Buy', holdingId:'h1', currency:'TZS', quantity:10, price:200 },
  { id:'c', date:'2026-02-03', type:'Sell', holdingId:'h1', currency:'TZS', quantity:5, price:250 },
  { id:'d', date:'2026-02-04', type:'Sell', holdingId:'h1', currency:'TZS', quantity:20, price:300 }
]);
const tzs = weighted.currencies.find(x => x.currency === 'TZS');
assert.equal(tzs.realized, 2750); // first sale: 500 profit; second: 2250 profit
assert.equal(tzs.matchedSellQuantity, 20);
assert.equal(tzs.unmatchedSellQuantity, 5);
assert.equal(weighted.unmatchedSales, 5);

// Currencies remain separate and a zero-quantity holding contributes no market value.
const multi = calculateFinancials([
  { currency:'USD', quantity:0, buyPrice:10, currentPrice:20 },
  { currency:'EUR', quantity:2, buyPrice:5, currentPrice:7 }
], []);
assert.equal(multi.currencies.find(x => x.currency === 'USD').marketValue, 0);
assert.equal(multi.currencies.find(x => x.currency === 'EUR').marketValue, 14);
console.log('Financial engine edge-case tests passed.');

// A sale of units that were part of an opening position (no Buy transaction) uses the stored average cost.
const opening = calculateFinancials(
  [{ currency:'USD', quantity:6, buyPrice:10, currentPrice:15 }],
  [{ id:'z', date:'2026-03-01', type:'Sell', holdingId:'h', currency:'USD', quantity:4, price:20, basis:10 }]
).currencies[0];
assert.equal(opening.realized, 40);
assert.equal(opening.unrealized, 30);
assert.equal(opening.netProfit, 70);
assert.equal(opening.saleProceeds, 80);
console.log('Opening-position sale test passed.');

// A sale that did not update the holding must not add realized profit (it would be counted twice with unrealized).
const notApplied = calculateFinancials(
  [{ currency:'USD', quantity:10, buyPrice:10, currentPrice:15 }],
  [{ id:'n', date:'2026-03-01', type:'Sell', holdingId:'h', currency:'USD', quantity:4, price:20, basis:10, applied:false }]
).currencies[0];
assert.equal(notApplied.realized, 0);
assert.equal(notApplied.netProfit, 50);
assert.equal(notApplied.cashNetFlow, 80);
console.log('Unapplied sale test passed.');

// Two transactions on the same day keep the recorded order, whatever their ids are.
const sameDay = calculateFinancials([], [
  { id:'zzz', date:'2026-04-01', type:'Buy', holdingId:'h', currency:'USD', quantity:10, price:5 },
  { id:'aaa', date:'2026-04-01', type:'Sell', holdingId:'h', currency:'USD', quantity:10, price:8 }
]).currencies[0];
assert.equal(sameDay.realized, 30);
assert.equal(sameDay.unmatchedSellQuantity, 0);
console.log('Same-day ordering test passed.');
