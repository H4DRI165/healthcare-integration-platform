import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/shared/config.js";

const origin = "http://localhost:5173";
const dbUrl = "postgresql://postgres:secret@localhost:5432/hip_dev";

// Every required variable except the one under test.
const base = {
  PORT: "4000",
  CORS_ORIGIN: origin,
  DATABASE_URL: dbUrl,
  UPLOAD_MAX_MB: "50",
  STORAGE_DIR: "storage",
  TMP_DIR: "tmp",
};

describe("loadConfig", () => {
  it("reads every required variable and treats DCMTK_PATH as optional", () => {
    const config = loadConfig(base);
    expect(config).toEqual({
      port: 4000,
      corsOrigin: origin,
      databaseUrl: dbUrl,
      dcmtkPath: null,
      uploadMaxMb: 50,
      storageDir: "storage",
      tmpDir: "tmp",
    });
  });

  it("reads DCMTK_PATH when it is set and trims it", () => {
    const config = loadConfig({ ...base, DCMTK_PATH: "  C:\\dcmtk\\bin  " });
    expect(config.dcmtkPath).toBe("C:\\dcmtk\\bin");
  });

  it("treats a blank DCMTK_PATH as not set", () => {
    expect(loadConfig({ ...base, DCMTK_PATH: "   " }).dcmtkPath).toBeNull();
  });

  it("throws when PORT is missing", () => {
    expect(() => loadConfig({ ...base, PORT: undefined })).toThrow("PORT");
  });

  it("throws when PORT is not a valid port", () => {
    expect(() => loadConfig({ ...base, PORT: "abc" })).toThrow("PORT");
    expect(() => loadConfig({ ...base, PORT: "70000" })).toThrow("PORT");
  });

  it("throws when CORS_ORIGIN is missing", () => {
    expect(() => loadConfig({ ...base, CORS_ORIGIN: undefined })).toThrow(
      "CORS_ORIGIN",
    );
  });

  it("throws when DATABASE_URL is missing or blank", () => {
    expect(() => loadConfig({ ...base, DATABASE_URL: undefined })).toThrow(
      "DATABASE_URL",
    );
    expect(() => loadConfig({ ...base, DATABASE_URL: "  " })).toThrow(
      "DATABASE_URL",
    );
  });

  it("throws when UPLOAD_MAX_MB is missing or not a positive integer", () => {
    expect(() => loadConfig({ ...base, UPLOAD_MAX_MB: undefined })).toThrow(
      "UPLOAD_MAX_MB",
    );
    expect(() => loadConfig({ ...base, UPLOAD_MAX_MB: "0" })).toThrow(
      "UPLOAD_MAX_MB",
    );
    expect(() => loadConfig({ ...base, UPLOAD_MAX_MB: "1.5" })).toThrow(
      "UPLOAD_MAX_MB",
    );
  });

  it("throws when STORAGE_DIR or TMP_DIR is missing", () => {
    expect(() => loadConfig({ ...base, STORAGE_DIR: undefined })).toThrow(
      "STORAGE_DIR",
    );
    expect(() => loadConfig({ ...base, TMP_DIR: undefined })).toThrow(
      "TMP_DIR",
    );
  });
});
