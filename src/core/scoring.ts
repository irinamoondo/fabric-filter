import type { FiberComponent, GarmentSection } from './types';

export interface CompositionMetrics {
  naturalPct: number;
  semiSyntheticPct: number;
  syntheticPct: number;
  primaryFibers: string[];
  isMonoMaterial: boolean;
  certifications: string[];
  materialQualityScore: number;
  ecoScore: number;
  ecoReasons: string[];
}

const FIBER_QUALITY_WEIGHT: Record<string, number> = {
  cashmere: 100,
  silk: 98,
  linen: 96,
  hemp: 94,
  alpaca: 95,
  mohair: 92,
  wool: 93,
  camel: 94,
  yak: 94,
  down: 92,
  leather: 90,
  cotton: 86,
  ramie: 86,
  lyocell: 82,
  cupro: 80,
  modal: 78,
  viscose: 68,
  bamboo: 66,
  acetate: 60,
  elastane: 55,
  polyamide: 36,
  polyester: 26,
  polyurethane: 24,
  acrylic: 16,
  polypropylene: 18,
  pvc: 10,
  metallised: 30,
};

const FIBER_ECO_WEIGHT: Record<string, number> = {
  hemp: 98,
  linen: 96,
  ramie: 90,
  lyocell: 88,
  modal: 82,
  cupro: 80,
  wool: 80,
  alpaca: 82,
  cashmere: 74,
  silk: 78,
  cotton: 76,
  down: 74,
  viscose: 66,
  bamboo: 66,
  leather: 62,
  acetate: 54,
  elastane: 35,
  polyamide: 24,
  polyester: 20,
  polyurethane: 18,
  acrylic: 12,
  polypropylene: 15,
  pvc: 8,
};

const CERTIFICATION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'GOTS', regex: /\bgots\b/i },
  {
    label: 'OCS Organic',
    regex: /\bocs\b|organically grown|organic cotton|algod[oó]n org[aá]nico|coton biologique/i,
  },
  { label: 'European Flax', regex: /european flax|lino europeo|lin europ[eé]en/i },
  { label: 'Tencel / EcoVero', regex: /\btencel\b|\becovero\b/i },
  { label: 'RWS Wool', regex: /\brws\b|responsible wool/i },
  { label: 'RDS Down', regex: /\brds\b|responsible down/i },
  { label: 'Supima Cotton', regex: /\bsupima\b/i },
  {
    label: 'Recycled Fiber',
    regex: /\brcs\b|\bgrs\b|\brecycled\b|\breciclado\b|\brecycl[eé]\b/i,
  },
];

function getPrimarySections(sections: GarmentSection[]): GarmentSection[] {
  const outer = sections.filter((s) => s.role === 'outer');
  if (outer.length > 0) return outer;
  const nonLining = sections.filter(
    (s) => s.role !== 'lining' && s.role !== 'filling' && s.role !== 'trim'
  );
  return nonLining.length > 0 ? nonLining : sections;
}

export function detectCertifications(sections: GarmentSection[], rawText?: string): string[] {
  const textPool = [
    rawText ?? '',
    ...sections.flatMap((s) => s.fibers.map((f) => f.rawName)),
  ].join(' ');

  const found: string[] = [];
  for (const cert of CERTIFICATION_PATTERNS) {
    if (cert.regex.test(textPool)) {
      found.push(cert.label);
    }
  }
  return found;
}

export function analyzeCompositionMetrics(
  sections: GarmentSection[],
  rawText?: string
): CompositionMetrics {
  const evaluated = getPrimarySections(sections);
  const fibers: FiberComponent[] = evaluated[0]?.fibers ?? [];

  if (fibers.length === 0) {
    return {
      naturalPct: 0,
      semiSyntheticPct: 0,
      syntheticPct: 0,
      primaryFibers: [],
      isMonoMaterial: false,
      certifications: [],
      materialQualityScore: 0,
      ecoScore: 0,
      ecoReasons: [],
    };
  }

  let totalPct = 0;
  let naturalPct = 0;
  let semiSyntheticPct = 0;
  let syntheticPct = 0;
  let weightedQuality = 0;
  let weightedEco = 0;

  for (const f of fibers) {
    totalPct += f.percent;
    if (f.category === 'natural') naturalPct += f.percent;
    else if (f.category === 'semi_synthetic') semiSyntheticPct += f.percent;
    else if (f.category === 'synthetic') syntheticPct += f.percent;

    weightedQuality += f.percent * (FIBER_QUALITY_WEIGHT[f.fiber] ?? 50);
    weightedEco += f.percent * (FIBER_ECO_WEIGHT[f.fiber] ?? 45);
  }

  const norm = totalPct > 0 ? 100 / totalPct : 1;
  naturalPct = Math.round(naturalPct * norm);
  semiSyntheticPct = Math.round(semiSyntheticPct * norm);
  syntheticPct = Math.round(syntheticPct * norm);

  const sorted = [...fibers].sort((a, b) => b.percent - a.percent);
  const primaryFibers = sorted.slice(0, 3).map((f) => f.fiber);
  const isMonoMaterial = sorted.length === 1 || sorted[0].percent >= 98;
  const certifications = detectCertifications(sections, rawText);

  let materialQualityScore = Math.round(weightedQuality / Math.max(1, totalPct));
  let ecoScore = Math.round(weightedEco / Math.max(1, totalPct));
  const ecoReasons: string[] = [];

  if (isMonoMaterial && naturalPct >= 95) {
    ecoScore += 8;
    ecoReasons.push('Mono-material (easier to recycle)');
  }

  const strongCerts = certifications.filter((c) => c !== 'Recycled Fiber');
  if (strongCerts.length > 0) {
    ecoScore += 7;
    materialQualityScore += 4;
    ecoReasons.push(`Certified: ${strongCerts.join(', ')}`);
  } else if (certifications.includes('Recycled Fiber')) {
    ecoScore += 4;
    ecoReasons.push('Recycled fiber');
  }

  const lining = sections.find((s) => s.role === 'lining');
  if (lining && lining.fibers.some((f) => f.category === 'synthetic' && f.percent >= 50)) {
    ecoScore -= 6;
    ecoReasons.push('Synthetic lining');
  }

  return {
    naturalPct,
    semiSyntheticPct,
    syntheticPct,
    primaryFibers,
    isMonoMaterial,
    certifications,
    materialQualityScore: Math.max(0, Math.min(100, materialQualityScore)),
    ecoScore: Math.max(0, Math.min(100, ecoScore)),
    ecoReasons,
  };
}
