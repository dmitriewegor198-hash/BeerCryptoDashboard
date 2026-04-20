import { useState, useEffect, useCallback } from 'react'
import { fetchAllTrades, fetchClosedPnl, fetchBalance, fetchPositions } from '../lib/bybit'
import { computeStats, detectPairs, formatPnl, pnlClass } from '../lib/stats'
import {
  cacheSaveTrades, cacheLoadTrades, cacheClearTrades,
  cacheSavePnl, cacheLoadPnl, cacheClearPnl,
  cacheSetMeta, cacheGetMeta,
} from '../lib/cache'
import StatsCard from './StatsCard'
import TradesTable from './TradesTable'

export default function Dashboard({ keys, settings, onOpenSettings }) {
  const [loading, setLoading] = useState(false)
  const [loadProgress, setLoadProgress] = useState(0)
  const [loadStatus, setLoadStatus] = useState('')
  const [error, setError] = useState('')
  const [balance, setBalance] = useState(null)
  const [positions, setPositions] = useState([])
  const [pairs, setPairs] = useState([])
  const [allTrades, setAllTrades] = useState([])
  const [allPnl, setAllPnl] = useState([])
  const [selectedPair, setSelectedPair] = useState('all')
  const [tradesOpen, setTradesOpen] = useState(false)
  const [inactiveOpen, setInactiveOpen] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)

  function applyData(trades, pnlRecords, pos) {
    const activeSymbols = new Set(pos.map(p => p.symbol))
    setPairs(detectPairs(trades, pnlRecords, activeSymbols, settings.inactivityDays))
    setAllTrades(trades)
    setAllPnl(pnlRecords)
  }

  const loadData = useCallback(async (forceFullRefetch = false) => {
    if (!keys.apiKey || !keys.apiSecret) return
    setLoading(true)
    setLoadProgress(0)
    setError('')
    try {
      const configKey = `lastFetch_${keys.apiKey}`
      const lastFetchedAt = forceFullRefetch ? null : await cacheGetMeta(configKey)
      const fetchFromTs = new Date(settings.fetchFromDate).getTime()

      // Show cached data immediately
      if (lastFetchedAt && !forceFullRefetch) {
        setLoadStatus('Загружаем кэш...')
        const [cachedTrades, cachedPnl, bal, pos] = await Promise.all([
          cacheLoadTrades(),
          cacheLoadPnl(),
          fetchBalance(keys.apiKey, keys.apiSecret),
          fetchPositions(keys.apiKey, keys.apiSecret),
        ])
        if (cachedTrades.length) {
          setBalance(bal)
          setPositions(pos)
          applyData(cachedTrades, cachedPnl, pos)
          setLastUpdated(new Date(lastFetchedAt))
        }
      }

      const fetchFrom = lastFetchedAt && !forceFullRefetch
        ? Math.max(lastFetchedAt - 60_000, fetchFromTs)
        : fetchFromTs

      const isIncremental = !!lastFetchedAt && !forceFullRefetch
      setLoadStatus(isIncremental ? 'Догружаем новые сделки...' : 'Загружаем историю...')

      const [bal, pos, newTrades, newPnl] = await Promise.all([
        fetchBalance(keys.apiKey, keys.apiSecret),
        fetchPositions(keys.apiKey, keys.apiSecret),
        fetchAllTrades(keys.apiKey, keys.apiSecret, fetchFrom, n => setLoadProgress(n)),
        fetchClosedPnl(keys.apiKey, keys.apiSecret, fetchFrom),
      ])

      setBalance(bal)
      setPositions(pos)

      if (forceFullRefetch) {
        await Promise.all([cacheClearTrades(), cacheClearPnl()])
        await Promise.all([cacheSaveTrades(newTrades), cacheSavePnl(newPnl)])
        applyData(newTrades, newPnl, pos)
      } else {
        await Promise.all([cacheSaveTrades(newTrades), cacheSavePnl(newPnl)])
        const [allCachedTrades, allCachedPnl] = await Promise.all([cacheLoadTrades(), cacheLoadPnl()])
        applyData(allCachedTrades, allCachedPnl, pos)
      }

      const now = Date.now()
      await cacheSetMeta(configKey, now)
      setLastUpdated(new Date(now))
      setSelectedPair('all')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
      setLoadStatus('')
    }
  }, [keys, settings])

  useEffect(() => { loadData() }, [loadData])

  const sortedAllTrades = [...allTrades].sort((a, b) => parseInt(b.execTime) - parseInt(a.execTime))
  const allStats = computeStats(allPnl)

  const currentData = selectedPair === 'all'
    ? { trades: sortedAllTrades, pnlRecords: allPnl, stats: allStats }
    : (() => {
        const p = pairs.find(p => p.symbol === selectedPair)
        return p
          ? { trades: p.fills, pnlRecords: p.pnlRecords, stats: computeStats(p.pnlRecords), pair: p }
          : { trades: [], pnlRecords: [], stats: computeStats([]) }
      })()

  const totalFees = currentData.trades.reduce((s, t) => s + parseFloat(t.execFee || 0), 0)

  if (!keys.apiKey || !keys.apiSecret) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="flex items-center justify-between p-6">
          <h1 className="text-2xl font-bold text-white">Crypto Bot Dashboard</h1>
          <button onClick={onOpenSettings} className="bg-gray-700 hover:bg-gray-600 text-white text-sm px-4 py-2 rounded-lg transition">
            ⚙ Настройки
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="text-5xl">🔑</div>
            <div className="text-xl font-semibold text-white">Добавьте API ключи</div>
            <div className="text-gray-400 text-sm">Перейдите в настройки, чтобы подключить Bybit аккаунт</div>
            <button onClick={onOpenSettings} className="mt-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-6 py-2.5 rounded-xl transition">
              Открыть настройки
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-white">Crypto Bot Dashboard</h1>
        <div className="flex items-center gap-3 flex-wrap">
          {loading && (
            <span className="text-xs text-gray-400">
              {loadStatus}{loadProgress > 0 ? ` (${loadProgress})` : ''}
            </span>
          )}
          {lastUpdated && !loading && (
            <span className="text-xs text-gray-500">
              Обновлено: {lastUpdated.toLocaleTimeString('ru-RU')}
            </span>
          )}
          <button onClick={() => loadData(false)} disabled={loading}
            className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg transition">
            {loading ? '...' : '↻ Обновить'}
          </button>
          <button onClick={() => loadData(true)} disabled={loading}
            title="Сбросить кэш и загрузить всё заново"
            className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-gray-400 hover:text-white text-sm px-3 py-2 rounded-lg transition">
            ↺
          </button>
          <button onClick={onOpenSettings}
            className="bg-gray-700 hover:bg-gray-600 text-white text-sm px-4 py-2 rounded-lg transition">
            ⚙ Настройки
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-900/40 border border-red-700 text-red-300 rounded-xl p-4 text-sm">
          Ошибка: {error}
        </div>
      )}

      {loading && !allTrades.length && (
        <div className="bg-gray-800 rounded-xl p-8 text-center">
          <div className="text-gray-300 text-lg mb-2">{loadStatus || 'Загружаем...'}</div>
          {loadProgress > 0 && <div className="text-gray-500 text-sm">Загружено: {loadProgress}</div>}
          <div className="text-gray-600 text-xs mt-2">Может занять несколько минут при большой истории</div>
        </div>
      )}

      {balance && (
        <div className="grid grid-cols-3 gap-4">
          <StatsCard label="Капитал (Equity)" value={`${balance.equity.toFixed(2)} USDT`} />
          <StatsCard label="Реализованный PnL" value={formatPnl(allStats.totalPnl)} valueClass={pnlClass(allStats.totalPnl)} />
          <StatsCard label="Нереализованный PnL" value={formatPnl(balance.unrealisedPnl)} valueClass={pnlClass(balance.unrealisedPnl)} />
        </div>
      )}

      {positions.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-4">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Открытые позиции ({positions.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 text-xs border-b border-gray-700">
                  <th className="text-left py-2">Пара</th>
                  <th className="text-left py-2">Сторона</th>
                  <th className="text-right py-2">Размер</th>
                  <th className="text-right py-2">Цена входа</th>
                  <th className="text-right py-2">Тек. цена</th>
                  <th className="text-right py-2">Нереал. PnL</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p, i) => (
                  <tr key={i} className="border-b border-gray-700/50">
                    <td className="py-2 font-mono text-white">{p.symbol}</td>
                    <td className="py-2">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${p.side === 'Buy' ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
                        {p.side === 'Buy' ? 'Long' : 'Short'}
                      </span>
                    </td>
                    <td className="py-2 text-right text-gray-300">{p.size}</td>
                    <td className="py-2 text-right text-gray-300">{parseFloat(p.avgPrice).toFixed(2)}</td>
                    <td className="py-2 text-right text-gray-300">{parseFloat(p.markPrice).toFixed(2)}</td>
                    <td className={`py-2 text-right font-semibold ${pnlClass(p.unrealisedPnl)}`}>{formatPnl(p.unrealisedPnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pairs.length > 0 && (
        <div className="flex items-center gap-3">
          <select
            value={selectedPair}
            onChange={e => setSelectedPair(e.target.value)}
            className="bg-gray-700 text-white text-sm rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">Все пары</option>
            {pairs.map(p => (
              <option key={p.symbol} value={p.symbol}>
                {p.isActive ? '● ' : '○ '}{p.symbol}
              </option>
            ))}
          </select>
          {selectedPair !== 'all' && currentData.pair && (
            <span className="text-xs text-gray-500">
              {currentData.pair.startDate} → {currentData.pair.endDate || 'сейчас'}
              {currentData.pair.isActive
                ? <span className="text-green-500 ml-2">● Активна</span>
                : <span className="text-gray-600 ml-2">● Завершена</span>}
            </span>
          )}
        </div>
      )}


      {!loading && (allTrades.length > 0 || lastUpdated) && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatsCard label="Реализованный PnL" value={formatPnl(currentData.stats.totalPnl)} valueClass={pnlClass(currentData.stats.totalPnl)} />
            <StatsCard label="Win Rate" value={`${currentData.stats.winRate.toFixed(1)}%`} sub={`${currentData.stats.wins}W / ${currentData.stats.losses}L`} valueClass={currentData.stats.winRate >= 50 ? 'text-green-400' : 'text-red-400'} />
            <StatsCard label="Средний выигрыш" value={formatPnl(currentData.stats.avgWin)} valueClass="text-green-400" />
            <StatsCard label="Средний проигрыш" value={formatPnl(currentData.stats.avgLoss)} valueClass="text-red-400" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatsCard label="Закрытых сделок" value={currentData.stats.tradeCount} />
            <StatsCard label="Комиссии Bybit" value={`-${totalFees.toFixed(2)} USDT`} valueClass="text-yellow-400" />
            <StatsCard label="Комиссия платформы (20%)" value={`-${currentData.stats.platformFee.toFixed(2)} USDT`} valueClass="text-orange-400" />
            <StatsCard
              label="Чистый PnL"
              value={formatPnl(currentData.stats.totalPnl - currentData.stats.platformFee - totalFees)}
              valueClass={pnlClass(currentData.stats.totalPnl - currentData.stats.platformFee - totalFees)}
              sub="после всех комиссий"
            />
          </div>

          {selectedPair === 'all' && pairs.length > 1 && (() => {
            const activePairs = pairs.filter(p => p.isActive)
            const inactivePairs = pairs.filter(p => !p.isActive)

            const PairsTable = ({ rows }) => (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-400 text-xs border-b border-gray-700">
                    <th className="text-left py-2">Пара</th>
                    <th className="text-left py-2">Период</th>
                    <th className="text-right py-2">Сделок</th>
                    <th className="text-right py-2">Win Rate</th>
                    <th className="text-right py-2">PnL</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p, i) => {
                    const s = computeStats(p.pnlRecords)
                    return (
                      <tr key={i} className="border-b border-gray-700/50 hover:bg-gray-700/20 cursor-pointer" onClick={() => setSelectedPair(p.symbol)}>
                        <td className="py-2 font-mono text-white">{p.symbol}</td>
                        <td className="py-2 text-gray-400 text-xs">{p.startDate} → {p.endDate || 'сейчас'}</td>
                        <td className="py-2 text-right text-gray-300">{s.tradeCount}</td>
                        <td className={`py-2 text-right ${s.winRate >= 50 ? 'text-green-400' : 'text-red-400'}`}>{s.winRate.toFixed(1)}%</td>
                        <td className={`py-2 text-right font-semibold ${pnlClass(s.totalPnl)}`}>{formatPnl(s.totalPnl)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )

            return (
              <>
                {activePairs.length > 0 && (
                  <div className="bg-gray-800 rounded-xl p-4">
                    <h2 className="text-sm font-semibold text-gray-300 mb-3">Активные пары ({activePairs.length})</h2>
                    <PairsTable rows={activePairs} />
                  </div>
                )}

                {inactivePairs.length > 0 && (
                  <div className="bg-gray-800 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setInactiveOpen(o => !o)}
                      className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-400 hover:text-white hover:bg-gray-700/50 transition"
                    >
                      <span>Завершённые боты ({inactivePairs.length})</span>
                      <span className="text-gray-500">{inactiveOpen ? '▲' : '▼'}</span>
                    </button>
                    {inactiveOpen && (
                      <div className="px-4 pb-4">
                        <PairsTable rows={inactivePairs} />
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          })()}

          <div className="bg-gray-800 rounded-xl overflow-hidden">
            <button
              onClick={() => setTradesOpen(o => !o)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-300 hover:text-white hover:bg-gray-700/50 transition"
            >
              <span>История сделок {currentData.trades.length > 0 && `(${currentData.trades.length})`}</span>
              <span className="text-gray-500">{tradesOpen ? '▲' : '▼'}</span>
            </button>
            {tradesOpen && <TradesTable trades={currentData.trades} />}
          </div>
        </>
      )}
    </div>
  )
}
