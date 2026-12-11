import { describe, expect, it, vi } from "vitest";
import { createLogsService } from "../src/modules/logs/logs-service.js";
import type { LogsRepository } from "../src/modules/logs/logs-repository.js";

describe("LogsService.record", () => {
  it("does not reject when the repository fails", async () => {
    const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing: LogsRepository = {
      insert: () => Promise.reject(new Error("db down")),
      list: () => Promise.resolve([]),
    };
    const service = createLogsService(failing);

    await expect(
      service.record({
        source: "API",
        action: "TEST",
        status: "ERROR",
        patientId: null,
        message: null,
        rawPayload: null,
      }),
    ).resolves.toBeUndefined();
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });
});
