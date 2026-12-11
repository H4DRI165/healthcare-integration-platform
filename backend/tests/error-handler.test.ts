import express from "express";
import type { Express } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import {
  errorHandler,
  notFoundHandler,
} from "../src/shared/error-middleware.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../src/shared/errors.js";
import type { Config } from "../src/shared/config.js";
import type { Db } from "../src/shared/database.js";
import { createTestPatientsService } from "./helpers/fake-patients-repository.js";

const config: Config = {
  port: 3000,
  corsOrigin: "http://localhost:5173",
  databaseUrl: "postgresql://unused",
};
const okDb: Db = { query: () => Promise.resolve({}) };

// Small app with one route per error type, so the middleware is tested alone.
function buildTestApp(): Express {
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
  app.use(errorHandler);
  return app;
}

describe("error middleware", () => {
  it("maps ValidationError to 400 with details", async () => {
    const res = await request(buildTestApp()).get("/validation");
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
    const res = await request(buildTestApp()).get("/not-found");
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
    const res = await request(buildTestApp()).get("/conflict");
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
    const res = await request(buildTestApp()).get("/boom");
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
});

describe("error handling in the real app", () => {
  it("returns the standard 404 body for an unknown route", async () => {
    const res = await request(
      createApp(config, okDb, createTestPatientsService()),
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
    const res = await request(
      createApp(config, okDb, createTestPatientsService()),
    )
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
