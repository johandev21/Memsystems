import i18n from "@/shared/i18n/i18n";

type DynamicTranslate = (key: string, options?: Record<string, string | number>) => string;

const translateDynamic = i18n.t as unknown as DynamicTranslate;

export interface ApiErrorResponse {
  error?: string;
  message?: string;
  statusCode?: number;
  code?: string;
  details?: Record<string, unknown>;
  messageKey?: string;
  params?: Record<string, string | number>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, unknown>;
  readonly data?: unknown;

  constructor(
    status: number,
    message: string,
    data?: unknown,
    code?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    const record =
      data && typeof data === "object" && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : undefined;
    this.code = code ?? (typeof record?.code === "string" ? record.code : undefined);
    this.details =
      details ??
      (record?.details && typeof record.details === "object" && !Array.isArray(record.details)
        ? (record.details as Record<string, unknown>)
        : undefined);
  }
}

export function createApiErrorMessage(res: Response, fallback?: string): string {
  if (fallback) return fallback;
  return `Request failed (${res.status})`;
}

export function resolveApiErrorMessage(data: ApiErrorResponse, fallback: string): string {
  const key = data.error ?? data.messageKey;
  if (key) {
    if (!i18n.exists(key)) return key;
    return translateDynamic(key, data.params);
  }
  if (typeof data.message === "string" && data.message.trim().length > 0) {
    return i18n.exists(data.message) ? translateDynamic(data.message, data.params) : data.message;
  }
  return fallback;
}

export async function toApiError(res: Response, fallback?: string): Promise<ApiError> {
  const data = (await res.json().catch(() => ({}))) as ApiErrorResponse;
  const message = resolveApiErrorMessage(data, createApiErrorMessage(res, fallback));
  return new ApiError(res.status, message, data, data.code, data.details);
}

export function resolveDynamicMessage(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  if (!i18n.exists(value)) return value;
  return translateDynamic(value);
}
