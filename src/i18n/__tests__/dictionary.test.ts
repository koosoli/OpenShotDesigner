import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectLanguage, I18N_KEYS, SUPPORTED_LANGUAGES, translate, type I18nKey } from '../dictionary';

/** The original chrome keys, which every supported language translates. */
const CHROME_KEYS: I18nKey[] = [
  'save.saving',
  'save.saved',
  'save.error',
  'save.retry',
  'nav.dashboard',
  'nav.rename',
  'nav.language',
  'dashboard.title',
  'dashboard.new',
  'dashboard.open',
  'dashboard.backupAvailable',
  'dashboard.restoreBackup',
  'conflict.reload',
  'common.close',
  'common.cancel',
  'common.delete',
  'common.save',
];

describe('i18n dictionary', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('covers every original chrome key in every supported language with no empty strings', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const key of CHROME_KEYS) {
        const value = translate(lang, key);
        expect(value, `${lang}:${key}`).toBeTruthy();
      }
    }
  });

  it('translates every key into Chinese (no English fallback left in zh)', () => {
    for (const key of I18N_KEYS) {
      const value = translate('zh', key);
      expect(value, `zh:${key}`).toBeTruthy();
      // A zh value identical to English is only acceptable for strings with
      // no translatable words (brand/format names, symbols).
      if (value === translate('en', key)) {
        expect(value, `zh:${key} should differ from English`).not.toMatch(/[A-Za-z]{3,}\s+[A-Za-z]{3,}/);
      }
    }
  });

  it('calls a rate 费用 in Chinese, with no currency/net suffix on its label', () => {
    // Jamie, 2026-12-30: 费率（EUR，净额）→ 费用, everywhere in the Chinese UI.
    for (const key of I18N_KEYS) {
      expect(translate('zh', key), `zh:${key}`).not.toContain('费率');
    }
    expect(translate('zh', 'budget.rate')).toBe('费用');
    expect(translate('zh', 'budget.rateNetLabel', { label: '费用', currency: 'EUR' })).toBe('费用');
  });

  it('falls back to English for keys German has not translated yet', () => {
    expect(translate('de', 'workspace.shots')).toBe(translate('en', 'workspace.shots'));
    // …while the original German chrome strings stay German.
    expect(translate('de', 'common.save')).toBe('Speichern');
  });

  it('falls back to English for unknown languages', () => {
    expect(translate('fr' as never, 'save.saved')).toBe(translate('en', 'save.saved'));
  });

  it('fills {placeholder} params and leaves unknown placeholders alone', () => {
    expect(translate('zh', 'top.sceneSetups', { count: 3 })).toContain('3');
    expect(translate('en', 'top.sceneSetups')).toContain('{count}');
  });

  it('defaults to English regardless of browser language and honours a stored choice', () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('zh-CN');
    expect(detectLanguage()).toBe('en');
    localStorage.setItem('openshotdesigner_lang', 'en');
    expect(detectLanguage()).toBe('en');
    localStorage.setItem('openshotdesigner_lang', 'zh');
    expect(detectLanguage()).toBe('zh');
    localStorage.setItem('openshotdesigner_lang', 'de');
    expect(detectLanguage()).toBe('de');
  });
});
