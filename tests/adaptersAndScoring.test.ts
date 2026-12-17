import { describe, expect, it } from 'vitest';
import { parseCosHtml } from '../src/adapters/cos';
import { extractGapPid, parseGapHtml } from '../src/adapters/gap';
import { parseInditexDetailPayload } from '../src/adapters/inditexBase';
import { parseCompositionSections } from '../src/core/parser';
import { analyzeCompositionMetrics } from '../src/core/scoring';

describe('Extended store adapters (COS, Inditex siblings, Gap/BR)', () => {
  it('parses Inditex compositions array used by Pull&Bear, Bershka, and Stradivarius', () => {
    const payload = {
      detail: {
        colors: [
          {
            compositions: [
              {
                name: 'OUTER SHELL',
                composition: [
                  { material: 'COTTON', percentage: 85 },
                  { material: 'LINEN', percentage: 15 },
                ],
              },
            ],
          },
        ],
      },
    };
    const parsed = parseInditexDetailPayload(payload, 'pullandbear', '102938475');
    expect(parsed).not.toBeNull();
    expect(parsed!.storeId).toBe('pullandbear');
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'cotton', percent: 85 });
    expect(parsed!.sections[0].fibers[1]).toMatchObject({ fiber: 'linen', percent: 15 });
  });

  it('parses COS JSON-LD product description composition', () => {
    const html = `<html><script type="application/ld+json">${JSON.stringify({
      '@type': 'Product',
      name: 'Relaxed Linen Shirt',
      description: 'Shell: 100% European Flax linen.',
    })}</script></html>`;
    const parsed = parseCosHtml(html, '1234567001');
    expect(parsed).not.toBeNull();
    expect(parsed!.storeId).toBe('cos');
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'linen', percent: 100 });
  });

  it('extracts Gap / Banana Republic PID and fabricAndCare JSON', () => {
    const dummyEl = { getAttribute: () => null, dataset: {} } as unknown as HTMLElement;
    expect(
      extractGapPid(dummyEl, 'https://bananarepublic.gap.com/browse/product.do?pid=555123001')
    ).toBe('555123001');

    const html = `<script>window.__DATA__ = {"fabricAndCare":["100% Italian Merino Wool.","Hand wash cold."]};</script>`;
    const parsed = parseGapHtml(html, 'banana-republic', '555123001');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'wool', percent: 100 });
  });
});

describe('Composition Eco & Quality scoring', () => {
  it('scores certified mono-material linen significantly higher than a polyester blend', () => {
    const linenShirt = parseCompositionSections(
      [{ label: 'Outer shell', lines: ['100% European Flax linen'] }],
      'mango',
      '1'
    );
    const polyShirt = parseCompositionSections(
      [{ label: 'Outer shell', lines: ['65% polyester, 35% cotton'] }],
      'zara',
      '2'
    );

    const linenMetrics = analyzeCompositionMetrics(linenShirt.sections);
    const polyMetrics = analyzeCompositionMetrics(polyShirt.sections);

    expect(linenMetrics.isMonoMaterial).toBe(true);
    expect(linenMetrics.certifications).toContain('European Flax');
    expect(linenMetrics.ecoScore).toBeGreaterThan(polyMetrics.ecoScore + 40);
    expect(linenMetrics.materialQualityScore).toBeGreaterThan(
      polyMetrics.materialQualityScore + 40
    );
  });
});
