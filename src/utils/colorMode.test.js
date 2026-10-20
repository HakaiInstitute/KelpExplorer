import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  COLOR_MODE_STORAGE_KEY,
  readStoredColorMode,
  storeColorMode,
  systemColorMode,
} from './colorMode';

const fakeStorage = () => {
  const items = new Map();
  return {
    getItem: (k) => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => items.set(k, String(v)),
    removeItem: (k) => items.delete(k),
  };
};

describe('colour mode preference', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: fakeStorage(),
      matchMedia: () => ({ matches: true }),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('follows the browser when nothing is stored', () => {
    expect(readStoredColorMode()).toBeNull();
    expect(systemColorMode()).toBe('dark');
  });

  it('stores a choice that differs from the browser', () => {
    storeColorMode('light', 'dark');
    expect(readStoredColorMode()).toBe('light');
  });

  it('clears the override when toggled back to the browser preference', () => {
    storeColorMode('light', 'dark');
    storeColorMode('dark', 'dark');
    expect(readStoredColorMode()).toBeNull();
  });

  it('ignores unknown stored values', () => {
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'sepia');
    expect(readStoredColorMode()).toBeNull();
  });

  it('falls back to following the browser when storage is blocked', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('blocked');
      },
      matchMedia: () => ({ matches: false }),
    });
    expect(readStoredColorMode()).toBeNull();
    expect(() => storeColorMode('dark')).not.toThrow();
  });
});
