'use client';

import { validateGltfBinary } from './gltfValidation';
import { LibraryModelMeta, PlacedModelInstance } from './placement';

const DB_NAME = 'hydrotwin-model-library-v1';
const DB_VERSION = 1;
const STORE_NAME = 'models';
const PLACED_STORAGE_KEY = 'hydrotwin-placed-models-v1';

interface StoredModelRecord extends LibraryModelMeta {
  buffer: ArrayBuffer;
}

function openModelDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is unavailable in this environment'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function toMeta(rec: StoredModelRecord): LibraryModelMeta {
  return {
    id: rec.id,
    name: rec.name,
    fileName: rec.fileName,
    mimeType: rec.mimeType,
    sizeBytes: rec.sizeBytes,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

export async function listLibraryModels(): Promise<LibraryModelMeta[]> {
  if (typeof window === 'undefined' || !window.indexedDB) return [];
  const db = await openModelDb();
  const records = await new Promise<StoredModelRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as StoredModelRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Failed to list models'));
  });

  const validList: LibraryModelMeta[] = [];
  const invalidIds: string[] = [];

  for (const rec of records) {
    const check = validateGltfBinary(rec.buffer, rec.fileName);
    if (check.valid) {
      validList.push(toMeta(rec));
    } else {
      invalidIds.push(rec.id);
    }
  }

  if (invalidIds.length > 0) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of invalidIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  validList.sort((a, b) => b.createdAt - a.createdAt);
  return validList;
}

export async function saveLibraryModel(
  file: File,
  customName?: string
): Promise<LibraryModelMeta> {
  const buffer = await file.arrayBuffer();
  const validation = validateGltfBinary(buffer, file.name);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const db = await openModelDb();
  const now = Date.now();
  const fallbackName = file.name.replace(/\.(glb|gltf)$/i, '').trim() || '3D Model';
  const cleanName = customName?.trim() || fallbackName;
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `mdl-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const record: StoredModelRecord = {
    id,
    name: cleanName,
    fileName: file.name,
    mimeType:
      file.type || (validation.format === 'glb' ? 'model/gltf-binary' : 'model/gltf+json'),
    sizeBytes: buffer.byteLength,
    createdAt: now,
    updatedAt: now,
    buffer,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(toMeta(record));
    req.onerror = () => reject(req.error ?? new Error('Failed to save model'));
  });
}

export async function getLibraryModelBinary(id: string): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return null;
  const db = await openModelDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredModelRecord | undefined;
      resolve(rec?.buffer ?? null);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read model binary'));
  });
}

export async function renameLibraryModel(
  id: string,
  newName: string
): Promise<LibraryModelMeta | null> {
  const clean = newName.trim();
  if (!clean) return null;
  const db = await openModelDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const rec = getReq.result as StoredModelRecord | undefined;
      if (!rec) {
        resolve(null);
        return;
      }
      rec.name = clean;
      rec.updatedAt = Date.now();
      const putReq = store.put(rec);
      putReq.onsuccess = () => resolve(toMeta(rec));
      putReq.onerror = () => reject(putReq.error ?? new Error('Failed to rename model'));
    };
    getReq.onerror = () => reject(getReq.error ?? new Error('Failed to find model'));
  });
}

export async function deleteLibraryModel(id: string): Promise<void> {
  const db = await openModelDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete model'));
  });
}

export function loadPlacedModels(): PlacedModelInstance[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PLACED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlacedModelInstance[]) : [];
  } catch {
    return [];
  }
}

export function savePlacedModels(items: PlacedModelInstance[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLACED_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function reconcilePlacedModels(
  placed: PlacedModelInstance[],
  validModels: LibraryModelMeta[]
): PlacedModelInstance[] {
  const validIds = new Set(validModels.map((m) => m.id));
  const filtered = placed.filter((item) => validIds.has(item.modelId));
  if (filtered.length !== placed.length) {
    savePlacedModels(filtered);
  }
  return filtered;
}
