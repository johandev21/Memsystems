import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sourcesApi from "../api/sources";
import { useUploadStore } from "./use-upload-store";
import { useSourceFileUpload } from "./use-source-file-upload";

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeSource(id: string, title: string): sourcesApi.Source {
  return {
    id,
    notebookId: "nb-1",
    kind: "file",
    title,
    url: null,
    contentType: "application/pdf",
    fileSize: 128,
    folderId: null,
    createdAt: "2026-12-07T00:00:00.000Z",
  };
}

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children);
  };
}

describe("useSourceFileUpload", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    useUploadStore.setState({ pendingUploads: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useUploadStore.setState({ pendingUploads: [] });
  });

  it("uploads a single file and preserves per-modality success toast and invalidations", async () => {
    const createSpy = vi
      .spyOn(sourcesApi, "createFileSource")
      .mockResolvedValueOnce(makeSource("src-1", "photo.png"));
    const toastSuccessSpy = vi.spyOn(toast, "success");
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useSourceFileUpload("nb-1"), {
      wrapper: createWrapper(queryClient),
    });

    const imageFile = new File(["img"], "photo.png", { type: "image/png" });
    act(() => {
      result.current.uploadFiles([imageFile]);
    });

    await waitFor(() => {
      expect(toastSuccessSpy).toHaveBeenCalledWith("Image source added");
    });

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(useUploadStore.getState().pendingUploads).toHaveLength(0);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["sources", "nb-1"] });
  });

  it("queues all pending uploads immediately and bounds concurrency to 3", async () => {
    const deferreds = Array.from({ length: 5 }, () => createDeferred<sourcesApi.Source>());
    let inFlight = 0;
    let maxInFlight = 0;
    let callIndex = 0;

    vi.spyOn(sourcesApi, "createFileSource").mockImplementation(() => {
      const idx = callIndex;
      callIndex += 1;
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      return deferreds[idx].promise.finally(() => {
        inFlight -= 1;
      });
    });
    const toastSuccessSpy = vi.spyOn(toast, "success");

    const { result } = renderHook(() => useSourceFileUpload("nb-1"), {
      wrapper: createWrapper(queryClient),
    });

    const files = Array.from(
      { length: 5 },
      (_, i) => new File([`content-${i}`], `doc-${i + 1}.pdf`, { type: "application/pdf" }),
    );

    act(() => {
      result.current.uploadFiles(files);
    });

    // All 5 files are registered immediately in the upload store
    expect(useUploadStore.getState().pendingUploads).toHaveLength(5);
    // Only 3 are in flight at once
    expect(callIndex).toBe(3);
    expect(inFlight).toBe(3);
    expect(maxInFlight).toBe(3);

    // Resolve first 2 uploads -> next 2 should start
    await act(async () => {
      deferreds[0].resolve(makeSource("s-1", "doc-1.pdf"));
      deferreds[1].resolve(makeSource("s-2", "doc-2.pdf"));
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(callIndex).toBe(5);
    });
    expect(maxInFlight).toBe(3);

    // Resolve remaining 3
    await act(async () => {
      deferreds[2].resolve(makeSource("s-3", "doc-3.pdf"));
      deferreds[3].resolve(makeSource("s-4", "doc-4.pdf"));
      deferreds[4].resolve(makeSource("s-5", "doc-5.pdf"));
    });

    await waitFor(() => {
      expect(toastSuccessSpy).toHaveBeenCalledWith("5 sources added");
    });
    expect(useUploadStore.getState().pendingUploads).toHaveLength(0);
  });

  it("skips unsupported files with an error toast and still uploads supported files", async () => {
    const createSpy = vi
      .spyOn(sourcesApi, "createFileSource")
      .mockResolvedValue(makeSource("src-ok", "notes.pdf"));
    const toastErrorSpy = vi.spyOn(toast, "error");
    const toastSuccessSpy = vi.spyOn(toast, "success");

    const { result } = renderHook(() => useSourceFileUpload("nb-1"), {
      wrapper: createWrapper(queryClient),
    });

    const validA = new File(["a"], "a.pdf", { type: "application/pdf" });
    const validB = new File(["b"], "b.txt", { type: "text/plain" });
    const invalid1 = new File(["x"], "archive.zip", { type: "application/zip" });
    const invalid2 = new File(["y"], "app.exe", { type: "application/octet-stream" });

    act(() => {
      result.current.uploadFiles([validA, invalid1, validB, invalid2]);
    });

    expect(toastErrorSpy).toHaveBeenCalledWith("2 unsupported files were skipped.");

    await waitFor(() => {
      expect(toastSuccessSpy).toHaveBeenCalledWith("2 sources added");
    });
    expect(createSpy).toHaveBeenCalledTimes(2);
    expect(createSpy.mock.calls[0][1].name).toBe("a.pdf");
    expect(createSpy.mock.calls[1][1].name).toBe("b.txt");
  });

  it("shows single-file unsupported toast when exactly one unsupported file is dropped", () => {
    const createSpy = vi.spyOn(sourcesApi, "createFileSource");
    const toastErrorSpy = vi.spyOn(toast, "error");

    const { result } = renderHook(() => useSourceFileUpload("nb-1"), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.uploadFiles([new File(["x"], "archive.zip", { type: "application/zip" })]);
    });

    expect(toastErrorSpy).toHaveBeenCalledWith(
      "Unsupported file type. Use PDF, DOCX, TXT, Markdown, Images, Audio, Video, PPTX, EPUB, TeX, or BibTeX files.",
    );
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("shows partial and all-failed batch summary toasts appropriately", async () => {
    const toastWarningSpy = vi.spyOn(toast, "warning");
    const toastErrorSpy = vi.spyOn(toast, "error");

    // Partial success: 1 succeeds, 1 fails
    vi.spyOn(sourcesApi, "createFileSource")
      .mockResolvedValueOnce(makeSource("s-ok", "ok.pdf"))
      .mockRejectedValueOnce(new Error("Network failure"));

    const { result } = renderHook(() => useSourceFileUpload("nb-1"), {
      wrapper: createWrapper(queryClient),
    });

    act(() => {
      result.current.uploadFiles([
        new File(["a"], "ok.pdf", { type: "application/pdf" }),
        new File(["b"], "bad.pdf", { type: "application/pdf" }),
      ]);
    });

    await waitFor(() => {
      expect(toastWarningSpy).toHaveBeenCalledWith("1 added, 1 failed");
    });
    // Failed upload stays visible in pending uploads with failed status
    expect(useUploadStore.getState().pendingUploads).toHaveLength(1);
    expect(useUploadStore.getState().pendingUploads[0].status).toBe("failed");

    // Reset and test all-failed batch
    useUploadStore.setState({ pendingUploads: [] });
    vi.spyOn(sourcesApi, "createFileSource")
      .mockRejectedValueOnce(new Error("Boom 1"))
      .mockRejectedValueOnce(new Error("Boom 2"));

    act(() => {
      result.current.uploadFiles([
        new File(["c"], "c.pdf", { type: "application/pdf" }),
        new File(["d"], "d.pdf", { type: "application/pdf" }),
      ]);
    });

    await waitFor(() => {
      expect(toastErrorSpy).toHaveBeenCalledWith("Failed to upload 2 files");
    });
  });

  it("supports cancelling a queued upload before it starts", async () => {
    const deferreds = Array.from({ length: 3 }, () => createDeferred<sourcesApi.Source>());
    const uploadedNames: string[] = [];

    vi.spyOn(sourcesApi, "createFileSource").mockImplementation((_nb, file) => {
      uploadedNames.push(file.name);
      return deferreds[uploadedNames.length - 1]?.promise ?? Promise.resolve(makeSource("x", file.name));
    });
    const toastSuccessSpy = vi.spyOn(toast, "success");

    const { result } = renderHook(() => useSourceFileUpload("nb-1"), {
      wrapper: createWrapper(queryClient),
    });

    const files = [
      new File(["1"], "f1.pdf", { type: "application/pdf" }),
      new File(["2"], "f2.pdf", { type: "application/pdf" }),
      new File(["3"], "f3.pdf", { type: "application/pdf" }),
      new File(["4"], "f4.pdf", { type: "application/pdf" }),
    ];

    act(() => {
      result.current.uploadFiles(files);
    });

    // Cancel f4 while it is still queued
    const f4Pending = useUploadStore.getState().pendingUploads.find((u) => u.title === "f4.pdf");
    expect(f4Pending).toBeDefined();
    act(() => {
      useUploadStore.getState().cancelPendingUpload(f4Pending!.id);
    });

    await act(async () => {
      deferreds[0].resolve(makeSource("s-1", "f1.pdf"));
      deferreds[1].resolve(makeSource("s-2", "f2.pdf"));
      deferreds[2].resolve(makeSource("s-3", "f3.pdf"));
    });

    await waitFor(() => {
      expect(toastSuccessSpy).toHaveBeenCalledWith("3 sources added");
    });
    expect(uploadedNames).toEqual(["f1.pdf", "f2.pdf", "f3.pdf"]);
  });
});
