import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EditableNotebookTitle } from "./editable-notebook-title";

vi.mock("../api/notebooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/notebooks")>();
  return {
    ...actual,
    updateNotebook: vi.fn(),
  };
});

describe("EditableNotebookTitle", () => {
  it("enforces a 50-character maxLength on the title input", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(["notebooks", "nb-1"], {
      id: "nb-1",
      title: "My Notebook",
    });

    render(
      <QueryClientProvider client={queryClient}>
        <EditableNotebookTitle id="nb-1" />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole("button", { name: "My Notebook" }));

    const input = screen.getByRole("textbox");
    expect(input.getAttribute("maxlength")).toBe("50");
  });
});
