// Compute stats from /v5/position/closed-pnl records
export function computeStats(pnlRecords) {
  if (!pnlRecords.length) return {
    totalPnl: 0, winRate: 0, tradeCount: 0,
    wins: 0, losses: 0, avgWin: 0, avgLoss: 0, fillCount: 0,
  }

  const wins = pnlRecords.filter(r => parseFloat(r.closedPnl) > 0)
  const losses = pnlRecords.filter(r => parseFloat(r.closedPnl) < 0)
  const totalPnl = pnlRecords.reduce((s, r) => s + parseFloat(r.closedPnl), 0)
  const grossWins = wins.reduce((s, r) => s + parseFloat(r.closedPnl), 0)
  const platformFee = grossWins * 0.20

  return {
    totalPnl,
    platformFee,
    winRate: pnlRecords.length ? (wins.length / pnlRecords.length) * 100 : 0,
    tradeCount: pnlRecords.length,
    wins: wins.length,
    losses: losses.length,
    avgWin: wins.length ? grossWins / wins.length : 0,
    avgLoss: losses.length ? losses.reduce((s, r) => s + parseFloat(r.closedPnl), 0) / losses.length : 0,
    fillCount: pnlRecords.length,
  }
}

// Detect pairs and their periods from execution fills
// Active = has open position OR last fill is within inactivityDays
export function detectPairs(allTrades, pnlRecords, activeSymbols = new Set(), inactivityDays = 30) {
  // Build symbol map from fills (for period detection)
  const bySymbol = {}
  for (const t of allTrades) {
    const ts = parseInt(t.execTime)
    if (!bySymbol[t.symbol]) {
      bySymbol[t.symbol] = { symbol: t.symbol, firstTs: ts, lastTs: ts, fills: [] }
    }
    if (ts < bySymbol[t.symbol].firstTs) bySymbol[t.symbol].firstTs = ts
    if (ts > bySymbol[t.symbol].lastTs) bySymbol[t.symbol].lastTs = ts
    bySymbol[t.symbol].fills.push(t)
  }

  // Attach pnl records to each symbol
  const pnlBySymbol = {}
  for (const r of pnlRecords) {
    if (!pnlBySymbol[r.symbol]) pnlBySymbol[r.symbol] = []
    pnlBySymbol[r.symbol].push(r)
  }

  const thresholdMs = inactivityDays * 24 * 60 * 60 * 1000
  const now = Date.now()

  return Object.values(bySymbol)
    .map(s => {
      const hasOpenPosition = activeSymbols.has(s.symbol)
      const recentlyTraded = (now - s.lastTs) <= thresholdMs
      const isActive = hasOpenPosition || recentlyTraded
      return {
        symbol: s.symbol,
        fills: s.fills.sort((a, b) => parseInt(b.execTime) - parseInt(a.execTime)),
        pnlRecords: (pnlBySymbol[s.symbol] || []).sort((a, b) => parseInt(b.createdTime) - parseInt(a.createdTime)),
        startDate: new Date(s.firstTs).toISOString().slice(0, 10),
        endDate: isActive ? null : new Date(s.lastTs).toISOString().slice(0, 10),
        isActive,
        hasOpenPosition,
        lastTs: s.lastTs,
      }
    })
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
      return b.lastTs - a.lastTs
    })
}

export function formatPnl(val) {
  const n = parseFloat(val)
  const sign = n >= 0 ? '+' : ''
  return `${sign}${n.toFixed(2)} USDT`
}

export function pnlClass(val) {
  return parseFloat(val) >= 0 ? 'text-green-400' : 'text-red-400'
}
