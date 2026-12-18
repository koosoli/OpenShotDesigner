import { describe, expect, it } from 'vitest';
import { capitalizeAfterSentence as cap } from '../autoCapitalize';

describe('capitalizeAfterSentence', () => {
  it('capitalises the letter typed after a full stop and space', () => {
    expect(cap('She sits. ', 'She sits. t')).toBe('She sits. T');
    expect(cap('Really? ', 'Really? n')).toBe('Really? N');
  });
  it('leaves abbreviations, initials and ellipses alone', () => {
    expect(cap('Meet Mr. ', 'Meet Mr. s')).toBe('Meet Mr. s');
    expect(cap('J. ', 'J. r')).toBe('J. r');
    expect(cap('Well... ', 'Well... i')).toBe('Well... i');
  });
  it('does not rewrite older text or pasted passages', () => {
    expect(cap('a. b', 'a. bc')).toBe('a. bc');
    expect(cap('', 'one. two. three')).toBe('one. two. three');
  });
  it('handles umlauts', () => {
    expect(cap('Er geht. ', 'Er geht. ü')).toBe('Er geht. Ü');
  });
});
