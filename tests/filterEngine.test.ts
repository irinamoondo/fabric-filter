import { describe, expect, it } from 'vitest';
import { evaluateGarment } from '../src/core/filterEngine';
import { parseCompositionSections } from '../src/core/parser';
import { DEFAULT_FILTER_CONFIG, type FilterConfig } from '../src/core/types';

function makeConfig(overrides: Partial<FilterConfig> = {}): FilterConfig {
  return {
    ...DEFAULT_FILTER_CONFIG,
    ...overrides,
    allowedCategories: {
      ...DEFAULT_FILTER_CONFIG.allowedCategories,
      ...(overrides.allowedCategories ?? {}),
    },
  };
}

describe('evaluateGarment', () => {
  it('passes a 100% wool coat with polyester lining when outerShellOnly is true', () => {
    const coat = parseCompositionSections(
      [
        { label: 'OUTER SHELL', lines: ['100% wool'] },
        { label: 'LINING', lines: ['100% polyester'] },
      ],
      'zara',
      '101'
    );

    const outerOnly = evaluateGarment(coat, makeConfig({ outerShellOnly: true }));
    expect(outerOnly.matches).toBe(true);
    expect(outerOnly.summary).toBe('100% Wool');
    expect(outerOnly.liningNote).toBe('Poly lining');

    const wholeGarment = evaluateGarment(coat, makeConfig({ outerShellOnly: false }));
    expect(wholeGarment.matches).toBe(false);
    expect(wholeGarment.status).toBe('rejected');
  });

  it('allows stretch cotton jeans (98% cotton, 2% elastane) when maxElastanePercent >= 2', () => {
    const jeans = parseCompositionSections(
      [{ label: 'OUTER SHELL', lines: ['98% cotton, 2% elastane'] }],
      'zara',
      '102'
    );

    const withTolerance = evaluateGarment(
      jeans,
      makeConfig({ maxElastanePercent: 5, minAllowedPercent: 100 })
    );
    expect(withTolerance.matches).toBe(true);

    const zeroTolerance = evaluateGarment(
      jeans,
      makeConfig({ maxElastanePercent: 0, minAllowedPercent: 100 })
    );
    expect(zeroTolerance.matches).toBe(false);
  });

  it('respects semi-synthetic toggle (viscose / lyocell)', () => {
    const blouse = parseCompositionSections(
      [{ label: 'OUTER SHELL', lines: ['70% linen, 30% viscose'] }],
      'zara',
      '103'
    );

    const allowSemi = evaluateGarment(
      blouse,
      makeConfig({ allowedCategories: { natural: true, semi_synthetic: true, synthetic: false } })
    );
    expect(allowSemi.matches).toBe(true);

    const naturalOnly = evaluateGarment(
      blouse,
      makeConfig({ allowedCategories: { natural: true, semi_synthetic: false, synthetic: false } })
    );
    expect(naturalOnly.matches).toBe(false);
  });

  it('enforces includeFibers and excludeFibers chips', () => {
    const sweater = parseCompositionSections(
      [{ label: 'OUTER SHELL', lines: ['80% wool, 20% polyamide'] }],
      'zara',
      '104'
    );

    const okWithMin80 = evaluateGarment(
      sweater,
      makeConfig({ minAllowedPercent: 80, includeFibers: ['wool'] })
    );
    expect(okWithMin80.matches).toBe(true);

    const blockedByExclude = evaluateGarment(
      sweater,
      makeConfig({
        minAllowedPercent: 80,
        includeFibers: ['wool'],
        excludeFibers: ['polyamide'],
      })
    );
    expect(blockedByExclude.matches).toBe(false);

    const missingInclude = evaluateGarment(
      sweater,
      makeConfig({ minAllowedPercent: 80, includeFibers: ['linen'] })
    );
    expect(missingInclude.matches).toBe(false);
  });
});
