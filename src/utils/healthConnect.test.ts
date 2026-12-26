import { describe, expect, it } from 'vitest';
import {
  fetchRecentSteps,
  getHealthConnectStatus,
  hasStepPermission,
  isHealthConnectPlatform,
  requestPermissions,
} from './healthConnect';

describe('healthConnect web fallback', () => {
  it('reports unavailable and no-ops cleanly on web/jsdom without throwing', async () => {
    expect(isHealthConnectPlatform()).toBe(false);
    await expect(getHealthConnectStatus()).resolves.toEqual({
      available: false,
      status: 'unavailable',
    });
    await expect(hasStepPermission()).resolves.toBe(false);
    await expect(requestPermissions()).resolves.toEqual({ granted: false });
    await expect(fetchRecentSteps(14, '2026-12-26')).resolves.toEqual([]);
  });
});
