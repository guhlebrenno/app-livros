/**
 * Integração com Google Drive restrita à pasta "Meu Acervo" (importação e exportação).
 */
import { state, appHooks } from '../core/state.js';
import {
  escapeAttrJs,
  escapeHtml,
  formatDateTimeBR,
  formatFileSize,
  getLocalTodayISO,
  refreshIcons,
  showToast
} from '../core/utils.js';
import { buildVaultSnapshot, loadGoogleProfileCache } from '../storage/vault-local.js';
import {
  buildGoogleDriveProvider,
  clearGoogleDriveToken,
  getValidGoogleDriveToken,
  handleUnauthorizedDomainError,
  openBackupSyncModal,
  resolveFirebaseConfig,
  saveGoogleDriveToken,
  switchActiveAccountVault
} from './firebase-auth.js';

export async function parseGoogleDriveApiError(res) {
  let code = res?.status || 0;
  let reason = '';
  let message = '';
  let projectId = state.resolvedFirebaseProjectId || 'meus-livros-app';
  try {
    const body = await res.json();
    code = body?.error?.code || code;
    message = body?.error?.message || '';
    reason = body?.error?.errors?.[0]?.reason || '';
    const projMatch = message.match(/project\s+([a-zA-Z0-9_-]+)/i);
    if (projMatch?.[1]) projectId = projMatch[1];
  } catch (e) {}

  const isApiDisabled = reason === 'accessNotConfigured' || /has not been used in project|is disabled|accessNotConfigured/i.test(message);
  const isAuthExpired = code === 401 || reason === 'authError' || reason === 'insufficientPermissions' || /invalid authentication|insufficient authentication scopes/i.test(message);
  const enableUrl = `https://console.cloud.google.com/apis/library/drive.googleapis.com?project=${encodeURIComponent(projectId)}`;

  return { code, reason, message, isApiDisabled, isAuthExpired, projectId, enableUrl };
}

export async function authorizeGoogleDriveAccess(forceNewPopup = false) {
  if (!forceNewPopup) {
    const cachedToken = getValidGoogleDriveToken();
    if (cachedToken) return cachedToken;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    showToast('Conecte-se à internet para acessar o Google Drive.');
    return null;
  }

  if (state.cloudInitPromise) {
    try { await state.cloudInitPromise; } catch (e) {}
  }

  if (!state.fbAuth || !state.fbModules) {
    showToast('Conecte sua conta Google nas configurações para acessar o Drive.');
    openBackupSyncModal();
    return null;
  }

  const {
    initializeApp,
    getApps,
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    reauthenticateWithPopup
  } = state.fbModules;

  try {
    const provider = buildGoogleDriveProvider();
    const curUser = state.fbAuth.currentUser;
    const isGoogleSignedIn = Boolean(curUser && !curUser.isAnonymous && curUser.providerData?.some(p => p.providerId === 'google.com'));

    let res = null;
    if (isGoogleSignedIn) {
      try {
        res = await reauthenticateWithPopup(curUser, provider);
      } catch (reauthErr) {
        const rCode = reauthErr?.code || '';
        if (rCode === 'auth/popup-closed-by-user' || rCode === 'auth/cancelled-popup-request') throw reauthErr;
        res = await signInWithPopup(state.fbAuth, provider);
      }
    } else {
      const cfg = await resolveFirebaseConfig();
      if (!state.fbSecondaryDriveAuth && cfg) {
        const secApp = getApps().find(a => a.name === 'drive-oauth-helper') || initializeApp(cfg, 'drive-oauth-helper');
        state.fbSecondaryDriveAuth = getAuth(secApp);
      }
      const targetAuth = state.fbSecondaryDriveAuth || state.fbAuth;
      res = await signInWithPopup(targetAuth, provider);
    }

    const cred = GoogleAuthProvider.credentialFromResult(res);
    const token = cred?.accessToken || '';
    if (token) {
      saveGoogleDriveToken(token);
      if (!loadGoogleProfileCache() && res?.user && !state.fbSecondaryDriveAuth) {
        await switchActiveAccountVault(res.user.uid, {
          authType: 'cloud',
          displayName: res.user.displayName || res.user.email || 'Conta Google',
          email: res.user.email || '',
          photoURL: res.user.photoURL || ''
        });
      }
      showToast('Google Drive conectado!');
      return token;
    } else {
      showToast('O Google não retornou o token do Drive. Tente novamente.');
    }
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/unauthorized-domain') {
      handleUnauthorizedDomainError();
      openBackupSyncModal();
    } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
      showToast('Não foi possível conectar ao Google Drive agora.');
    }
  }
  return null;
}

export async function ensureMeuAcervoDriveFolder(token) {
  if (state.activeAcervoDriveFolderId) return state.activeAcervoDriveFolderId;
  const q = encodeURIComponent("mimeType = 'application/vnd.google-apps.folder' and name = 'Meu Acervo' and trashed = false");
  const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!searchRes.ok) {
    const errInfo = await parseGoogleDriveApiError(searchRes);
    throw errInfo;
  }
  const searchData = await searchRes.json();
  if (Array.isArray(searchData.files) && searchData.files.length > 0) {
    state.activeAcervoDriveFolderId = searchData.files[0].id;
    return state.activeAcervoDriveFolderId;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: 'Meu Acervo',
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  if (!createRes.ok) {
    const errInfo = await parseGoogleDriveApiError(createRes);
    throw errInfo;
  }
  const created = await createRes.json();
  state.activeAcervoDriveFolderId = created.id || '';
  return state.activeAcervoDriveFolderId;
}

export function triggerNativeDeviceFilePickerForDriveMode() {
  closeGoogleDrivePicker();
  if (state.drivePickerTargetMode === 'librarything-tsv') {
    document.getElementById('libraryThingTsvInput')?.click();
  } else if (state.drivePickerTargetMode === 'goodreads-csv') {
    document.getElementById('goodreadsCsvInput')?.click();
  } else if (state.drivePickerTargetMode === 'kindle-txt') {
    document.getElementById('kindleClippingsInput')?.click();
  } else {
    document.getElementById('restoreBackupJsonInput')?.click();
  }
}

export function buildDriveFolderQueryClauses({ folderId, mode, queryText, filterByExt }) {
  const clauses = [
    'trashed = false',
    "mimeType != 'application/vnd.google-apps.folder'"
  ];
  if (folderId) {
    clauses.push(`'${folderId}' in parents`);
  }
  if (filterByExt) {
    if (mode === 'librarything-tsv') {
      clauses.push("(mimeType = 'text/tab-separated-values' or mimeType = 'text/plain' or name contains '.tsv')");
    } else if (mode === 'goodreads-csv') {
      clauses.push("(mimeType = 'text/csv' or name contains '.csv')");
    } else if (mode === 'kindle-txt') {
      clauses.push("(mimeType = 'text/plain' or name contains '.txt')");
    } else {
      clauses.push("(mimeType = 'application/json' or name contains '.json')");
    }
  }
  if (queryText) {
    clauses.push(`name contains '${queryText}'`);
  }
  return clauses;
}

export async function openGoogleDrivePicker(mode) {
  state.drivePickerTargetMode = mode || 'librarything-tsv';
  const modal = document.getElementById('driveBrowserModal');
  const titleEl = document.getElementById('driveBrowserTitle');
  const subEl = document.getElementById('driveBrowserSubtitle');
  const extLbl = document.getElementById('driveFilterByExtLabel');
  const searchInp = document.getElementById('driveBrowserSearchInput');
  const folderLink = document.getElementById('driveOpenFolderAppLink');

  if (searchInp) searchInp.value = '';
  if (folderLink) {
    if (state.activeAcervoDriveFolderId) {
      folderLink.href = `https://drive.google.com/drive/folders/${encodeURIComponent(state.activeAcervoDriveFolderId)}`;
      folderLink.classList.remove('hidden');
    } else {
      folderLink.classList.add('hidden');
    }
  }

  if (state.drivePickerTargetMode === 'librarything-tsv') {
    if (titleEl) titleEl.textContent = 'LibraryThing TSV — Pasta Meu Acervo';
    if (subEl) subEl.textContent = 'Arquivos .tsv dentro da pasta Meu Acervo no Google Drive';
    if (extLbl) extLbl.textContent = 'Mostrar apenas arquivos .tsv';
  } else if (state.drivePickerTargetMode === 'goodreads-csv') {
    if (titleEl) titleEl.textContent = 'Goodreads CSV — Pasta Meu Acervo';
    if (subEl) subEl.textContent = 'Arquivos dentro da pasta Meu Acervo no Google Drive';
    if (extLbl) extLbl.textContent = 'Mostrar apenas arquivos .csv';
  } else if (state.drivePickerTargetMode === 'kindle-txt') {
    if (titleEl) titleEl.textContent = 'Kindle Clippings — Pasta Meu Acervo';
    if (subEl) subEl.textContent = 'Arquivos dentro da pasta Meu Acervo no Google Drive';
    if (extLbl) extLbl.textContent = 'Mostrar apenas arquivos .txt';
  } else {
    if (titleEl) titleEl.textContent = 'Backup JSON — Pasta Meu Acervo';
    if (subEl) subEl.textContent = 'Backups salvos na pasta Meu Acervo no Google Drive';
    if (extLbl) extLbl.textContent = 'Mostrar apenas arquivos .json';
  }

  modal?.classList.remove('hidden');
  refreshIcons();

  const token = await authorizeGoogleDriveAccess(false);
  if (!token) {
    const body = document.getElementById('driveBrowserListBody');
    if (body) {
      body.innerHTML = `
        <div class="py-4 px-2 space-y-3 text-xs">
          <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-amber-900 space-y-1.5 leading-relaxed">
            <div class="font-bold">Viu o aviso "Google hasn't verified this app"?</div>
            <p class="text-[11px]">Esse aviso é normal em projetos pessoais do Firebase (da sua própria conta). Para liberar o acesso à pasta <strong>Meu Acervo</strong>:</p>
            <ol class="list-decimal list-inside text-[11px] font-semibold space-y-0.5">
              <li>Toque em <strong>Advanced</strong> (Avançado) no canto inferior esquerdo;</li>
              <li>Toque em <strong>Go to meus-livros-app.firebaseapp.com (unsafe)</strong>.</li>
            </ol>
          </div>
          <div class="flex flex-col sm:flex-row gap-2 justify-center">
            <button type="button" onclick="authorizeGoogleDriveAccess(true).then(t => { if (t) refreshGoogleDriveFileList(); })" class="flex-1 px-4 py-2.5 rounded-xl bg-gr-teal text-white font-bold text-xs">
              Conectar Pasta Meu Acervo
            </button>
            <button type="button" onclick="triggerNativeDeviceFilePickerForDriveMode()" class="flex-1 px-4 py-2.5 rounded-xl bg-gr-bg border border-gr-border text-gr-brown font-bold text-xs">
              Arquivos do Celular (Sem aviso)
            </button>
          </div>
        </div>
      `;
    }
    return;
  }

  await refreshGoogleDriveFileList();
}

export function closeGoogleDrivePicker() {
  document.getElementById('driveBrowserModal')?.classList.add('hidden');
}

export async function refreshGoogleDriveFileList() {
  const body = document.getElementById('driveBrowserListBody');
  if (!body) return;
  body.innerHTML = `<p class="text-center text-gr-muted py-8">Buscando arquivos na pasta Meu Acervo...</p>`;

  const token = await authorizeGoogleDriveAccess(false);
  if (!token) return;

  try {
    const folderId = await ensureMeuAcervoDriveFolder(token);
    const folderLink = document.getElementById('driveOpenFolderAppLink');
    if (folderLink && folderId) {
      folderLink.href = `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
      folderLink.classList.remove('hidden');
    }

    const queryText = String(document.getElementById('driveBrowserSearchInput')?.value || '').trim().replace(/'/g, "\\'");
    const filterByExt = Boolean(document.getElementById('driveFilterByExtCheck')?.checked);

    const clauses = buildDriveFolderQueryClauses({
      folderId,
      mode: state.drivePickerTargetMode,
      queryText,
      filterByExt
    });

    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(clauses.join(' and '))}&orderBy=modifiedTime%20desc&pageSize=40&fields=files(id,name,mimeType,size,modifiedTime)`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

    if (!res.ok) {
      const errInfo = await parseGoogleDriveApiError(res);
      if (errInfo.isAuthExpired) {
        clearGoogleDriveToken();
        body.innerHTML = `<div class="text-center py-6 space-y-2"><p class="text-gr-muted">Sessão do Google Drive expirada.</p><button type="button" onclick="authorizeGoogleDriveAccess(true).then(t => { if (t) refreshGoogleDriveFileList(); })" class="px-4 py-2 rounded-xl bg-gr-teal text-white font-bold">Reconectar Drive</button></div>`;
        return;
      }
      throw errInfo;
    }

    const data = await res.json();
    const files = Array.isArray(data.files) ? data.files : [];

    if (files.length === 0) {
      body.innerHTML = `
        <div class="text-center py-6 px-2 space-y-3">
          <p class="font-bold text-gr-brown">Nenhum arquivo visível na pasta Meu Acervo</p>
          <p class="text-[11px] text-gr-muted leading-relaxed">
            Por segurança do Google, esta janela lista apenas arquivos criados ou exportados pelo próprio aplicativo dentro de <strong>Meu Acervo</strong>. Se você salvou o arquivo diretamente no seu Google Drive, selecione-o pelo botão <strong>Arquivos do Celular</strong> (e toque em <em>Drive</em>).
          </p>
          <button type="button" onclick="triggerNativeDeviceFilePickerForDriveMode()" class="px-4 py-2.5 rounded-xl bg-gr-teal text-white font-bold text-xs">
            Abrir Arquivos do Celular / Drive
          </button>
        </div>
      `;
      return;
    }

    body.innerHTML = files.map(f => `
      <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border flex items-center justify-between gap-2.5">
        <div class="min-w-0 flex-1">
          <div class="font-bold text-gr-brown truncate">${escapeHtml(f.name)}</div>
          <div class="text-[10px] text-gr-muted mt-0.5">${formatDateTimeBR(f.modifiedTime)} ${f.size ? '· ' + formatFileSize(f.size) : ''}</div>
        </div>
        <button type="button" onclick="downloadGoogleDriveFile('${escapeAttrJs(f.id)}', '${escapeAttrJs(f.name)}')" class="px-3 py-2 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold text-[11px] shrink-0">
          Selecionar
        </button>
      </div>
    `).join('');
  } catch (err) {
    if (err?.isApiDisabled) {
      body.innerHTML = `
        <div class="bg-amber-50 border border-amber-300 rounded-2xl p-3 space-y-2 text-amber-900">
          <div class="font-bold">Ative a Google Drive API no seu projeto</div>
          <p class="text-[11px]">A API do Google Drive ainda não foi habilitada no projeto <strong>${escapeHtml(err.projectId)}</strong>.</p>
          <a href="${escapeHtml(err.enableUrl)}" target="_blank" rel="noopener noreferrer" class="inline-block px-3 py-1.5 rounded-lg bg-gr-teal text-white font-bold">Ativar Google Drive API</a>
        </div>
      `;
    } else {
      body.innerHTML = `<p class="text-center text-red-600 py-6">Não foi possível listar a pasta Meu Acervo agora.</p>`;
    }
  }
}

export async function downloadGoogleDriveFile(fileId, fileName) {
  const token = await authorizeGoogleDriveAccess(false);
  if (!token) return;
  showToast(`Baixando "${fileName}" do Drive...`);
  try {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('Falha no download');
    const textContent = await res.text();
    closeGoogleDrivePicker();

    if (state.drivePickerTargetMode === 'librarything-tsv') {
      appHooks.processLibraryThingTsvContent(textContent, fileName);
    } else if (state.drivePickerTargetMode === 'goodreads-csv') {
      appHooks.processGoodreadsCsvContent(textContent, fileName);
    } else if (state.drivePickerTargetMode === 'kindle-txt') {
      appHooks.processKindleClippingsContent(textContent, fileName);
    } else {
      await appHooks.processBackupJsonContent(textContent);
    }
  } catch (e) {
    showToast('Erro ao ler o arquivo do Google Drive.');
  }
}

export async function shareFileToMobileDriveFallback(content, filename, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const file = new File([blob], filename, { type: mimeType || 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return;
    }
  } catch (e) {}
  appHooks.triggerTextFileDownload(content, filename, mimeType);
  showToast('Arquivo baixado no aparelho! Você pode enviá-lo para o Drive pelo gerenciador de arquivos.');
}

export async function exportToGoogleDrive(formatType) {
  const alertBanner = document.getElementById('driveExportAlertBanner');
  const successBanner = document.getElementById('driveExportSuccessBanner');
  alertBanner?.classList.add('hidden');
  successBanner?.classList.add('hidden');

  const today = getLocalTodayISO();
  const filename = `meu_acervo_${today}.${formatType}`;
  let mimeType = 'text/plain;charset=utf-8';
  let content = '';

  if (formatType === 'md') {
    content = appHooks.buildReadableExportContent('markdown');
    mimeType = 'text/markdown;charset=utf-8';
  } else if (formatType === 'txt') {
    content = appHooks.buildReadableExportContent('text');
    mimeType = 'text/plain;charset=utf-8';
  } else if (formatType === 'csv') {
    content = appHooks.buildCsvExportContent();
    mimeType = 'text/csv;charset=utf-8';
  } else {
    content = JSON.stringify(buildVaultSnapshot(), null, 2);
    mimeType = 'application/json;charset=utf-8';
  }

  const token = await authorizeGoogleDriveAccess(false);
  if (!token) {
    if (alertBanner) {
      alertBanner.innerHTML = `
        <div class="font-bold">Como liberar o envio para a pasta Meu Acervo:</div>
        <p class="leading-relaxed">Na janela do Google, se aparecer <em>"Google hasn't verified this app"</em>, toque em <strong>Advanced</strong> e depois em <strong>Go to meus-livros-app.firebaseapp.com</strong>, ou salve agora pelo compartilhamento do celular:</p>
        <div class="flex flex-col sm:flex-row gap-2 pt-1">
          <button type="button" id="btnDriveAuthRetry" class="flex-1 py-2 px-3 rounded-lg bg-gr-teal text-white font-bold">Tentar Conectar Drive</button>
          <button type="button" id="btnDriveDirectShareFallback" class="flex-1 py-2 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold">Salvar via Compartilhar</button>
        </div>
      `;
      alertBanner.classList.remove('hidden');
      document.getElementById('btnDriveAuthRetry')?.addEventListener('click', () => exportToGoogleDrive(formatType));
      document.getElementById('btnDriveDirectShareFallback')?.addEventListener('click', () => shareFileToMobileDriveFallback(content, filename, mimeType));
    }
    return;
  }

  showToast(`Enviando "${filename}" para a pasta Meu Acervo...`);
  try {
    const folderId = await ensureMeuAcervoDriveFolder(token);
    const metadata = {
      name: filename,
      mimeType: mimeType.split(';')[0],
      parents: folderId ? [folderId] : undefined
    };

    const boundary = '-------meuacervoboundary' + Date.now();
    const multipartBody =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n` +
      `${content}\r\n` +
      `--${boundary}--`;

    const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });

    if (!uploadRes.ok) {
      const errInfo = await parseGoogleDriveApiError(uploadRes);
      if (errInfo.isAuthExpired) clearGoogleDriveToken();
      throw errInfo;
    }

    const uploaded = await uploadRes.json();
    if (successBanner) {
      const txtEl = document.getElementById('driveExportSuccessText');
      const linkEl = document.getElementById('driveExportSuccessLink');
      if (txtEl) txtEl.textContent = `Salvo em Meu Acervo: ${uploaded.name || filename}`;
      if (linkEl) {
        linkEl.href = uploaded.webViewLink || (folderId ? `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}` : 'https://drive.google.com');
      }
      successBanner.classList.remove('hidden');
    }
    showToast(`"${filename}" salvo na pasta Meu Acervo!`);
  } catch (err) {
    if (alertBanner) {
      alertBanner.innerHTML = `
        <div class="font-bold">Não foi possível enviar direto ao Drive</div>
        <p>${escapeHtml(err?.message || 'Erro de permissão ou conexão.')}</p>
        <button type="button" id="btnDriveFallbackError" class="w-full py-2 px-3 rounded-lg bg-gr-teal text-white font-bold">Salvar / Compartilhar pelo Celular</button>
      `;
      alertBanner.classList.remove('hidden');
      document.getElementById('btnDriveFallbackError')?.addEventListener('click', () => shareFileToMobileDriveFallback(content, filename, mimeType));
    }
  }
}
