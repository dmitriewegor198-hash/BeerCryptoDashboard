const DB_NAME = 'crypto-dashboard'
const DB_VERSION = 2
const TRADES_STORE = 'trades'
const PNL_STORE = 'pnl'
const META_STORE = 'meta'

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = e => {
      const db = e.target.result
      if (!db.objectStoreNames.contains(TRADES_STORE)) {
        db.createObjectStore(TRADES_STORE, { keyPath: '_key' })
      }
      if (!db.objectStoreNames.contains(PNL_STORE)) {
        db.createObjectStore(PNL_STORE, { keyPath: '_key' })
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE)
      }
    }
    req.onsuccess = e => resolve(e.target.result)
    req.onerror = () => reject(req.error)
  })
}

function tradeKey(t) {
  return `${t.symbol}_${t.execTime}_${t.execId || t.orderId}`
}

function pnlKey(r) {
  return `${r.symbol}_${r.createdTime}_${r.orderId}`
}

async function saveToStore(storeName, items, keyFn) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    for (const item of items) store.put({ ...item, _key: keyFn(item) })
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
}

async function loadFromStore(storeName) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const req = tx.objectStore(storeName).getAll()
    req.onsuccess = () => resolve(req.result.map(({ _key, ...r }) => r))
    req.onerror = () => reject(req.error)
  })
}

async function clearStore(storeName) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).clear()
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
}

export const cacheSaveTrades = items => saveToStore(TRADES_STORE, items, tradeKey)
export const cacheLoadTrades = () => loadFromStore(TRADES_STORE)
export const cacheClearTrades = () => clearStore(TRADES_STORE)

export const cacheSavePnl = items => saveToStore(PNL_STORE, items, pnlKey)
export const cacheLoadPnl = () => loadFromStore(PNL_STORE)
export const cacheClearPnl = () => clearStore(PNL_STORE)

export async function cacheSetMeta(key, value) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readwrite')
    tx.objectStore(META_STORE).put(value, key)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
}

export async function cacheGetMeta(key) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly')
    const req = tx.objectStore(META_STORE).get(key)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => reject(req.error)
  })
}
