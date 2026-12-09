/**
 * Autenticação Firebase (Google OAuth + E-mail/Senha), avatar de perfil e gestão de cofres no aparelho.
 */
import {
  ACTIVE_VAULT_UID_KEY,
  AUTO_CACHED_FB_CFG_KEY,
  CUSTOM_FB_CFG_KEY,
  GDRIVE_TOKEN_KEY,
  VISITOR_VAULT_UID
} from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import {
  escapeAttrJs,
  escapeHtml,
  getVaultStorageKey,
  normalizeText,
  refreshIcons,
  safeStorageGet,
  safeStorageRemove,
  safeStorageSet,
  showToast
} from '../core/utils.js';
import { updateCoverStorageStatsUI } from '../storage/covers-db.js';
import {
  applyVaultSnapshotToMemory,
  clearGoogleProfileCache,
  deleteFromIndexedDB,
  hydrateFromIndexedDB,
  loadGoogleProfileCache,
  resetMemoryToEmptyVault,
  saveAllToLocalVault,
  saveGoogleProfileCache
} from '../storage/vault-local.js';

export function saveGoogleDriveToken(token) {
  if (!token) return;
  safeStorageSet(GDRIVE_TOKEN_KEY, JSON.stringify({
    token,
    expiresAt: Date.now() + 52 * 60 * 1000
  }));
  updateAccountUI();
}

export function clearGoogleDriveToken() {
  safeStorageRemove(GDRIVE_TOKEN_KEY);
  state.activeAcervoDriveFolderId = '';
  updateAccountUI();
}

export function getValidGoogleDriveToken() {
  try {
    const raw = safeStorageGet(GDRIVE_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed.expiresAt && Date.now() < parsed.expiresAt) {
      return parsed.token;
    }
  } catch (e) {}
  return null;
}

export function getAccountInitial(nameOrEmail) {
  const clean = String(nameOrEmail || '').trim();
  if (!clean) return 'U';
  const match = clean.match(/[a-zA-ZÀ-ÿ0-9]/);
  return match ? match[0].toUpperCase() : clean[0].toUpperCase();
}

export function renderAvatarContent(container, user, iconName = 'user', textSizeClass = 'text-sm') {
  if (!container) return;
  if (user) {
    const label = user.displayName || user.email || 'Conta';
    const initial = getAccountInitial(label);
    if (user.photoURL) {
      container.innerHTML = `<img src="${escapeHtml(user.photoURL)}" alt="${escapeHtml(initial)}" referrerpolicy="no-referrer" onerror="this.parentElement.innerHTML='<span class=\\'font-bold ${textSizeClass}\\'>${escapeAttrJs(initial)}</span>'" class="w-full h-full object-cover" />`;
    } else {
      container.innerHTML = `<span class="font-bold ${textSizeClass}">${escapeHtml(initial)}</span>`;
    }
  } else {
    container.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4"></i>`;
  }
}

export function showGoogleAuthHint(msg, isHtml = false) {
  const el = document.getElementById('googleAuthHint');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.innerHTML = '';
  } else {
    if (isHtml) el.innerHTML = msg;
    else el.textContent = msg;
    el.classList.remove('hidden');
  }
}

export function copyCurrentHostnameToClipboard() {
  const host = (typeof window !== 'undefined' && window.location?.hostname) ? window.location.hostname : '';
  if (!host) return;
  const ta = document.createElement('textarea');
  ta.value = host;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast(`Domínio "${host}" copiado!`);
}

export function handleUnauthorizedDomainError() {
  state.isFirebaseDomainAuthorized = false;
  const host = (typeof window !== 'undefined' && window.location?.hostname) ? window.location.hostname : '';
  const proto = (typeof window !== 'undefined' && window.location?.protocol) ? window.location.protocol : '';
  const isSandboxPreview = !host || proto === 'about:' || /usercontent\.goog|googleusercontent\.com|webcontainer|stackblitz|codesandbox/i.test(host);

  if (isSandboxPreview) {
    showGoogleAuthHint(`
      <div class="space-y-2">
        <div><strong>Janela de Pré-visualização:</strong> O Google bloqueia o login OAuth em domínios temporários de preview. Para entrar com Google e acessar o Drive, abra o app publicado:</div>
        <a href="https://meus-livros-app.web.app" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gr-teal text-white font-bold text-[11px]">
          <span>Abrir meus-livros-app.web.app</span>
        </a>
      </div>
    `, true);
  } else {
    showGoogleAuthHint(`
      <div class="space-y-2">
        <div>O domínio <strong>${escapeHtml(host)}</strong> ainda não está autorizado em <em>Firebase Console &gt; Authentication &gt; Configurações &gt; Domínios autorizados</em>.</div>
        <button type="button" onclick="copyCurrentHostnameToClipboard()" class="px-3 py-1 rounded-lg bg-amber-800 text-white font-bold text-[11px]">
          Copiar domínio (${escapeHtml(host)})
        </button>
      </div>
    `, true);
  }
}

export function showDirectAccountValidation(msg) {
  const el = document.getElementById('directAccountValidationMsg');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

export function setEmailAuthMode(mode) {
  state.emailAuthMode = mode === 'register' ? 'register' : 'login';
  const btnLogin = document.getElementById('btnEmailModeLogin');
  const btnReg = document.getElementById('btnEmailModeRegister');
  const btnSub = document.getElementById('btnDirectAccountSubmit');
  const passInp = document.getElementById('directAccountPasswordInput');
  if (btnLogin) {
    btnLogin.className = state.emailAuthMode === 'login'
      ? 'px-2 py-0.5 rounded-md bg-gr-brown text-white font-bold transition'
      : 'px-2 py-0.5 rounded-md text-gr-brown font-semibold transition';
  }
  if (btnReg) {
    btnReg.className = state.emailAuthMode === 'register'
      ? 'px-2 py-0.5 rounded-md bg-gr-brown text-white font-bold transition'
      : 'px-2 py-0.5 rounded-md text-gr-brown font-semibold transition';
  }
  if (btnSub) {
    btnSub.textContent = state.emailAuthMode === 'register' ? 'Criar Conta' : 'Entrar';
  }
  if (passInp) {
    passInp.setAttribute('autocomplete', state.emailAuthMode === 'register' ? 'new-password' : 'current-password');
  }
  showDirectAccountValidation('');
}

export function updateAccountUI() {
  const cachedProfile = loadGoogleProfileCache();
  const isFirebaseSignedIn = Boolean(state.fbAuth?.currentUser && !state.fbAuth.currentUser.isAnonymous);
  const user = isFirebaseSignedIn
    ? {
        uid: state.fbAuth.currentUser.uid,
        displayName: state.fbAuth.currentUser.displayName || cachedProfile?.displayName || state.fbAuth.currentUser.email || 'Minha Conta',
        email: state.fbAuth.currentUser.email || cachedProfile?.email || '',
        photoURL: state.fbAuth.currentUser.photoURL || cachedProfile?.photoURL || ''
      }
    : (cachedProfile && cachedProfile.uid === state.activeVaultUid ? cachedProfile : null);

  const headerProfileBtn = document.getElementById('headerProfileAvatarBtn');
  const headerRightAvatar = document.getElementById('headerUserAvatarWrap');
  const accountAvatarBox = document.getElementById('accountAvatarBox');
  const nameEl = document.getElementById('accountDisplayName');
  const emailEl = document.getElementById('accountDisplayEmail');
  const badgeEl = document.getElementById('cloudIndicatorBadge');
  const uidEl = document.getElementById('sessionUidDisplay');
  const signedOutBox = document.getElementById('googleSignedOutActions');
  const signedInBox = document.getElementById('googleSignedInActions');
  const headerName = document.getElementById('headerUserNameLabel');
  const dotEl = document.getElementById('cloudStatusDot');
  const driveStatusLbl = document.getElementById('driveConnectionStatusLabel');

  renderAvatarContent(headerProfileBtn, user, 'user', 'text-sm');
  renderAvatarContent(headerRightAvatar, user, 'cloud', 'text-[10px]');
  renderAvatarContent(accountAvatarBox, user, 'user', 'text-sm');

  const hasDriveToken = Boolean(getValidGoogleDriveToken());
  if (driveStatusLbl) {
    driveStatusLbl.textContent = hasDriveToken
      ? 'Google Drive conectado (pasta Meu Acervo)'
      : 'Google Drive (pasta Meu Acervo)';
  }

  if (user) {
    if (nameEl) nameEl.textContent = user.displayName || user.email || 'Minha Conta';
    if (emailEl) emailEl.textContent = user.email || 'Conta vinculada';
    if (badgeEl) {
      badgeEl.textContent = isFirebaseSignedIn ? 'Nuvem Ativa' : 'Conta Local';
      badgeEl.className = isFirebaseSignedIn
        ? 'shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-gr-teal'
        : 'shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800';
    }
    if (uidEl) uidEl.textContent = `Acervo ativo: ${state.books.length} livro(s)`;
    if (headerName) headerName.textContent = (user.displayName || user.email || 'Conta').split(/[\s@]/)[0];
    if (dotEl) dotEl.className = `w-2 h-2 rounded-full ${isFirebaseSignedIn ? 'bg-gr-teal' : 'bg-sky-500'} absolute top-1 right-1`;
    signedOutBox?.classList.add('hidden');
    signedInBox?.classList.remove('hidden');
  } else {
    if (nameEl) nameEl.textContent = 'Modo Visitante';
    if (emailEl) emailEl.textContent = 'Entre com Google para sincronizar na nuvem';
    if (badgeEl) { badgeEl.textContent = 'Local'; badgeEl.className = 'shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800'; }
    if (uidEl) uidEl.textContent = `Acervo local deste aparelho: ${state.books.length} livro(s)`;
    if (headerName) headerName.textContent = 'Conta';
    if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-amber-500 absolute top-1 right-1';
    signedInBox?.classList.add('hidden');
    signedOutBox?.classList.remove('hidden');
  }
  renderDeviceVaultsList();
  refreshIcons();
}

export function renderDeviceVaultsList() {
  const box = document.getElementById('deviceVaultsBox');
  const listEl = document.getElementById('deviceVaultsList');
  if (!box || !listEl) return;

  const found = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) || '';
      if (!k.startsWith('meu_acervo_vault_')) continue;
      const uid = k.replace('meu_acervo_vault_', '');
      const parsed = JSON.parse(safeStorageGet(k) || 'null');
      if (parsed && Array.isArray(parsed.books)) {
        found.push({
          uid,
          ownerName: parsed.ownerName || '',
          ownerEmail: parsed.ownerEmail || '',
          ownerPhoto: parsed.ownerPhoto || '',
          count: parsed.books.length,
          updatedAt: parsed.updatedAt || 0
        });
      }
    }
  } catch (e) {}

  if (found.length === 0) {
    box.classList.add('hidden');
    return;
  }

  found.sort((a, b) => {
    if (a.uid === state.activeVaultUid) return -1;
    if (b.uid === state.activeVaultUid) return 1;
    return b.count - a.count;
  });

  const emptyInactiveCount = found.filter(v => v.uid !== state.activeVaultUid && v.count === 0).length;

  box.classList.remove('hidden');
  const headerHtml = emptyInactiveCount > 0 ? `
    <div class="flex justify-end pb-1">
      <button type="button" onclick="deleteAllEmptyDeviceVaults()" class="text-[10px] font-bold text-red-600 hover:underline">
        Limpar ${emptyInactiveCount} registro(s) vazio(s)
      </button>
    </div>
  ` : '';

  listEl.innerHTML = headerHtml + found.map(v => {
    const isCurrent = v.uid === state.activeVaultUid;
    let label = v.ownerName || '';
    if (!label) {
      if (v.uid === VISITOR_VAULT_UID) label = 'Modo Visitante (Aparelho)';
      else if (v.uid.startsWith('acct_')) label = v.uid.replace(/^acct_/, '');
      else label = 'Conta Nuvem (' + v.uid.slice(0, 6) + '…)';
    }
    const subMeta = [v.ownerEmail || (v.uid === VISITOR_VAULT_UID ? 'Armazenamento local' : ''), `${v.count} livro(s)`].filter(Boolean).join(' · ');

    return `
      <div class="bg-white p-2.5 rounded-xl border ${isCurrent ? 'border-gr-teal' : 'border-gr-border'} flex items-center justify-between gap-2 text-[11px]">
        <div class="min-w-0 flex-1">
          <div class="font-bold text-gr-brown truncate">${escapeHtml(label)}</div>
          <div class="text-[10px] text-gr-muted truncate">${escapeHtml(subMeta)}</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${isCurrent
            ? `<span class="px-2 py-0.5 rounded-full bg-teal-50 text-gr-teal font-bold text-[10px]">Em uso</span>`
            : `<button type="button" onclick="switchToDeviceVault('${escapeAttrJs(v.uid)}')" class="px-2.5 py-1 rounded-lg bg-gr-brown text-white font-bold text-[10px]">Abrir</button>`
          }
          <button type="button" onclick="askDeleteDeviceVault('${escapeAttrJs(v.uid)}')" class="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition" title="Excluir registro deste dispositivo">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
  refreshIcons();
}

export async function removeDeviceVaultStorage(targetUid) {
  safeStorageRemove(getVaultStorageKey(targetUid));
  await deleteFromIndexedDB(targetUid);
  const cached = loadGoogleProfileCache();
  if (cached?.uid === targetUid) {
    clearGoogleProfileCache();
  }
}

export function askDeleteDeviceVault(targetUid) {
  if (!targetUid) return;
  let count = 0;
  let label = targetUid === VISITOR_VAULT_UID ? 'Modo Visitante' : targetUid;
  try {
    const parsed = JSON.parse(safeStorageGet(getVaultStorageKey(targetUid)) || 'null');
    if (parsed) {
      count = Array.isArray(parsed.books) ? parsed.books.length : 0;
      label = parsed.ownerName || parsed.ownerEmail || label;
    }
  } catch (e) {}

  const isCurrent = targetUid === state.activeVaultUid;
  const msg = isCurrent
    ? `Excluir o registro de "${label}" (${count} livro(s)) deste aparelho e desconectar esta sessão? Nenhum livro será transferido para outra conta.`
    : `Remover o registro salvo de "${label}" (${count} livro(s)) deste celular?`;

  appHooks.openDeleteConfirmModal('Excluir Registro do Aparelho', msg, async () => {
    state.isSwitchingAccount = true;
    try {
      appHooks.cleanupCloudListeners();
      dismissVisitorBooksImportBanner();
      await removeDeviceVaultStorage(targetUid);

      if (isCurrent) {
        clearGoogleDriveToken();
        if (state.fbAuth && state.fbModules?.signOut) {
          try { await state.fbModules.signOut(state.fbAuth); } catch (e) {}
        }
        resetMemoryToEmptyVault();
        state.activeVaultUid = VISITOR_VAULT_UID;
        safeStorageSet(ACTIVE_VAULT_UID_KEY, VISITOR_VAULT_UID);

        if (targetUid === VISITOR_VAULT_UID) {
          await saveAllToLocalVault();
        } else {
          const defRaw = safeStorageGet(getVaultStorageKey(VISITOR_VAULT_UID));
          if (defRaw) {
            try { applyVaultSnapshotToMemory(JSON.parse(defRaw)); } catch (e) {}
          } else {
            await hydrateFromIndexedDB(VISITOR_VAULT_UID);
            await saveAllToLocalVault();
          }
        }
        appHooks.renderBooks();
      }
      updateAccountUI();
      showToast('Registro removido deste dispositivo.');
    } finally {
      state.isSwitchingAccount = false;
    }
  });
}

export async function deleteAllEmptyDeviceVaults() {
  const toRemove = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) || '';
      if (!k.startsWith('meu_acervo_vault_')) continue;
      const uid = k.replace('meu_acervo_vault_', '');
      if (uid === state.activeVaultUid) continue;
      const parsed = JSON.parse(safeStorageGet(k) || 'null');
      const count = Array.isArray(parsed?.books) ? parsed.books.length : 0;
      if (count === 0) toRemove.push(uid);
    }
  } catch (e) {}

  if (toRemove.length === 0) return;
  for (const uid of toRemove) {
    await removeDeviceVaultStorage(uid);
  }
  updateAccountUI();
  showToast(`${toRemove.length} registro(s) vazio(s) removido(s)!`);
}

export async function switchToDeviceVault(targetUid) {
  if (!targetUid || targetUid === state.activeVaultUid) return;
  state.isSwitchingAccount = true;
  try {
    await saveAllToLocalVault();
    appHooks.cleanupCloudListeners();
    dismissVisitorBooksImportBanner();

    if (state.fbAuth?.currentUser && !state.fbAuth.currentUser.isAnonymous && state.fbAuth.currentUser.uid !== targetUid && state.fbModules?.signOut) {
      try { await state.fbModules.signOut(state.fbAuth); } catch (e) {}
    }

    resetMemoryToEmptyVault();
    state.activeVaultUid = targetUid;
    safeStorageSet(ACTIVE_VAULT_UID_KEY, targetUid);

    const raw = safeStorageGet(getVaultStorageKey(targetUid));
    let parsedSnap = null;
    if (raw) {
      try {
        parsedSnap = JSON.parse(raw);
        applyVaultSnapshotToMemory(parsedSnap);
      } catch (e) {}
    }
    await hydrateFromIndexedDB(targetUid);

    if (targetUid === VISITOR_VAULT_UID) {
      clearGoogleProfileCache();
    } else {
      saveGoogleProfileCache({
        uid: targetUid,
        authType: targetUid.startsWith('acct_') ? 'local_email' : 'cloud',
        displayName: parsedSnap?.ownerName || (targetUid.startsWith('acct_') ? targetUid.replace(/^acct_/, '') : 'Minha Conta'),
        email: parsedSnap?.ownerEmail || (targetUid.startsWith('acct_') ? targetUid.replace(/^acct_/, '') : ''),
        photoURL: parsedSnap?.ownerPhoto || ''
      });
      if (state.fbAuth?.currentUser && !state.fbAuth.currentUser.isAnonymous && state.fbAuth.currentUser.uid === targetUid) {
        appHooks.attachUserCloudListeners(targetUid);
      }
    }

    updateAccountUI();
    appHooks.renderBooks();
    showToast(`Acervo carregado (${state.books.length} livro(s))!`);
  } finally {
    state.isSwitchingAccount = false;
  }
}

export function deriveEmailVaultUid(email) {
  const clean = normalizeText(email).replace(/[^a-z0-9@._-]/g, '');
  return 'acct_' + clean;
}

export function validateAccountCredentials({ name, email, password, requireName }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (requireName || cleanName.length > 0) {
    const letterCount = (cleanName.match(/[a-zA-ZÀ-ÿ]/g) || []).length;
    if (cleanName.length < 2 || letterCount < 2) {
      return { ok: false, error: 'Informe um nome válido (mínimo de 2 letras).' };
    }
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
  if (!cleanEmail || !emailRegex.test(cleanEmail)) {
    return { ok: false, error: 'Digite um endereço de e-mail válido (ex: nome@gmail.com).' };
  }

  if (cleanPass.length < 6) {
    return { ok: false, error: 'A senha deve ter pelo menos 6 caracteres.' };
  }

  return { ok: true, name: cleanName, email: cleanEmail, password: cleanPass };
}

export function checkOfferVisitorBooksImport(targetUid) {
  if (!targetUid || targetUid === VISITOR_VAULT_UID) return;
  if (state.books.length > 0) return;
  try {
    const visitorRaw = safeStorageGet(getVaultStorageKey(VISITOR_VAULT_UID));
    if (!visitorRaw) return;
    const visitorSnap = JSON.parse(visitorRaw);
    const visitorCount = Array.isArray(visitorSnap?.books) ? visitorSnap.books.length : 0;
    if (visitorCount > 0) {
      const banner = document.getElementById('visitorBooksImportBanner');
      const txt = document.getElementById('visitorBooksImportText');
      if (txt) {
        txt.textContent = `Esta conta está vazia, mas há ${visitorCount} livro(s) salvos no Modo Visitante deste aparelho. Deseja importá-los para esta conta?`;
      }
      banner?.classList.remove('hidden');
    }
  } catch (e) {}
}

export function dismissVisitorBooksImportBanner() {
  document.getElementById('visitorBooksImportBanner')?.classList.add('hidden');
}

export async function importVisitorBooksIntoCurrentAccount() {
  if (!state.activeVaultUid || state.activeVaultUid === VISITOR_VAULT_UID) return;
  try {
    const visitorRaw = safeStorageGet(getVaultStorageKey(VISITOR_VAULT_UID));
    if (!visitorRaw) return;
    const visitorSnap = JSON.parse(visitorRaw);
    const visitorBooks = Array.isArray(visitorSnap?.books) ? visitorSnap.books : [];
    if (visitorBooks.length === 0) return;

    const existingKeys = new Set(state.books.map(b => `${normalizeText(b.title)}|${normalizeText(b.author)}`));
    const imported = [];
    for (const vb of visitorBooks) {
      const key = `${normalizeText(vb.title)}|${normalizeText(vb.author)}`;
      if (!existingKeys.has(key)) {
        state.books.push({ ...vb });
        existingKeys.add(key);
        imported.push(vb);
      }
    }

    dismissVisitorBooksImportBanner();
    await saveAllToLocalVault();
    if (imported.length > 0) {
      await appHooks.persistBooksBatchToCloud(imported);
    }
    appHooks.renderBooks();
    updateAccountUI();
    showToast(`${imported.length} livro(s) importado(s) para sua conta!`);
  } catch (e) {
    showToast('Não foi possível importar os livros agora.');
  }
}

export async function switchActiveAccountVault(nextUid, profileData) {
  state.isSwitchingAccount = true;
  try {
    await saveAllToLocalVault();
    appHooks.cleanupCloudListeners();
    dismissVisitorBooksImportBanner();

    resetMemoryToEmptyVault();

    state.activeVaultUid = nextUid;
    safeStorageSet(ACTIVE_VAULT_UID_KEY, nextUid);
    saveGoogleProfileCache({
      uid: nextUid,
      authType: profileData.authType || 'cloud',
      displayName: profileData.displayName || 'Minha Conta',
      email: profileData.email || '',
      photoURL: profileData.photoURL || ''
    });

    const existingVaultRaw = safeStorageGet(getVaultStorageKey(nextUid));
    if (existingVaultRaw) {
      try {
        applyVaultSnapshotToMemory(JSON.parse(existingVaultRaw));
      } catch (e) {}
    }
    await hydrateFromIndexedDB(nextUid);
    await saveAllToLocalVault();
    appHooks.renderBooks();
    updateAccountUI();
  } finally {
    state.isSwitchingAccount = false;
  }
}

export async function signInWithDirectAccount() {
  showDirectAccountValidation('');
  showGoogleAuthHint('');

  const nameRaw = document.getElementById('directAccountNameInput')?.value || '';
  const emailRaw = document.getElementById('directAccountEmailInput')?.value || '';
  const passRaw = document.getElementById('directAccountPasswordInput')?.value || '';

  const validation = validateAccountCredentials({
    name: nameRaw,
    email: emailRaw,
    password: passRaw,
    requireName: state.emailAuthMode === 'register'
  });

  if (!validation.ok) {
    showDirectAccountValidation(validation.error);
    showToast(validation.error);
    return;
  }

  const { name, email, password } = validation;
  const displayName = name || email.split('@')[0];

  if (state.cloudInitPromise) {
    try { await state.cloudInitPromise; } catch (e) {}
  }

  if (state.fbAuth && state.fbModules && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const {
      setPersistence,
      browserLocalPersistence,
      signInWithEmailAndPassword,
      createUserWithEmailAndPassword,
      updateProfile
    } = state.fbModules;

    try {
      await setPersistence(state.fbAuth, browserLocalPersistence);
      let cred = null;

      if (state.emailAuthMode === 'register') {
        cred = await createUserWithEmailAndPassword(state.fbAuth, email, password);
        if (cred?.user && name) {
          await updateProfile(cred.user, { displayName: name });
        }
      } else {
        cred = await signInWithEmailAndPassword(state.fbAuth, email, password);
        if (cred?.user && name && !cred.user.displayName) {
          await updateProfile(cred.user, { displayName: name });
        }
      }

      if (cred?.user) {
        const finalName = cred.user.displayName || displayName;
        await switchActiveAccountVault(cred.user.uid, {
          authType: 'cloud',
          displayName: finalName,
          email: cred.user.email || email,
          photoURL: cred.user.photoURL || ''
        });
        appHooks.attachUserCloudListeners(cred.user.uid);
        document.getElementById('directAccountPasswordInput').value = '';
        showToast(state.emailAuthMode === 'register'
          ? `Conta criada na nuvem! Bem-vindo(a), ${finalName}!`
          : `Conectado à nuvem como ${finalName}!`);
        return;
      }
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        const msg = 'Este e-mail já possui cadastro. Troque para a aba "Entrar" e digite sua senha.';
        showDirectAccountValidation(msg);
        showToast(msg);
        return;
      }
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        const msg = state.emailAuthMode === 'login'
          ? 'E-mail ou senha incorretos. Se ainda não criou conta, toque em "Criar Conta".'
          : 'Não foi possível criar a conta com esses dados.';
        showDirectAccountValidation(msg);
        showToast(msg);
        return;
      }
      if (code === 'auth/weak-password') {
        const msg = 'Escolha uma senha mais forte (mínimo de 6 caracteres).';
        showDirectAccountValidation(msg);
        return;
      }
      if (code === 'auth/too-many-requests') {
        const msg = 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
        showDirectAccountValidation(msg);
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        handleUnauthorizedDomainError();
      } else if (code === 'auth/operation-not-allowed') {
        showGoogleAuthHint('Aviso: ative "E-mail/senha" em Firebase > Authentication > Sign-in method para sincronizar este e-mail na nuvem.');
      }
    }
  }

  if (state.fbAuth?.currentUser && !state.fbAuth.currentUser.isAnonymous && state.fbModules?.signOut) {
    try { await state.fbModules.signOut(state.fbAuth); } catch (e) {}
  }

  const localEmailUid = deriveEmailVaultUid(email);
  await switchActiveAccountVault(localEmailUid, {
    authType: 'local_email',
    displayName,
    email,
    photoURL: ''
  });
  document.getElementById('directAccountPasswordInput').value = '';
  checkOfferVisitorBooksImport(localEmailUid);
  showToast(`Conta local "${displayName}" ativada com acervo exclusivo!`);
}

export async function resolveFirebaseConfig() {
  try {
    const injectedCfg = (typeof __firebase_config !== 'undefined' && __firebase_config)
      ? __firebase_config
      : (window.__firebase_config || globalThis.__firebase_config || null);
    if (injectedCfg) {
      const parsed = typeof injectedCfg === 'string' ? JSON.parse(injectedCfg) : injectedCfg;
      if (parsed?.apiKey) {
        if (parsed.projectId) state.resolvedFirebaseProjectId = parsed.projectId;
        safeStorageSet(AUTO_CACHED_FB_CFG_KEY, JSON.stringify(parsed));
        return parsed;
      }
    }
  } catch (e) {}

  try {
    const customRaw = safeStorageGet(CUSTOM_FB_CFG_KEY);
    if (customRaw) {
      const parsed = JSON.parse(customRaw);
      if (parsed?.apiKey) {
        if (parsed.projectId) state.resolvedFirebaseProjectId = parsed.projectId;
        return parsed;
      }
    }
  } catch (e) {}

  try {
    if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
      const res = await fetch('/__/firebase/init.json', { cache: 'no-store' });
      if (res.ok) {
        const hostingCfg = await res.json();
        if (hostingCfg?.apiKey) {
          if (hostingCfg.projectId) state.resolvedFirebaseProjectId = hostingCfg.projectId;
          safeStorageSet(AUTO_CACHED_FB_CFG_KEY, JSON.stringify(hostingCfg));
          return hostingCfg;
        }
      }
    }
  } catch (e) {}

  try {
    const autoCachedRaw = safeStorageGet(AUTO_CACHED_FB_CFG_KEY);
    if (autoCachedRaw) {
      const parsed = JSON.parse(autoCachedRaw);
      if (parsed?.apiKey) {
        if (parsed.projectId) state.resolvedFirebaseProjectId = parsed.projectId;
        return parsed;
      }
    }
  } catch (e) {}

  return null;
}

export function buildBasicGoogleProvider() {
  const { GoogleAuthProvider } = state.fbModules;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function buildGoogleDriveProvider() {
  const { GoogleAuthProvider } = state.fbModules;
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function initCloudSync() {
  appHooks.updateOfflineBanner?.();
  updateAccountUI();
  appHooks.updateSyncRoomUI();

  state.cloudInitPromise = (async () => {
    const cfg = await resolveFirebaseConfig();
    if (!cfg || !cfg.apiKey) {
      updateAccountUI();
      return;
    }

    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js')
      ]);
      state.fbModules = { ...appMod, ...authMod, ...fsMod };
      const {
        initializeApp,
        getApps,
        getAuth,
        setPersistence,
        browserLocalPersistence,
        onAuthStateChanged,
        getRedirectResult,
        GoogleAuthProvider,
        getFirestore
      } = state.fbModules;

      const existingMainApp = getApps().find(a => a.name === '[DEFAULT]');
      const app = existingMainApp || initializeApp(cfg);
      state.fbAuth = getAuth(app);
      state.fbDb = getFirestore(app);

      await setPersistence(state.fbAuth, browserLocalPersistence);

      try {
        const redir = await getRedirectResult(state.fbAuth);
        if (redir && redir.user && !redir.user.isAnonymous) {
          const cred = GoogleAuthProvider.credentialFromResult(redir);
          if (cred?.accessToken) saveGoogleDriveToken(cred.accessToken);
          await switchActiveAccountVault(redir.user.uid, {
            authType: 'cloud',
            displayName: redir.user.displayName || redir.user.email || 'Conta Google',
            email: redir.user.email || '',
            photoURL: redir.user.photoURL || ''
          });
          appHooks.attachUserCloudListeners(redir.user.uid);
        }
      } catch (redirErr) {
        if (redirErr?.code === 'auth/unauthorized-domain') {
          handleUnauthorizedDomainError();
        }
      }

      if (state.unsubscribeAuth) {
        state.unsubscribeAuth();
        state.unsubscribeAuth = null;
      }

      state.unsubscribeAuth = onAuthStateChanged(state.fbAuth, async (user) => {
        if (state.isSwitchingAccount) return;
        const cached = loadGoogleProfileCache();

        if (cached?.authType === 'local_email' && state.activeVaultUid === cached.uid) {
          updateAccountUI();
          return;
        }

        if (user && !user.isAnonymous) {
          if (state.activeVaultUid !== user.uid) {
            await switchActiveAccountVault(user.uid, {
              authType: 'cloud',
              displayName: user.displayName || user.email || cached?.displayName || 'Minha Conta',
              email: user.email || cached?.email || '',
              photoURL: user.photoURL || cached?.photoURL || ''
            });
          } else {
            saveGoogleProfileCache({
              uid: user.uid,
              authType: 'cloud',
              displayName: user.displayName || user.email || cached?.displayName || 'Minha Conta',
              email: user.email || cached?.email || '',
              photoURL: user.photoURL || cached?.photoURL || ''
            });
          }
          appHooks.attachUserCloudListeners(user.uid);
        } else {
          if (!cached?.uid && state.activeVaultUid !== VISITOR_VAULT_UID) {
            state.activeVaultUid = VISITOR_VAULT_UID;
            safeStorageSet(ACTIVE_VAULT_UID_KEY, VISITOR_VAULT_UID);
          }
        }
        updateAccountUI();
      });

      if (typeof state.fbAuth.authStateReady === 'function') {
        await state.fbAuth.authStateReady();
      }

      if (state.activeSyncRoomCode && state.isFirebaseDomainAuthorized) {
        appHooks.connectSyncRoom(state.activeSyncRoomCode);
      }
      updateAccountUI();
    } catch (e) {
      if (e?.code === 'auth/unauthorized-domain') {
        state.isFirebaseDomainAuthorized = false;
      }
      updateAccountUI();
    }
  })();

  return state.cloudInitPromise;
}

export async function linkGoogleAccount() {
  showGoogleAuthHint('');
  showDirectAccountValidation('');

  if (state.cloudInitPromise) {
    try { await state.cloudInitPromise; } catch (e) {}
  }

  if (!state.fbAuth || !state.fbModules) {
    showGoogleAuthHint('Conecte este aplicativo ao Firebase (abra em meus-livros-app.web.app ou cole o firebaseConfig abaixo) para entrar com Google.');
    const detailsEl = document.querySelector('#backupSyncModal details');
    if (detailsEl) detailsEl.open = true;
    return;
  }

  const { setPersistence, browserLocalPersistence, signInWithPopup, signInWithRedirect } = state.fbModules;
  state.isSwitchingAccount = true;
  try {
    await setPersistence(state.fbAuth, browserLocalPersistence);
    const provider = buildBasicGoogleProvider();

    const res = await signInWithPopup(state.fbAuth, provider);
    if (res?.user) {
      state.isSwitchingAccount = false;
      await switchActiveAccountVault(res.user.uid, {
        authType: 'cloud',
        displayName: res.user.displayName || res.user.email || 'Conta Google',
        email: res.user.email || '',
        photoURL: res.user.photoURL || ''
      });
      appHooks.attachUserCloudListeners(res.user.uid);
      showToast(`Conectado como ${res.user.displayName || res.user.email}!`);
    }
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/unauthorized-domain') {
      handleUnauthorizedDomainError();
      return;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return;
    }
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try {
        const provider = buildBasicGoogleProvider();
        await signInWithRedirect(state.fbAuth, provider);
      } catch (redirErr) {
        if (redirErr?.code === 'auth/unauthorized-domain') handleUnauthorizedDomainError();
        else showGoogleAuthHint('Não foi possível abrir a janela de login do Google neste navegador.');
      }
      return;
    }
    showGoogleAuthHint(`Não foi possível concluir o login com Google (${code || 'erro de rede'}). Tente novamente.`);
  } finally {
    state.isSwitchingAccount = false;
  }
}

export async function switchGoogleAccount() {
  await linkGoogleAccount();
}

export async function signOutUserAccount() {
  state.isSwitchingAccount = true;
  try {
    await saveAllToLocalVault();
    appHooks.cleanupCloudListeners();
    clearGoogleProfileCache();
    clearGoogleDriveToken();
    dismissVisitorBooksImportBanner();

    if (state.fbAuth && state.fbModules?.signOut) {
      try {
        await state.fbModules.signOut(state.fbAuth);
      } catch (e) {}
    }

    resetMemoryToEmptyVault();
    state.activeVaultUid = VISITOR_VAULT_UID;
    safeStorageSet(ACTIVE_VAULT_UID_KEY, VISITOR_VAULT_UID);

    const defaultRaw = safeStorageGet(getVaultStorageKey(VISITOR_VAULT_UID));
    if (defaultRaw) {
      try {
        applyVaultSnapshotToMemory(JSON.parse(defaultRaw));
      } catch (e) {}
    } else {
      await hydrateFromIndexedDB(VISITOR_VAULT_UID);
    }

    updateAccountUI();
    appHooks.renderBooks();
    showToast('Você saiu da conta.');
  } finally {
    state.isSwitchingAccount = false;
  }
}

export function openBackupSyncModal() {
  updateAccountUI();
  appHooks.updateSyncRoomUI();
  updateCoverStorageStatsUI();
  const fwSel = document.getElementById('globalForecastWindowSelect');
  if (fwSel) fwSel.value = state.globalForecastWindow || '6m';

  const recallBtn = document.getElementById('btnToggleRecallSetting');
  if (recallBtn) {
    recallBtn.textContent = state.recallCardEnabled ? 'Ativo' : 'Desativado';
    recallBtn.className = state.recallCardEnabled
      ? 'px-3 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-gr-teal border border-gr-teal/30'
      : 'px-3 py-1 rounded-full text-[11px] font-semibold bg-gr-tag text-gr-muted border border-gr-border';
  }

  const cfgInp = document.getElementById('firebaseConfigInput');
  if (cfgInp && !cfgInp.value) {
    const savedCfg = safeStorageGet(CUSTOM_FB_CFG_KEY);
    if (savedCfg) cfgInp.value = savedCfg;
  }

  document.getElementById('backupSyncModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeBackupSyncModal() {
  document.getElementById('backupSyncModal')?.classList.add('hidden');
}

export function parseLooseFirebaseConfig(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch (e) {
    const objMatch = trimmed.match(/\{[\s\S]*\}/);
    if (!objMatch) return null;
    const jsonified = objMatch[0]
      .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, '}');
    return JSON.parse(jsonified);
  }
}

export async function saveCustomFirebaseConfig() {
  const raw = document.getElementById('firebaseConfigInput')?.value || '';
  try {
    const parsed = parseLooseFirebaseConfig(raw);
    if (!parsed || !parsed.apiKey) {
      showToast('Configuração inválida. Verifique o campo apiKey.');
      return;
    }
    safeStorageSet(CUSTOM_FB_CFG_KEY, JSON.stringify(parsed));
    showToast('Configuração Firebase salva! Conectando...');
    await initCloudSync();
  } catch (e) {
    showToast('Não foi possível ler o objeto firebaseConfig.');
  }
}

export function clearCustomFirebaseConfig() {
  safeStorageRemove(CUSTOM_FB_CFG_KEY);
  safeStorageRemove(AUTO_CACHED_FB_CFG_KEY);
  const cfgInp = document.getElementById('firebaseConfigInput');
  if (cfgInp) cfgInp.value = '';
  showToast('Configuração personalizada removida.');
}
