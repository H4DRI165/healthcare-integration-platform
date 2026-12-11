import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/shared/config.js";

const origin = "http://localhost:5173";
const dbUrl = "postgresql://postgres:secret@localhost:5432/hip_dev";

describe("loadConfig", () => {
  it("reads PORT, CORS_ORIGIN and DATABASE_URL", () => {
    const config = loadConfig({
      PORT: "4000",
      CORS_ORIGIN: origin,
      DATABASE_URL: dbUrl,
    });
    expect(config).toEqual({
      port: 4000,
      corsOrigin: origin,
      databaseUrl: dbUrl,
    });
  });

  it("throws when PORT is missing", () => {
    expect(() =>
      loadConfig({ CORS_ORIGIN: origin, DATABASE_URL: dbUrl }),
    ).toThrow("PORT");
  });

  it("throws when PORT is not a valid port", () => {
    expect(() =>
      loadConfig({ PORT: "abc", CORS_ORIGIN: origin, DATABASE_URL: dbUrl }),
    ).toThrow("PORT");
    expect(() =>
      loadConfig({ PORT: "70000", CORS_ORIGIN: origin, DATABASE_URL: dbUrl }),
    ).toThrow("PORT");
  });

  it("throws when CORS_ORIGIN is missing", () => {
    expect(() => loadConfig({ PORT: "4000", DATABASE_URL: dbUrl })).toThrow(
      "CORS_ORIGIN",
    );
  });

  it("throws when DATABASE_URL is missing or blank", () => {
    expect(() => loadConfig({ PORT: "4000", CORS_ORIGIN: origin })).toThrow(
      "DATABASE_URL",
    );
    expect(() =>
      loadConfig({ PORT: "4000", CORS_ORIGIN: origin, DATABASE_URL: "  " }),
    ).toThrow("DATABASE_URL");
  });
});
