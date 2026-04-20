const KEYS_KEY = 'bybit_keys'
const SETTINGS_KEY = 'bybit_settings'

export function saveKeys(apiKey, apiSecret) {
  localStorage.setItem(KEYS_KEY, JSON.stringify({ apiKey, apiSecret }))
}

export function loadKeys() {
  try {
    return JSON.parse(localStorage.getItem(KEYS_KEY)) || { apiKey: '', apiSecret: '' }
  } catch {
    return { apiKey: '', apiSecret: '' }
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || defaultSettings()
  } catch {
    return defaultSettings()
  }
}

function defaultSettings() {
  const oneYearAgo = new Date()
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
  return {
    fetchFromDate: oneYearAgo.toISOString().slice(0, 10),
    inactivityDays: 30,
  }
}
