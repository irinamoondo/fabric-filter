import { describe, expect, it } from 'vitest';
import { evaluateGarment } from '../src/core/filterEngine';
import { resolveLanguage } from '../src/core/i18n';
import { parseCompositionText } from '../src/core/parser';
import { DEFAULT_FILTER_CONFIG } from '../src/core/types';

describe('i18n language detection & localization', () => {
  it('auto-detects ES, FR, PT, and EN from URL paths and fallbacks', () => {
    expect(resolveLanguage('auto', '/es/es/mujer-camisas')).toBe('es');
    expect(resolveLanguage('auto', '/fr/fr/femme-manteaux')).toBe('fr');
    expect(resolveLanguage('auto', '/pt/pt/mulher-casacos')).toBe('pt');
    expect(resolveLanguage('auto', '/pt_br/productpage.123.html')).toBe('pt');
    expect(resolveLanguage('auto', '/unknown', 'fr-FR')).toBe('fr');
    expect(resolveLanguage('es', '/us/en/woman-shirts')).toBe('es');
  });

  it('parses and formats Spanish, French, and Portuguese garment labels cleanly', () => {
    const esCoat = parseCompositionText(
      'EXTERIOR: 100% lana virgen\nFORRO: 100% poliéster',
      'zara',
      'es-1'
    );
    const esRes = evaluateGarment(esCoat, { ...DEFAULT_FILTER_CONFIG, language: 'es' });
    expect(esRes.matches).toBe(true);
    expect(esRes.summary).toBe('100% Lana');
    expect(esRes.liningNote).toBe('Forro Poliést.');

    const frJacket = parseCompositionText(
      'Tissu principal: 80% laine vierge, 20% cachemire / Doublure: 100% viscose',
      'mango',
      'fr-1'
    );
    const frRes = evaluateGarment(frJacket, { ...DEFAULT_FILTER_CONFIG, language: 'fr' });
    expect(frRes.matches).toBe(true);
    expect(frRes.summary).toBe('80% Laine · 20% Cachemire');
    expect(frRes.liningNote).toBe('Doublure Viscose');

    const ptShirt = parseCompositionText(
      'Tecido principal: 60% linho, 40% algodão / Forro dos bolsos: 100% poliéster',
      'hm',
      'pt-1'
    );
    const ptRes = evaluateGarment(ptShirt, { ...DEFAULT_FILTER_CONFIG, language: 'pt' });
    expect(ptRes.matches).toBe(true);
    expect(ptRes.summary).toBe('60% Linho · 40% Algodão');
    expect(ptRes.liningNote).toBe('Forro Poliést.');
  });
});
