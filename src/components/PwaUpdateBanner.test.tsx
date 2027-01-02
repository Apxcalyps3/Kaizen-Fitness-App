import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPendingSwUpdate } from '../utils/pwa';

describe('applyPendingSwUpdate', () => {
  const originalSw = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalSw) {
      Object.defineProperty(navigator, 'serviceWorker', originalSw);
    } else {
      Reflect.deleteProperty(navigator as unknown as Record<string, unknown>, 'serviceWorker');
    }
  });

  it('calls updateSW(true), posts SKIP_WAITING to waiting SW, and reloads once on controllerchange', async () => {
    const listeners = new Map<string, EventListener>();
    const swMock = {
      addEventListener: vi.fn((type: string, cb: EventListener) => {
        listeners.set(type, cb);
      }),
      removeEventListener: vi.fn((type: string) => {
        listeners.delete(type);
      }),
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: swMock,
    });

    const postMessage = vi.fn();
    const updateSW = vi.fn().mockResolvedValue(undefined);
    const onReload = vi.fn();
    const registration = {
      waiting: { postMessage },
    } as unknown as ServiceWorkerRegistration;

    await applyPendingSwUpdate({ updateSW, registration, onReload, fallbackMs: 1500 });

    expect(updateSW).toHaveBeenCalledWith(true);
    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });

    // Simulate controllerchange -> reloads immediately once
    listeners.get('controllerchange')?.(new Event('controllerchange'));
    expect(onReload).toHaveBeenCalledTimes(1);

    // Fallback timer should already be cleared (no second reload)
    vi.advanceTimersByTime(2000);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('falls back to reload after timeout if controllerchange never fires', async () => {
    const swMock = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      getRegistration: vi.fn().mockResolvedValue(null),
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: swMock,
    });

    const onReload = vi.fn();
    await applyPendingSwUpdate({
      updateSW: vi.fn().mockResolvedValue(undefined),
      registration: null,
      onReload,
      fallbackMs: 1500,
    });

    expect(onReload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1500);
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
