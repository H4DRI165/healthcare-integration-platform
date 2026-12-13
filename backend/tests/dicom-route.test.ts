import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import type { AppServices } from "../src/app.js";
import {
  DcmtkRunError,
  DcmtkTimeoutError,
} from "../src/modules/dicom/dcmtk-runner.js";
import type { Config } from "../src/shared/config.js";
import type { Db } from "../src/shared/database.js";
import { ConflictError } from "../src/shared/errors.js";
import { testConfig } from "./helpers/test-config.js";
import { createTestServices } from "./helpers/test-services.js";

const okDb: Db = { query: () => Promise.resolve({}) };

// Passes the DICM check. The fake dcm2json supplies the tags.
const dicomFile = Buffer.concat([Buffer.alloc(128), Buffer.from("DICM")]);
const tagsJson = JSON.stringify({
  "0020000D": { vr: "UI", Value: ["1.2.3"] },
});

let root: string;
let config: Config;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "hip-dicom-"));
  config = {
    ...testConfig,
    uploadMaxMb: 1,
    tmpDir: path.join(root, "tmp"),
    storageDir: path.join(root, "storage"),
  };
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

function servicesWith(
  dcm2json: () => Promise<string> = () => Promise.resolve(tagsJson),
): AppServices {
  return { ...createTestServices(), dcmtk: { dcm2json } };
}

function buildApp(services: AppServices = servicesWith()): Express {
  return createApp(config, okDb, services);
}

function upload(app: Express, content: Buffer = dicomFile) {
  return request(app)
    .post("/api/dicom/upload")
    .attach("file", content, "study.dcm");
}

async function expectNoFiles(): Promise<void> {
  expect(await readdir(config.tmpDir)).toEqual([]);
  expect(await readdir(config.storageDir)).toEqual([]);
}

async function expectOneErrorLog(app: Express): Promise<void> {
  const res = await request(app).get("/api/logs");
  expect(res.body).toMatchObject([
    { source: "DICOM", action: "STUDY_UPLOAD", status: "ERROR" },
  ]);
  expect(res.body).toHaveLength(1);
}

describe("POST /api/dicom/upload", () => {
  it("stores the study and keeps only the permanent file", async () => {
    const app = buildApp();
    const res = await upload(app);

    expect(res.status).toBe(201);
    expect(res.headers.location).toBe("/api/imaging-studies/1");
    expect(res.body).toMatchObject({
      patientId: null,
      studyInstanceUid: "1.2.3",
    });
    expect(await readdir(config.tmpDir)).toEqual([]);
    expect(await readdir(config.storageDir)).toHaveLength(1);
    const logs = await request(app).get("/api/logs");
    expect(logs.body).toMatchObject([{ source: "DICOM", status: "SUCCESS" }]);
  });

  it("returns 400 when no file is sent", async () => {
    const app = buildApp();
    const res = await request(app).post("/api/dicom/upload");

    expect(res.status).toBe(400);
    await expectOneErrorLog(app);
  });

  it("returns 422 for a file without the DICM marker", async () => {
    const app = buildApp();
    const res = await upload(app, Buffer.from("not a DICOM file"));

    expect(res.status).toBe(422);
    await expectNoFiles();
    await expectOneErrorLog(app);
  });

  it("returns 400 for a file over the size limit", async () => {
    const app = buildApp();
    const res = await upload(app, Buffer.alloc(1024 * 1024 + 1));

    expect(res.status).toBe(400);
    await expectNoFiles();
    await expectOneErrorLog(app);
  });

  it("returns 400 for a wrong field name", async () => {
    const app = buildApp();
    const res = await request(app)
      .post("/api/dicom/upload")
      .attach("dicom", dicomFile, "study.dcm");

    expect(res.status).toBe(400);
    await expectNoFiles();
  });

  it("returns 400 for two files", async () => {
    const res = await upload(buildApp()).attach("file", dicomFile, "b.dcm");

    expect(res.status).toBe(400);
    await expectNoFiles();
  });

  it("returns 400, not 500, for a malformed multipart body", async () => {
    const res = await request(buildApp())
      .post("/api/dicom/upload")
      .set("Content-Type", "multipart/form-data")
      .send("broken");

    expect(res.status).toBe(400);
  });

  it("returns 422 without DCMTK details when dcm2json fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const app = buildApp(
      servicesWith(() =>
        Promise.reject(new DcmtkRunError("dcm2json", "secret-path")),
      ),
    );
    const res = await upload(app);

    expect(res.status).toBe(422);
    expect(res.text).not.toContain("secret-path");
    await expectNoFiles();
    await expectOneErrorLog(app);
  });

  it("returns 500 when dcm2json times out", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const app = buildApp(
      servicesWith(() => Promise.reject(new DcmtkTimeoutError("dcm2json", 10))),
    );
    const res = await upload(app);

    expect(res.status).toBe(500);
    await expectNoFiles();
    await expectOneErrorLog(app);
  });

  it("removes the stored copy when the study cannot be saved", async () => {
    const base = servicesWith();
    const app = buildApp({
      ...base,
      studies: {
        ...base.studies,
        storeStudy: () => Promise.reject(new ConflictError("duplicate")),
      },
    });
    const res = await upload(app);

    expect(res.status).toBe(409);
    await expectNoFiles();
    await expectOneErrorLog(app);
  });
});

describe("GET /api/imaging-studies", () => {
  it("lists and reads studies without writing log rows", async () => {
    const services = servicesWith();
    const app = buildApp(services);
    await upload(app);

    const list = await request(app).get("/api/imaging-studies");
    expect(list.body).toHaveLength(1);
    const one = await request(app).get("/api/imaging-studies/1");
    expect(one.status).toBe(200);
    expect(await services.logs.list({ limit: 10 })).toHaveLength(1);
  });

  it("returns 404 for an unknown id and 400 for a bad id", async () => {
    const app = buildApp();

    const unknown = await request(app).get("/api/imaging-studies/999");
    expect(unknown.status).toBe(404);
    const bad = await request(app).get("/api/imaging-studies/abc");
    expect(bad.status).toBe(400);
  });
});
