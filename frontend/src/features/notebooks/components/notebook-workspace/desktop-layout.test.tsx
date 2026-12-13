import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState, type ReactNode } from "react";
import type { PanelImperativeHandle } from "react-resizable-panels";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DesktopLayout, REVIEW_STUDIO_SIZE } from "./desktop-layout";
import type { UseStudioDialogsReturn } from "../../hooks/use-studio-dialogs";

vi.mock("@/shared/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children }: { children: ReactNode }) => (
    <div data-testid="panel-group">{children}</div>
  ),
  ResizablePanel: ({
    id,
    children,
  }: {
    id: string;
    children: ReactNode;
    onResize?: () => void;
  }) => <div data-testid={`panel-${id}`}>{children}</div>,
  ResizableHandle: () => <div data-testid="resize-handle" />,
}));

vi.mock("@/features/notebook-chat", () => ({
  ChatPanel: () => <div data-testid="chat-panel">Chat</div>,
  ChatPanelHeader: () => <header>Chat Header</header>,
}));

vi.mock("@/features/sources/components/sources-panel", () => ({
  SourcesPanel: ({
    collapsed,
    onToggleCollapse,
  }: {
    collapsed?: boolean;
    onToggleCollapse?: () => void;
  }) => (
    <div data-testid="sources-panel" data-collapsed={String(Boolean(collapsed))}>
      <button type="button" onClick={onToggleCollapse}>
        Toggle Sources
      </button>
    </div>
  ),
}));

vi.mock("@/features/sources/components/source-content-viewer", () => ({
  SourceContentViewer: ({
    sourceId,
    onClose,
  }: {
    sourceId: string;
    onClose: () => void;
  }) => (
    <div data-testid="source-content-viewer">
      <span>Source {sourceId}</span>
      <button type="button" onClick={onClose}>
        Close Source
      </button>
    </div>
  ),
}));

vi.mock("../shared/studio-resources", () => ({
  StudioResources: () => <div data-testid="studio-resources">Resources</div>,
}));

vi.mock("@/features/study-material-tree", () => ({
  StudyMaterialsPanel: () => <div data-testid="study-materials-panel">Materials</div>,
}));

vi.mock("../studio/right-pane", () => ({
  RightPane: ({
    mode,
  }: {
    mode: { kind: "select" } | { kind: "viewer"; materialId: string };
  }) => {
    const [quizAnswerCount, setQuizAnswerCount] = useState(0);
    return (
      <div data-testid="right-pane">
        <span>Material {mode.kind === "viewer" ? mode.materialId : "none"}</span>
        <span data-testid="quiz-progress">Answered: {quizAnswerCount}</span>
        <button type="button" onClick={() => setQuizAnswerCount((n) => n + 1)}>
          Answer Question
        </button>
      </div>
    );
  },
}));

function createMockPanelHandle(initialCollapsed: boolean) {
  let collapsed = initialCollapsed;
  const handle = {
    collapse: vi.fn(() => {
      collapsed = true;
    }),
    expand: vi.fn(() => {
      collapsed = false;
    }),
    resize: vi.fn(() => {
      collapsed = false;
    }),
    isCollapsed: vi.fn(() => collapsed),
    getSize: vi.fn(() => ({ asPercentage: collapsed ? 4 : 20, inPixels: collapsed ? 48 : 300 })),
  };
  return handle as unknown as PanelImperativeHandle & {
    collapse: ReturnType<typeof vi.fn>;
    expand: ReturnType<typeof vi.fn>;
    resize: ReturnType<typeof vi.fn>;
    isCollapsed: ReturnType<typeof vi.fn>;
  };
}

function createDialogs(
  initialMaterialId: string | null = null,
): UseStudioDialogsReturn {
  return {
    dialogOpen: false,
    setDialogOpen: vi.fn(),
    generateKind: "quiz",
    selectedStudyMaterialId: initialMaterialId,
    setSelectedStudyMaterialId: vi.fn(),
    handleGenerate: vi.fn(),
    handleGenerateComplete: vi.fn(),
  };
}

describe("DesktopLayout source opening and review suspension", () => {
  beforeEach(() => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("expands a collapsed Sources panel when opening a source and never renders the reader in the collapsed rail", async () => {
    const sourcesHandle = createMockPanelHandle(true);
    const studioHandle = createMockPanelHandle(false);

    function Harness() {
      const sourcesRef = useRef<PanelImperativeHandle | null>(sourcesHandle);
      const chatRef = useRef<PanelImperativeHandle | null>(null);
      const studioRef = useRef<PanelImperativeHandle | null>(studioHandle);
      const [sourcesCollapsed, setSourcesCollapsed] = useState(true);
      const [studioCollapsed, setStudioCollapsed] = useState(false);
      const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
      const [dialogs] = useState(() => createDialogs(null));

      return (
        <>
          <button type="button" onClick={() => setSelectedSourceId("source-42")}>
            Open Citation
          </button>
          <DesktopLayout
            notebookId="nb-1"
            sourcesRef={sourcesRef}
            chatRef={chatRef}
            studioRef={studioRef}
            sourcesCollapsed={sourcesCollapsed}
            studioCollapsed={studioCollapsed}
            onSyncSources={() => setSourcesCollapsed(sourcesHandle.isCollapsed())}
            onSyncStudio={() => setStudioCollapsed(studioHandle.isCollapsed())}
            dialogs={dialogs}
            selectedSourceId={selectedSourceId}
            onSelectSource={setSelectedSourceId}
          />
        </>
      );
    }

    render(<Harness />);

    expect((await screen.findByTestId("sources-panel")).getAttribute("data-collapsed")).toBe("true");
    expect(screen.queryByTestId("source-content-viewer")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByText("Open Citation"));
    });

    expect(sourcesHandle.expand).toHaveBeenCalledTimes(1);
    expect((await screen.findByTestId("source-content-viewer")).textContent).toContain(
      "Source source-42",
    );

    // Closing the source reader leaves Sources expanded
    await act(async () => {
      fireEvent.click(screen.getByText("Close Source"));
    });
    expect(sourcesHandle.collapse).not.toHaveBeenCalled();
    expect((await screen.findByTestId("sources-panel")).getAttribute("data-collapsed")).toBe(
      "false",
    );
  });

  it("suspends Study Material review via Activity without losing quiz progress when opening a source", async () => {
    const sourcesHandle = createMockPanelHandle(true);
    const studioHandle = createMockPanelHandle(false);
    const setSelectedStudyMaterialId = vi.fn();

    function Harness() {
      const sourcesRef = useRef<PanelImperativeHandle | null>(sourcesHandle);
      const chatRef = useRef<PanelImperativeHandle | null>(null);
      const studioRef = useRef<PanelImperativeHandle | null>(studioHandle);
      const [sourcesCollapsed, setSourcesCollapsed] = useState(true);
      const [studioCollapsed, setStudioCollapsed] = useState(false);
      const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
      const [dialogs] = useState<UseStudioDialogsReturn>(() => ({
        ...createDialogs("quiz-1"),
        setSelectedStudyMaterialId,
      }));

      return (
        <>
          <button type="button" onClick={() => setSelectedSourceId("source-99")}>
            Open Citation
          </button>
          <DesktopLayout
            notebookId="nb-1"
            sourcesRef={sourcesRef}
            chatRef={chatRef}
            studioRef={studioRef}
            sourcesCollapsed={sourcesCollapsed}
            studioCollapsed={studioCollapsed}
            onSyncSources={() => setSourcesCollapsed(sourcesHandle.isCollapsed())}
            onSyncStudio={() => setStudioCollapsed(studioHandle.isCollapsed())}
            dialogs={dialogs}
            selectedSourceId={selectedSourceId}
            onSelectSource={setSelectedSourceId}
          />
        </>
      );
    }

    render(<Harness />);

    // Build up quiz progress inside RightPane
    const answerButton = await screen.findByText("Answer Question");
    fireEvent.click(answerButton);
    fireEvent.click(answerButton);
    expect(screen.getByTestId("quiz-progress").textContent).toBe("Answered: 2");

    // Open a cited source while reviewing the quiz
    await act(async () => {
      fireEvent.click(screen.getByText("Open Citation"));
    });

    expect(setSelectedStudyMaterialId).not.toHaveBeenCalled();
    expect(studioHandle.collapse).toHaveBeenCalledTimes(1);
    expect(sourcesHandle.expand).toHaveBeenCalledTimes(1);
    expect((await screen.findByTestId("source-content-viewer")).textContent).toContain(
      "Source source-99",
    );

    // Resume Studio review from the collapsed Studio header button
    const expandStudioButton = screen.getByRole("button", { name: "Expand studio" });
    await act(async () => {
      fireEvent.click(expandStudioButton);
    });

    expect(sourcesHandle.collapse).toHaveBeenCalledTimes(1);
    expect(studioHandle.resize).toHaveBeenCalledWith(REVIEW_STUDIO_SIZE);
    expect(screen.getByTestId("quiz-progress").textContent).toBe("Answered: 2");
  });
});
