import type { FiberCategory, GarmentPartRole } from './types';

export interface FiberDefinition {
  key: string;
  displayName: string;
  shortName: string;
  category: Exclude<FiberCategory, 'unknown'>;
  /** Lowercased, accent-folded aliases matched as whole words or phrases */
  aliases: string[];
}

export const FIBER_DEFINITIONS: FiberDefinition[] = [
  // --- NATURAL ---
  {
    key: 'cotton',
    displayName: 'Cotton',
    shortName: 'Cotton',
    category: 'natural',
    aliases: [
      'cotton',
      'algodon',
      'coton',
      'baumwolle',
      'cotone',
      'algodao',
      'katoen',
      'bomull',
    ],
  },
  {
    key: 'linen',
    displayName: 'Linen',
    shortName: 'Linen',
    category: 'natural',
    aliases: ['linen', 'flax', 'lino', 'lin', 'leinen', 'linho', 'linnen'],
  },
  {
    key: 'wool',
    displayName: 'Wool',
    shortName: 'Wool',
    category: 'natural',
    aliases: [
      'wool',
      'merino',
      'merino wool',
      'virgin wool',
      'lambswool',
      'lana',
      'lana virgen',
      'lana merino',
      'laine',
      'laine vierge',
      'laine merinos',
      'wolle',
      'schurwolle',
      'la',
      'la virgem',
      'la merino',
      'wol',
      'ull',
    ],
  },
  {
    key: 'cashmere',
    displayName: 'Cashmere',
    shortName: 'Cashmere',
    category: 'natural',
    aliases: ['cashmere', 'cachemira', 'cachemire', 'kaschmir', 'caxemira'],
  },
  {
    key: 'alpaca',
    displayName: 'Alpaca',
    shortName: 'Alpaca',
    category: 'natural',
    aliases: ['alpaca', 'alpaka', 'alpaga'],
  },
  {
    key: 'mohair',
    displayName: 'Mohair',
    shortName: 'Mohair',
    category: 'natural',
    aliases: ['mohair', 'kid mohair'],
  },
  {
    key: 'silk',
    displayName: 'Silk',
    shortName: 'Silk',
    category: 'natural',
    aliases: ['silk', 'mulberry silk', 'seda', 'soie', 'seide', 'seta', 'zijde'],
  },
  {
    key: 'hemp',
    displayName: 'Hemp',
    shortName: 'Hemp',
    category: 'natural',
    aliases: ['hemp', 'canamo', 'chanvre', 'hanf', 'canapa', 'canhamo'],
  },
  {
    key: 'ramie',
    displayName: 'Ramie',
    shortName: 'Ramie',
    category: 'natural',
    aliases: ['ramie', 'ramio'],
  },
  {
    key: 'jute',
    displayName: 'Jute',
    shortName: 'Jute',
    category: 'natural',
    aliases: ['jute', 'yute'],
  },
  {
    key: 'yak',
    displayName: 'Yak',
    shortName: 'Yak',
    category: 'natural',
    aliases: ['yak', 'yak wool'],
  },
  {
    key: 'angora',
    displayName: 'Angora',
    shortName: 'Angora',
    category: 'natural',
    aliases: ['angora'],
  },
  {
    key: 'camel',
    displayName: 'Camel Hair',
    shortName: 'Camel',
    category: 'natural',
    aliases: ['camel', 'camel hair', 'camello', 'chameau'],
  },
  {
    key: 'down',
    displayName: 'Down / Feather',
    shortName: 'Down',
    category: 'natural',
    aliases: [
      'down',
      'duck down',
      'goose down',
      'grey duck down',
      'white duck down',
      'feather',
      'feathers',
      'plumon',
      'pluma',
      'plumas',
      'duvet',
      'plume',
      'plumes',
      'penugem',
      'pena',
      'penas',
      'daune',
      'piumino',
    ],
  },
  {
    key: 'leather',
    displayName: 'Leather',
    shortName: 'Leather',
    category: 'natural',
    aliases: [
      'leather',
      'cow leather',
      'sheep leather',
      'lamb leather',
      'goat leather',
      'calf leather',
      'suede',
      'nubuck',
      'piel',
      'piel bovina',
      'piel ovina',
      'cuero',
      'ante',
      'cuir',
      'daim',
      'leder',
      'pelle',
      'pele',
      'couro',
      'camurca',
    ],
  },

  // --- SEMI-SYNTHETIC (Regenerated Cellulose) ---
  {
    key: 'viscose',
    displayName: 'Viscose',
    shortName: 'Viscose',
    category: 'semi_synthetic',
    aliases: ['viscose', 'viscosa', 'viskose', 'rayon', 'rayon', 'ecovero'],
  },
  {
    key: 'lyocell',
    displayName: 'Lyocell',
    shortName: 'Lyocell',
    category: 'semi_synthetic',
    aliases: ['lyocell', 'tencel', 'liocel'],
  },
  {
    key: 'modal',
    displayName: 'Modal',
    shortName: 'Modal',
    category: 'semi_synthetic',
    aliases: ['modal', 'micromodal'],
  },
  {
    key: 'cupro',
    displayName: 'Cupro',
    shortName: 'Cupro',
    category: 'semi_synthetic',
    aliases: ['cupro', 'bemberg'],
  },
  {
    key: 'acetate',
    displayName: 'Acetate',
    shortName: 'Acetate',
    category: 'semi_synthetic',
    aliases: ['acetate', 'acetato', 'triacetate', 'triacetato'],
  },
  {
    key: 'bamboo',
    displayName: 'Bamboo',
    shortName: 'Bamboo',
    category: 'semi_synthetic',
    aliases: ['bamboo', 'bambu', 'bambou', 'bambus'],
  },

  // --- SYNTHETIC ---
  {
    key: 'polyester',
    displayName: 'Polyester',
    shortName: 'Poly',
    category: 'synthetic',
    aliases: ['polyester', 'poliester', 'poliestere', 'polyethylene terephthalate'],
  },
  {
    key: 'polyamide',
    displayName: 'Polyamide / Nylon',
    shortName: 'Nylon',
    category: 'synthetic',
    aliases: ['polyamide', 'poliamida', 'poliammide', 'nylon', 'nailon'],
  },
  {
    key: 'acrylic',
    displayName: 'Acrylic',
    shortName: 'Acrylic',
    category: 'synthetic',
    aliases: ['acrylic', 'acrilico', 'acrylique', 'acryl', 'acrilica', 'modacrylic'],
  },
  {
    key: 'elastane',
    displayName: 'Elastane',
    shortName: 'Elast.',
    category: 'synthetic',
    aliases: [
      'elastane',
      'elastano',
      'elasthanne',
      'elasthan',
      'elastan',
      'spandex',
      'lycra',
      'elastodiene',
    ],
  },
  {
    key: 'polyurethane',
    displayName: 'Polyurethane (PU)',
    shortName: 'PU',
    category: 'synthetic',
    aliases: [
      'polyurethane',
      'poliuretano',
      'faux leather',
      'imitation leather',
      'synthetic leather',
      'vegan leather',
      'thermoplastic polyurethane',
    ],
  },
  {
    key: 'elastomultiester',
    displayName: 'Elastomultiester',
    shortName: 'Elastomult.',
    category: 'synthetic',
    aliases: ['elastomultiester', 'elastomultiestere'],
  },
  {
    key: 'polypropylene',
    displayName: 'Polypropylene',
    shortName: 'Polyprop.',
    category: 'synthetic',
    aliases: ['polypropylene', 'polipropileno'],
  },
  {
    key: 'metallised',
    displayName: 'Metallised Fibre',
    shortName: 'Metallic',
    category: 'synthetic',
    aliases: [
      'metallised fibre',
      'metallised fiber',
      'metallic fibre',
      'metallic fiber',
      'fibra metalizada',
      'lurex',
      'polyester film fibre',
    ],
  },
  {
    key: 'pvc',
    displayName: 'PVC',
    shortName: 'PVC',
    category: 'synthetic',
    aliases: ['pvc', 'polyvinyl chloride', 'policloruro de vinilo'],
  },
];

const FIBER_BY_KEY = new Map<string, FiberDefinition>(
  FIBER_DEFINITIONS.map((def) => [def.key, def])
);

/**
 * Strip accents, lowercase, and collapse punctuation/whitespace.
 */
export function foldText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Precompute alias lookup sorted by alias length descending so multi-word phrases
// (like "faux leather" or "virgin wool") match before shorter substrings ("leather", "wool").
const SORTED_ALIAS_ENTRIES: Array<{ alias: string; regex: RegExp; def: FiberDefinition }> =
  FIBER_DEFINITIONS.flatMap((def) =>
    def.aliases.map((alias) => {
      const folded = foldText(alias);
      const escaped = folded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return {
        alias: folded,
        regex: new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`),
        def,
      };
    })
  ).sort((a, b) => b.alias.length - a.alias.length);

/**
 * Resolve a raw fiber string (e.g. "RCS certified recycled polyester", "100% algodón")
 * into its canonical fiber key and category.
 */
export function classifyFiber(rawName: string): {
  fiber: string;
  displayName: string;
  shortName: string;
  category: FiberCategory;
} {
  const folded = foldText(rawName);
  if (!folded) {
    return {
      fiber: 'unknown',
      displayName: 'Unknown',
      shortName: 'Unknown',
      category: 'unknown',
    };
  }

  for (const entry of SORTED_ALIAS_ENTRIES) {
    if (entry.regex.test(folded)) {
      return {
        fiber: entry.def.key,
        displayName: entry.def.displayName,
        shortName: entry.def.shortName,
        category: entry.def.category,
      };
    }
  }

  const cleaned = rawName.trim().replace(/\s+/g, ' ');
  return {
    fiber: folded.replace(/\s+/g, '_'),
    displayName: cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase(),
    shortName: cleaned.slice(0, 10),
    category: 'unknown',
  };
}

export function getFiberDefinition(key: string): FiberDefinition | undefined {
  return FIBER_BY_KEY.get(key);
}

const SECTION_ROLE_PATTERNS: Array<{ role: GarmentPartRole; patterns: RegExp[] }> = [
  {
    role: 'lining',
    patterns: [
      /\blining\b/,
      /\bforro\b/,
      /\bforro\s+de\s+bolsillos?\b/,
      /\bforro\s+dos\s+bolsos?\b/,
      /\bdoublure\b/,
      /\bdoublure\s+poches?\b/,
      /\bfutter\b/,
      /\bfodera\b/,
      /\binner\b/,
      /\bsleeve lining\b/,
      /\bbody lining\b/,
      /\bpocket lining\b/,
    ],
  },
  {
    role: 'filling',
    patterns: [
      /\bfilling\b/,
      /\bpadding\b/,
      /\bwadding\b/,
      /\brelleno\b/,
      /\bgarnissage\b/,
      /\brembourrage\b/,
      /\bouatinage\b/,
      /\bfullung\b/,
      /\bimbottitura\b/,
      /\benchimento\b/,
      /\binsulation\b/,
    ],
  },
  {
    role: 'trim',
    patterns: [
      /\btrim\b/,
      /\btrimmings?\b/,
      /\bembroidery\b/,
      /\bbordado\b/,
      /\bbroderie\b/,
      /\brib\b/,
      /\bribbing\b/,
      /\bbord\s*cote\b/,
      /\bsole\b/,
      /\bsuela\b/,
      /\bsemelle\b/,
      /\bsola\b/,
      /\binsole\b/,
      /\bplantilla\b/,
      /\bpalmilha\b/,
      /\blaces\b/,
      /\bdetailing\b/,
      /\bembellishment\b/,
      /\bdecoration\b/,
    ],
  },
  {
    role: 'secondary',
    patterns: [
      /\bsecondary\b/,
      /\bsecundario\b/,
      /\bsecondaire\b/,
      /\bcontrast\b/,
      /\bdetails?\b/,
      /\bdetalles?\b/,
      /\bdetalhes?\b/,
      /\badditional\b/,
      /\bother\b/,
      /\bbase fabric\b/,
      /\bcoating\b/,
      /\brecubrimiento\b/,
      /\brevestimento\b/,
      /\benduction\b/,
    ],
  },
  {
    role: 'outer',
    patterns: [
      /\bouter\s*shell\b/,
      /\bouter\b/,
      /\bshell\b/,
      /\bexterior\b/,
      /\bexterieur\b/,
      /\bmain\s*fabric\b/,
      /\bmain\b/,
      /\btejido\s*principal\b/,
      /\btissu\s*principal\b/,
      /\boberstoff\b/,
      /\btessuto\s*principale\b/,
      /\btecido\s*principal\b/,
      /\bupper\b/,
      /\bbody\b/,
      /\bcuerpo\b/,
      /\bcorps\b/,
      /\bcorpo\b/,
      /\bprincipal\b/,
      /\bcomposition\b/,
      /\bcomposicion\b/,
      /\bcomposicao\b/,
    ],
  },
];

export function classifySectionRole(rawLabel: string): GarmentPartRole {
  const folded = foldText(rawLabel);
  if (!folded) return 'outer';

  for (const group of SECTION_ROLE_PATTERNS) {
    if (group.patterns.some((re) => re.test(folded))) {
      return group.role;
    }
  }
  return 'unknown';
}
