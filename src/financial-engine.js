/**
 * Financial calculations for Investment Tracker Pro.
 * Amounts are kept in their transaction/asset currency until converted by the caller.
 *
 * Realized profit on a Sell:
 *  - normal case: the app stores the holding's average cost per unit (`basis`) when the sale is recorded,
 *    so profit = proceeds - quantity * basis. This also works for investments that were added with an opening
 *    quantity and no Buy transaction.
 *  - older records without `basis`: moving weighted-average cost from the recorded Buy transactions.
 *  - a Sell recorded with `applied === false` did not reduce the holding, so its units are still counted as
 *    unrealized; it adds cash flow but no realized profit (otherwise the profit would be counted twice).
 */
const n = value => {
  const x = Number(value ?? 0);
  return Number.isFinite(x) ? x : 0;
};
const round2 = value => Math.round((value + Number.EPSILON) * 100) / 100;
const hasBasis = x => x.basis !== undefined && x.basis !== null && x.basis !== '' && Number.isFinite(Number(x.basis));

export function calculateFinancials(holdings = [], transactions = []) {
  const byCurrency = new Map();
  const bucket = currency => {
    const key = currency || 'USD';
    if (!byCurrency.has(key)) byCurrency.set(key, {
      currency: key, marketValue: 0, investedCost: 0, unrealized: 0,
      realized: 0, dividends: 0, fees: 0, deposits: 0, withdrawals: 0,
      purchases: 0, saleProceeds: 0, cashNetFlow: 0, matchedSellQuantity: 0,
      unmatchedSellQuantity: 0
    });
    return byCurrency.get(key);
  };

  for (const h of holdings) {
    const q = Math.max(0, n(h.quantity));
    const cost = q * Math.max(0, n(h.buyPrice));
    const value = q * Math.max(0, n(h.currentPrice));
    const b = bucket(h.currency);
    b.marketValue += value;
    b.investedCost += cost;
    b.unrealized += value - cost;
  }

  // Same-day transactions keep the order in which they were recorded (array order), not random id order.
  const ordered = transactions.map((x, i) => ({ x, i })).filter(r => r.x && r.x.type)
    .sort((a, b) => String(a.x.date || '').localeCompare(String(b.x.date || '')) || a.i - b.i)
    .map(r => r.x);
  const positions = new Map();
  for (const x of ordered) {
    const c = x.currency || 'USD';
    const b = bucket(c);
    const q = Math.max(0, n(x.quantity));
    const price = Math.max(0, n(x.price));
    const amount = (x.type === 'Buy' || x.type === 'Sell' || (x.type === 'Dividend' && q > 0)) ? q * price : price;

    if (x.type === 'Buy') {
      b.purchases += amount;
      b.cashNetFlow -= amount;
      const key = `${c}::${x.holdingId || x.assetName || 'unassigned'}`;
      const p = positions.get(key) || { quantity: 0, cost: 0 };
      p.cost += amount;
      p.quantity += q;
      positions.set(key, p);
    } else if (x.type === 'Sell') {
      b.saleProceeds += amount;
      b.cashNetFlow += amount;
      if (hasBasis(x)) {
        if (x.applied !== false) {
          b.realized += amount - q * Math.max(0, n(x.basis));
          b.matchedSellQuantity += q;
        }
      } else {
        const key = `${c}::${x.holdingId || x.assetName || 'unassigned'}`;
        const p = positions.get(key) || { quantity: 0, cost: 0 };
        const matched = Math.min(q, p.quantity);
        const avgCost = p.quantity > 0 ? p.cost / p.quantity : 0;
        const basis = matched * avgCost;
        b.realized += amount * (matched / (q || 1)) - basis;
        b.matchedSellQuantity += matched;
        b.unmatchedSellQuantity += Math.max(0, q - matched);
        p.quantity -= matched;
        p.cost -= basis;
        positions.set(key, p);
      }
    } else if (x.type === 'Dividend') {
      b.dividends += amount;
      b.cashNetFlow += amount;
    } else if (x.type === 'Fee') {
      b.fees += amount;
      b.cashNetFlow -= amount;
    } else if (x.type === 'Deposit') {
      b.deposits += amount;
      b.cashNetFlow += amount;
    } else if (x.type === 'Withdrawal') {
      b.withdrawals += amount;
      b.cashNetFlow -= amount;
    }
  }

  const rows = [...byCurrency.values()].map(b => {
    for (const k of Object.keys(b)) if (k !== 'currency') b[k] = round2(b[k]);
    b.netProfit = round2(b.realized + b.unrealized + b.dividends - b.fees);
    b.totalReturn = round2(b.netProfit);
    b.roi = b.investedCost > 0 ? round2((b.netProfit / b.investedCost) * 100) : 0;
    return b;
  });
  return {
    currencies: rows,
    unmatchedSales: rows.reduce((sum, x) => sum + x.unmatchedSellQuantity, 0),
    // NOTE: totals add raw numbers of different currencies. Do not show them to users; convert per currency first.
    totals: rows.reduce((a, x) => {
      for (const k of ['marketValue','investedCost','unrealized','realized','dividends','fees','deposits','withdrawals','purchases','saleProceeds','cashNetFlow','netProfit']) a[k] += x[k];
      return a;
    }, { marketValue:0, investedCost:0, unrealized:0, realized:0, dividends:0, fees:0, deposits:0, withdrawals:0, purchases:0, saleProceeds:0, cashNetFlow:0, netProfit:0 })
  };
}
