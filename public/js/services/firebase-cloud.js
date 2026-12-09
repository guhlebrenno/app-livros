/**
 * Persistência na nuvem (Cloud Firestore) e sala de sincronização por código entre aparelhos.
 */
import { SYNC_ROOM_KEY, VISITOR_VAULT_UID, appId } from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import { normalizeBookSeriesFields } from '../core/series-utils.js';
import { safeStorageRemove, safeStorageSet, showToast } from '../core/utils.js';
import { isIdbCoverRef } from '../storage/covers-db.js';
import { applyVaultSnapshotToMemory, buildVaultSnapshot, saveAllToLocalVault } from '../storage/vault-local.js';
import { checkOfferVisitorBooksImport, dismissVisitorBooksImportBanner } from './firebase-auth.js';

export function getActiveCloudUserId() {
  if (!state.fbDb || !state.fbModules) return null;
  if (state.fbAuth?.currentUser && !state.fbAuth.currentUser.isAnonymous && state.fbAuth.currentUser.uid === state.activeVaultUid) {
    return state.fbAuth.currentUser.uid;
  }
  return null;
}

export function cleanupCloudListeners() {
  if (state.unsubscribeBooksSnap) {
    try { state.unsubscribeBooksSnap(); } catch (e) {}
    state.unsubscribeBooksSnap = null;
  }
  if (state.unsubscribeSettingsSnap) {
    try { state.unsubscribeSettingsSnap(); } catch (e) {}
    state.unsubscribeSettingsSnap = null;
  }
  state.firstCloudSyncDoneForUid = '';
}

export function attachUserCloudListeners(uid) {
  cleanupCloudListeners();
  if (!state.fbDb || !state.fbModules || !uid || uid === VISITOR_VAULT_UID || uid.startsWith('acct_')) return;
  const { collection, doc, onSnapshot } = state.fbModules;

  const booksColRef = collection(state.fbDb, 'artifacts', appId, 'users', uid, 'books');
  state.unsubscribeBooksSnap = onSnapshot(booksColRef, async (snap) => {
    if (state.activeVaultUid !== uid || state.isSwitchingAccount) return;

    if (snap.empty) {
      if (state.books.length > 0) {
        await persistBooksBatchToCloud(state.books);
      } else {
        checkOfferVisitorBooksImport(uid);
      }
      state.firstCloudSyncDoneForUid = uid;
      return;
    }

    dismissVisitorBooksImportBanner();

    const localById = new Map(state.books.map(b => [b.id, b]));
    const cloudMap = new Map();
    snap.docs.forEach(d => {
      const cBook = normalizeBookSeriesFields({ id: d.id, ...d.data() });
      const lBook = localById.get(cBook.id);
      if (lBook && isIdbCoverRef(lBook.coverUrl) && !cBook.coverUrl) {
        cBook.coverUrl = lBook.coverUrl;
      }
      cloudMap.set(cBook.id, cBook);
    });

    const merged = Array.from(cloudMap.values());
    const localOnlyBooks = [];
    if (state.firstCloudSyncDoneForUid !== uid) {
      for (const lBook of state.books) {
        if (!cloudMap.has(lBook.id)) {
          merged.push(lBook);
          localOnlyBooks.push(lBook);
        }
      }
      state.firstCloudSyncDoneForUid = uid;
    }

    state.books = merged;
    await saveAllToLocalVault();
    appHooks.renderBooks();
    appHooks.updateAccountUI();

    if (localOnlyBooks.length > 0) {
      await persistBooksBatchToCloud(localOnlyBooks);
    }
  }, () => {});

  const settingsDocRef = doc(state.fbDb, 'artifacts', appId, 'users', uid, 'settings', 'main');
  state.unsubscribeSettingsSnap = onSnapshot(settingsDocRef, async (snap) => {
    if (state.activeVaultUid !== uid || state.isSwitchingAccount || !snap.exists()) return;
    const data = snap.data();
    if (Array.isArray(data.locations) && data.locations.length) state.locations = data.locations;
    if (Array.isArray(data.shelves) && data.shelves.length) state.shelves = data.shelves;
    if (Array.isArray(data.formats) && data.formats.length) state.formats = data.formats;
    if (Array.isArray(data.ownerships) && data.ownerships.length) state.ownerships = data.ownerships;
    if (data.seriesMetadata && typeof data.seriesMetadata === 'object') state.seriesMetadata = data.seriesMetadata;
    if (Array.isArray(data.filterPresets) && data.filterPresets.length) state.filterPresets = data.filterPresets;
    if (data.globalForecastWindow) state.globalForecastWindow = data.globalForecastWindow;
    if (typeof data.recallCardEnabled === 'boolean') state.recallCardEnabled = data.recallCardEnabled;
    if (data.recallCardMode) state.recallCardMode = data.recallCardMode;
    await saveAllToLocalVault();
    appHooks.renderBooks();
  }, () => {});
}

export async function persistBookToCloud(book) {
  await saveAllToLocalVault();
  const uid = getActiveCloudUserId();
  if (!uid || !book?.id) return;
  try {
    const { doc, setDoc } = state.fbModules;
    const ref = doc(state.fbDb, 'artifacts', appId, 'users', uid, 'books', String(book.id));
    await setDoc(ref, { ...book, updatedAt: Date.now() }, { merge: true });
  } catch (e) {}
}

export async function persistBooksBatchToCloud(bookList) {
  await saveAllToLocalVault();
  const uid = getActiveCloudUserId();
  if (!uid || !Array.isArray(bookList) || bookList.length === 0) return;
  try {
    const { doc, writeBatch } = state.fbModules;
    for (let i = 0; i < bookList.length; i += 400) {
      const chunk = bookList.slice(i, i + 400);
      const batch = writeBatch(state.fbDb);
      for (const b of chunk) {
        if (!b?.id) continue;
        const ref = doc(state.fbDb, 'artifacts', appId, 'users', uid, 'books', String(b.id));
        batch.set(ref, { ...b, updatedAt: Date.now() }, { merge: true });
      }
      await batch.commit();
    }
  } catch (e) {}
}

export async function deleteBookFromCloud(bookId) {
  await saveAllToLocalVault();
  const uid = getActiveCloudUserId();
  if (!uid || !bookId) return;
  try {
    const { doc, deleteDoc } = state.fbModules;
    const ref = doc(state.fbDb, 'artifacts', appId, 'users', uid, 'books', String(bookId));
    await deleteDoc(ref);
  } catch (e) {}
}

export async function persistSettingsToCloud() {
  await saveAllToLocalVault();
  const uid = getActiveCloudUserId();
  if (!uid) return;
  try {
    const { doc, setDoc } = state.fbModules;
    const ref = doc(state.fbDb, 'artifacts', appId, 'users', uid, 'settings', 'main');
    await setDoc(ref, {
      locations: state.locations,
      shelves: state.shelves,
      formats: state.formats,
      ownerships: state.ownerships,
      seriesMetadata: state.seriesMetadata,
      filterPresets: state.filterPresets,
      globalForecastWindow: state.globalForecastWindow,
      recallCardEnabled: state.recallCardEnabled,
      recallCardMode: state.recallCardMode,
      updatedAt: Date.now()
    }, { merge: true });
  } catch (e) {}
}

export function updateSyncRoomUI() {
  const badge = document.getElementById('syncRoomStatusBadge');
  const discBox = document.getElementById('syncRoomDisconnectedBox');
  const connBox = document.getElementById('syncRoomConnectedBox');
  const lbl = document.getElementById('activeSyncCodeLabel');
  if (state.activeSyncRoomCode) {
    if (badge) { badge.textContent = 'Conectado'; badge.className = 'text-[10px] font-bold text-gr-teal'; }
    if (lbl) lbl.textContent = state.activeSyncRoomCode;
    discBox?.classList.add('hidden');
    connBox?.classList.remove('hidden');
  } else {
    if (badge) { badge.textContent = 'Desconectado'; badge.className = 'text-[10px] font-bold text-gr-muted'; }
    connBox?.classList.add('hidden');
    discBox?.classList.remove('hidden');
  }
}

export async function ensureAnonymousOrCloudAuthForRoom() {
  if (state.cloudInitPromise) {
    try { await state.cloudInitPromise; } catch (e) {}
  }
  if (!state.fbAuth || !state.fbDb || !state.fbModules) return false;
  if (!state.fbAuth.currentUser && state.fbModules.signInAnonymously) {
    try {
      await state.fbModules.signInAnonymously(state.fbAuth);
    } catch (e) {
      return false;
    }
  }
  return Boolean(state.fbAuth.currentUser);
}

export async function pushSnapshotToSyncRoom(snap) {
  if (!state.activeSyncRoomCode || !state.fbDb || !state.fbModules) return;
  const ok = await ensureAnonymousOrCloudAuthForRoom();
  if (!ok) return;
  try {
    const { doc, setDoc } = state.fbModules;
    const ts = Date.now();
    state.lastSyncRoomPushedAt = ts;
    const roomRef = doc(state.fbDb, 'artifacts', appId, 'public', 'data', 'sync_rooms', state.activeSyncRoomCode);
    await setDoc(roomRef, { snapshot: snap, updatedAt: ts }, { merge: true });
  } catch (e) {}
}

export async function connectSyncRoom(code) {
  const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanCode.length < 6) {
    showToast('O código de sincronização deve ter pelo menos 6 caracteres.');
    return;
  }
  const ok = await ensureAnonymousOrCloudAuthForRoom();
  if (!ok) {
    showToast('Conecte-se à internet / Firebase para ativar o código.');
    return;
  }
  if (state.unsubscribeSyncRoom) {
    try { state.unsubscribeSyncRoom(); } catch (e) {}
    state.unsubscribeSyncRoom = null;
  }
  state.activeSyncRoomCode = cleanCode;
  safeStorageSet(SYNC_ROOM_KEY, cleanCode);
  updateSyncRoomUI();

  const { doc, onSnapshot } = state.fbModules;
  const roomRef = doc(state.fbDb, 'artifacts', appId, 'public', 'data', 'sync_rooms', cleanCode);
  state.unsubscribeSyncRoom = onSnapshot(roomRef, async (snap) => {
    if (!snap.exists()) {
      await pushSnapshotToSyncRoom(buildVaultSnapshot());
      return;
    }
    const data = snap.data();
    const remoteTs = Number(data?.updatedAt) || 0;
    if (remoteTs > state.activeVaultUpdatedAt && remoteTs !== state.lastSyncRoomPushedAt && data?.snapshot) {
      applyVaultSnapshotToMemory(data.snapshot);
      await saveAllToLocalVault();
      appHooks.renderBooks();
      appHooks.updateAccountUI();
    }
  }, () => {});
}

export function connectSyncRoomFromInput() {
  const val = document.getElementById('syncCodeInput')?.value || '';
  connectSyncRoom(val);
}

export function generateAndConnectSyncRoom() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  const code = `ACERVO-${suffix}`;
  const inp = document.getElementById('syncCodeInput');
  if (inp) inp.value = code;
  connectSyncRoom(code);
  showToast(`Código ${code} gerado e conectado!`);
}

export function copySyncCodeToClipboard() {
  if (!state.activeSyncRoomCode) return;
  const ta = document.createElement('textarea');
  ta.value = state.activeSyncRoomCode;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast(`Código ${state.activeSyncRoomCode} copiado!`);
}

export function disconnectSyncRoom() {
  if (state.unsubscribeSyncRoom) {
    try { state.unsubscribeSyncRoom(); } catch (e) {}
    state.unsubscribeSyncRoom = null;
  }
  state.activeSyncRoomCode = '';
  safeStorageRemove(SYNC_ROOM_KEY);
  updateSyncRoomUI();
  showToast('Sala de sincronização desconectada.');
}
