import { describe, expect, it } from 'vitest';
import {
  extractZaraLocalePrefix,
  parseZaraExtraDetailPayload,
} from '../src/adapters/zara';

describe('ZaraAdapter helpers', () => {
  it('extracts market/language prefix from Zara URLs', () => {
    expect(extractZaraLocalePrefix('/us/en/woman-shirts-l1217.html')).toBe('/us/en');
    expect(extractZaraLocalePrefix('/es/es/hombre-abrigos-l566.html')).toBe('/es/es');
    expect(extractZaraLocalePrefix('/unknown-path')).toBe('/us/en');
  });

  it('parses Zara extra-detail components array format', () => {
    const payload = [
      {
        sectionType: 'materials',
        components: [
          { datatype: 'title', text: { value: 'COMPOSITION' } },
          { datatype: 'subtitle', text: { value: 'OUTER SHELL' } },
          { datatype: 'paragraph', text: { value: '55% linen' } },
          { datatype: 'paragraph', text: { value: '45% cotton' } },
          { datatype: 'subtitle', text: { value: 'LINING' } },
          { datatype: 'paragraph', text: { value: '100% viscose' } },
        ],
      },
      {
        sectionType: 'care',
        components: [{ datatype: 'paragraph', text: { value: 'Machine wash max 30°C' } }],
      },
    ];

    const parsed = parseZaraExtraDetailPayload(payload, '38492011');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections).toHaveLength(2);
    expect(parsed!.sections[0]).toMatchObject({
      rawLabel: 'OUTER SHELL',
      role: 'outer',
    });
    expect(parsed!.sections[0].fibers).toHaveLength(2);
    expect(parsed!.sections[1]).toMatchObject({
      rawLabel: 'LINING',
      role: 'lining',
    });
    expect(parsed!.sections[1].fibers[0]).toMatchObject({
      fiber: 'viscose',
      category: 'semi_synthetic',
      percent: 100,
    });
  });

  it('parses nested detailedComposition object format', () => {
    const payload = {
      product: {
        detail: {
          detailedComposition: {
            parts: [
              {
                description: 'OUTER SHELL',
                components: [
                  { material: 'wool', percentage: '75%' },
                  { material: 'polyamide', percentage: '25%' },
                ],
              },
            ],
          },
        },
      },
    };

    const parsed = parseZaraExtraDetailPayload(payload, '44112233');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'wool', percent: 75 });
    expect(parsed!.sections[0].fibers[1]).toMatchObject({ fiber: 'polyamide', percent: 25 });
  });
});
