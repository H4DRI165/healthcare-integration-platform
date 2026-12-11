import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseDicomTags } from "../src/modules/dicom/dicom-tag-parser.js";
import { AppError } from "../src/shared/errors.js";

// Saved dcm2json output, so the parser is tested against real DCMTK text and
// not against hand-written JSON (R-04).
async function fixture(name: string): Promise<string> {
  const file = fileURLToPath(
    new URL(`./fixtures/dicom/${name}`, import.meta.url),
  );
  return readFile(file, "utf8");
}

const ID_CT = "1.2.826.0.1.3680043.10.5432.1";
const ID_MR = "1.2.826.0.1.3680043.10.5432.4";

describe("parseDicomTags", () => {
  it("maps every tag in docs/03 section 3.3 from the CT sample", async () => {
    const tags = parseDicomTags(await fixture("ct-study.json"));

    expect(tags).toMatchObject({
      patientId: "MRN0001",
      patientName: "SYNTHETIC^PATIENT",
      patientBirthDate: "1980-01-01",
      patientSex: "O",
      studyInstanceUid: ID_CT,
      studyDate: "2026-12-12",
      modality: "CT",
      studyDescription: "Synthetic CT Head",
    });
  });

  it("maps the MR sample", async () => {
    const tags = parseDicomTags(await fixture("mr-study.json"));

    expect(tags).toMatchObject({
      patientId: "MRN0002",
      studyInstanceUid: ID_MR,
      studyDate: "2026-12-12",
      modality: "MR",
      studyDescription: "Synthetic MR Brain",
    });
  });

  it("stores the raw elements of the mapped tags as metadata", async () => {
    const tags = parseDicomTags(await fixture("ct-study.json"));

    expect(Object.keys(tags.metadata).sort()).toEqual([
      "00080020",
      "00080060",
      "00081030",
      "00100010",
      "00100020",
      "00100030",
      "00100040",
      "0020000D",
    ]);
    expect(tags.metadata["00100020"]).toEqual({
      vr: "LO",
      Value: ["MRN0001"],
    });
    // Pixel data is not one of the mapped tags and must not be stored.
    expect(tags.metadata["7FE00010"]).toBeUndefined();
  });

  it("keeps a value containing delimiters intact", async () => {
    const tags = parseDicomTags(await fixture("values-with-delimiters.json"));

    // The value was A#B]C\D. DICOM treats the backslash as a value separator,
    // so dcm2json returns two values and the parser takes the first one.
    expect(tags.studyDescription).toBe("A#B]C");
  });

  it("returns null for every optional tag that is absent", () => {
    const tags = parseDicomTags(
      JSON.stringify({ "0020000D": { vr: "UI", Value: ["1.2.3"] } }),
    );

    expect(tags).toMatchObject({
      patientId: null,
      patientName: null,
      patientBirthDate: null,
      patientSex: null,
      studyInstanceUid: "1.2.3",
      studyDate: null,
      modality: null,
      studyDescription: null,
    });
    expect(tags.metadata).toEqual({
      "0020000D": { vr: "UI", Value: ["1.2.3"] },
    });
  });

  it("returns null for a tag without a Value array or with an empty one", () => {
    const tags = parseDicomTags(
      JSON.stringify({
        "0020000D": { vr: "UI", Value: [ID_CT] },
        "00100010": { vr: "PN" },
        "00080060": { vr: "CS", Value: [] },
      }),
    );

    expect(tags.patientName).toBeNull();
    expect(tags.modality).toBeNull();
  });

  it("turns a date that is not YYYYMMDD into null", () => {
    const tags = parseDicomTags(
      JSON.stringify({
        "0020000D": { vr: "UI", Value: [ID_CT] },
        "00080020": { vr: "DA", Value: ["2026-12-12"] },
        "00100030": { vr: "DA", Value: ["19800101"] },
      }),
    );

    expect(tags.studyDate).toBeNull();
    expect(tags.patientBirthDate).toBe("1980-01-01");
  });

  it("reads a numeric Value as text", () => {
    const tags = parseDicomTags(
      JSON.stringify({
        "0020000D": { vr: "UI", Value: [ID_CT] },
        "00080060": { vr: "CS", Value: [42] },
      }),
    );

    expect(tags.modality).toBe("42");
  });

  it("rejects a study without a Study Instance UID", () => {
    expect(() =>
      parseDicomTags(
        JSON.stringify({ "00100020": { vr: "LO", Value: ["MRN0001"] } }),
      ),
    ).toThrow(/Study Instance UID/);
  });

  it("reports the missing UID as a 422 AppError", () => {
    const error = (() => {
      try {
        parseDicomTags("{}");
        return null;
      } catch (caught: unknown) {
        return caught;
      }
    })();

    expect(error).toBeInstanceOf(AppError);
    if (error instanceof AppError) {
      expect(error.status).toBe(422);
      expect(error.code).toBe("UNPROCESSABLE_ENTITY");
    }
  });

  it("rejects output that is not valid JSON", () => {
    expect(() => parseDicomTags("E: not json")).toThrow(/not valid JSON/);
  });

  it("rejects JSON that is not an object", () => {
    expect(() => parseDicomTags("[]")).toThrow(/not a DICOM data set/);
    expect(() => parseDicomTags('"text"')).toThrow(/not a DICOM data set/);
  });
});
