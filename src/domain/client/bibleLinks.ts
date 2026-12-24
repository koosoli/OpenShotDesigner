const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:', 'mailto:']);

/**
 * The URL to store and open, or null when it is not a safe web or mail link.
 * Bare domains get https and bare addresses get mailto. Imported projects can
 * hold anything, so this is applied when rendering as well as when saving.
 */
export const safeLinkUrl = (raw: string): string | null => {
  const value = raw.trim();
  // Browsers strip tabs and newlines inside a scheme, so refuse them outright.
  if (!value || /[\s\p{Cc}]/u.test(value)) return null;
  let candidate = value;
  if (/^[^\s@/:?#]+@[^\s@/:?#]+\.[^\s@/:?#]+$/.test(value)) candidate = `mailto:${value}`;
  else if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(value)) candidate = `https://${value}`;
  else if (/^https?:/i.test(value) && !/^https?:\/\/[^/]/i.test(value)) return null;
  try {
    return ALLOWED_PROTOCOLS.has(new URL(candidate).protocol) ? candidate : null;
  } catch {
    return null;
  }
};
