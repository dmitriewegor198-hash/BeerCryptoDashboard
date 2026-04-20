import { useState } from 'react'
import { saveKeys, saveSettings } from '../lib/storage'

export default function Settings({ keys, settings, onSave }) {
  const [apiKey, setApiKey] = useState(keys.apiKey)
  const [apiSecret, setApiSecret] = useState(keys.apiSecret)
  const [fetchFromDate, setFetchFromDate] = useState(settings.fetchFromDate)
  const [inactivityDays, setInactivityDays] = useState(settings.inactivityDays)

  function handleSave() {
    saveKeys(apiKey, apiSecret)
    saveSettings({ fetchFromDate, inactivityDays: parseInt(inactivityDays) })
    onSave({ apiKey, apiSecret }, { fetchFromDate, inactivityDays: parseInt(inactivityDays) })
  }

  return (
    <div className="max-w-xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-white">Настройки</h1>

      <div className="bg-gray-800 rounded-xl p-5 space-y-4">
        <h2 className="text-lg font-semibold text-gray-200">Bybit API ключи</h2>
        <p className="text-sm text-gray-400">
          Нужны Read-Only ключи с правами <span className="text-white">Trade</span> и <span className="text-white">Account</span>.
          Хранятся только в твоём браузере.
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-gray-400 mb-1">API Key</label>
            <input
              className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="rg7..."
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">API Secret</label>
            <input
              type="password"
              className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              value={apiSecret}
              onChange={e => setApiSecret(e.target.value)}
              placeholder="••••••••"
            />
          </div>
        </div>
      </div>

      <div className="bg-gray-800 rounded-xl p-5 space-y-3">
        <h2 className="text-lg font-semibold text-gray-200">Параметры загрузки</h2>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Загружать историю с</label>
          <input
            type="date"
            className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            value={fetchFromDate}
            onChange={e => setFetchFromDate(e.target.value)}
          />
          <p className="text-xs text-gray-500 mt-1">Чем раньше дата, тем дольше загрузка</p>
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Порог неактивности (дней)</label>
          <input
            type="number"
            min="1"
            max="365"
            className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            value={inactivityDays}
            onChange={e => setInactivityDays(e.target.value)}
          />
          <p className="text-xs text-gray-500 mt-1">
            Если нет открытой позиции и не было сделок больше N дней — пара считается неактивной
          </p>
        </div>
      </div>

      <button
        onClick={handleSave}
        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 rounded-xl transition"
      >
        Сохранить и загрузить данные
      </button>
    </div>
  )
}
