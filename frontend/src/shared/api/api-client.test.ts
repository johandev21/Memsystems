import { afterEach, describe, expect, it, vi } from "vitest";
import { apiPost, fetchApi } from "./api-client";
import { ApiError } from "./api-error";

describe("api-client and ApiError parsing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends requests with credentials include", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchApi("/api/notebooks");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/notebooks");
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("include");
  });

  it("throws ApiError with status, code, and details from JSON error payloads", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            statusCode: 400,
            code: "INVALID_REQUEST",
            message: "Invalid notebook payload.",
            details: { field: "title" },
          },
          { status: 400 },
        ),
      ),
    );

    let caught: unknown;
    try {
      await apiPost("/api/notebooks", { title: "" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    const apiErr = caught as ApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.code).toBe("INVALID_REQUEST");
    expect(apiErr.message).toBe("Invalid notebook payload.");
    expect(apiErr.details).toEqual({ field: "title" });
  });
});
