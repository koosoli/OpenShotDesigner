/**
 * Feature switches for things that are built but not offered right now.
 * Flip a switch back on to bring the feature back; nothing is deleted.
 */

/**
 * Paperwork language: the document-language setting in the inspector (which
 * language printed paperwork such as call sheets is written in: English,
 * Chinese or German). On: the call sheet prints completely in all three.
 *
 * This no longer gates the interface language: the UI language switcher in
 * the top bar is always available (see i18n/LanguageContext.tsx), so the
 * interface can be Chinese while paperwork stays as it was.
 */
export const LANGUAGE_SWITCHING_ENABLED = true;
