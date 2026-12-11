import type { Express } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { Config } from "../src/shared/config.js";
import type { Db } from "../src/shared/database.js";
import { createTestServices } from "./helpers/test-services.js";

const config: Config = {
  port: 3000,
  corsOrigin: "http://localhost:5173",
  databaseUrl: "postgresql://unused",
  dcmtkPath: null,
  uploadMaxMb: 50,
  storageDir: "storage",
  tmpDir: "tmp",
};
const okDb: Db = { query: () => Promise.resolve({}) };

const valid = {
  mrn: "MRN0001",
  familyName: "Tan",
  givenName: "Mei",
  birthDate: "1990-05-17",
  gender: "female",
};

// Fresh app and empty in-memory store for every test.
function buildApp(): Express {
  return createApp(config, okDb, createTestServices());
}

describe("POST /api/patients", () => {
  it("creates a patient and returns 201", async () => {
    const res = await request(buildApp()).post("/api/patients").send(valid);
    const body: unknown = res.body;
    expect(res.status).toBe(201);
    expect(body).toMatchObject({ id: 1, ...valid });
  });

  it("returns 400 with details for invalid input", async () => {
    const res = await request(buildApp())
      .post("/api/patients")
      .send({ ...valid, gender: "x" });
    const body: unknown = res.body;
    expect(res.status).toBe(400);
    expect(body).toMatchObject({
      error: { code: "VALIDATION_ERROR", details: [{ field: "gender" }] },
    });
  });

  it("returns 400 when the body is missing", async () => {
    const res = await request(buildApp()).post("/api/patients");
    expect(res.status).toBe(400);
  });

  it("returns 409 for a duplicate MRN", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).post("/api/patients").send(valid);
    const body: unknown = res.body;
    expect(res.status).toBe(409);
    expect(body).toMatchObject({ error: { code: "CONFLICT" } });
  });
});

describe("GET /api/patients", () => {
  it("lists patients", async () => {
    const app = buildApp();
    const empty = await request(app).get("/api/patients");
    const emptyBody: unknown = empty.body;
    expect(empty.status).toBe(200);
    expect(emptyBody).toEqual([]);

    await request(app).post("/api/patients").send(valid);
    const res = await request(app).get("/api/patients");
    const body: unknown = res.body;
    expect(body).toHaveLength(1);
  });
});

describe("GET /api/patients/:id", () => {
  it("returns one patient", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).get("/api/patients/1");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toMatchObject(valid);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(buildApp()).get("/api/patients/999");
    const body: unknown = res.body;
    expect(res.status).toBe(404);
    expect(body).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("returns 400 for an id that is not a positive integer", async () => {
    for (const id of ["abc", "0", "-1", "1.5", "99999999999"]) {
      const res = await request(buildApp()).get(`/api/patients/${id}`);
      expect(res.status).toBe(400);
    }
  });
});

describe("PUT /api/patients/:id", () => {
  it("updates a patient", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app)
      .put("/api/patients/1")
      .send({ ...valid, familyName: "Lim" });
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ id: 1, familyName: "Lim" });
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(buildApp()).put("/api/patients/999").send(valid);
    expect(res.status).toBe(404);
  });

  it("returns 400 for invalid input", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app)
      .put("/api/patients/1")
      .send({ ...valid, birthDate: "2026-02-30" });
    expect(res.status).toBe(400);
  });

  it("returns 409 when the MRN belongs to another patient", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    await request(app)
      .post("/api/patients")
      .send({ ...valid, mrn: "MRN0002" });
    const res = await request(app)
      .put("/api/patients/2")
      .send({ ...valid, mrn: "MRN0001" });
    expect(res.status).toBe(409);
  });
});

describe("DELETE /api/patients/:id", () => {
  it("deletes a patient and returns 204", async () => {
    const app = buildApp();
    await request(app).post("/api/patients").send(valid);
    const res = await request(app).delete("/api/patients/1");
    expect(res.status).toBe(204);
    const after = await request(app).get("/api/patients/1");
    expect(after.status).toBe(404);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(buildApp()).delete("/api/patients/999");
    expect(res.status).toBe(404);
  });
});
