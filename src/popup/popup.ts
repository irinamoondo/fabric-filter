interface StoreEntry {
  name: string;
  hostMatch: RegExp;
  url: string;
}

const SUPPORTED_STORES: StoreEntry[] = [
  { name: 'Zara', hostMatch: /(^|\.)zara\.com$/i, url: 'https://www.zara.com/' },
  { name: 'Massimo Dutti', hostMatch: /(^|\.)massimodutti\.com$/i, url: 'https://www.massimodutti.com/' },
  { name: 'Mango', hostMatch: /(^|\.)mango\.com$/i, url: 'https://shop.mango.com/' },
  { name: 'H&M', hostMatch: /(^|\.)hm\.com$/i, url: 'https://www2.hm.com/' },
  { name: 'Uniqlo', hostMatch: /(^|\.)uniqlo\.com$/i, url: 'https://www.uniqlo.com/' },
  { name: 'COS', hostMatch: /(^|\.)cos\.com$/i, url: 'https://www.cos.com/' },
  { name: 'Pull&Bear', hostMatch: /(^|\.)pullandbear\.com$/i, url: 'https://www.pullandbear.com/' },
  { name: 'Bershka', hostMatch: /(^|\.)bershka\.com$/i, url: 'https://www.bershka.com/' },
  { name: 'Stradivarius', hostMatch: /(^|\.)stradivarius\.com$/i, url: 'https://www.stradivarius.com/' },
  { name: 'Gap / BR', hostMatch: /(^|\.)gap\.(com|eu|co\.uk)$/i, url: 'https://www.gap.com/' },
];

const grid = document.getElementById('store-grid');
if (grid) {
  grid.innerHTML = SUPPORTED_STORES.map(
    (s) =>
      `<a class="store-link" href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name}<span>↗</span></a>`
  ).join('');
}

const statusEl = document.getElementById('tab-status');
const chromeTabs = (
  globalThis as unknown as {
    chrome?: {
      tabs?: {
        query: (
          q: { active: boolean; currentWindow: boolean },
          cb: (tabs: Array<{ url?: string }>) => void
        ) => void;
      };
    };
  }
).chrome?.tabs;

if (statusEl && chromeTabs) {
  chromeTabs.query({ active: true, currentWindow: true }, (tabs) => {
    const rawUrl = tabs[0]?.url;
    if (!rawUrl) return;
    try {
      const host = new URL(rawUrl).hostname;
      const matched = SUPPORTED_STORES.find((s) => s.hostMatch.test(host));
      if (matched) {
        statusEl.classList.add('active');
        statusEl.innerHTML = `<strong>Active on ${matched.name}</strong><br/>Open any category grid to see the floating Fabric Filter panel.`;
      }
    } catch {
      // Ignore chrome:// or non-HTTP URLs
    }
  });
}
