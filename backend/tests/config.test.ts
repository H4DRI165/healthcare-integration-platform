import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/shared/config.js";

const origin = "http://localhost:5173";

describe("loadConfig", () => {
  it("reads PORT and CORS_ORIGIN", () => {
    const config = loadConfig({ PORT: "4000", CORS_ORIGIN: origin });
    expect(config).toEqual({ port: 4000, corsOrigin: origin });
  });

  it("throws when PORT is missing", () => {
    expect(() => loadConfig({ CORS_ORIGIN: origin })).toThrow("PORT");
  });

  it("throws when PORT is not a valid port", () => {
    expect(() => loadConfig({ PORT: "abc", CORS_ORIGIN: origin })).toThrow(
      "PORT",
    );
    expect(() => loadConfig({ PORT: "70000", CORS_ORIGIN: origin })).toThrow(
      "PORT",
    );
  });

  it("throws when CORS_ORIGIN is missing", () => {
    expect(() => loadConfig({ PORT: "4000" })).toThrow("CORS_ORIGIN");
  });
});
