import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { useModelPersistence } from "../hooks/use-model-persistence";
import { NotebookModelProvider } from "./notebook-model-context";
import {
  DEFAULT_MODEL_ID,
  getPersistedModel,
  resetSessionModels,
  resolveModelId,
  useNotebookModel,
} from "./notebook-model-state";

describe("NotebookModelContext & useNotebookModel", () => {
  beforeEach(() => {
    localStorage.clear();
    resetSessionModels();
  });

  it("provides NVIDIA Nemotron 3.5 Super VL as the default model", () => {
    expect(DEFAULT_MODEL_ID).toBe("nvidia/nemotron-3.5-super-vl");

    const wrapper = ({ children }: { children: ReactNode }) => (
      <NotebookModelProvider notebookId="nb-1">{children}</NotebookModelProvider>
    );

    const { result } = renderHook(() => useNotebookModel(), { wrapper });
    expect(result.current.selectedModel).toBe("nvidia/nemotron-3.5-super-vl");
  });

  it("ignores stale localStorage overrides on fresh load", () => {
    localStorage.setItem("memsystems-selected-model-nb-1", "google/gemini-2.5-flash");
    localStorage.setItem("memsystems:selected-model", "openai/gpt-5.6-sol");

    const wrapper = ({ children }: { children: ReactNode }) => (
      <NotebookModelProvider notebookId="nb-1">{children}</NotebookModelProvider>
    );

    const { result } = renderHook(() => useNotebookModel(), { wrapper });
    expect(result.current.selectedModel).toBe(DEFAULT_MODEL_ID);
  });

  it("synchronizes model updates across multiple consumers under the same provider in session memory", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NotebookModelProvider notebookId="nb-1">{children}</NotebookModelProvider>
    );

    const { result } = renderHook(
      () => ({
        consumerA: useNotebookModel(),
        consumerB: useModelPersistence("nb-1"),
      }),
      { wrapper },
    );

    expect(result.current.consumerA.selectedModel).toBe(DEFAULT_MODEL_ID);
    expect(result.current.consumerB.selectedModel).toBe(DEFAULT_MODEL_ID);

    act(() => {
      result.current.consumerA.setSelectedModel("anthropic/claude-3-7-sonnet");
    });

    expect(result.current.consumerA.selectedModel).toBe("anthropic/claude-3-7-sonnet");
    expect(result.current.consumerB.selectedModel).toBe("anthropic/claude-3-7-sonnet");
    expect(result.current.consumerB.model).toBe("anthropic/claude-3-7-sonnet");

    // In-session selection is kept per notebook without writing to localStorage
    expect(getPersistedModel("nb-1")).toBe("anthropic/claude-3-7-sonnet");
    expect(getPersistedModel("nb-2")).toBe(DEFAULT_MODEL_ID);
    expect(localStorage.getItem("memsystems-selected-model-nb-1")).toBeNull();
    expect(localStorage.getItem("memsystems:selected-model")).toBeNull();
  });

  it("falls back to standalone session state when used outside NotebookModelProvider", () => {
    const { result } = renderHook(() => useModelPersistence("nb-2"));
    expect(result.current.selectedModel).toBe(DEFAULT_MODEL_ID);

    act(() => {
      result.current.setModel("deepseek/deepseek-chat");
    });

    expect(result.current.selectedModel).toBe("deepseek/deepseek-chat");
    expect(getPersistedModel("nb-2")).toBe("deepseek/deepseek-chat");
    expect(localStorage.getItem("memsystems-selected-model-nb-2")).toBeNull();
  });

  it("resolves legacy pre-gateway model ID aliases", () => {
    expect(resolveModelId("kimi/kimi-k3")).toBe("moonshotai/kimi-k3");
    expect(resolveModelId("kimi/kimi-k2.6")).toBe("moonshotai/kimi-k2.6");
    expect(resolveModelId("deepseek/deepseek-v3")).toBe("deepseek/deepseek-v3.2");
    expect(resolveModelId("nvidia/nemotron-3.5-super-vl")).toBe("nvidia/nemotron-3.5-super-vl");

    const wrapper = ({ children }: { children: ReactNode }) => (
      <NotebookModelProvider notebookId="nb-1" initialModel="kimi/kimi-k3">
        {children}
      </NotebookModelProvider>
    );

    const { result } = renderHook(() => useNotebookModel(), { wrapper });
    expect(result.current.selectedModel).toBe("moonshotai/kimi-k3");
  });
});
