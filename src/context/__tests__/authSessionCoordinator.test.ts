/**
 * Deterministic harness for the client-side auth session coordinator.
 *
 * The project has no DOM/React test renderer (no jsdom, no testing-library),
 * so AuthProvider itself cannot be mounted under Jest. The provider delegates
 * every asynchronous auth transition to this module; the tests below drive
 * the real coordinator with deferred promises to reproduce the races the
 * reviewer found (late profile restore after logout, superseded login) and
 * record the state transitions through the same ports the provider passes.
 * What they do NOT cover: React re-rendering, the toast and the router.push
 * performed by AuthProvider around these calls.
 */
import type { User } from '@/features/auth/types/auth.types';
import { createAuthSessionCoordinator, type AuthSessionPorts } from '../authSessionCoordinator';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const alice: User = { id: 'user-1', email: 'alice@example.com', username: 'alice', timezone: 'UTC' };
const bob: User = { id: 'user-2', email: 'bob@example.com', username: 'bob', timezone: 'UTC' };

type Transition = ['signedIn', User] | ['signedOut'] | ['busy', boolean];

function harness() {
  const transitions: Transition[] = [];
  const ports: AuthSessionPorts = {
    getCurrentUser: jest.fn(),
    logout: jest.fn(),
    refreshToken: jest.fn(),
    signedIn: (user) => transitions.push(['signedIn', user]),
    signedOut: () => transitions.push(['signedOut']),
    busy: (loading) => transitions.push(['busy', loading]),
  };
  const coordinator = createAuthSessionCoordinator(ports);
  return { coordinator, ports, transitions };
}

describe('restore on mount', () => {
  test('a resolved profile restores the session once', async () => {
    const { coordinator, ports, transitions } = harness();
    jest.mocked(ports.getCurrentUser).mockResolvedValue(alice);

    await expect(coordinator.restore()).resolves.toBe(true);

    expect(transitions).toEqual([['busy', true], ['signedIn', alice], ['busy', false]]);
  });

  test('a failed restore leaves the user signed out', async () => {
    const { coordinator, ports, transitions } = harness();
    jest.mocked(ports.getCurrentUser).mockRejectedValue(new Error('401'));

    await expect(coordinator.restore()).resolves.toBe(false);

    expect(transitions).toEqual([['busy', true], ['signedOut'], ['busy', false]]);
  });

  test('a delayed profile restore that resolves AFTER a logout cannot re-authenticate', async () => {
    const { coordinator, ports, transitions } = harness();
    const profile = deferred<User>();
    jest.mocked(ports.getCurrentUser).mockReturnValue(profile.promise);
    jest.mocked(ports.logout).mockResolvedValue(undefined);

    const restoring = coordinator.restore();
    await coordinator.logout();
    expect(transitions).toEqual([['busy', true], ['signedOut'], ['busy', false]]);

    profile.resolve(alice);
    await restoring;

    expect(transitions).toEqual([['busy', true], ['signedOut'], ['busy', false]]);
  });

  test('a delayed profile restore is discarded when a newer login supersedes it', async () => {
    const { coordinator, ports, transitions } = harness();
    const profile = deferred<User>();
    jest.mocked(ports.getCurrentUser).mockReturnValue(profile.promise);

    const restoring = coordinator.restore();
    coordinator.login(bob);
    profile.resolve(alice);
    await restoring;

    expect(transitions).toEqual([['busy', true], ['signedIn', bob], ['busy', false]]);
  });

  test('a delayed profile restore is discarded after the session was lost', async () => {
    const { coordinator, ports, transitions } = harness();
    const profile = deferred<User>();
    jest.mocked(ports.getCurrentUser).mockReturnValue(profile.promise);

    const restoring = coordinator.restore();
    coordinator.sessionLost();
    profile.resolve(alice);
    await restoring;

    expect(transitions).toEqual([['busy', true], ['signedOut'], ['busy', false]]);
  });

  test('a delayed profile restore is discarded after the provider unmounted', async () => {
    const { coordinator, ports, transitions } = harness();
    const profile = deferred<User>();
    jest.mocked(ports.getCurrentUser).mockReturnValue(profile.promise);

    const restoring = coordinator.restore();
    coordinator.dispose();
    profile.resolve(alice);
    await restoring;

    expect(transitions).toEqual([['busy', true]]);
  });
});

describe('logout', () => {
  test('clears the session only after the server confirmed the revocation', async () => {
    const { coordinator, ports, transitions } = harness();
    const revoked = deferred<void>();
    jest.mocked(ports.logout).mockReturnValue(revoked.promise);

    const loggingOut = coordinator.logout();
    expect(transitions).toEqual([]);
    revoked.resolve();
    await expect(loggingOut).resolves.toBe(true);

    expect(transitions).toEqual([['signedOut'], ['busy', false]]);
  });

  test('a failed logout keeps the current auth state and no late response restores a stale one', async () => {
    const { coordinator, ports, transitions } = harness();
    jest.mocked(ports.getCurrentUser).mockResolvedValue(alice);
    jest.mocked(ports.logout).mockRejectedValue(new Error('LOGOUT_FAILED'));

    await coordinator.restore();
    await expect(coordinator.logout()).rejects.toThrow('LOGOUT_FAILED');

    expect(transitions).toEqual([['busy', true], ['signedIn', alice], ['busy', false]]);
  });

  test('a pending restore that fails after the logout is ignored (no extra signedOut)', async () => {
    const { coordinator, ports, transitions } = harness();
    const profile = deferred<User>();
    jest.mocked(ports.getCurrentUser).mockReturnValue(profile.promise);
    jest.mocked(ports.logout).mockResolvedValue(undefined);

    const restoring = coordinator.restore();
    await coordinator.logout();
    profile.reject(new Error('network'));
    await restoring;

    expect(transitions).toEqual([['busy', true], ['signedOut'], ['busy', false]]);
  });
});

describe('login', () => {
  test('applies the new profile and stops the restore spinner', () => {
    const { coordinator, transitions } = harness();

    coordinator.login(bob);

    expect(transitions).toEqual([['signedIn', bob], ['busy', false]]);
  });
});

describe('refresh', () => {
  test('applies a refreshed profile', async () => {
    const { coordinator, ports, transitions } = harness();
    jest.mocked(ports.refreshToken).mockResolvedValue(alice);

    await expect(coordinator.refresh()).resolves.toBe(true);
    expect(transitions).toEqual([['signedIn', alice]]);
  });

  test('a refresh result that arrives after a logout is discarded', async () => {
    const { coordinator, ports, transitions } = harness();
    const refreshed = deferred<User | null>();
    jest.mocked(ports.refreshToken).mockReturnValue(refreshed.promise);
    jest.mocked(ports.logout).mockResolvedValue(undefined);

    const refreshing = coordinator.refresh();
    await coordinator.logout();
    refreshed.resolve(alice);
    await refreshing;

    expect(transitions).toEqual([['signedOut'], ['busy', false]]);
  });

  test('reports false when the refresh yields no profile', async () => {
    const { coordinator, ports, transitions } = harness();
    jest.mocked(ports.refreshToken).mockResolvedValue(null);

    await expect(coordinator.refresh()).resolves.toBe(false);
    expect(transitions).toEqual([]);
  });
});
