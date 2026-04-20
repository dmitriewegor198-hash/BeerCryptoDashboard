import { useState } from 'react'
import { formatPnl, pnlClass } from '../lib/stats'

export default function TradesTable({ trades }) {
  const [page, setPage] = useState(1)
  const pageSize = 50
  const total = trades.length
  const pages = Math.ceil(total / pageSize)
  const slice = trades.slice((page - 1) * pageSize, page * pageSize)

  if (!trades.length) return (
    <div className="bg-gray-800 rounded-xl p-6 text-center text-gray-400 text-sm">Нет сделок</div>
  )

  return (
    <div className="bg-gray-800 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 text-xs border-b border-gray-700">
              <th className="text-left px-4 py-3">Время</th>
              <th className="text-left px-4 py-3">Пара</th>
              <th className="text-left px-4 py-3">Сторона</th>
              <th className="text-right px-4 py-3">Цена</th>
              <th className="text-right px-4 py-3">Кол-во</th>
              <th className="text-right px-4 py-3">Стоимость</th>
              <th className="text-right px-4 py-3">PnL</th>
              <th className="text-right px-4 py-3">Комиссия</th>
            </tr>
          </thead>
          <tbody>
            {slice.map((t, i) => {
              const pnl = parseFloat(t.closedPnl || 0)
              const hasClosedPnl = parseFloat(t.closedSize || 0) > 0
              return (
                <tr key={i} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                  <td className="px-4 py-2 text-gray-400 whitespace-nowrap">
                    {new Date(parseInt(t.execTime)).toLocaleString('ru-RU')}
                  </td>
                  <td className="px-4 py-2 font-mono text-white">{t.symbol}</td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      t.side === 'Buy' ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'
                    }`}>
                      {t.side === 'Buy' ? 'Покупка' : 'Продажа'}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right text-gray-300">{parseFloat(t.execPrice).toFixed(2)}</td>
                  <td className="px-4 py-2 text-right text-gray-300">{parseFloat(t.execQty).toFixed(4)}</td>
                  <td className="px-4 py-2 text-right text-gray-300">{parseFloat(t.execValue).toFixed(2)}</td>
                  <td className={`px-4 py-2 text-right font-semibold ${hasClosedPnl ? pnlClass(pnl) : 'text-gray-600'}`}>
                    {hasClosedPnl ? formatPnl(pnl) : '—'}
                  </td>
                  <td className="px-4 py-2 text-right text-gray-500">
                    -{parseFloat(t.execFee || 0).toFixed(4)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-700">
          <span className="text-xs text-gray-400">{total} сделок</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 disabled:opacity-40 rounded text-white"
            >←</button>
            <span className="text-xs text-gray-400 self-center">{page} / {pages}</span>
            <button
              onClick={() => setPage(p => Math.min(pages, p + 1))}
              disabled={page === pages}
              className="px-3 py-1 text-xs bg-gray-700 hover:bg-gray-600 disabled:opacity-40 rounded text-white"
            >→</button>
          </div>
        </div>
      )}
    </div>
  )
}
