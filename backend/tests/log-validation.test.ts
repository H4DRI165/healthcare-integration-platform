import { describe, expect, it } from "vitest";
import { parseLogFilter } from "../src/modules/logs/log-validation.js";
import { ValidationError } from "../src/shared/errors.js";

// Returns the issue list from a ValidationError, or [] when input is valid.
function issuesFor(query: unknown): unknown[] {
  try {
    parseLogFilter(query);
  } catch (error) {
    if (error instanceof ValidationError) {
      return error.details;
    }
    throw error;
  }
  return [];
}

describe("parseLogFilter", () => {
  it("uses the default limit when nothing is given", () => {
    expect(parseLogFilter({})).toEqual({ limit: 100 });
  });

  it("treats empty values as no filter", () => {
    expect(parseLogFilter({ source: "", status: "" })).toEqual({ limit: 100 });
  });

  it("accepts valid values in any letter case", () => {
    expect(
      parseLogFilter({ source: "hl7v2", status: "error", limit: "5" }),
    ).toEqual({ source: "HL7V2", status: "ERROR", limit: 5 });
  });

  it("rejects an unknown source or status", () => {
    expect(issuesFor({ source: "FAX" })).toMatchObject([{ field: "source" }]);
    expect(issuesFor({ status: "OK" })).toMatchObject([{ field: "status" }]);
  });

  it("rejects a limit that is not an integer from 1 to 500", () => {
    for (const limit of ["0", "501", "-1", "1.5", "abc"]) {
      expect(issuesFor({ limit })).toMatchObject([{ field: "limit" }]);
    }
  });

  it("rejects a repeated parameter", () => {
    expect(issuesFor({ status: ["ERROR", "SUCCESS"] })).toMatchObject([
      { field: "status" },
    ]);
  });

  it("reports every problem at once", () => {
    expect(issuesFor({ source: "x", status: "y", limit: "z" })).toHaveLength(3);
  });
});
