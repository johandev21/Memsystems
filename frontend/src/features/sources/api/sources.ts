import { fetchApi, apiDelete, createQueryOptions, toApiError } from "@/shared/api";
import i18n from "@/shared/i18n";
import type { SourceKind, Source, SourceWithContent } from "../types/source.types";

export type { SourceKind, Source, SourceWithContent };

export interface SourcePage {
  items: Source[];
  nextCursor: string | null;
}

export interface SourceSummary {
  count: number;
}

export async function fetchSourcesPage(
  notebookId: string,
  { cursor, query, signal }: { cursor?: string | null; query?: string; signal?: AbortSignal } = {},
): Promise<SourcePage> {
  const params = new URLSearchParams({ limit: "50" });
  if (cursor) params.set("cursor", cursor);
  if (query?.trim()) params.set("q", query.trim());
  const response = await fetchApi(`/api/notebooks/${notebookId}/sources?${params}`, { signal });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? i18n.t("api.addSourceFailed", { ns: "sources", status: response.status }));
  }
  return response.json() as Promise<SourcePage>;
}

export const sourceSummaryQueryOptions = (notebookId: string) =>
  createQueryOptions<SourceSummary>(
    ["sources", notebookId, "summary"],
    `/api/notebooks/${notebookId}/sources/summary`,
    { enabled: Boolean(notebookId) },
  );

export const sourcePageQueryKey = (notebookId: string, query = "") =>
  ["sources", notebookId, "pages", query.trim()] as const;

export const sourceQueryOptions = (sourceId: string) =>
  createQueryOptions<SourceWithContent>(["source", sourceId], `/api/sources/${sourceId}`);

export const deleteSource = (sourceId: string) => apiDelete(`/api/sources/${sourceId}`);

export const createTextSource = (
  notebookId: string,
  input: { title: string; rawText: string },
  signal?: AbortSignal,
) => postSource(`/api/notebooks/${notebookId}/sources/text`, input, signal);

export const createUrlSource = (
  notebookId: string,
  input: {
    url: string;
    title?: string;
    captionText?: string;
    captionFormat?: string;
    oauthToken?: string;
  },
  signal?: AbortSignal,
) => postSource(`/api/notebooks/${notebookId}/sources/url`, input, signal);

async function postSource<TInput>(
  url: string,
  input: TInput,
  signal?: AbortSignal,
): Promise<Source> {
  const response = await fetchApi(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  if (!response.ok) {
    throw await toApiError(
      response,
      i18n.t("api.addSourceFailed", { ns: "sources", status: response.status }),
    );
  }
  return (await response.json()) as Source;
}

export async function createFileSource(
  notebookId: string,
  file: File,
  title?: string,
  signal?: AbortSignal,
): Promise<Source> {
  const digest = await sha256File(file);
  const targetResponse = await fetchApi(`/api/notebooks/${notebookId}/source-uploads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type || "application/octet-stream",
      size: file.size,
      sha256: digest,
    }),
    signal,
  });
  if (!targetResponse.ok) {
    throw await toApiError(
      targetResponse,
      i18n.t("api.prepareUploadFailed", { ns: "sources", status: targetResponse.status }),
    );
  }
  const targetData = (await targetResponse.json().catch(() => ({}))) as {
    uploadId?: string;
    uploadUrl?: string;
    headers?: Record<string, string>;
  };
  if (!targetData.uploadId || !targetData.uploadUrl) {
    throw new Error(
      i18n.t("api.prepareUploadFailed", { ns: "sources", status: targetResponse.status }),
    );
  }

  const uploadResponse = await fetchApi(targetData.uploadUrl, {
    method: "PUT",
    headers: targetData.headers,
    body: file,
    credentials: targetData.uploadUrl.startsWith("/") ? "include" : "omit",
    signal,
  });
  if (!uploadResponse.ok) {
    throw await toApiError(
      uploadResponse,
      i18n.t("api.uploadFileFailed", { ns: "sources", status: uploadResponse.status }),
    );
  }

  const finalizeResponse = await fetchApi(
    `/api/notebooks/${notebookId}/source-uploads/${encodeURIComponent(targetData.uploadId)}/finalize`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
      signal,
    },
  );
  if (!finalizeResponse.ok) {
    throw await toApiError(
      finalizeResponse,
      i18n.t("api.finalizeUploadFailed", { ns: "sources", status: finalizeResponse.status }),
    );
  }
  return (await finalizeResponse.json()) as Source;
}

async function sha256File(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function retrySource(sourceId: string): Promise<unknown> {
  const response = await fetchApi(`/api/sources/${sourceId}/retry`, { method: "POST" });
  if (response.status === 404) {
    const legacyResponse = await fetchApi(`/api/sources/${sourceId}/reindex`, { method: "POST" });
    const legacyData = await legacyResponse.json().catch(() => ({}));
    if (!legacyResponse.ok) {
      throw new Error(
        legacyData.error ??
          i18n.t("api.retrySourceFailed", { ns: "sources", status: legacyResponse.status }),
      );
    }
    return legacyData;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.error ?? i18n.t("api.retrySourceFailed", { ns: "sources", status: response.status }),
    );
  }
  return data;
}

export async function cancelSource(sourceId: string): Promise<void> {
  const response = await fetchApi(`/api/sources/${sourceId}/cancel`, { method: "POST" });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      data.error ?? i18n.t("api.cancelSourceFailed", { ns: "sources", status: response.status }),
    );
  }
}

export const reindexAllSources = (notebookId: string) =>
  fetchApi(`/api/notebooks/${notebookId}/sources/reindex-all`, { method: "POST" });

export const reindexSource = (sourceId: string) =>
  fetchApi(`/api/sources/${sourceId}/reindex`, { method: "POST" });

export async function moveSource(sourceId: string, folderId: string | null): Promise<Source> {
  const response = await fetchApi(`/api/sources/${sourceId}/move`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folderId }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.error ?? i18n.t("errors.moveFailed", { ns: "tree" }),
    );
  }
  return data as Source;
}

export async function updateSource(sourceId: string, input: { title?: string }): Promise<Source> {
  const response = await fetchApi(`/api/sources/${sourceId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.error ?? i18n.t("errors.renameFailed", { ns: "tree" }),
    );
  }
  return data as Source;
}

export async function submitSourceTranscript(
  sourceId: string,
  transcript: string,
): Promise<unknown> {
  const response = await fetchApi(`/api/sources/${sourceId}/transcript`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ transcriptText: transcript }),
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as {
      message?: string;
      error?: string;
    };
    throw new Error(
      errorData.message ??
        errorData.error ??
        i18n.t("transcriptDialog.saveFailed", { ns: "sources" }),
    );
  }

  return response.json().catch(() => ({}));
}

