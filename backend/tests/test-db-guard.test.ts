import { describe, expect, it } from "vitest";
import { getTestDatabaseUrl } from "./helpers/test-db.js";

const dev = "postgresql://postgres:x@localhost:5432/hip_dev";
const test = "postgresql://postgres:x@localhost:5432/hip_test";

describe("getTestDatabaseUrl", () => {
  it("accepts a separate _test database", () => {
    expect(
      getTestDatabaseUrl({ DATABASE_URL: dev, TEST_DATABASE_URL: test }),
    ).toBe(test);
  });

  it("rejects a missing test URL", () => {
    expect(() => getTestDatabaseUrl({ DATABASE_URL: dev })).toThrow(
      "TEST_DATABASE_URL",
    );
  });

  it("rejects an identical URL", () => {
    expect(() =>
      getTestDatabaseUrl({ DATABASE_URL: test, TEST_DATABASE_URL: test }),
    ).toThrow("must not be the same");
  });

  it("rejects a name without the _test suffix", () => {
    expect(() =>
      getTestDatabaseUrl({ DATABASE_URL: test, TEST_DATABASE_URL: dev }),
    ).toThrow("_test");
  });

  it("rejects the same database reached through another host alias", () => {
    const alias = "postgresql://postgres:x@127.0.0.1:5432/hip_test";
    expect(() =>
      getTestDatabaseUrl({ DATABASE_URL: test, TEST_DATABASE_URL: alias }),
    ).toThrow("same database name");
  });
});