import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetToken, getToken, saveToken } from '../src/session/tokens';

describe('member tokens', () => {
  afterEach(() => vi.restoreAllMocks());

  it('remembers a token per Session Code, in any case', () => {
    saveToken('abcd', 'tok');
    expect(getToken('ABCD')).toBe('tok');
    expect(getToken('WXYZ')).toBeNull();
    forgetToken('Abcd');
    expect(getToken('abcd')).toBeNull();
  });

  it('keeps working when the browser blocks storage', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
    }
    expect(() => saveToken('ABCD', 'tok')).not.toThrow();
    expect(getToken('ABCD')).toBeNull();
    expect(() => forgetToken('ABCD')).not.toThrow();
  });
});
