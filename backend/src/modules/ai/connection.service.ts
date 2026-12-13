import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ServiceUnavailableError } from '../../common/errors/domain-error';
import { ModelSyncService } from './model-sync.service';
import {
  buildGatewayOptions,
  createGatewayProvider,
  gatewayServerKey,
  SINGLE_USER_ID,
  type GatewayRequestOptions,
} from './providers/gateway.provider';
import { resolveModelId } from './providers/model-catalog';
import type { ProviderModel } from './providers/provider';

const HEALTH_TTL_MS = 60_000;

interface CacheEntry<T> {
  value: T;
  timestamp: number;
}

class KeyedTtlCache<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();

  constructor(private readonly ttlMs: number) {}

  get(key: string): CacheEntry<T> | null {
    const entry = this.entries.get(key);
    if (!entry || Date.now() - entry.timestamp > this.ttlMs) {
      this.entries.delete(key);
      return null;
    }
    return entry;
  }

  set(key: string, value: T): number {
    const timestamp = Date.now();
    this.entries.set(key, { value, timestamp });
    return timestamp;
  }

  deletePrefix(prefix: string): void {
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) {
        this.entries.delete(key);
      }
    }
  }

  clear(): void {
    this.entries.clear();
  }
}

interface GatewayHealth {
  ok: boolean;
  detail?: string;
  degraded?: boolean;
}

export interface GatewayKeyStatus {
  hasKey: boolean;
  checkedAt: string | null;
}

export interface ConnectionSnapshot {
  ok: boolean;
  configured?: boolean;
  valid?: boolean;
  detail?: string;
  degraded: boolean;
  degradedDetail?: string;
  models: ProviderModel[];
  checkedAt: string | null;
  gateway: GatewayKeyStatus;
}

function disconnectedSnapshot(detail: string): ConnectionSnapshot {
  return {
    ok: false,
    configured: false,
    valid: false,
    detail,
    degraded: false,
    degradedDetail: undefined,
    models: [],
    checkedAt: null,
    gateway: { hasKey: false, checkedAt: null },
  };
}

function hashKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
}

@Injectable()
export class ConnectionService {
  private readonly healthCache = new KeyedTtlCache<GatewayHealth>(
    HEALTH_TTL_MS,
  );
  private readonly inflightHealth = new Map<
    string,
    Promise<GatewayHealth & { checkedAt: number }>
  >();
  private readonly inflightSnapshots = new Map<
    string,
    Promise<ConnectionSnapshot>
  >();
  private cacheGeneration = 0;

  constructor(private readonly modelSyncService: ModelSyncService) {}

  private resolveApiKey(): string | null {
    return gatewayServerKey();
  }

  private async checkHealth(
    scopeId: string,
    apiKey: string,
    options: GatewayRequestOptions,
  ): Promise<GatewayHealth & { checkedAt: number }> {
    const cacheKey = `${scopeId}:${hashKey(apiKey)}`;
    const cached = this.healthCache.get(cacheKey);
    if (cached) {
      return { ...cached.value, checkedAt: cached.timestamp };
    }

    const existing = this.inflightHealth.get(cacheKey);
    if (existing) {
      return existing;
    }

    const generation = this.cacheGeneration;
    const pending = (async (): Promise<
      GatewayHealth & { checkedAt: number }
    > => {
      const health = await createGatewayProvider({
        apiKey,
        getModels: () => this.modelSyncService.getModels(),
        requestOptions: options,
      }).health();
      const checkedAt =
        health.ok && this.cacheGeneration === generation
          ? this.healthCache.set(cacheKey, health)
          : Date.now();
      return { ...health, checkedAt };
    })();

    this.inflightHealth.set(cacheKey, pending);
    try {
      return await pending;
    } finally {
      if (this.inflightHealth.get(cacheKey) === pending) {
        this.inflightHealth.delete(cacheKey);
      }
    }
  }

  async requireConnected(modelId: string): Promise<void> {
    const apiKey = this.resolveApiKey();
    if (!apiKey) {
      throw new ServiceUnavailableError(
        'AI Gateway is not connected. Configure AI_GATEWAY_API_KEY in your environment.',
        { messageKey: 'errors.ai.gateway.notConnected' },
      );
    }

    if (
      typeof this.modelSyncService.refreshModels === 'function' &&
      !this.modelSyncService.getStatus().capabilitiesVerified
    ) {
      await this.modelSyncService.refreshModels('lazy', apiKey);
    }

    const resolved = resolveModelId(modelId);
    const catalog = this.modelSyncService.getModels();
    if (!catalog.some((model) => model.id === resolved)) {
      throw new ServiceUnavailableError(`Model ${modelId} is not supported.`, {
        messageKey: 'errors.ai.model.notSupported',
        params: { model: modelId },
      });
    }

    const scopeId = SINGLE_USER_ID;
    const health = await this.checkHealth(
      scopeId,
      apiKey,
      buildGatewayOptions(scopeId),
    );
    if (!health.ok && !health.degraded)
      throw new ServiceUnavailableError(
        health.detail ?? 'AI Gateway connection failed',
        { messageKey: 'errors.ai.gateway.connectionFailed' },
      );
  }

  async snapshot(): Promise<ConnectionSnapshot> {
    const scopeId = SINGLE_USER_ID;
    const existing = this.inflightSnapshots.get(scopeId);
    if (existing) {
      return existing;
    }

    const pending = this.computeSnapshot(scopeId);
    this.inflightSnapshots.set(scopeId, pending);
    try {
      return await pending;
    } finally {
      if (this.inflightSnapshots.get(scopeId) === pending) {
        this.inflightSnapshots.delete(scopeId);
      }
    }
  }

  private async computeSnapshot(scopeId: string): Promise<ConnectionSnapshot> {
    const apiKey = this.resolveApiKey();
    if (!apiKey) {
      return disconnectedSnapshot(
        'No AI Gateway key configured. Set AI_GATEWAY_API_KEY in your environment to use AI features.',
      );
    }

    if (
      typeof this.modelSyncService.refreshModels === 'function' &&
      !this.modelSyncService.getStatus().capabilitiesVerified
    ) {
      await this.modelSyncService.refreshModels('lazy', apiKey);
    }

    const catalog = this.modelSyncService.getModels();
    const health = await this.checkHealth(
      scopeId,
      apiKey,
      buildGatewayOptions(scopeId),
    );
    const healthy = health.ok === true;
    const degraded = health.degraded === true && !healthy;
    const models = healthy || degraded ? catalog : [];
    const checkedAt = new Date(health.checkedAt).toISOString();
    return {
      ok: healthy && models.length > 0,
      configured: true,
      valid: healthy,
      detail: healthy || degraded ? undefined : (health.detail ?? undefined),
      degraded,
      degradedDetail: degraded ? (health.detail ?? undefined) : undefined,
      models,
      checkedAt,
      gateway: { hasKey: true, checkedAt },
    };
  }

  invalidateCache(): void {
    this.cacheGeneration += 1;
    this.healthCache.clear();
    this.inflightSnapshots.clear();
    this.inflightHealth.clear();
  }
}
