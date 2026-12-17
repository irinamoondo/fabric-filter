import { getLocalizedFiberName, getStrings, resolveLanguage } from '../core/i18n';
import { analyzeCompositionMetrics } from '../core/scoring';
import type {
  FilterConfig,
  FilterResult,
  GarmentComposition,
  ProductCardRef,
  SupportedLanguage,
} from '../core/types';
import { PAGE_OVERLAY_CSS } from './styles';

const STYLE_ELEMENT_ID = 'fabric-filter-page-styles';
const BADGE_CLASS = 'ff-badge-wrap';

export function ensurePageStylesInjected(): void {
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = PAGE_OVERLAY_CSS;
  document.head.appendChild(style);
}

function getOrCreateBadgeContainer(card: ProductCardRef): HTMLElement {
  const anchor = card.badgeAnchor ?? card.element;
  let wrap = anchor.querySelector<HTMLElement>(`.${BADGE_CLASS}`);
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = BADGE_CLASS;
    anchor.appendChild(wrap);
  }
  return wrap;
}

function formatTooltip(
  composition: GarmentComposition | null,
  result: FilterResult,
  lang: SupportedLanguage
): string {
  const t = getStrings(lang);
  if (!composition || composition.sections.length === 0) {
    return result.reason;
  }
  const lines = composition.sections.map((section) => {
    const parts = section.fibers
      .map((f) => `${f.percent}% ${getLocalizedFiberName(f.fiber, lang, f.displayName)}`)
      .join(', ');
    return `${section.rawLabel}: ${parts}`;
  });

  const metrics = analyzeCompositionMetrics(composition.sections, composition.rawText);
  if (metrics.ecoScore > 0) {
    const details = metrics.ecoReasons.length > 0 ? ` · ${metrics.ecoReasons.join(' · ')}` : '';
    lines.push(`Eco ${metrics.ecoScore}/100 · Quality ${metrics.materialQualityScore}/100${details}`);
  }
  lines.push(`${t.statusLabel}: ${result.reason}`);
  return lines.join('\n');
}

export function renderCardLoading(card: ProductCardRef, config?: FilterConfig): void {
  const wrap = getOrCreateBadgeContainer(card);
  if (wrap.dataset.ffState === 'loaded') return;
  const t = getStrings(resolveLanguage(config?.language ?? 'auto'));
  wrap.dataset.ffState = 'loading';
  wrap.innerHTML = `<span class="ff-badge ff-badge--loading">${escapeHtml(t.checkingFabric)}</span>`;
}

export function applyCardEvaluation(
  card: ProductCardRef,
  composition: GarmentComposition | null,
  result: FilterResult,
  config: FilterConfig
): void {
  const wrap = getOrCreateBadgeContainer(card);
  const lang = resolveLanguage(config.language);
  wrap.dataset.ffState = 'loaded';
  wrap.title = formatTooltip(composition, result, lang);

  const badgeCategoryClass = `ff-badge--${result.dominantCategory}`;
  const liningPill = result.liningNote
    ? `<span class="ff-badge ff-badge--lining">${escapeHtml(result.liningNote)}</span>`
    : '';

  wrap.innerHTML = `
    <span class="ff-badge ${badgeCategoryClass}">${escapeHtml(result.summary)}</span>
    ${liningPill}
  `;

  card.element.classList.remove('ff-card-dimmed', 'ff-card-hidden');
  if (config.enabled && !result.matches) {
    if (config.displayMode === 'hide') {
      card.element.classList.add('ff-card-hidden');
    } else {
      card.element.classList.add('ff-card-dimmed');
    }
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
