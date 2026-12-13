import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionService } from '../../src/modules/ai/connection.service';
import * as gatewayProvider from '../../src/modules/ai/providers/gateway.provider';

describe('ConnectionService Tests', () => {
  const originalKey = process.env.AI_GATEWAY_API_KEY;

  beforeEach(() => {
    delete process.env.AI_GATEWAY_API_KEY;
  });

  afterEach(() => {
    if (originalKey !== undefined) {
      process.env.AI_GATEWAY_API_KEY = originalKey;
    } else {
      delete process.env.AI_GATEWAY_API_KEY;
    }
  });

  const modelSyncService = {
    getModels: () => [],
    getStatus: () => ({ source: 'seed', count: 0, lastSyncAt: null }),
  };
  const connectionService = new ConnectionService(modelSyncService as any);

  it('snapshots as disconnected when no gateway key is configured in environment', async () => {
    const snapshot = await connectionService.snapshot();

    expect(snapshot.ok).toBe(false);
    expect(snapshot.degraded).toBe(false);
    expect(snapshot.models).toEqual([]);
    expect(snapshot.gateway.hasKey).toBe(false);
    expect(snapshot.detail).toMatch(/No AI Gateway key configured/);
  });

  it('reflects gateway key presence when AI_GATEWAY_API_KEY is set in environment', async () => {
    process.env.AI_GATEWAY_API_KEY = 'ag_live_test_key';
    const snapshot = await connectionService.snapshot();
    expect(snapshot.gateway.hasKey).toBe(true);
    // Fake key fails the live probe, but auth shape is deterministic: the
    // service reports not-ok (never throws, never leaks the key).
    expect(snapshot.ok).toBe(false);
  });

  it('deduplicates concurrent snapshot calls on a cold cache into a single health probe', async () => {
    process.env.AI_GATEWAY_API_KEY = 'ag_live_dedup_key';
    const health = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ ok: true }), 15);
        }),
    );
    const spy = vi.spyOn(gatewayProvider, 'createGatewayProvider').mockReturnValue({
      health,
    } as any);

    const svc = new ConnectionService({
      getModels: () => [{ id: 'openai/gpt-5' }],
      getStatus: () => ({
        source: 'seed',
        count: 1,
        lastSyncAt: null,
        capabilitiesVerified: true,
      }),
    } as any);

    try {
      const [first, second] = await Promise.all([
        svc.snapshot(),
        svc.snapshot(),
      ]);

      expect(health).toHaveBeenCalledTimes(1);
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      expect(first.checkedAt).toBe(second.checkedAt);
    } finally {
      spy.mockRestore();
    }
  });
});
