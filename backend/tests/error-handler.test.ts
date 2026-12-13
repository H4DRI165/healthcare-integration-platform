import express from "express";
import type { Express } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import type { LogsService } from "../src/modules/logs/logs-service.js";
import {
  createErrorHandler,
  notFoundHandler,
} from "../src/shared/error-middleware.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/shared/errors.js";
import { testConfig as config } from "./helpers/test-config.js";
import type { Db } from "../src/shared/database.js";
import {
  createTestLogsService,
  createTestServices,
} from "./helpers/test-services.js";

const okDb: Db = { query: () => Promise.resolve({}) };

// Small app with one route per error type, so the middleware is tested alone.
function buildTestApp(logs: LogsService): Express {
  const app = express();
  app.get("/validation", () => {
    throw new ValidationError("mrn is required", [{ field: "mrn" }]);
  });
  app.get("/not-found", () => {
    throw new NotFoundError("Patient 7 not found");
  });
  app.get("/conflict", async () => {
    await Promise.resolve();
    throw new ConflictError("MRN already exists");
  });
  app.get("/boom", () => {
    throw new Error("password=hunter2");
  });
  app.use(notFoundHandler);
  app.use(createErrorHandler(logs));
  return app;
}

describe("error middleware", () => {
  it("maps ValidationError to 400 with details", async () => {
    const res = await request(buildTestApp(createTestLogsService())).get(
      "/validation",
    );
    const body: unknown = res.body;
    expect(res.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "mrn is required",
        details: [{ field: "mrn" }],
      },
    });
  });

  it("maps NotFoundError to 404", async () => {
    const res = await request(buildTestApp(createTestLogsService())).get(
      "/not-found",
    );
    const body: unknown = res.body;
    expect(res.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Patient 7 not found",
        details: [],
      },
    });
  });

  it("maps ConflictError thrown in an async handler to 409", async () => {
    const res = await request(buildTestApp(createTestLogsService())).get(
      "/conflict",
    );
    const body: unknown = res.body;
    expect(res.status).toBe(409);
    expect(body).toEqual({
      error: {
        code: "CONFLICT",
        message: "MRN already exists",
        details: [],
      },
    });
  });

  it("returns a safe 500 and hides the internal message", async () => {
    const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(buildTestApp(createTestLogsService())).get(
      "/boom",
    );
    const body: unknown = res.body;
    expect(res.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error",
        details: [],
      },
    });
    expect(JSON.stringify(body)).not.toContain("hunter2");
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });

  it("writes an unexpected error to the integration log", async () => {
    const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const logs = createTestLogsService();
    await request(buildTestApp(logs)).get("/boom");
    const entries = await logs.list({ limit: 10 });
    expect(entries).toMatchObject([
      {
        source: "API",
        action: "UNEXPECTED_ERROR",
        status: "ERROR",
        patientId: null,
        message: "Unexpected error on GET /boom",
      },
    ]);
    expect(JSON.stringify(entries)).not.toContain("hunter2");
    logSpy.mockRestore();
  });

  it("awaits the integration log write before sending the response", async () => {
    const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let recorded = false;
    const delayedLogs: LogsService = {
      record: async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        recorded = true;
      },
      list: () => Promise.resolve([]),
    };
    const res = await request(buildTestApp(delayedLogs)).get("/boom");
    expect(res.status).toBe(500);
    expect(recorded).toBe(true);
    logSpy.mockRestore();
  });

  it("does not write known errors to the integration log", async () => {
    const logs = createTestLogsService();
    const app = buildTestApp(logs);
    await request(app).get("/validation");
    await request(app).get("/not-found");
    await request(app).get("/conflict");
    const entries = await logs.list({ limit: 10 });
    expect(entries).toEqual([]);
  });
});

describe("error handling in the real app", () => {
  it("returns the standard 404 body for an unknown route", async () => {
    const res = await request(
      createApp(config, okDb, createTestServices()),
    ).get("/api/nope");
    const body: unknown = res.body;
    expect(res.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route not found: GET /api/nope",
        details: [],
      },
    });
  });

  it("returns 400 for a malformed JSON body", async () => {
    const res = await request(createApp(config, okDb, createTestServices()))
      .post("/api/anything")
      .set("Content-Type", "application/json")
      .send("{bad");
    const body: unknown = res.body;
    expect(res.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request body is not valid JSON",
        details: [],
      },
    });
  });
});
