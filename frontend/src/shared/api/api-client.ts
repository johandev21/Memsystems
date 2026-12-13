import { queryOptions } from "@tanstack/react-query";
import { toApiError } from "./api-error";

export function getApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return path.startsWith("/") ? path : `/${path}`;
}

export function fetchApi(path: string, init?: RequestInit): Promise<Response> {
  return fetch(getApiUrl(path), { credentials: "include", ...init });
}

export function createQueryOptions<TData>(
  queryKey: readonly unknown[],
  url: string,
  options?: {
    staleTime?: number;
    refetchOnMount?: boolean | "always";
    enabled?: boolean;
  },
) {
  return queryOptions({
    queryKey,
    queryFn: async () => {
      const res = await fetchApi(url);
      if (!res.ok) {
        throw await toApiError(res);
      }
      return res.json() as Promise<TData>;
    },
    staleTime: options?.staleTime ?? 30_000,
    refetchOnMount: options?.refetchOnMount,
    enabled: options?.enabled,
  });
}

export async function apiPost<TInput, TResponse>(url: string, input: TInput): Promise<TResponse> {
  const res = await fetchApi(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw await toApiError(res);
  }
  return (await res.json().catch(() => ({}))) as TResponse;
}

export async function apiPatch<TInput, TResponse>(url: string, input: TInput): Promise<TResponse> {
  const res = await fetchApi(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw await toApiError(res);
  }
  return (await res.json().catch(() => ({}))) as TResponse;
}

export async function apiDelete(url: string): Promise<void> {
  const res = await fetchApi(url, { method: "DELETE" });
  if (!res.ok) {
    throw await toApiError(res);
  }
}
