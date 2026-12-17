import { getLocalizedFiberName, getStrings, resolveLanguage } from './i18n';
import type {
  FiberCategory,
  FiberComponent,
  FilterConfig,
  FilterResult,
  GarmentComposition,
  GarmentSection,
  SupportedLanguage,
} from './types';

function formatShortName(fiber: FiberComponent, lang: SupportedLanguage): string {
  return getLocalizedFiberName(fiber.fiber, lang, fiber.displayName, true);
}

function buildSummary(fibers: FiberComponent[], lang: SupportedLanguage): string {
  const t = getStrings(lang);
  if (fibers.length === 0) return t.unknownFabric;
  const sorted = [...fibers].sort((a, b) => b.percent - a.percent);
  const top = sorted.slice(0, 2);
  const label = top
    .map((f) => `${Math.round(f.percent)}% ${formatShortName(f, lang)}`)
    .join(' · ');
  return sorted.length > 2 ? `${label} +` : label;
}

function getDominantCategory(fibers: FiberComponent[]): FiberCategory {
  if (fibers.length === 0) return 'unknown';
  const totals: Record<FiberCategory, number> = {
    natural: 0,
    semi_synthetic: 0,
    synthetic: 0,
    unknown: 0,
  };
  for (const f of fibers) {
    totals[f.category] += f.percent;
  }
  const ranked = (Object.entries(totals) as Array<[FiberCategory, number]>).sort(
    (a, b) => b[1] - a[1]
  );
  return ranked[0][1] > 0 ? ranked[0][0] : 'unknown';
}

function selectEvaluatedSections(
  composition: GarmentComposition,
  outerShellOnly: boolean
): { evaluated: GarmentSection[]; liningSections: GarmentSection[] } {
  const liningSections = composition.sections.filter((s) => s.role === 'lining');
  if (!outerShellOnly) {
    return { evaluated: composition.sections, liningSections };
  }

  const outer = composition.sections.filter((s) => s.role === 'outer');
  if (outer.length > 0) {
    return { evaluated: outer, liningSections };
  }

  const nonLining = composition.sections.filter(
    (s) => s.role !== 'lining' && s.role !== 'filling' && s.role !== 'trim'
  );
  if (nonLining.length > 0) {
    return { evaluated: nonLining, liningSections };
  }

  return { evaluated: composition.sections, liningSections };
}

function buildLiningNote(
  liningSections: GarmentSection[],
  lang: SupportedLanguage
): string | undefined {
  if (liningSections.length === 0) return undefined;
  const top = liningSections[0].fibers[0];
  if (!top) return undefined;
  return getStrings(lang).liningSuffix(formatShortName(top, lang));
}

function evaluateSection(
  section: GarmentSection,
  config: FilterConfig,
  lang: SupportedLanguage
): { passes: boolean; reason: string } {
  const t = getStrings(lang);
  const fibers = section.fibers;
  if (fibers.length === 0) {
    return { passes: false, reason: t.reasonNoData };
  }

  // 1. Hard excludes
  if (config.excludeFibers.length > 0) {
    for (const f of fibers) {
      if (config.excludeFibers.includes(f.fiber) && f.percent > 0) {
        const localized = getLocalizedFiberName(f.fiber, lang, f.displayName);
        return {
          passes: false,
          reason: t.reasonExcluded(localized, f.percent),
        };
      }
    }
  }

  // 2. Compute allowed percentage (respecting elastane tolerance)
  let totalPercent = 0;
  let allowedPercent = 0;
  let elastanePercent = 0;

  for (const f of fibers) {
    totalPercent += f.percent;
    if (f.fiber === 'elastane') {
      elastanePercent += f.percent;
    }

    const isCategoryAllowed =
      f.category !== 'unknown' && config.allowedCategories[f.category];

    if (isCategoryAllowed) {
      allowedPercent += f.percent;
    }
  }

  // Apply elastane stretch tolerance if synthetic is unchecked
  if (
    !config.allowedCategories.synthetic &&
    elastanePercent > 0 &&
    elastanePercent <= config.maxElastanePercent
  ) {
    allowedPercent += elastanePercent;
  }

  const normalizedAllowedPct =
    totalPercent > 0 ? Math.min(100, (allowedPercent / totalPercent) * 100) : 0;

  // Small floating-point epsilon (0.01) avoids rejecting 99.999% when minAllowedPercent is 100
  if (normalizedAllowedPct + 0.01 < config.minAllowedPercent) {
    return {
      passes: false,
      reason: t.reasonBelowMin(Math.round(normalizedAllowedPct), config.minAllowedPercent),
    };
  }

  return { passes: true, reason: t.reasonMatches };
}

/**
 * Evaluate a parsed GarmentComposition against the user's FilterConfig.
 */
export function evaluateGarment(
  composition: GarmentComposition | null,
  config: FilterConfig,
  langOverride?: SupportedLanguage
): FilterResult {
  const lang = langOverride ?? resolveLanguage(config.language);
  const t = getStrings(lang);

  if (!composition || composition.sections.length === 0) {
    return {
      matches: config.showUnknown,
      status: 'unknown',
      summary: t.noCompositionData,
      dominantCategory: 'unknown',
      reason: t.reasonNoData,
    };
  }

  const { evaluated, liningSections } = selectEvaluatedSections(
    composition,
    config.outerShellOnly
  );

  const primaryFibers = evaluated[0]?.fibers ?? [];
  const summary = buildSummary(primaryFibers, lang);
  const dominantCategory = getDominantCategory(primaryFibers);
  const liningNote = config.outerShellOnly
    ? buildLiningNote(liningSections, lang)
    : undefined;

  if (!config.enabled) {
    return {
      matches: true,
      status: 'match',
      summary,
      liningNote,
      dominantCategory,
      reason: t.reasonPaused,
    };
  }

  // Check includeFibers across evaluated sections (at least one included fiber must appear)
  if (config.includeFibers.length > 0) {
    const allEvaluatedFibers = evaluated.flatMap((s) => s.fibers);
    const hasIncluded = allEvaluatedFibers.some(
      (f) => config.includeFibers.includes(f.fiber) && f.percent > 0
    );
    if (!hasIncluded) {
      const names = config.includeFibers
        .map((k) => getLocalizedFiberName(k, lang, k))
        .join(', ');
      return {
        matches: false,
        status: 'rejected',
        summary,
        liningNote,
        dominantCategory,
        reason: t.reasonMissingRequired(names),
      };
    }
  }

  // Every evaluated section must satisfy the category / % / exclude rules
  for (const section of evaluated) {
    const check = evaluateSection(section, config, lang);
    if (!check.passes) {
      return {
        matches: false,
        status: 'rejected',
        summary,
        liningNote,
        dominantCategory,
        reason:
          evaluated.length > 1 ? `${section.rawLabel}: ${check.reason}` : check.reason,
      };
    }
  }

  return {
    matches: true,
    status: 'match',
    summary,
    liningNote,
    dominantCategory,
    reason: t.reasonMatches,
  };
}
