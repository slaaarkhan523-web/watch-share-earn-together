import type { VoiceDraft } from "./voice-rules";
// Unsent recordings are a temporary offline upload queue, never application message storage.
function openDrafts(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("sidoo-unsent-voice", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("drafts");
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
export async function voiceDraftStore(key: string, value?: VoiceDraft | null): Promise<VoiceDraft | null> {
  const db = await openDrafts();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", value === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("drafts");
      const req = value === undefined ? store.get(key) : value === null ? store.delete(key) : store.put(value, key);
      let result: VoiceDraft | null = null;
      req.onsuccess = () => { if (value === undefined) result = req.result ?? null; };
      tx.oncomplete = () => resolve(result); tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}
