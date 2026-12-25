import { describe, expect, it } from "vitest";

import { ApiError, pathOf, readResponse } from "./api";

describe("pathOf", () => {
  it("joins text parts and puts objects in the query string", () => {
    expect(pathOf(["schedules"])).toBe("/schedules");
    expect(pathOf(["schedules", "42", "timeline", { from: "2026-01-01T00:00:00Z", to: "" }])).toBe(
      "/schedules/42/timeline?from=2026-01-01T00%3A00%3A00Z",
    );
    expect(pathOf(["incidents", { status: "triggered", mine: true, teamId: undefined }])).toBe("/incidents?status=triggered&mine=true");
  });
});

describe("readResponse", () => {
  const failure = async (body: string, status: number) => {
    try {
      await readResponse(new Response(body, { status }));
    } catch (error) {
      return error as ApiError;
    }
    throw new Error("should have failed");
  };

  it("passes on what the API says is wrong", async () => {
    const error = await failure('{"error":{"kind":"invalid","message":"Some fields need attention.","fields":{"name":"Enter a name."}}}', 422);
    expect(error).toMatchObject({ status: 422, message: "Some fields need attention.", fields: { name: "Enter a name." } });
  });

  it("copes with a proxy's HTML error page", async () => {
    expect(await failure("<html>Bad gateway</html>", 502)).toMatchObject({ status: 502, fields: {} });
    expect(await failure("<html>Welcome</html>", 200)).toBeInstanceOf(ApiError);
  });
});
