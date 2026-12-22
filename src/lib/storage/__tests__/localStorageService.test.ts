/**
 * Characterization tests for the real localStorage wrapper (backlog #15).
 *
 * Jest runs in the node environment, so `window.localStorage` / the bare
 * `localStorage` global are replaced by an in-memory fake; no browser, no
 * database and no real token is involved. These tests pin the CURRENT
 * behaviour of the wrapper — including its quirks — so the move from
 * `src/mocks/` to `src/lib/storage/` stays behaviour-preserving.
 */
import { logError } from '@/lib/logger';
import {
  DEFAULT_DASHBOARD_FILTERS,
  DEFAULT_WIDGET_ORDER,
  DEFAULT_WIDGET_VISIBILITY,
  localStorageService,
  clearAuthTokens,
  getAuthToken,
  getRefreshToken,
  loadDashboardFilters,
  loadIncludeDraft,
  loadUserPreferences,
  loadWidgetOrder,
  loadWidgetVisibility,
  removeAuthToken,
  removeRefreshToken,
  saveDashboardFilters,
  saveIncludeDraft,
  saveUserPreferences,
  saveWidgetOrder,
  saveWidgetVisibility,
  setAuthToken,
  setRefreshToken,
  updateUserPreference,
} from '@/lib/storage/localStorageService';
import defaultExport from '@/lib/storage/localStorageService';

jest.mock('@/lib/logger', () => ({ logError: jest.fn() }));

const logger = jest.mocked(logError);

const KEYS = {
  widgetOrder: 'dashboard-widget-order',
  widgetVisibility: 'dashboard-widget-visibility',
  authToken: 'auth_token',
  refreshToken: 'refresh_token',
  preferences: 'user-preferences',
  includeDraft: 'dashboard-include-draft',
  dashboardFilters: 'dashboard-filters',
};

type Storage = Record<string, string>;

interface FakeStorage {
  getItem: jest.Mock<string | null, [string]>;
  setItem: jest.Mock<void, [string, string]>;
  removeItem: jest.Mock<void, [string]>;
  clear: jest.Mock<void, []>;
}

const globals = globalThis as unknown as { window?: unknown; localStorage?: unknown };

function installLocalStorage(initial: Storage = {}): FakeStorage {
  const data = new Map(Object.entries(initial));
  const storage: FakeStorage = {
    getItem: jest.fn((key: string) => data.get(key) ?? null),
    setItem: jest.fn((key: string, value: string) => {
      data.set(key, value);
    }),
    removeItem: jest.fn((key: string) => {
      data.delete(key);
    }),
    clear: jest.fn(() => {
      data.clear();
    }),
  };
  Object.defineProperty(globalThis, 'window', { value: { localStorage: storage }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  return storage;
}

/** Browser without stored data. */
function browserStorage(): FakeStorage {
  return installLocalStorage();
}

beforeEach(() => {
  jest.resetAllMocks();
  delete globals.window;
  delete globals.localStorage;
});

afterAll(() => {
  delete globals.window;
  delete globals.localStorage;
});

describe('SSR / no localStorage', () => {
  test('every read falls back to its default and every write reports false without throwing', () => {
    expect(loadWidgetOrder()).toBe(DEFAULT_WIDGET_ORDER);
    expect(loadWidgetVisibility()).toBe(DEFAULT_WIDGET_VISIBILITY);
    expect(loadUserPreferences()).toEqual({ theme: 'auto', locale: 'en-US', dateFormat: 'MM/DD/YYYY' });
    expect(loadIncludeDraft()).toBe(false);
    expect(loadDashboardFilters()).toEqual(DEFAULT_DASHBOARD_FILTERS);
    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();

    expect(saveWidgetOrder(DEFAULT_WIDGET_ORDER)).toBe(false);
    expect(saveWidgetVisibility(DEFAULT_WIDGET_VISIBILITY)).toBe(false);
    expect(saveUserPreferences({ theme: 'dark' })).toBe(false);
    expect(saveIncludeDraft(true)).toBe(false);
    expect(saveDashboardFilters(DEFAULT_DASHBOARD_FILTERS)).toBe(false);
    expect(setAuthToken('raw')).toBe(false);
    expect(setRefreshToken('raw')).toBe(false);
    expect(removeAuthToken()).toBe(false);
    expect(removeRefreshToken()).toBe(false);
    expect(clearAuthTokens()).toBe(false);
    expect(localStorageService.clear()).toBe(false);
    expect(logger).not.toHaveBeenCalled();
  });

  test('a window whose localStorage getter throws makes the availability check itself throw (preserved quirk)', () => {
    const windowLike: { localStorage?: unknown } = {};
    Object.defineProperty(globalThis, 'window', { value: windowLike, configurable: true, writable: true });
    Object.defineProperty(windowLike, 'localStorage', {
      get: () => {
        throw new Error('SecurityError');
      },
    });

    expect(() => loadWidgetOrder()).toThrow('SecurityError');
    expect(() => saveWidgetOrder([])).toThrow('SecurityError');
    expect(() => getAuthToken()).toThrow('SecurityError');
  });
});

describe('widget order', () => {
  test('returns the stored array when its length matches the default order', () => {
    const order = [...DEFAULT_WIDGET_ORDER].reverse();
    browserStorage();
    expect(saveWidgetOrder(order)).toBe(true);
    expect(loadWidgetOrder()).toEqual(order);
    expect(localStorage.getItem(KEYS.widgetOrder)).toBe(JSON.stringify(order));
  });

  test('falls back to the default order for a wrong length, a non-array or malformed JSON', () => {
    browserStorage();
    saveWidgetOrder(DEFAULT_WIDGET_ORDER.slice(0, 2));
    expect(loadWidgetOrder()).toBe(DEFAULT_WIDGET_ORDER);

    localStorage.setItem(KEYS.widgetOrder, JSON.stringify('not-an-array'));
    expect(loadWidgetOrder()).toBe(DEFAULT_WIDGET_ORDER);

    localStorage.setItem(KEYS.widgetOrder, '{not json');
    expect(loadWidgetOrder()).toBe(DEFAULT_WIDGET_ORDER);
    expect(logger).toHaveBeenCalled();
  });

  test('reports false and logs when the write throws', () => {
    const storage = browserStorage();
    storage.setItem.mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(saveWidgetOrder(DEFAULT_WIDGET_ORDER)).toBe(false);
    expect(logger).toHaveBeenCalledTimes(1);
  });
});

describe('widget visibility', () => {
  test('returns the stored visibility when every default key is present (extra keys are kept)', () => {
    const visibility = { ...DEFAULT_WIDGET_VISIBILITY, netWorth: false, extraWidget: true };
    browserStorage();
    expect(saveWidgetVisibility(visibility)).toBe(true);
    expect(localStorage.getItem(KEYS.widgetVisibility)).toBe(JSON.stringify(visibility));
    expect(loadWidgetVisibility()).toEqual(visibility);
  });

  test('falls back to the default visibility when a key is missing', () => {
    browserStorage();
    const { budgetStatus: _omitted, ...partial } = DEFAULT_WIDGET_VISIBILITY;
    localStorage.setItem(KEYS.widgetVisibility, JSON.stringify(partial));
    expect(loadWidgetVisibility()).toBe(DEFAULT_WIDGET_VISIBILITY);
  });

  test('falls back for malformed JSON and logs the error', () => {
    browserStorage();
    localStorage.setItem(KEYS.widgetVisibility, 'nope');
    expect(loadWidgetVisibility()).toBe(DEFAULT_WIDGET_VISIBILITY);
    expect(logger).toHaveBeenCalled();
  });
});

describe('generic get/set/remove/clear failures', () => {
  test('a throwing getItem returns the default and logs', () => {
    const storage = browserStorage();
    storage.getItem.mockImplementation(() => {
      throw new Error('read failed');
    });
    expect(loadWidgetOrder()).toBe(DEFAULT_WIDGET_ORDER);
    expect(logger).toHaveBeenCalledTimes(1);
  });

  test('a throwing removeItem reports false and logs', () => {
    const storage = browserStorage();
    storage.removeItem.mockImplementation(() => {
      throw new Error('remove failed');
    });
    expect(removeAuthToken()).toBe(false);
    expect(clearAuthTokens()).toBe(false);
    expect(logger).toHaveBeenCalledTimes(3);
  });

  test('a throwing clear reports false and logs', () => {
    const storage = browserStorage();
    storage.clear.mockImplementation(() => {
      throw new Error('clear failed');
    });
    expect(localStorageService.clear()).toBe(false);
    expect(logger).toHaveBeenCalledTimes(1);
  });
});

describe('user preferences', () => {
  test('loads the default preferences when nothing is stored', () => {
    browserStorage();
    expect(loadUserPreferences()).toEqual({ theme: 'auto', locale: 'en-US', dateFormat: 'MM/DD/YYYY' });
  });

  test('saves JSON, reads it back and falls back for malformed JSON', () => {
    browserStorage();
    expect(saveUserPreferences({ theme: 'dark', locale: 'id-ID', custom: 1 })).toBe(true);
    expect(localStorage.getItem(KEYS.preferences)).toBe(JSON.stringify({ theme: 'dark', locale: 'id-ID', custom: 1 }));
    expect(loadUserPreferences()).toEqual({ theme: 'dark', locale: 'id-ID', custom: 1 });

    localStorage.setItem(KEYS.preferences, '{broken');
    expect(loadUserPreferences()).toEqual({ theme: 'auto', locale: 'en-US', dateFormat: 'MM/DD/YYYY' });
  });

  test('updateUserPreference merges into the stored preferences', () => {
    browserStorage();
    saveUserPreferences({ theme: 'light', locale: 'id-ID' });

    expect(updateUserPreference('theme', 'dark')).toBe(true);
    expect(loadUserPreferences()).toEqual({ theme: 'dark', locale: 'id-ID' });

    expect(updateUserPreference('dateFormat', 'DD/MM/YYYY')).toBe(true);
    expect(loadUserPreferences()).toEqual({ theme: 'dark', locale: 'id-ID', dateFormat: 'DD/MM/YYYY' });
  });
});

describe('draft toggle and dashboard filters', () => {
  test('the legacy include-draft toggle is a persisted boolean', () => {
    browserStorage();
    expect(loadIncludeDraft()).toBe(false);
    expect(saveIncludeDraft(true)).toBe(true);
    expect(localStorage.getItem(KEYS.includeDraft)).toBe('true');
    expect(loadIncludeDraft()).toBe(true);
    expect(saveIncludeDraft(false)).toBe(true);
    expect(loadIncludeDraft()).toBe(false);
  });

  test('without stored filters the draft option falls back to the legacy toggle', () => {
    browserStorage();
    expect(loadDashboardFilters()).toEqual(DEFAULT_DASHBOARD_FILTERS);

    saveIncludeDraft(true);
    expect(loadDashboardFilters()).toEqual({ ...DEFAULT_DASHBOARD_FILTERS, draftOption: 'include' });

    // Malformed dashboard filters JSON also falls back to the legacy toggle.
    localStorage.setItem(KEYS.dashboardFilters, '{broken');
    expect(loadDashboardFilters().draftOption).toBe('include');
  });

  test('invalid stored filters are normalised and an invalid draft option uses the legacy toggle', () => {
    installLocalStorage({
      [KEYS.dashboardFilters]: JSON.stringify({
        selectedAccounts: 'not-an-array',
        selectedCategories: [1, 2],
        selectedLabelIds: ['label-1'],
        excludedLabelIds: null,
        draftOption: 'whenever',
      }),
      [KEYS.includeDraft]: 'true',
    });

    expect(loadDashboardFilters()).toEqual({
      selectedAccounts: [],
      selectedCategories: [],
      selectedLabelIds: ['label-1'],
      excludedLabelIds: [],
      draftOption: 'include',
    });
  });

  test('filters persist as JSON and are read back unchanged', () => {
    const storage = browserStorage();
    const filters = {
      selectedAccounts: ['Cash'],
      selectedCategories: ['Food'],
      selectedLabelIds: ['label-1'],
      excludedLabelIds: ['label-2'],
      draftOption: 'only' as const,
    };

    expect(saveDashboardFilters(filters)).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(KEYS.dashboardFilters, JSON.stringify(filters));
    expect(loadDashboardFilters()).toEqual(filters);
  });
});

describe('legacy raw token helpers (compatibility only, no real token)', () => {
  test('tokens are stored and read as RAW strings under their storage keys', () => {
    browserStorage();
    expect(setAuthToken('fake-access')).toBe(true);
    expect(setRefreshToken('fake-refresh')).toBe(true);
    expect(localStorage.getItem(KEYS.authToken)).toBe('fake-access');
    expect(localStorage.getItem(KEYS.refreshToken)).toBe('fake-refresh');
    expect(getAuthToken()).toBe('fake-access');
    expect(getRefreshToken()).toBe('fake-refresh');
  });

  test('remove / clear tokens report booleans and a throwing token read returns null', () => {
    const storage = browserStorage();
    setAuthToken('fake-access');
    setRefreshToken('fake-refresh');

    expect(removeAuthToken()).toBe(true);
    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBe('fake-refresh');
    expect(removeRefreshToken()).toBe(true);
    expect(clearAuthTokens()).toBe(true);
    expect(storage.removeItem).toHaveBeenCalledTimes(4);

    storage.getItem.mockImplementation(() => {
      throw new Error('read failed');
    });
    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(logger).toHaveBeenCalledTimes(2);
  });
});

describe('service API surface', () => {
  test('the named and default exports are the same object exposing every operation', () => {
    expect(defaultExport).toBe(localStorageService);
    expect(localStorageService).toEqual({
      loadWidgetOrder,
      saveWidgetOrder,
      loadWidgetVisibility,
      saveWidgetVisibility,
      getAuthToken,
      setAuthToken,
      removeAuthToken,
      getRefreshToken,
      setRefreshToken,
      removeRefreshToken,
      clearAuthTokens,
      loadUserPreferences,
      saveUserPreferences,
      updateUserPreference,
      loadIncludeDraft,
      saveIncludeDraft,
      loadDashboardFilters,
      saveDashboardFilters,
      clear: expect.any(Function),
    });
  });
});
