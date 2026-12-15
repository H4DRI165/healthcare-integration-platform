import request from "supertest";
import { describe, expect, it } from "vitest";
import { buildTestApp } from "./helpers/test-app.js";
import { createTestServices } from "./helpers/test-services.js";

async function setup() {
  const services = createTestServices();
  await services.patientsRaw.create({
    mrn: "MRN0001",
    familyName: "Tan",
    givenName: "Mei",
    birthDate: "1990-05-17",
    gender: "female",
  });
  return { services, app: buildTestApp({ services }) };
}

describe("dashboard read routes", () => {
  it("lists a patient's observations without logging", async () => {
    const { services, app } = await setup();

    const res = await request(app).get("/api/patients/1/observations");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    expect(await services.logs.list({ limit: 10 })).toEqual([]);
  });

  it("filters studies by patient", async () => {
    const { services, app } = await setup();
    const tags = {
      patientId: "MRN0001",
      patientName: null,
      patientBirthDate: null,
      patientSex: null,
      studyInstanceUid: "1.2.3",
      studyDate: null,
      modality: "CT",
      studyDescription: null,
      metadata: {},
    };
    await services.studies.storeStudy(tags, null);
    await services.studies.storeStudy(
      { ...tags, patientId: null, studyInstanceUid: "1.2.4" },
      null,
    );

    const res = await request(app).get("/api/imaging-studies?patientId=1");

    expect(res.body).toMatchObject([{ studyInstanceUid: "1.2.3" }]);
    expect(res.body).toHaveLength(1);
  });

  it("returns 404 for an unknown patient and 400 for a bad id", async () => {
    const { app } = await setup();

    for (const path of [
      "/api/patients/999/observations",
      "/api/imaging-studies?patientId=999",
    ]) {
      expect((await request(app).get(path)).status).toBe(404);
    }
    const bad = await request(app).get("/api/imaging-studies?patientId=abc");
    expect(bad.status).toBe(400);
  });
});
