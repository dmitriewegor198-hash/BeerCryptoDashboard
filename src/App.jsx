import { useState } from 'react'
import { loadKeys, loadSettings } from './lib/storage'
import Settings from './components/Settings'
import Dashboard from './components/Dashboard'

export default function App() {
  const [keys, setKeys] = useState(loadKeys)
  const [settings, setSettings] = useState(loadSettings)
  const [page, setPage] = useState(() => loadKeys().apiKey ? 'dashboard' : 'settings')

  function handleSave(newKeys, newSettings) {
    setKeys(newKeys)
    setSettings(newSettings)
    setPage('dashboard')
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto">
        {page === 'settings' ? (
          <Settings keys={keys} settings={settings} onSave={handleSave} />
        ) : (
          <Dashboard keys={keys} settings={settings} onOpenSettings={() => setPage('settings')} />
        )}
      </div>
    </div>
  )
}
