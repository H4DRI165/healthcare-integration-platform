import { describe, expect, it } from "vitest";
import { handleAdtMessage } from "../src/modules/hl7v2/adt-handler.js";
import {
  Hl7ApplicationError,
  Hl7ParseError,
} from "../src/modules/hl7v2/hl7-errors.js";
import { parseHl7Message } from "../src/modules/hl7v2/hl7-parser.js";
import type { Hl7Message } from "../src/modules/hl7v2/hl7-types.js";
import { createTestPatientsService } from "./helpers/fake-patients-repository.js";

const pid = "MRN0001^^^HOSP^MR||Tan^Mei||19900517|F";

function adt(trigger: string, pidFields: string): Hl7Message {
  return parseHl7Message(
    [
      `MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^${trigger}|MSG00001|P|2.5`,
      `PID|1||${pidFields}`,
      "PV1|1|O",
    ].join("\r"),
  );
}

describe("handleAdtMessage", () => {
  it("creates a patient for ADT^A04", async () => {
    const patients = createTestPatientsService();
    const result = await handleAdtMessage(adt("A04", pid), patients);

    expect(result).toEqual({
      code: "AA",
      patientId: 1,
      text: "Patient MRN0001 created",
    });
    expect(await patients.search({ identifier: "MRN0001" })).toMatchObject([
      { familyName: "Tan", givenName: "Mei", gender: "female" },
    ]);
  });

  it("maps O and U administrative sex", async () => {
    const patients = createTestPatientsService();
    const other = await handleAdtMessage(
      adt("A04", "MRN0002^^^HOSP^MR||Tan^Mei||19900517|O"),
      patients,
    );
    expect(other.patientId).toBe(1);
    expect(await patients.search({ identifier: "MRN0002" })).toMatchObject([
      { gender: "other" },
    ]);
  });

  it("returns AE for a duplicate A04", async () => {
    const patients = createTestPatientsService();
    await handleAdtMessage(adt("A04", pid), patients);

    await expect(
      handleAdtMessage(adt("A04", pid), patients),
    ).rejects.toBeInstanceOf(Hl7ApplicationError);
  });

  it("updates an existing patient for ADT^A08", async () => {
    const patients = createTestPatientsService();
    await handleAdtMessage(adt("A04", pid), patients);

    const result = await handleAdtMessage(
      adt("A08", "MRN0001^^^HOSP^MR||Lim^Mei||19900517|F"),
      patients,
    );
    expect(result).toEqual({
      code: "AA",
      patientId: 1,
      text: "Patient MRN0001 updated",
    });
    expect(await patients.search({ identifier: "MRN0001" })).toMatchObject([
      { familyName: "Lim" },
    ]);
  });

  it("returns AE for A08 with an unknown MRN", async () => {
    const patients = createTestPatientsService();

    await expect(
      handleAdtMessage(adt("A08", pid), patients),
    ).rejects.toBeInstanceOf(Hl7ApplicationError);
  });

  it("returns AR for an unsupported message type", async () => {
    const patients = createTestPatientsService();
    const message = parseHl7Message(
      [
        "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ORM^O01|MSG00002|P|2.5",
        `PID|1||${pid}`,
        "PV1|1|O",
      ].join("\r"),
    );

    await expect(handleAdtMessage(message, patients)).rejects.toBeInstanceOf(
      Hl7ParseError,
    );
  });

  it("returns AE for an invalid administrative sex", async () => {
    const patients = createTestPatientsService();

    await expect(
      handleAdtMessage(
        adt("A04", "MRN0003^^^HOSP^MR||Tan^Mei||19900517|X"),
        patients,
      ),
    ).rejects.toBeInstanceOf(Hl7ApplicationError);
  });

  it("returns AE for an impossible birth date", async () => {
    const patients = createTestPatientsService();

    await expect(
      handleAdtMessage(
        adt("A04", "MRN0004^^^HOSP^MR||Tan^Mei||19900231|F"),
        patients,
      ),
    ).rejects.toBeInstanceOf(Hl7ApplicationError);
  });

  it("returns AE when a name component is missing", async () => {
    const patients = createTestPatientsService();

    await expect(
      handleAdtMessage(
        adt("A04", "MRN0005^^^HOSP^MR||Tan||19900517|F"),
        patients,
      ),
    ).rejects.toBeInstanceOf(Hl7ApplicationError);
  });
});
