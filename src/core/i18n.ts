import type { LanguagePreference, SupportedLanguage } from './types';

export interface UiStrings {
  appName: string;
  matchCount: (matched: number, total: number) => string;
  scanningLeft: (pending: number) => string;
  shownFiltered: (matched: number, rejected: number) => string;
  checkingFabric: string;
  unknownFabric: string;
  noCompositionData: string;
  liningSuffix: (fiberShort: string) => string;
  quickPresets: string;
  presetNaturalSemi: string;
  presetNaturalOnly: string;
  presetBadgesOnly: string;
  allowFiberGroups: string;
  catNatural: string;
  catSemiSynthetic: string;
  catSynthetic: string;
  outerShellOnly: string;
  outerShellHint: string;
  allowElastane: string;
  allowElastaneHint: string;
  minAllowedFabric: string;
  nonMatchingItems: string;
  modeDim: string;
  modeHide: string;
  specificFibersSummary: string;
  clearCache: string;
  languageLabel: string;
  languageAuto: string;
  statusLabel: string;
  reasonPaused: string;
  reasonMatches: string;
  reasonNoData: string;
  reasonMissingRequired: (fibers: string) => string;
  reasonExcluded: (fiber: string, percent: number) => string;
  reasonBelowMin: (actual: number, required: number) => string;
}

const FIBER_LABELS: Record<
  SupportedLanguage,
  Record<string, { display: string; short: string }>
> = {
  en: {
    cotton: { display: 'Cotton', short: 'Cotton' },
    linen: { display: 'Linen', short: 'Linen' },
    wool: { display: 'Wool', short: 'Wool' },
    cashmere: { display: 'Cashmere', short: 'Cashmere' },
    alpaca: { display: 'Alpaca', short: 'Alpaca' },
    mohair: { display: 'Mohair', short: 'Mohair' },
    silk: { display: 'Silk', short: 'Silk' },
    hemp: { display: 'Hemp', short: 'Hemp' },
    ramie: { display: 'Ramie', short: 'Ramie' },
    jute: { display: 'Jute', short: 'Jute' },
    yak: { display: 'Yak', short: 'Yak' },
    angora: { display: 'Angora', short: 'Angora' },
    camel: { display: 'Camel Hair', short: 'Camel' },
    down: { display: 'Down / Feather', short: 'Down' },
    leather: { display: 'Leather', short: 'Leather' },
    viscose: { display: 'Viscose', short: 'Viscose' },
    lyocell: { display: 'Lyocell', short: 'Lyocell' },
    modal: { display: 'Modal', short: 'Modal' },
    cupro: { display: 'Cupro', short: 'Cupro' },
    acetate: { display: 'Acetate', short: 'Acetate' },
    bamboo: { display: 'Bamboo', short: 'Bamboo' },
    polyester: { display: 'Polyester', short: 'Poly' },
    polyamide: { display: 'Polyamide / Nylon', short: 'Nylon' },
    acrylic: { display: 'Acrylic', short: 'Acrylic' },
    elastane: { display: 'Elastane', short: 'Elast.' },
    polyurethane: { display: 'Polyurethane (PU)', short: 'PU' },
    elastomultiester: { display: 'Elastomultiester', short: 'Elastomult.' },
    polypropylene: { display: 'Polypropylene', short: 'Polyprop.' },
    metallised: { display: 'Metallised Fibre', short: 'Metallic' },
    pvc: { display: 'PVC', short: 'PVC' },
  },
  es: {
    cotton: { display: 'Algodón', short: 'Algodón' },
    linen: { display: 'Lino', short: 'Lino' },
    wool: { display: 'Lana', short: 'Lana' },
    cashmere: { display: 'Cachemira', short: 'Cachemira' },
    alpaca: { display: 'Alpaca', short: 'Alpaca' },
    mohair: { display: 'Mohair', short: 'Mohair' },
    silk: { display: 'Seda', short: 'Seda' },
    hemp: { display: 'Cáñamo', short: 'Cáñamo' },
    ramie: { display: 'Ramio', short: 'Ramio' },
    jute: { display: 'Yute', short: 'Yute' },
    yak: { display: 'Yak', short: 'Yak' },
    angora: { display: 'Angora', short: 'Angora' },
    camel: { display: 'Pelo de camello', short: 'Camello' },
    down: { display: 'Plumón / Pluma', short: 'Plumón' },
    leather: { display: 'Piel', short: 'Piel' },
    viscose: { display: 'Viscosa', short: 'Viscosa' },
    lyocell: { display: 'Liocel', short: 'Liocel' },
    modal: { display: 'Modal', short: 'Modal' },
    cupro: { display: 'Cupro', short: 'Cupro' },
    acetate: { display: 'Acetato', short: 'Acetato' },
    bamboo: { display: 'Bambú', short: 'Bambú' },
    polyester: { display: 'Poliéster', short: 'Poliést.' },
    polyamide: { display: 'Poliamida / Nailon', short: 'Poliam.' },
    acrylic: { display: 'Acrílico', short: 'Acrílico' },
    elastane: { display: 'Elastano', short: 'Elast.' },
    polyurethane: { display: 'Poliuretano (PU)', short: 'PU' },
    elastomultiester: { display: 'Elastomultiéster', short: 'Elastomult.' },
    polypropylene: { display: 'Polipropileno', short: 'Poliprop.' },
    metallised: { display: 'Fibra metalizada', short: 'Metál.' },
    pvc: { display: 'PVC', short: 'PVC' },
  },
  fr: {
    cotton: { display: 'Coton', short: 'Coton' },
    linen: { display: 'Lin', short: 'Lin' },
    wool: { display: 'Laine', short: 'Laine' },
    cashmere: { display: 'Cachemire', short: 'Cachemire' },
    alpaca: { display: 'Alpaga', short: 'Alpaga' },
    mohair: { display: 'Mohair', short: 'Mohair' },
    silk: { display: 'Soie', short: 'Soie' },
    hemp: { display: 'Chanvre', short: 'Chanvre' },
    ramie: { display: 'Ramie', short: 'Ramie' },
    jute: { display: 'Jute', short: 'Jute' },
    yak: { display: 'Yak', short: 'Yak' },
    angora: { display: 'Angora', short: 'Angora' },
    camel: { display: 'Poil de chameau', short: 'Chameau' },
    down: { display: 'Duvet / Plume', short: 'Duvet' },
    leather: { display: 'Cuir', short: 'Cuir' },
    viscose: { display: 'Viscose', short: 'Viscose' },
    lyocell: { display: 'Lyocell', short: 'Lyocell' },
    modal: { display: 'Modal', short: 'Modal' },
    cupro: { display: 'Cupro', short: 'Cupro' },
    acetate: { display: 'Acétate', short: 'Acétate' },
    bamboo: { display: 'Bambou', short: 'Bambou' },
    polyester: { display: 'Polyester', short: 'Poly.' },
    polyamide: { display: 'Polyamide / Nylon', short: 'Polyam.' },
    acrylic: { display: 'Acrylique', short: 'Acrylique' },
    elastane: { display: 'Élasthanne', short: 'Élasth.' },
    polyurethane: { display: 'Polyuréthane (PU)', short: 'PU' },
    elastomultiester: { display: 'Élastomultiester', short: 'Élastom.' },
    polypropylene: { display: 'Polypropylène', short: 'Polyprop.' },
    metallised: { display: 'Fibre métallisée', short: 'Métall.' },
    pvc: { display: 'PVC', short: 'PVC' },
  },
  pt: {
    cotton: { display: 'Algodão', short: 'Algodão' },
    linen: { display: 'Linho', short: 'Linho' },
    wool: { display: 'Lã', short: 'Lã' },
    cashmere: { display: 'Caxemira', short: 'Caxemira' },
    alpaca: { display: 'Alpaca', short: 'Alpaca' },
    mohair: { display: 'Mohair', short: 'Mohair' },
    silk: { display: 'Seda', short: 'Seda' },
    hemp: { display: 'Cânhamo', short: 'Cânhamo' },
    ramie: { display: 'Rami', short: 'Rami' },
    jute: { display: 'Juta', short: 'Juta' },
    yak: { display: 'Iaque', short: 'Iaque' },
    angora: { display: 'Angorá', short: 'Angorá' },
    camel: { display: 'Pelo de camelo', short: 'Camelo' },
    down: { display: 'Penugem / Pena', short: 'Penugem' },
    leather: { display: 'Pele / Couro', short: 'Couro' },
    viscose: { display: 'Viscose', short: 'Viscose' },
    lyocell: { display: 'Liocel', short: 'Liocel' },
    modal: { display: 'Modal', short: 'Modal' },
    cupro: { display: 'Cupro', short: 'Cupro' },
    acetate: { display: 'Acetato', short: 'Acetato' },
    bamboo: { display: 'Bambu', short: 'Bambu' },
    polyester: { display: 'Poliéster', short: 'Poliést.' },
    polyamide: { display: 'Poliamida / Nylon', short: 'Poliam.' },
    acrylic: { display: 'Acrílico', short: 'Acrílico' },
    elastane: { display: 'Elastano', short: 'Elast.' },
    polyurethane: { display: 'Poliuretano (PU)', short: 'PU' },
    elastomultiester: { display: 'Elastomultiéster', short: 'Elastomult.' },
    polypropylene: { display: 'Polipropileno', short: 'Poliprop.' },
    metallised: { display: 'Fibra metalizada', short: 'Metál.' },
    pvc: { display: 'PVC', short: 'PVC' },
  },
};

const STRINGS: Record<SupportedLanguage, UiStrings> = {
  en: {
    appName: 'Fabric Filter',
    matchCount: (m, t) => `${m}/${t} match`,
    scanningLeft: (p) => `Scanning ${p} left…`,
    shownFiltered: (m, r) => `${m} shown · ${r} filtered`,
    checkingFabric: 'Checking fabric…',
    unknownFabric: 'Unknown fabric',
    noCompositionData: 'No composition data',
    liningSuffix: (f) => `${f} lining`,
    quickPresets: 'Quick Presets',
    presetNaturalSemi: 'Natural + Semi',
    presetNaturalOnly: '100% Natural',
    presetBadgesOnly: 'Badges Only',
    allowFiberGroups: 'Allow Fiber Groups',
    catNatural: 'Natural',
    catSemiSynthetic: 'Semi-Synth',
    catSynthetic: 'Synthetic',
    outerShellOnly: 'Outer shell only',
    outerShellHint: 'Ignore inner lining on coats & blazers',
    allowElastane: 'Allow ≤ 5% elastane',
    allowElastaneHint: 'Keep stretch cotton / denim',
    minAllowedFabric: 'Min allowed fabric',
    nonMatchingItems: 'Non-matching items',
    modeDim: 'Dim',
    modeHide: 'Hide',
    specificFibersSummary: 'Specific fibers (click: require → exclude)',
    clearCache: 'Clear cache',
    languageLabel: 'Lang',
    languageAuto: 'Auto',
    statusLabel: 'Status',
    reasonPaused: 'Filter paused',
    reasonMatches: 'Matches filter criteria',
    reasonNoData: 'Could not find material breakdown',
    reasonMissingRequired: (f) => `Missing required fiber (${f})`,
    reasonExcluded: (f, p) => `Contains excluded fiber: ${f} (${p}%)`,
    reasonBelowMin: (a, r) => `${a}% allowed (needs ≥ ${r}%)`,
  },
  es: {
    appName: 'Filtro de Tejidos',
    matchCount: (m, t) => `${m}/${t} coinciden`,
    scanningLeft: (p) => `Analizando ${p} más…`,
    shownFiltered: (m, r) => `${m} visibles · ${r} filtrados`,
    checkingFabric: 'Revisando tejido…',
    unknownFabric: 'Tejido desconocido',
    noCompositionData: 'Sin composición',
    liningSuffix: (f) => `Forro ${f}`,
    quickPresets: 'Perfiles rápidos',
    presetNaturalSemi: 'Natural + Semi',
    presetNaturalOnly: '100% Natural',
    presetBadgesOnly: 'Solo etiquetas',
    allowFiberGroups: 'Grupos de fibras permitidos',
    catNatural: 'Natural',
    catSemiSynthetic: 'Semi-sint.',
    catSynthetic: 'Sintético',
    outerShellOnly: 'Solo exterior',
    outerShellHint: 'Ignorar forro interior en abrigos y blazers',
    allowElastane: 'Permitir ≤ 5% elastano',
    allowElastaneHint: 'Mantener algodón / denim elástico',
    minAllowedFabric: '% mínimo permitido',
    nonMatchingItems: 'Prendas descartadas',
    modeDim: 'Atenuar',
    modeHide: 'Ocultar',
    specificFibersSummary: 'Fibras específicas (clic: exigir → excluir)',
    clearCache: 'Borrar caché',
    languageLabel: 'Idioma',
    languageAuto: 'Auto',
    statusLabel: 'Estado',
    reasonPaused: 'Filtro en pausa',
    reasonMatches: 'Cumple los criterios',
    reasonNoData: 'No se encontró la composición',
    reasonMissingRequired: (f) => `Falta fibra requerida (${f})`,
    reasonExcluded: (f, p) => `Contiene fibra excluida: ${f} (${p}%)`,
    reasonBelowMin: (a, r) => `${a}% permitido (requiere ≥ ${r}%)`,
  },
  fr: {
    appName: 'Filtre Matières',
    matchCount: (m, t) => `${m}/${t} ok`,
    scanningLeft: (p) => `Analyse (${p} restants)…`,
    shownFiltered: (m, r) => `${m} affichés · ${r} filtrés`,
    checkingFabric: 'Vérification…',
    unknownFabric: 'Matière inconnue',
    noCompositionData: 'Aucune composition',
    liningSuffix: (f) => `Doublure ${f}`,
    quickPresets: 'Préréglages',
    presetNaturalSemi: 'Naturel + Semi',
    presetNaturalOnly: '100% Naturel',
    presetBadgesOnly: 'Badges seuls',
    allowFiberGroups: 'Groupes de fibres autorisés',
    catNatural: 'Naturel',
    catSemiSynthetic: 'Semi-synth.',
    catSynthetic: 'Synthétique',
    outerShellOnly: 'Tissu extérieur seul',
    outerShellHint: 'Ignorer la doublure des manteaux et vestes',
    allowElastane: 'Autoriser ≤ 5% élasthanne',
    allowElastaneHint: 'Garder le coton / jean stretch',
    minAllowedFabric: '% minimum autorisé',
    nonMatchingItems: 'Articles écartés',
    modeDim: 'Atténuer',
    modeHide: 'Masquer',
    specificFibersSummary: 'Fibres précises (clic : exiger → exclure)',
    clearCache: 'Vider le cache',
    languageLabel: 'Langue',
    languageAuto: 'Auto',
    statusLabel: 'Statut',
    reasonPaused: 'Filtre en pause',
    reasonMatches: 'Correspond aux critères',
    reasonNoData: 'Composition introuvable',
    reasonMissingRequired: (f) => `Fibre requise absente (${f})`,
    reasonExcluded: (f, p) => `Contient une fibre exclue : ${f} (${p}%)`,
    reasonBelowMin: (a, r) => `${a}% autorisé (min. ≥ ${r}%)`,
  },
  pt: {
    appName: 'Filtro de Tecidos',
    matchCount: (m, t) => `${m}/${t} ok`,
    scanningLeft: (p) => `Analisando ${p} restantes…`,
    shownFiltered: (m, r) => `${m} visíveis · ${r} filtrados`,
    checkingFabric: 'Verificando tecido…',
    unknownFabric: 'Tecido desconhecido',
    noCompositionData: 'Sem composição',
    liningSuffix: (f) => `Forro ${f}`,
    quickPresets: 'Perfis rápidos',
    presetNaturalSemi: 'Natural + Semi',
    presetNaturalOnly: '100% Natural',
    presetBadgesOnly: 'Só etiquetas',
    allowFiberGroups: 'Grupos de fibras permitidos',
    catNatural: 'Natural',
    catSemiSynthetic: 'Semi-sint.',
    catSynthetic: 'Sintético',
    outerShellOnly: 'Apenas exterior',
    outerShellHint: 'Ignorar forro interno em casacos e blazers',
    allowElastane: 'Permitir ≤ 5% elastano',
    allowElastaneHint: 'Manter algodão / jeans com elastano',
    minAllowedFabric: '% mínimo permitido',
    nonMatchingItems: 'Itens descartados',
    modeDim: 'Esmaecer',
    modeHide: 'Ocultar',
    specificFibersSummary: 'Fibras específicas (clique: exigir → excluir)',
    clearCache: 'Limpar cache',
    languageLabel: 'Idioma',
    languageAuto: 'Auto',
    statusLabel: 'Estado',
    reasonPaused: 'Filtro em pausa',
    reasonMatches: 'Corresponde aos critérios',
    reasonNoData: 'Composição não encontrada',
    reasonMissingRequired: (f) => `Falta fibra obrigatória (${f})`,
    reasonExcluded: (f, p) => `Contém fibra excluída: ${f} (${p}%)`,
    reasonBelowMin: (a, r) => `${a}% permitido (precisa ≥ ${r}%)`,
  },
};

function parseLangTag(tag: string | null | undefined): SupportedLanguage | null {
  if (!tag) return null;
  const base = tag.toLowerCase().trim().split(/[-_]/)[0];
  if (base === 'en' || base === 'es' || base === 'fr' || base === 'pt') {
    return base;
  }
  return null;
}

/**
 * Resolve active UI language from user preference, URL locale segment, <html lang>, or browser language.
 */
export function resolveLanguage(
  pref: LanguagePreference = 'auto',
  pathname?: string,
  docLang?: string,
  navLang?: string
): SupportedLanguage {
  if (pref !== 'auto') return pref;

  // 1. Check URL locale patterns like /es/es/, /fr/fr/, /pt/pt/, /es_es/, /fr_fr/, /pt_br/
  const path =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '');
  const twoSeg = /^\/[a-z]{2}\/([a-z]{2})(?:\/|$)/i.exec(path);
  const fromPathSecond = parseLangTag(twoSeg?.[1]);
  if (fromPathSecond) return fromPathSecond;

  const langUnderscore = /^\/([a-z]{2})_[a-z]{2}(?:\/|$)/i.exec(path);
  const fromUnderscore = parseLangTag(langUnderscore?.[1]);
  if (fromUnderscore) return fromUnderscore;

  // 2. Check <html lang="...">
  const htmlLang =
    docLang ?? (typeof document !== 'undefined' ? document.documentElement.lang : '');
  const fromDoc = parseLangTag(htmlLang);
  if (fromDoc) return fromDoc;

  // 3. Check navigator.language
  const browserLang =
    navLang ?? (typeof navigator !== 'undefined' ? navigator.language : '');
  const fromNav = parseLangTag(browserLang);
  if (fromNav) return fromNav;

  return 'en';
}

export function getStrings(lang: SupportedLanguage): UiStrings {
  return STRINGS[lang] ?? STRINGS.en;
}

export function getLocalizedFiberName(
  key: string,
  lang: SupportedLanguage,
  fallback: string,
  short = false
): string {
  const entry = FIBER_LABELS[lang]?.[key] ?? FIBER_LABELS.en[key];
  if (!entry) return fallback;
  return short ? entry.short : entry.display;
}
