const DB_NAME = 'epistolario_media_db';
const VIDEO_STORE = 'videos';
const AUDIO_STORE = 'audios';
const VIDEO_KEY = 'current_draft_video';
const AUDIO_KEY = 'current_draft_audio';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VIDEO_STORE)) {
        db.createObjectStore(VIDEO_STORE);
      }
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Error abriendo base de medios'));
  });
}

async function putBlob(storeName: string, key: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota / private mode issues gracefully
  }
}

async function getBlob(storeName: string, key: string): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

async function deleteBlob(storeName: string, key: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export const saveVideoBlob = (blob: Blob) => putBlob(VIDEO_STORE, VIDEO_KEY, blob);
export const loadVideoBlob = () => getBlob(VIDEO_STORE, VIDEO_KEY);
export const clearVideoBlob = () => deleteBlob(VIDEO_STORE, VIDEO_KEY);

export const saveAudioBlob = (blob: Blob) => putBlob(AUDIO_STORE, AUDIO_KEY, blob);
export const loadAudioBlob = () => getBlob(AUDIO_STORE, AUDIO_KEY);
export const clearAudioBlob = () => deleteBlob(AUDIO_STORE, AUDIO_KEY);
