import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { fetchApi } from "@/shared/api";

export interface GatewayKeyStatus {
  hasKey: boolean;
  checkedAt: string | null;
}

export interface ConnectionStatus {
  ok: boolean;
  detail?: string;
  degraded: boolean;
  degradedDetail?: string;
  models: Array<{ id: string; displayName: string }>;
  checkedAt: string | null;
  gateway: GatewayKeyStatus;
}

export function isConnectionUsable(
  status: Pick<ConnectionStatus, "ok" | "degraded"> | null | undefined,
): boolean {
  if (!status) return true;
  return status.ok || status.degraded === true;
}

async function fetchConnection(detail: string): Promise<ConnectionStatus> {
  const res = await fetchApi("/api/ai/connection");
  if (!res.ok) {
    return {
      ok: false,
      detail,
      degraded: false,
      models: [],
      checkedAt: null,
      gateway: { hasKey: false, checkedAt: null },
    };
  }
  return res.json();
}

export function useConnectionStatus(options?: { enabled?: boolean }) {
  const { t } = useTranslation("ai");

  return useQuery({
    queryKey: ["connection-status"],
    queryFn: () => fetchConnection(t("errors.generic.message")),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
