import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { testConfig as config } from "./helpers/test-config.js";
import type { Db } from "../src/shared/database.js";
import { createTestServices } from "./helpers/test-services.js";

const okDb: Db = { query: () => Promise.resolve({}) };
const failingDb: Db = {
  query: () => Promise.reject(new Error("connection refused")),
};

describe("GET /api/health", () => {
  it("returns 200 when the database answers", async () => {
    const res = await request(
      createApp(config, okDb, createTestServices()),
    ).get("/api/health");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toEqual({ status: "ok", database: "ok" });
  });

  it("returns 500 without internal details when the database fails", async () => {
    const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(
      createApp(config, failingDb, createTestServices()),
    ).get("/api/health");
    const body: unknown = res.body;
    expect(res.status).toBe(500);
    expect(body).toEqual({ status: "error", database: "unreachable" });
    expect(JSON.stringify(body)).not.toContain("connection refused");
    logSpy.mockRestore();
  });
});
