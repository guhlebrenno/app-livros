/**
 * Cofre local offline-first (localStorage + IndexedDB MeuAcervoOfflineDB) e perfis em cache.
 */
import {
  ACTIVE_VAULT_UID_KEY,
  GOOGLE_PROFILE_CACHE_KEY,
  SYNC_ROOM_KEY,
  VISITOR_VAULT_UID,
  DEFAULT_LOCATIONS,
  DEFAULT_SHELVES,
  DEFAULT_FORMATS,
  DEFAULT_OWNERSHIPS,
  DEFAULT_FILTER_PRESETS
} from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import { safeStorageGet, safeStorageSet, safeStorageRemove, getVaultStorageKey } from '../core/utils.js';
import { normalizeBookSeriesFields } from '../core/series-utils.js';

export function loadGoogleProfileCache() {
  try {
    const raw = safeStorageGet(GOOGLE_PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return (parsed && parsed.uid && parsed.uid !== VISITOR_VAULT_UID) ? parsed : null;
  } catch (e) {
    return null;
  }
}

export function saveGoogleProfileCache(profile) {
  if (!profile || !profile.uid || profile.uid === VISITOR_VAULT_UID) return;
  safeStorageSet(GOOGLE_PROFILE_CACHE_KEY, JSON.stringify({
    uid: profile.uid,
    authType: profile.authType || 'cloud',
    displayName: profile.displayName || 'Minha Conta',
    email: profile.email || '',
    photoURL: profile.photoURL || ''
  }));
  safeStorageSet(ACTIVE_VAULT_UID_KEY, profile.uid);
}

export function clearGoogleProfileCache() {
  safeStorageRemove(GOOGLE_PROFILE_CACHE_KEY);
}

export function initVaultIdentityFromStorage() {
  state.activeSyncRoomCode = safeStorageGet(SYNC_ROOM_KEY) || '';
  const cachedBootProfile = loadGoogleProfileCache();
  if (cachedBootProfile?.uid) {
    state.activeVaultUid = cachedBootProfile.uid;
  } else {
    state.activeVaultUid = VISITOR_VAULT_UID;
    safeStorageSet(ACTIVE_VAULT_UID_KEY, VISITOR_VAULT_UID);
  }
}

export function buildVaultSnapshot() {
  const cached = loadGoogleProfileCache();
  const authUser = (state.fbAuth?.currentUser && !state.fbAuth.currentUser.isAnonymous) ? state.fbAuth.currentUser : null;
  const ownerName = (cached?.uid === state.activeVaultUid ? cached.displayName : '') || authUser?.displayName || '';
  const ownerEmail = (cached?.uid === state.activeVaultUid ? cached.email : '') || authUser?.email || '';
  const ownerPhoto = (cached?.uid === state.activeVaultUid ? cached.photoURL : '') || authUser?.photoURL || '';
  const now = Date.now();
  state.activeVaultUpdatedAt = now;
  return {
    version: 4,
    updatedAt: now,
    ownerName,
    ownerEmail,
    ownerPhoto,
    books: state.books,
    locations: state.locations,
    shelves: state.shelves,
    formats: state.formats,
    ownerships: state.ownerships,
    seriesMetadata: state.seriesMetadata,
    filterPresets: state.filterPresets,
    globalForecastWindow: state.globalForecastWindow,
    recallCardEnabled: state.recallCardEnabled,
    recallCardMode: state.recallCardMode
  };
}

export function applyVaultSnapshotToMemory(snap) {
  if (!snap || typeof snap !== 'object') return;
  state.activeVaultUpdatedAt = Number(snap.updatedAt) || Date.now();
  state.books = Array.isArray(snap.books) ? snap.books.map(b => normalizeBookSeriesFields({ ...b })) : [];
  state.locations = (Array.isArray(snap.locations) && snap.locations.length) ? snap.locations : [...DEFAULT_LOCATIONS];
  state.shelves = (Array.isArray(snap.shelves) && snap.shelves.length) ? snap.shelves : [...DEFAULT_SHELVES];
  state.formats = (Array.isArray(snap.formats) && snap.formats.length) ? snap.formats : [...DEFAULT_FORMATS];
  if (Array.isArray(snap.ownerships) && snap.ownerships.length) {
    state.ownerships = snap.ownerships;
    if (!state.ownerships.some(o => o.id === 'wishlist')) {
      state.ownerships.splice(1, 0, { id: 'wishlist', label: 'Desejado / A comprar' });
    }
  } else {
    state.ownerships = [...DEFAULT_OWNERSHIPS];
  }
  state.seriesMetadata = (snap.seriesMetadata && typeof snap.seriesMetadata === 'object') ? snap.seriesMetadata : {};
  state.filterPresets = (Array.isArray(snap.filterPresets) && snap.filterPresets.length) ? snap.filterPresets : [...DEFAULT_FILTER_PRESETS];
  state.globalForecastWindow = snap.globalForecastWindow || '6m';
  state.recallCardEnabled = typeof snap.recallCardEnabled === 'boolean' ? snap.recallCardEnabled : true;
  state.recallCardMode = snap.recallCardMode || 'day';
}

export function resetMemoryToEmptyVault() {
  state.activeVaultUpdatedAt = 0;
  state.books = [];
  state.locations = [...DEFAULT_LOCATIONS];
  state.shelves = [...DEFAULT_SHELVES];
  state.formats = [...DEFAULT_FORMATS];
  state.ownerships = [...DEFAULT_OWNERSHIPS];
  state.seriesMetadata = {};
  state.filterPresets = [...DEFAULT_FILTER_PRESETS];
  state.activePresetId = '';
  state.selectedBookIds.clear();
}

export function loadInitialLocalStateSync(uid) {
  try {
    const targetUid = uid || VISITOR_VAULT_UID;
    const directRaw = safeStorageGet(getVaultStorageKey(targetUid));
    if (directRaw) {
      const parsed = JSON.parse(directRaw);
      if (parsed && Array.isArray(parsed.books)) return parsed;
    }
    return null;
  } catch (e) {
    return null;
  }
}

export function openVaultIndexedDB() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open('MeuAcervoOfflineDB', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('vaults')) db.createObjectStore('vaults');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

export async function saveToIndexedDB(uid, snap) {
  const db = await openVaultIndexedDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('vaults', 'readwrite');
      tx.objectStore('vaults').put(snap, getVaultStorageKey(uid));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  });
}

export async function hydrateFromIndexedDB(uid) {
  const db = await openVaultIndexedDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('vaults', 'readonly');
      const store = tx.objectStore('vaults');
      const req = store.get(getVaultStorageKey(uid));
      req.onsuccess = () => {
        if (state.activeVaultUid !== uid) return resolve();
        const snap = req.result;
        const idbUpdatedAt = Number(snap?.updatedAt) || 0;
        if (snap && Array.isArray(snap.books) && (idbUpdatedAt > state.activeVaultUpdatedAt || snap.books.length > state.books.length)) {
          applyVaultSnapshotToMemory(snap);
          appHooks.renderBooks();
          appHooks.updateAccountUI();
        }
        resolve();
      };
      req.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  });
}

export async function deleteFromIndexedDB(uid) {
  const db = await openVaultIndexedDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction('vaults', 'readwrite');
      tx.objectStore('vaults').delete(getVaultStorageKey(uid));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (e) {
      resolve();
    }
  });
}

export async function saveAllToLocalVault() {
  const snap = buildVaultSnapshot();
  try {
    safeStorageSet(ACTIVE_VAULT_UID_KEY, state.activeVaultUid);
    safeStorageSet(getVaultStorageKey(state.activeVaultUid), JSON.stringify(snap));
  } catch (e) {}
  await saveToIndexedDB(state.activeVaultUid, snap);
  if (state.activeSyncRoomCode) {
    await appHooks.pushSnapshotToSyncRoom(snap);
  }
  return snap;
}
