import { getLocalizedFiberName, getStrings, resolveLanguage } from '../core/i18n';
import type { FilterConfig, LanguagePreference } from '../core/types';
import { PANEL_SHADOW_CSS } from './styles';

export interface PanelStats {
  checked: number;
  matched: number;
  rejected: number;
  inFlight: number;
  storeName: string;
}

const FEATURED_FIBER_KEYS = [
  'cotton',
  'linen',
  'wool',
  'cashmere',
  'silk',
  'viscose',
  'lyocell',
  'modal',
  'polyester',
  'polyamide',
  'acrylic',
];

export class FilterPanel {
  private host: HTMLElement;
  private shadow: ShadowRoot;
  private config: FilterConfig;
  private stats: PanelStats;
  private collapsed = false;
  private advancedOpen = false;
  private onChange: (next: FilterConfig) => void;
  private onClearCache: () => void;

  constructor(
    initialConfig: FilterConfig,
    storeName: string,
    onChange: (next: FilterConfig) => void,
    onClearCache: () => void
  ) {
    this.config = initialConfig;
    this.onChange = onChange;
    this.onClearCache = onClearCache;
    this.stats = {
      checked: 0,
      matched: 0,
      rejected: 0,
      inFlight: 0,
      storeName,
    };

    this.host = document.createElement('div');
    this.host.id = 'fabric-filter-root';
    this.shadow = this.host.attachShadow({ mode: 'open' });
    this.render();
  }

  mount(): void {
    if (!document.getElementById(this.host.id)) {
      document.body.appendChild(this.host);
    }
  }

  unmount(): void {
    this.host.remove();
  }

  updateStats(stats: Partial<PanelStats>): void {
    this.stats = { ...this.stats, ...stats };
    this.updateHeaderMeta();
  }

  toggleCollapse(): void {
    this.collapsed = !this.collapsed;
    this.render();
  }

  private emit(partial: Partial<FilterConfig>): void {
    this.config = {
      ...this.config,
      ...partial,
      allowedCategories: {
        ...this.config.allowedCategories,
        ...(partial.allowedCategories ?? {}),
      },
    };
    this.onChange(this.config);
    this.render();
  }

  private updateHeaderMeta(): void {
    const lang = resolveLanguage(this.config.language);
    const t = getStrings(lang);

    const dot = this.shadow.querySelector('.status-dot');
    const summaryEl = this.shadow.querySelector('[data-ff="header-summary"]');
    const footerEl = this.shadow.querySelector('[data-ff="footer-stats"]');

    if (dot) {
      dot.className = `status-dot ${
        !this.config.enabled ? 'paused' : this.stats.inFlight > 0 ? 'loading' : ''
      }`;
    }

    if (summaryEl) {
      summaryEl.textContent =
        this.stats.checked > 0
          ? t.matchCount(this.stats.matched, this.stats.checked)
          : this.stats.storeName;
    }

    if (footerEl) {
      footerEl.textContent =
        this.stats.inFlight > 0
          ? t.scanningLeft(this.stats.inFlight)
          : t.shownFiltered(this.stats.matched, this.stats.rejected);
    }
  }

  private cycleFiberChip(key: string): void {
    const isIncluded = this.config.includeFibers.includes(key);
    const isExcluded = this.config.excludeFibers.includes(key);

    let includeFibers = this.config.includeFibers.filter((k) => k !== key);
    let excludeFibers = this.config.excludeFibers.filter((k) => k !== key);

    // Cycle: neutral -> include -> exclude -> neutral
    if (!isIncluded && !isExcluded) {
      includeFibers = [...includeFibers, key];
    } else if (isIncluded) {
      excludeFibers = [...excludeFibers, key];
    }

    this.emit({ includeFibers, excludeFibers });
  }

  private render(): void {
    const c = this.config;
    const lang = resolveLanguage(c.language);
    const t = getStrings(lang);

    const isNaturalOnly =
      c.enabled &&
      c.allowedCategories.natural &&
      !c.allowedCategories.semi_synthetic &&
      !c.allowedCategories.synthetic;
    const isNaturalAndSemi =
      c.enabled &&
      c.allowedCategories.natural &&
      c.allowedCategories.semi_synthetic &&
      !c.allowedCategories.synthetic;

    this.shadow.innerHTML = `
      <style>${PANEL_SHADOW_CSS}</style>
      <div class="panel ${this.collapsed ? 'collapsed' : ''}">
        <div class="header" data-action="toggle-collapse">
          <div class="header-title">
            <span class="status-dot ${
              !c.enabled ? 'paused' : this.stats.inFlight > 0 ? 'loading' : ''
            }"></span>
            <span>${t.appName}</span>
          </div>
          <div class="header-meta">
            <span data-ff="header-summary">${
              this.stats.checked > 0
                ? t.matchCount(this.stats.matched, this.stats.checked)
                : this.stats.storeName
            }</span>
            <span class="chevron">${this.collapsed ? '▲' : '▼'}</span>
          </div>
        </div>

        <div class="body">
          <div>
            <div class="section-label">${t.quickPresets}</div>
            <div class="presets">
              <button class="btn ${isNaturalAndSemi ? 'active' : ''}" data-preset="natural-semi">${t.presetNaturalSemi}</button>
              <button class="btn ${isNaturalOnly ? 'active' : ''}" data-preset="natural-only">${t.presetNaturalOnly}</button>
              <button class="btn ${!c.enabled ? 'active' : ''}" data-preset="badges-only">${t.presetBadgesOnly}</button>
            </div>
          </div>

          <div>
            <div class="section-label">${t.allowFiberGroups}</div>
            <div class="cat-grid">
              <button class="cat-pill ${c.allowedCategories.natural ? 'on-natural' : ''}" data-cat="natural">
                ${t.catNatural}
              </button>
              <button class="cat-pill ${c.allowedCategories.semi_synthetic ? 'on-semi_synthetic' : ''}" data-cat="semi_synthetic">
                ${t.catSemiSynthetic}
              </button>
              <button class="cat-pill ${c.allowedCategories.synthetic ? 'on-synthetic' : ''}" data-cat="synthetic">
                ${t.catSynthetic}
              </button>
            </div>
          </div>

          <div>
            <label class="toggle-row">
              <span>
                <strong>${t.outerShellOnly}</strong>
                <span class="toggle-hint">${t.outerShellHint}</span>
              </span>
              <input type="checkbox" data-check="outerShellOnly" ${c.outerShellOnly ? 'checked' : ''} />
            </label>

            <label class="toggle-row">
              <span>
                <strong>${t.allowElastane}</strong>
                <span class="toggle-hint">${t.allowElastaneHint}</span>
              </span>
              <input type="checkbox" data-check="allowElastane" ${c.maxElastanePercent > 0 ? 'checked' : ''} />
            </label>
          </div>

          <div class="row">
            <span>${t.minAllowedFabric}</span>
            <select data-select="minAllowedPercent">
              ${[100, 90, 80, 70, 50]
                .map(
                  (pct) =>
                    `<option value="${pct}" ${c.minAllowedPercent === pct ? 'selected' : ''}>≥ ${pct}%</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="row">
            <span>${t.nonMatchingItems}</span>
            <div class="segmented">
              <button class="${c.displayMode === 'dim' ? 'active' : ''}" data-mode="dim">${t.modeDim}</button>
              <button class="${c.displayMode === 'hide' ? 'active' : ''}" data-mode="hide">${t.modeHide}</button>
            </div>
          </div>

          <details ${this.advancedOpen ? 'open' : ''}>
            <summary>${t.specificFibersSummary}</summary>
            <div class="chips">
              ${FEATURED_FIBER_KEYS.map((key) => {
                const label = getLocalizedFiberName(key, lang, key);
                const cls = c.includeFibers.includes(key)
                  ? 'include'
                  : c.excludeFibers.includes(key)
                    ? 'exclude'
                    : '';
                const prefix =
                  cls === 'include' ? '+ ' : cls === 'exclude' ? '− ' : '';
                return `<span class="chip ${cls}" data-fiber="${key}">${prefix}${label}</span>`;
              }).join('')}
            </div>
          </details>

          <div class="divider"></div>

          <div class="footer">
            <span data-ff="footer-stats">${
              this.stats.inFlight > 0
                ? t.scanningLeft(this.stats.inFlight)
                : t.shownFiltered(this.stats.matched, this.stats.rejected)
            }</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <select data-select="language" aria-label="${t.languageLabel}" title="${t.languageLabel}">
                <option value="en" ${lang === 'en' ? 'selected' : ''}>🌐 EN</option>
                <option value="es" ${lang === 'es' ? 'selected' : ''}>🌐 ES</option>
                <option value="fr" ${lang === 'fr' ? 'selected' : ''}>🌐 FR</option>
                <option value="pt" ${lang === 'pt' ? 'selected' : ''}>🌐 PT</option>
              </select>
              <button class="link-btn" data-action="clear-cache">${t.clearCache}</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.shadow
      .querySelector('[data-action="toggle-collapse"]')
      ?.addEventListener('click', () => {
        this.collapsed = !this.collapsed;
        this.render();
      });

    this.shadow.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.preset;
        if (preset === 'natural-semi') {
          this.emit({
            enabled: true,
            allowedCategories: { natural: true, semi_synthetic: true, synthetic: false },
            minAllowedPercent: 100,
          });
        } else if (preset === 'natural-only') {
          this.emit({
            enabled: true,
            allowedCategories: { natural: true, semi_synthetic: false, synthetic: false },
            minAllowedPercent: 100,
          });
        } else if (preset === 'badges-only') {
          this.emit({ enabled: false });
        }
      });
    });

    this.shadow.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.cat as 'natural' | 'semi_synthetic' | 'synthetic';
        this.emit({
          enabled: true,
          allowedCategories: {
            ...this.config.allowedCategories,
            [cat]: !this.config.allowedCategories[cat],
          },
        });
      });
    });

    this.shadow
      .querySelector<HTMLInputElement>('[data-check="outerShellOnly"]')
      ?.addEventListener('change', (e) => {
        this.emit({ outerShellOnly: (e.target as HTMLInputElement).checked });
      });

    this.shadow
      .querySelector<HTMLInputElement>('[data-check="allowElastane"]')
      ?.addEventListener('change', (e) => {
        const checked = (e.target as HTMLInputElement).checked;
        this.emit({ maxElastanePercent: checked ? 5 : 0 });
      });

    this.shadow
      .querySelector<HTMLSelectElement>('[data-select="minAllowedPercent"]')
      ?.addEventListener('change', (e) => {
        this.emit({
          minAllowedPercent: Number((e.target as HTMLSelectElement).value),
        });
      });

    this.shadow
      .querySelector<HTMLSelectElement>('[data-select="language"]')
      ?.addEventListener('change', (e) => {
        this.emit({
          language: (e.target as HTMLSelectElement).value as LanguagePreference,
        });
      });

    this.shadow.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.emit({ displayMode: btn.dataset.mode as 'dim' | 'hide' });
      });
    });

    this.shadow.querySelector('details')?.addEventListener('toggle', (e) => {
      this.advancedOpen = (e.target as HTMLDetailsElement).open;
    });

    this.shadow.querySelectorAll<HTMLElement>('[data-fiber]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const key = chip.dataset.fiber;
        if (key) this.cycleFiberChip(key);
      });
    });

    this.shadow
      .querySelector('[data-action="clear-cache"]')
      ?.addEventListener('click', () => {
        this.onClearCache();
      });
  }
}
