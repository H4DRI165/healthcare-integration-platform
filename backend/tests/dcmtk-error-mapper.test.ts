import { describe, expect, it, vi } from "vitest";
import {
  DcmtkRunError,
  DcmtkToolMissingError,
} from "../src/modules/dicom/dcmtk-runner.js";
import { toClientError } from "../src/modules/dicom/dcmtk-error-mapper.js";

describe("toClientError", () => {
  it("maps a failed run to 422 without the stderr text", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const mapped = toClientError(
      new DcmtkRunError("dcm2json", "E: cannot open C:/tmp/secret-name.dcm"),
    );
    spy.mockRestore();
    expect(mapped.status).toBe(422);
    expect(mapped.message).not.toContain("secret-name");
  });

  it("maps a missing tool to 500 without the path", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const mapped = toClientError(
      new DcmtkToolMissingError("dcm2json.exe", "C:\\dcmtk\\bin"),
    );
    spy.mockRestore();
    expect(mapped.status).toBe(500);
    expect(mapped.message).not.toContain("dcmtk");
  });
});
