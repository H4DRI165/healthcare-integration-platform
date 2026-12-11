import type { Express } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import type { AppServices } from "../src/app.js";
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
  resourceType: "Patient",
  identifier: [{ system: "http://hospital.example.org/mrn", value: "MRN0001" }],
  name: [{ family: "Tan", given: ["Mei"] }],
  gender: "female",
  birthDate: "1990-05-17",
};

function buildApp(services: AppServices = createTestServices()): Express {
  return createApp(config, okDb, services);
}

describe("POST /fhir/Patient", () => {
  it("creates a patient with 201, Location and a FHIR resource", async () => {
    const res = await request(buildApp()).post("/fhir/Patient").send(valid);
    const body: unknown = res.body;
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe("/fhir/Patient/1");
    expect(body).toMatchObject({
      resourceType: "Patient",
      id: "1",
      identifier: [{ value: "MRN0001" }],
      name: [{ family: "Tan", given: ["Mei"] }],
      gender: "female",
      birthDate: "1990-05-17",
    });
  });

  it("returns an OperationOutcome for invalid input", async () => {
    const res = await request(buildApp())
      .post("/fhir/Patient")
      .send({ ...valid, gender: "x" });
    const body: unknown = res.body;
    expect(res.status).toBe(400);
    expect(body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [
        {
          severity: "error",
          code: "invalid",
          expression: ["gender"],
        },
      ],
    });
  });

  it("returns a conflict OperationOutcome for a duplicate MRN", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(valid);
    const res = await request(app).post("/fhir/Patient").send(valid);
    const body: unknown = res.body;
    expect(res.status).toBe(409);
    expect(body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "conflict" }],
    });
  });
});

describe("GET /fhir/Patient/:id", () => {
  it("reads a patient as a FHIR resource", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(valid);
    const res = await request(app).get("/fhir/Patient/1");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ resourceType: "Patient", id: "1" });
  });

  it("returns a not-found OperationOutcome for an unknown id", async () => {
    const res = await request(buildApp()).get("/fhir/Patient/999");
    const body: unknown = res.body;
    expect(res.status).toBe(404);
    expect(body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "not-found" }],
    });
  });

  it("returns a validation OperationOutcome for a bad id", async () => {
    for (const id of ["abc", "0", "1.5"]) {
      const res = await request(buildApp()).get(`/fhir/Patient/${id}`);
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ resourceType: "OperationOutcome" });
    }
  });
});

describe("PUT /fhir/Patient/:id", () => {
  it("updates a patient and returns the FHIR resource", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(valid);
    const res = await request(app)
      .put("/fhir/Patient/1")
      .send({ ...valid, name: [{ family: "Lim", given: ["Mei"] }] });
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ id: "1", name: [{ family: "Lim" }] });
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(buildApp()).put("/fhir/Patient/999").send(valid);
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ resourceType: "OperationOutcome" });
  });

  it("returns 400 for invalid input", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(valid);
    const res = await request(app)
      .put("/fhir/Patient/1")
      .send({ ...valid, birthDate: "2026-02-30" });
    expect(res.status).toBe(400);
  });

  it("returns 409 when the MRN belongs to another patient", async () => {
    const app = buildApp();
    await request(app).post("/fhir/Patient").send(valid);
    await request(app)
      .post("/fhir/Patient")
      .send({ ...valid, identifier: [{ value: "MRN0002" }] });
    const res = await request(app).put("/fhir/Patient/2").send(valid);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "conflict" }],
    });
  });
});

describe("GET /fhir/Patient (search)", () => {
  async function seed(app: Express): Promise<void> {
    await request(app).post("/fhir/Patient").send(valid);
    await request(app)
      .post("/fhir/Patient")
      .send({
        ...valid,
        identifier: [{ value: "MRN0002" }],
        name: [{ family: "Lim", given: ["Wei"] }],
      });
    await request(app)
      .post("/fhir/Patient")
      .send({
        ...valid,
        identifier: [{ value: "MRN0003" }],
        name: [{ family: "tan", given: ["Ali"] }],
      });
  }

  it("returns a searchset Bundle for every patient when unfiltered", async () => {
    const app = buildApp();
    await seed(app);
    const res = await request(app).get("/fhir/Patient");
    const body: unknown = res.body;
    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      resourceType: "Bundle",
      type: "searchset",
      total: 3,
    });
  });

  it("filters by family name without case sensitivity", async () => {
    const app = buildApp();
    await seed(app);
    const res = await request(app)
      .get("/fhir/Patient")
      .query({ family: "TAN" });
    const body: unknown = res.body;
    expect(body).toMatchObject({ total: 2 });
  });

  it("filters by identifier and combines with family", async () => {
    const app = buildApp();
    await seed(app);
    const byIdentifier = await request(app)
      .get("/fhir/Patient")
      .query({ identifier: "MRN0002" });
    expect(byIdentifier.body).toMatchObject({ total: 1 });

    const combined = await request(app)
      .get("/fhir/Patient")
      .query({ family: "Tan", identifier: "MRN0002" });
    expect(combined.body).toMatchObject({ total: 0, entry: [] });
  });

  it("returns an empty Bundle when nothing matches", async () => {
    const res = await request(buildApp())
      .get("/fhir/Patient")
      .query({ family: "Nobody" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      resourceType: "Bundle",
      total: 0,
      entry: [],
    });
  });

  it("returns a validation OperationOutcome for a repeated parameter", async () => {
    const res = await request(buildApp())
      .get("/fhir/Patient")
      .query({ family: ["Tan", "Lim"] });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "invalid", expression: ["family"] }],
    });
  });
});

describe("FHIR error shaping", () => {
  it("returns an OperationOutcome for malformed JSON", async () => {
    const res = await request(buildApp())
      .post("/fhir/Patient")
      .set("Content-Type", "application/json")
      .send("{ not json");
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "invalid" }],
    });
  });

  it("returns a safe exception OperationOutcome for an unexpected error", async () => {
    const services = createTestServices();
    const failing: AppServices = {
      ...services,
      patientsCore: {
        ...services.patientsCore,
        create: () => Promise.reject(new Error("database exploded")),
      },
    };
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await request(buildApp(failing))
      .post("/fhir/Patient")
      .send(valid);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({
      resourceType: "OperationOutcome",
      issue: [{ code: "exception", diagnostics: "Internal server error" }],
    });
  });

  it("keeps the standard error body outside /fhir", async () => {
    const res = await request(buildApp()).get("/api/patients/999");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(res.body).not.toMatchObject({ resourceType: "OperationOutcome" });
  });
});
