import { describe, expect, it } from 'vitest';
import {
  parseCompositionSections,
  parseCompositionText,
  parseFibersFromLine,
} from '../src/core/parser';

describe('parseFibersFromLine', () => {
  it('parses standard percentage-first blends', () => {
    const res = parseFibersFromLine('70% cotton, 30% linen');
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ fiber: 'cotton', category: 'natural', percent: 70 });
    expect(res[1]).toMatchObject({ fiber: 'linen', category: 'natural', percent: 30 });
  });

  it('classifies recycled polyester as synthetic polyester', () => {
    const res = parseFibersFromLine('100% RCS certified recycled polyester');
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ fiber: 'polyester', category: 'synthetic', percent: 100 });
  });

  it('handles multilingual fiber labels (Spanish / French / German)', () => {
    const es = parseFibersFromLine('65% algodón, 35% poliéster');
    expect(es[0]).toMatchObject({ fiber: 'cotton', category: 'natural', percent: 65 });
    expect(es[1]).toMatchObject({ fiber: 'polyester', category: 'synthetic', percent: 35 });

    const fr = parseFibersFromLine('80% laine, 20% polyamide');
    expect(fr[0]).toMatchObject({ fiber: 'wool', category: 'natural', percent: 80 });
    expect(fr[1]).toMatchObject({ fiber: 'polyamide', category: 'synthetic', percent: 20 });
  });

  it('matches faux leather as synthetic polyurethane rather than natural leather', () => {
    const res = parseFibersFromLine('100% faux leather');
    expect(res[0]).toMatchObject({
      fiber: 'polyurethane',
      category: 'synthetic',
      percent: 100,
    });
  });

  it('parses name-first composition format as fallback', () => {
    const res = parseFibersFromLine('Wool 85%, Cashmere 15%');
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ fiber: 'wool', percent: 85 });
    expect(res[1]).toMatchObject({ fiber: 'cashmere', percent: 15 });
  });
});

describe('parseCompositionSections & parseCompositionText', () => {
  it('separates outer shell and lining sections accurately', () => {
    const raw = `
      OUTER SHELL
      100% wool
      LINING
      100% polyester
    `;
    const parsed = parseCompositionText(raw, 'zara', '999001');
    expect(parsed.sections).toHaveLength(2);
    expect(parsed.sections[0].role).toBe('outer');
    expect(parsed.sections[0].fibers[0]).toMatchObject({ fiber: 'wool', percent: 100 });
    expect(parsed.sections[1].role).toBe('lining');
    expect(parsed.sections[1].fibers[0]).toMatchObject({ fiber: 'polyester', percent: 100 });
  });

  it('merges duplicate fibers inside the same section (e.g. cotton + recycled cotton)', () => {
    const parsed = parseCompositionSections(
      [
        {
          label: 'OUTER SHELL',
          lines: ['60% organically grown cotton', '40% recycled cotton'],
        },
      ],
      'zara',
      '999002'
    );
    expect(parsed.sections[0].fibers).toHaveLength(1);
    expect(parsed.sections[0].fibers[0]).toMatchObject({ fiber: 'cotton', percent: 100 });
  });
});
