/**
 * Constantes globais, chaves de armazenamento local e taxonomia padrão do Meu Acervo.
 */

export const DARK_MODE_KEY = 'meu_acervo_dark_mode';
export const CUSTOM_FB_CFG_KEY = 'meu_acervo_custom_fb_cfg';
export const AUTO_CACHED_FB_CFG_KEY = 'meu_acervo_auto_fb_cfg';
export const SYNC_ROOM_KEY = 'meu_acervo_sync_room';
export const GOOGLE_PROFILE_CACHE_KEY = 'meu_acervo_google_profile';
export const ACTIVE_VAULT_UID_KEY = 'meu_acervo_active_vault_uid';
export const GDRIVE_TOKEN_KEY = 'meu_acervo_gdrive_token';
export const VISITOR_VAULT_UID = 'local_default';
export const IDB_COVER_PREFIX = 'idb_cover:';
export const MEU_ACERVO_FOLDER_NAME = 'Meu Acervo';

export const appId = typeof __app_id !== 'undefined' ? __app_id : 'meus-livros-app';

export const DEFAULT_LOCATIONS = ['Em Casa', 'Na Bolsa', 'Emprestado', 'No Trabalho', 'Kindle / Nuvem'];

export const DEFAULT_SHELVES = [
  'ficcao', 'fantasia', 'sci-fi', 'romance', 'classicos',
  'biografia', 'historia', 'filosofia', 'tecnico', 'favoritos'
];

export const DEFAULT_FORMATS = [
  { id: 'fisico', label: 'Físico' },
  { id: 'ebook', label: 'Ebook / Kindle' },
  { id: 'audiobook', label: 'Audiobook' }
];

export const DEFAULT_OWNERSHIPS = [
  { id: 'pessoal', label: 'Pessoal' },
  { id: 'wishlist', label: 'Desejado / A comprar' },
  { id: 'emprestado-para', label: 'Emprestado para alguém' },
  { id: 'emprestado-de', label: 'Emprestado de alguém' },
  { id: 'biblioteca', label: 'Biblioteca' },
  { id: 'assinatura', label: 'Kindle Unlimited / Assinatura' }
];

export const IMPRESSION_TAGS = [
  'Envolvente', 'Emocionante', 'Reflexivo', 'Ritmo rápido',
  'Denso', 'Divertido', 'Plot twist', 'Recomendo', 'Favorito da vida'
];

export const JOURNAL_TAG_SUGGESTIONS = ['estilo', 'referencia', 'duvida', 'personagem', 'citacao', 'ideia'];

export const DEFAULT_FILTER_PRESETS = [
  { id: 'preset_kindle', name: 'Lendo no Kindle', status: 'reading', location: 'all', shelf: 'all', format: 'ebook', ownership: 'all', maxPages: 0, sortOrder: 'recent' },
  { id: 'preset_rapido', name: 'Para Ler em casa — até 250 págs', status: 'to-read', location: 'Em Casa', shelf: 'all', format: 'all', ownership: 'all', maxPages: 250, sortOrder: 'pages-asc' },
  { id: 'preset_emprestados', name: 'Emprestados', status: 'all', location: 'all', shelf: 'all', format: 'all', ownership: 'emprestado-para', maxPages: 0, sortOrder: 'recent' }
];

export const CATEGORY_SYNONYMS = {
  fantasy: 'fantasia',
  fantasia: 'fantasia',
  'high-fantasy': 'fantasia',
  'urban-fantasy': 'fantasia',
  'sci-fi': 'sci-fi',
  scifi: 'sci-fi',
  'science-fiction': 'sci-fi',
  'ficcao-cientifica': 'sci-fi',
  sf: 'sci-fi',
  fiction: 'ficcao',
  'general-fiction': 'ficcao',
  ficcao: 'ficcao',
  literatura: 'ficcao',
  romance: 'romance',
  romances: 'romance',
  classics: 'classicos',
  classic: 'classicos',
  classicos: 'classicos',
  classico: 'classicos',
  biography: 'biografia',
  biographies: 'biografia',
  memoir: 'biografia',
  memoirs: 'biografia',
  biografia: 'biografia',
  memorias: 'biografia',
  history: 'historia',
  historical: 'historia',
  'historical-fiction': 'historia',
  historia: 'historia',
  philosophy: 'filosofia',
  filosofia: 'filosofia',
  technical: 'tecnico',
  technology: 'tecnico',
  programming: 'tecnico',
  tecnico: 'tecnico',
  tecnologia: 'tecnico',
  favorites: 'favoritos',
  favourites: 'favoritos',
  fav: 'favoritos',
  favs: 'favoritos',
  favoritos: 'favoritos',
  favorito: 'favoritos'
};

export const SYSTEM_EXCLUSIVE_SHELVES = new Set([
  'read', 'to-read', 'currently-reading', 'your-library', 'wishlist'
]);
