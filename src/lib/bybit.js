import CryptoJS from 'crypto-js'

const BASE_URL = 'https://api.bybit.com'

function sign(apiKey, apiSecret, timestamp, recvWindow, queryString) {
  const payload = timestamp + apiKey + recvWindow + queryString
  return CryptoJS.HmacSHA256(payload, apiSecret).toString()
}

async function request(path, params, apiKey, apiSecret) {
  const timestamp = Date.now().toString()
  const recvWindow = '5000'
  const queryString = new URLSearchParams(params).toString()
  const signature = sign(apiKey, apiSecret, timestamp, recvWindow, queryString)

  const url = `${BASE_URL}${path}?${queryString}`
  const res = await fetch(url, {
    headers: {
      'X-BAPI-API-KEY': apiKey,
      'X-BAPI-TIMESTAMP': timestamp,
      'X-BAPI-RECV-WINDOW': recvWindow,
      'X-BAPI-SIGN': signature,
    },
  })
  const data = await res.json()
  if (data.retCode !== 0) throw new Error(`${data.retMsg} (code: ${data.retCode})`)
  return data.result
}

async function fetchPaginated(path, baseParams, apiKey, apiSecret, onProgress) {
  const items = []
  const chunkMs = 7 * 24 * 60 * 60 * 1000
  const now = Date.now()
  let chunkStart = baseParams.startTime

  while (chunkStart < now) {
    const chunkEnd = Math.min(chunkStart + chunkMs, now)
    let cursor = ''

    while (true) {
      const params = {
        ...baseParams,
        startTime: String(chunkStart),
        endTime: String(chunkEnd),
        limit: '100',
      }
      if (cursor) params.cursor = cursor

      const result = await request(path, params, apiKey, apiSecret)
      const list = result.list || []
      items.push(...list)

      if (onProgress) onProgress(items.length)
      if (!result.nextPageCursor || list.length < 100) break
      cursor = result.nextPageCursor
    }

    chunkStart = chunkEnd
  }

  return items
}

// Execution fills — used for trade history table and pair detection
export async function fetchAllTrades(apiKey, apiSecret, startTime, onProgress) {
  return fetchPaginated(
    '/v5/execution/list',
    { category: 'linear', startTime },
    apiKey, apiSecret, onProgress
  )
}

// Closed PnL records — used for stats (closedPnl not reliable in execution list)
export async function fetchClosedPnl(apiKey, apiSecret, startTime, onProgress) {
  return fetchPaginated(
    '/v5/position/closed-pnl',
    { category: 'linear', startTime },
    apiKey, apiSecret, onProgress
  )
}

export async function fetchBalance(apiKey, apiSecret) {
  const result = await request(
    '/v5/account/wallet-balance',
    { accountType: 'UNIFIED' },
    apiKey,
    apiSecret
  )
  const coin = result.list?.[0]?.coin?.find(c => c.coin === 'USDT')
  return {
    equity: parseFloat(coin?.equity || 0),
    available: parseFloat(coin?.availableToWithdraw || 0),
    unrealisedPnl: parseFloat(coin?.unrealisedPnl || 0),
  }
}

export async function fetchPositions(apiKey, apiSecret) {
  const result = await request(
    '/v5/position/list',
    { category: 'linear', settleCoin: 'USDT' },
    apiKey,
    apiSecret
  )
  return (result.list || []).filter(p => parseFloat(p.size) > 0)
}
