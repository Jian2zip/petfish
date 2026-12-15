/* 本地持久化：IndexedDB（網頁預覽版降級方案）；不可用時退回記憶體 */
(function () {
  const STORES = ['docs', 'files', 'highlights', 'notes', 'tags', 'glossary', 'kv'];
  const mem = Object.fromEntries(STORES.map((s) => [s, new Map()]));
  let db = null;
  const D = (R.db = { persistent: false });

  D.open = () => new Promise((res) => {
    try {
      const req = indexedDB.open('dual-ui-epub-reader', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        STORES.forEach((s) => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'kv' ? 'key' : 'id' }); });
      };
      req.onsuccess = () => { db = req.result; D.persistent = true; res(true); };
      req.onerror = () => res(false);
      req.onblocked = () => res(false);
    } catch (e) { res(false); }
  });

  const tx = (store, mode, fn) => new Promise((res, rej) => {
    try {
      const t = db.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
    } catch (e) { rej(e); }
  });

  D.all = async (store) => {
    if (!db) return [...mem[store].values()];
    try { return (await tx(store, 'readonly', (s) => s.getAll())) || []; } catch (e) { return [...mem[store].values()]; }
  };
  D.get = async (store, id) => {
    if (!db) return mem[store].get(id);
    try { return await tx(store, 'readonly', (s) => s.get(id)); } catch (e) { return mem[store].get(id); }
  };
  D.put = async (store, obj) => {
    const key = store === 'kv' ? obj.key : obj.id;
    mem[store].set(key, obj);
    if (!db) return;
    try { await tx(store, 'readwrite', (s) => s.put(obj)); } catch (e) { console.warn('寫入失敗', store, e); }
  };
  D.putMany = async (store, arr) => {
    arr.forEach((o) => mem[store].set(store === 'kv' ? o.key : o.id, o));
    if (!db) return;
    try { await tx(store, 'readwrite', (s) => arr.forEach((o) => s.put(o))); } catch (e) { console.warn(e); }
  };
  D.del = async (store, id) => {
    mem[store].delete(id);
    if (!db) return;
    try { await tx(store, 'readwrite', (s) => s.delete(id)); } catch (e) {}
  };
  D.clearAll = async () => {
    STORES.forEach((s) => mem[s].clear());
    if (!db) return;
    for (const s of STORES) { try { await tx(s, 'readwrite', (st) => st.clear()); } catch (e) {} }
  };
})();
