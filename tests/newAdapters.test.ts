import { describe, expect, it } from 'vitest';
import { parseHmCompositionsArray, parseHmHtml } from '../src/adapters/hm';
import { extractMangoProductId, parseMangoHtmlOrJson } from '../src/adapters/mango';
import {
  extractMassimoDuttiLocalePrefix,
  parseMassimoDuttiPayload,
} from '../src/adapters/massimoDutti';
import {
  extractUniqloMarket,
  extractUniqloProductRef,
  parseUniqloApiPayload,
} from '../src/adapters/uniqlo';
import { evaluateGarment } from '../src/core/filterEngine';
import { DEFAULT_FILTER_CONFIG } from '../src/core/types';

describe('MassimoDuttiAdapter helpers', () => {
  it('extracts market/language prefix cleanly', () => {
    expect(extractMassimoDuttiLocalePrefix('/us/en/men-shirts-n1234')).toBe('/us/en');
    expect(extractMassimoDuttiLocalePrefix('/es/mujer-abrigos')).toBe('/es');
  });

  it('parses Inditex itxrest detail payload into sections', () => {
    const payload = {
      detail: {
        detailedComposition: {
          parts: [
            {
              description: 'OUTER SHELL',
              components: [
                { material: 'wool', percentage: '90%' },
                { material: 'cashmere', percentage: '10%' },
              ],
            },
            {
              description: 'LINING',
              components: [{ material: 'viscose', percentage: '100%' }],
            },
          ],
        },
      },
    };

    const parsed = parseMassimoDuttiPayload(payload, '55001122');
    expect(parsed).not.toBeNull();
    expect(parsed!.storeId).toBe('massimo-dutti');
    expect(parsed!.sections).toHaveLength(2);
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'wool', percent: 90 });
    expect(parsed!.sections[0].fibers[1]).toMatchObject({ fiber: 'cashmere', percent: 10 });
    expect(parsed!.sections[1]).toMatchObject({ role: 'lining' });
  });
});

describe('MangoAdapter helpers', () => {
  it('extracts product ID from modern and legacy Mango URLs', () => {
    const dummyEl = {
      getAttribute: () => null,
      dataset: {},
    } as unknown as HTMLElement;

    expect(
      extractMangoProductId(
        dummyEl,
        'https://shop.mango.com/us/en/p/women/shirts/100-linen-shirt_77094032?c=01'
      )
    ).toBe('77094032');

    expect(
      extractMangoProductId(
        dummyEl,
        'https://shop.mango.com/es/mujer/camisas/67015921.html'
      )
    ).toBe('67015921');
  });

  it('parses Mango __NEXT_DATA__ layered composition payload', () => {
    const nextData = {
      props: {
        pageProps: {
          garment: {
            colors: [
              {
                composition: [
                  {
                    layer: 'Outer shell',
                    materials: [
                      { fiber: 'Linen', percentage: 70 },
                      { fiber: 'Cotton', percentage: 30 },
                    ],
                  },
                  {
                    layer: 'Lining',
                    materials: [{ fiber: 'Polyester', percentage: 100 }],
                  },
                ],
              },
            ],
          },
        },
      },
    };
    const html = `<html><head><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script></head></html>`;

    const parsed = parseMangoHtmlOrJson(html, '77094032');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections).toHaveLength(2);
    expect(parsed!.sections[0]).toMatchObject({ role: 'outer' });
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'linen', percent: 70 });
    expect(parsed!.sections[1]).toMatchObject({ role: 'lining' });
  });

  it('parses Mango App Router RSC inline composition string', () => {
    const html = `<script>self.__next_f.push([1,"\\"composition\\":\\"Composition: 100% linen. Lining: 100% cotton.\\""])</script>`;
    const parsed = parseMangoHtmlOrJson(html, '77094033');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections).toHaveLength(2);
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'linen', percent: 100 });
    expect(parsed!.sections[1].role).toBe('lining');
    expect(parsed!.sections[1].fibers[0]).toMatchObject({ fiber: 'cotton', percent: 100 });
  });
});

describe('HmAdapter helpers', () => {
  it('parses H&M string-array compositions (Shell + Pocket lining)', () => {
    const parsed = parseHmCompositionsArray(
      ['Shell: Cotton 98%, Elastane 2%', 'Pocket lining: Polyester 65%, Cotton 35%'],
      '1234567001'
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.sections).toHaveLength(2);
    expect(parsed!.sections[0]).toMatchObject({ role: 'outer' });
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'cotton', percent: 98 });
    expect(parsed!.sections[0].fibers[1]).toMatchObject({ fiber: 'elastane', percent: 2 });
    expect(parsed!.sections[1]).toMatchObject({ role: 'lining' });
  });

  it('extracts exact variation composition from H&M __NEXT_DATA__', () => {
    const nextData = {
      props: {
        pageProps: {
          productPageProps: {
            aemData: {
              productArticleDetails: {
                variations: {
                  '1111111001': {
                    compositions: [
                      {
                        compositionType: 'Shell',
                        materials: [{ name: 'Polyester', percentage: '100.0' }],
                      },
                    ],
                  },
                  '1111111002': {
                    compositions: [
                      {
                        compositionType: 'Shell',
                        materials: [
                          { name: 'Wool', percentage: '85.0' },
                          { name: 'Cashmere', percentage: '15.0' },
                        ],
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    };
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script></html>`;

    const parsed = parseHmHtml(html, '1111111002');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'wool', percent: 85 });
    expect(parsed!.sections[0].fibers[1]).toMatchObject({ fiber: 'cashmere', percent: 15 });
  });
});

describe('UniqloAdapter helpers', () => {
  it('extracts market and productRef from Uniqlo URLs', () => {
    expect(extractUniqloMarket('/us/en/women/tops')).toEqual({ country: 'us', lang: 'en' });
    expect(extractUniqloMarket('/es/es/products/E470067-000/00')).toEqual({
      country: 'es',
      lang: 'es',
    });

    expect(
      extractUniqloProductRef(
        'https://www.uniqlo.com/us/en/products/E470067-000/00?colorDisplayCode=09'
      )
    ).toEqual({ productId: 'E470067-000', priceGroup: '00' });

    expect(
      extractUniqloProductRef(
        'https://www.uniqlo.com/uk/en/product/supima-cotton-t-shirt-465185.html'
      )
    ).toEqual({ productId: 'E465185-000', priceGroup: '00' });
  });

  it('parses Uniqlo v5 inline multi-section composition string and evaluates outer body cleanly', () => {
    const apiPayload = {
      status: 'ok',
      result: {
        productId: 'E470067-000',
        composition: 'Body: 100% Cotton/ Rib: 73% Cotton, 27% Polyester',
      },
    };

    const parsed = parseUniqloApiPayload(apiPayload, 'E470067-000/00');
    expect(parsed).not.toBeNull();
    expect(parsed!.sections).toHaveLength(2);
    expect(parsed!.sections[0]).toMatchObject({ role: 'outer' });
    expect(parsed!.sections[0].fibers[0]).toMatchObject({ fiber: 'cotton', percent: 100 });
    expect(parsed!.sections[1]).toMatchObject({ role: 'trim' });

    // With outerShellOnly enabled, a 100% cotton t-shirt with cotton/poly neck ribbing passes!
    const evalOuterOnly = evaluateGarment(parsed, {
      ...DEFAULT_FILTER_CONFIG,
      outerShellOnly: true,
    });
    expect(evalOuterOnly.matches).toBe(true);
    expect(evalOuterOnly.summary).toBe('100% Cotton');
  });
});
