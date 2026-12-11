import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { Config } from "../src/shared/config.js";

const config: Config = { port: 3000, corsOrigin: "http://localhost:5173" };

describe("GET /api/health", () => {
  it("returns 200 and status ok", async () => {
    const res = await request(createApp(config)).get("/api/health");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toEqual({ status: "ok" });
  });
});
