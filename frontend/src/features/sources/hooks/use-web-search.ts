import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { resolveDynamicMessage } from "@/shared/api/api-error";
import {
  dismissWebSearchJob,
  dismissWebSearchCandidates,
  importWebSources,
  startWebSearchJob,
  webSearchJobQueryOptions,
  type WebSearchCandidate,
  type WebSearchImportResultItem,
} from "../api/web-search";

export type WebSearchPhase = "idle" | "searching" | "done" | "failed";

export interface WebSearchState {
  query: string;
  phase: WebSearchPhase;
  summary: string | null;
  candidates: WebSearchCandidate[];
  selectedUrls: Set<string>;
  importing: boolean;
  clearing: boolean;
  importResults: Map<string, WebSearchImportResultItem>;
  searchError: string | null;
  clearError: string | null;
}

export function useWebSearch(notebookId: string) {
  const { t } = useTranslation("sources");
  const queryClient = useQueryClient();
  const jobQuery = useQuery(webSearchJobQueryOptions(notebookId));
  const job = jobQuery.data ?? null;

  const [queryDraft, setQueryDraft] = useState("");
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
  const [importResults, setImportResults] = useState<Map<string, WebSearchImportResultItem>>(
    new Map(),
  );
  const [importing, setImporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const initializedSelectionForJob = useRef<string | null>(null);
  const clearInFlight = useRef(false);

  const jobId = job?.id ?? null;
  const jobQueryText = job?.query ?? "";
  const [prevJobId, setPrevJobId] = useState<string | null>(jobId);
  if (jobId !== prevJobId) {
    setPrevJobId(jobId);
    setSelectedUrls(new Set());
    setImportResults(new Map());
    setLocalError(null);
    setClearError(null);
  }

  useEffect(() => {
    if (!jobId) {
      initializedSelectionForJob.current = null;
    }
  }, [jobId]);

  const phase: WebSearchPhase = useMemo(() => {
    if (!job) return "idle";
    if (job.status === "pending" || job.status === "processing") return "searching";
    if (job.status === "failed") return "failed";
    return "done";
  }, [job]);

  const candidates = useMemo(() => job?.candidates ?? [], [job]);

  useEffect(() => {
    if (!jobId || candidates.length === 0 || initializedSelectionForJob.current === jobId) return;
    setSelectedUrls(new Set(candidates.map((candidate) => candidate.url)));
    initializedSelectionForJob.current = jobId;
  }, [candidates, jobId]);

  const searchError =
    job?.status === "failed"
      ? resolveDynamicMessage(job.lastError, t("webSearch.searchFailed"))
      : localError;

  const runSearch = useCallback(async () => {
    const query = queryDraft.trim();
    if (!query) return;
    setLocalError(null);
    try {
      const job = await startWebSearchJob(notebookId, { query });
      queryClient.setQueryData(webSearchJobQueryOptions(notebookId).queryKey, job);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("webSearch.searchFailed"));
    }
  }, [notebookId, queryClient, queryDraft, t]);

  const toggleCandidate = useCallback(
    (url: string) => {
      setSelectedUrls((prev) => {
        const next = new Set(prev);
        if (next.has(url)) next.delete(url);
        else next.add(url);
        return next;
      });
    },
    [],
  );

  const selectAllCandidates = useCallback(() => {
    setSelectedUrls(new Set(candidates.map((candidate) => candidate.url)));
  }, [candidates]);

  const clearSelection = useCallback(() => setSelectedUrls(new Set()), []);

  const runWebImport = useCallback(
    async (
      items: WebSearchCandidate[],
      fallbackErrorMessage: string,
      replacePreviousResults: boolean,
    ) => {
      if (items.length === 0 || importing) return;

      setImporting(true);
      setLocalError(null);
      try {
        const result = await importWebSources(notebookId, {
          candidates: items.map((c) => ({
            url: c.url,
            title: c.title,
            description: c.description,
          })),
          query: jobQueryText,
        });
        setImportResults((prev) => {
          const next = replacePreviousResults
            ? new Map<string, WebSearchImportResultItem>()
            : new Map(prev);
          for (const r of result.results) {
            next.set(r.url, r);
          }
          return next;
        });
        if (replacePreviousResults) {
          setSelectedUrls((previous) => {
            const next = new Set(previous);
            for (const item of result.results) next.delete(item.url);
            return next;
          });
        }
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : fallbackErrorMessage);
      } finally {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["sources", notebookId] }),
          queryClient.invalidateQueries({
            queryKey: webSearchJobQueryOptions(notebookId).queryKey,
          }),
        ]);
        setImporting(false);
      }
    },
    [importing, jobQueryText, notebookId, queryClient],
  );

  const importSelected = useCallback(async () => {
    const selected = candidates.filter((c) => selectedUrls.has(c.url));
    await runWebImport(selected, t("webSearch.importFailed"), true);
  }, [candidates, runWebImport, selectedUrls, t]);

  const retryFailed = useCallback(async () => {
    const failed = candidates.filter((c) => {
      const r = importResults.get(c.url);
      return r?.status === "scrape_failed";
    });
    await runWebImport(failed, t("webSearch.retryFailed"), false);
  }, [candidates, importResults, runWebImport, t]);

  const dismissCandidate = useCallback(async (url: string) => {
    try {
      await dismissWebSearchCandidates(notebookId, [url]);
      setSelectedUrls((previous) => {
        const next = new Set(previous);
        next.delete(url);
        return next;
      });
      await queryClient.invalidateQueries({
        queryKey: webSearchJobQueryOptions(notebookId).queryKey,
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("webSearch.clearFailed"));
    }
  }, [notebookId, queryClient, t]);

  const clearResults = useCallback(async (): Promise<boolean> => {
    if (clearInFlight.current) return false;
    clearInFlight.current = true;
    setClearing(true);
    setClearError(null);
    try {
      await dismissWebSearchJob(notebookId);
      queryClient.setQueryData(webSearchJobQueryOptions(notebookId).queryKey, null);
      setSelectedUrls(new Set());
      setImportResults(new Map());
      setLocalError(null);
      return true;
    } catch {
      setClearError(t("webSearch.clearFailed"));
      return false;
    } finally {
      clearInFlight.current = false;
      setClearing(false);
    }
  }, [notebookId, queryClient, t]);

  const state: WebSearchState = {
    query: queryDraft,
    phase,
    summary: job?.summary ?? null,
    candidates,
    selectedUrls,
    importing,
    clearing,
    importResults,
    searchError,
    clearError,
  };

  return {
    ...state,
    setQuery: setQueryDraft,
    runSearch,
    toggleCandidate,
    selectAllCandidates,
    clearSelection,
    importSelected,
    retryFailed,
    dismissCandidate,
    clearResults,
  };
}
