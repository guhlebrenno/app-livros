/**
 * Estado global centralizado e registro de ganchos (hooks) entre módulos.
 * Centralizar em `state` evita problemas de reatribuição entre ES Modules.
 */
import {
  DEFAULT_LOCATIONS,
  DEFAULT_SHELVES,
  DEFAULT_FORMATS,
  DEFAULT_OWNERSHIPS,
  DEFAULT_FILTER_PRESETS,
  VISITOR_VAULT_UID
} from './constants.js';

function createInitialStructuredImportEntry() {
  return {
    fileName: '',
    rows: [],
    categoryMap: {},
    showCategoryMapper: false,
    showBookEditor: false,
    editorSearch: '',
    expandedRowId: '',
    filters: {
      dateFrom: '',
      dateTo: '',
      author: '',
      group: 'all',
      status: 'all'
    },
    options: {
      customTags: '',
      includeOriginalCategories: true,
      defaultLocation: '',
      defaultOwnership: 'pessoal',
      defaultFormat: 'auto',
      duplicatePolicy: 'skip',
      extractSeries: true,
      fetchCovers: true
    }
  };
}

export const state = {
  // Dados do acervo e taxonomia
  books: [],
  locations: [...DEFAULT_LOCATIONS],
  shelves: [...DEFAULT_SHELVES],
  formats: [...DEFAULT_FORMATS],
  ownerships: [...DEFAULT_OWNERSHIPS],
  seriesMetadata: {},
  filterPresets: [...DEFAULT_FILTER_PRESETS],
  activePresetId: '',
  globalForecastWindow: '6m',
  recallCardEnabled: true,
  recallCardMinimized: false,
  recallCardMode: 'day',
  recallManualOffset: 0,

  // Filtros e ordenação da estante
  filterStatus: 'all',
  filterLocation: 'all',
  filterShelf: 'all',
  filterFormat: 'all',
  filterOwnership: 'all',
  filterMaxPages: 0,
  sortOrder: 'recent',
  searchQuery: '',
  isSeriesView: false,
  isCoversView: false,
  renderBooksGeneration: 0,

  // Seleção em lote e modais ativos
  batchSelectMode: false,
  selectedBookIds: new Set(),
  activeDetailBookId: null,
  activeDetailTab: 'summary',
  activeTaxonomyTab: 'locations',
  statsMetric: 'books',
  statsPeriod: 'year',
  dismissedDuplicateKey: '',
  activeQuickProgressBookId: null,

  // Diário global
  globalJournalSearch: '',
  globalJournalTypeFilter: 'all',
  globalJournalTagFilter: 'all',
  globalJournalSort: 'recent',

  // Formulário de livro & séries
  pendingSeriesForOnlineImport: '',
  formSeriesRowsState: [],
  formSelectedShelves: new Set(),
  formSelectedImpressions: new Set(),
  seriesSortOverrides: {},
  newSeriesSelectedIds: new Set(),
  addToSeriesSelectedMap: new Map(),

  // Capas
  resolvedCoverUriCache: new Map(),
  coverBytesSizeCache: new Map(),
  isAutoFetchingCovers: false,

  // Cofre local, conta e nuvem Firebase
  activeVaultUid: VISITOR_VAULT_UID,
  activeVaultUpdatedAt: 0,
  isSwitchingAccount: false,
  fbAuth: null,
  fbDb: null,
  fbModules: null,
  fbSecondaryDriveAuth: null,
  resolvedFirebaseProjectId: 'meus-livros-app',
  cloudInitPromise: null,
  isFirebaseDomainAuthorized: true,
  emailAuthMode: 'login',
  unsubscribeAuth: null,
  unsubscribeBooksSnap: null,
  unsubscribeSettingsSnap: null,
  unsubscribeSyncRoom: null,
  activeSyncRoomCode: '',
  lastSyncRoomPushedAt: 0,
  firstCloudSyncDoneForUid: '',

  // Google Drive
  drivePickerTargetMode: 'librarything-tsv',
  activeAcervoDriveFolderId: '',

  // Pesquisa online & scanner
  amazonSearchProvider: 'all',
  amazonSearchResults: [],
  selectedAmazonEdition: null,
  isbnScannerReader: null,

  // Importação
  structuredImportState: {
    librarything: createInitialStructuredImportEntry(),
    goodreads: createInitialStructuredImportEntry()
  },
  parsedKindleClippings: [],
  lastKindleRawText: ''
};

export { createInitialStructuredImportEntry };

/**
 * Referências de funções registradas na inicialização para comunicação entre camadas sem ciclos.
 */
export const appHooks = {
  renderBooks: () => {},
  updateAccountUI: () => {},
  updateSyncRoomUI: () => {},
  updateCoverStorageStatsUI: () => {},
  openBackupSyncModal: () => {},
  openDeleteConfirmModal: () => {},
  pushSnapshotToSyncRoom: async () => {},
  persistBookToCloud: async () => {},
  persistBooksBatchToCloud: async () => {},
  deleteBookFromCloud: async () => {},
  persistSettingsToCloud: async () => {},
  attachUserCloudListeners: () => {},
  cleanupCloudListeners: () => {},
  connectSyncRoom: async () => {},
  openAmazonSelectModal: () => {},
  openNewBookFormModal: () => {},
  openBookDetailModal: () => {},
  closeBookDetailModal: () => {},
  renderBookDetailBody: () => {},
  renderFormSeriesRows: () => {},
  populateBookFormDropdowns: () => {},
  renderFormShelvesAndImpressions: () => {},
  renderFilterBottomSheetOptions: () => {},
  renderGlobalJournal: () => {},
  renderStats: () => {},
  renderSeriesGroupsView: () => {},
  renderRecallQuoteCard: () => {},
  runAutoFetchMissingCoversForLibrary: async () => {},
  handleUnauthorizedDomainError: () => {},
  processLibraryThingTsvContent: () => {},
  processGoodreadsCsvContent: () => {},
  processKindleClippingsContent: () => {},
  processBackupJsonContent: async () => {},
  buildReadableExportContent: () => '',
  buildCsvExportContent: () => '',
  triggerTextFileDownload: () => {},
  getFilteredAndSortedBooks: () => []
};
