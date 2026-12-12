import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Hl7ParseError } from "../src/modules/hl7v2/hl7-errors.js";
import { parseHl7Message } from "../src/modules/hl7v2/hl7-parser.js";

const a04 = [
  "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04|MSG00001|P|2.5",
  "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
  "PV1|1|O",
].join("\r");

describe("parseHl7Message", () => {
  it("reads the sample ADT^A04 file", async () => {
    const path = fileURLToPath(
      new URL("../../samples/hl7/a04-register.hl7", import.meta.url),
    );
    expect(parseHl7Message(await readFile(path, "utf8"))).toEqual({
      messageType: "ADT",
      triggerEvent: "A04",
      controlId: "MSG00001",
      version: "2.5",
      sendingApplication: "REG",
      sendingFacility: "HOSP",
      receivingApplication: "HIP",
      receivingFacility: "HOSP",
      patient: {
        mrn: "MRN0001",
        familyName: "Tan",
        givenName: "Mei",
        birthDate: "19900517",
        sex: "F",
      },
      patientClass: "O",
    });
  });

  it("accepts line feeds instead of carriage returns", () => {
    const message = parseHl7Message(a04.replace(/\r/g, "\n"));
    expect(message.controlId).toBe("MSG00001");
    expect(message.patient.mrn).toBe("MRN0001");
  });

  it("accepts CRLF separators", () => {
    const message = parseHl7Message(a04.replace(/\r/g, "\r\n"));
    expect(message.triggerEvent).toBe("A04");
  });

  it("uses the first repetition and first component of the patient identifier", () => {
    const message = parseHl7Message(
      [
        "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A08|MSG00009|P|2.5",
        "PID|1||MRN0009^^^HOSP^MR~MRN0010^^^OTHER^MR||Doe^Jane^Q||19900517|F",
      ].join("\r"),
    );
    expect(message.patient.mrn).toBe("MRN0009");
    expect(message.patient.givenName).toBe("Jane");
  });

  it("returns a null patient class when PV1 is absent", () => {
    const message = parseHl7Message(
      [
        "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04|MSG00011|P|2.5",
        "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
      ].join("\r"),
    );
    expect(message.patientClass).toBeNull();
  });

  it("rejects an empty message", () => {
    expect(() => parseHl7Message("   ")).toThrow(Hl7ParseError);
  });

  it("rejects a message that does not start with MSH", () => {
    expect(() => parseHl7Message("PID|1||MRN0001")).toThrow(Hl7ParseError);
  });

  it("rejects a missing message type", () => {
    const message = [
      "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000|||MSG00012|P|2.5",
      "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
    ].join("\r");
    expect(() => parseHl7Message(message)).toThrow(Hl7ParseError);
  });

  it("rejects a missing control id", () => {
    const message = [
      "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04||P|2.5",
      "PID|1||MRN0001^^^HOSP^MR||Tan^Mei||19900517|F",
    ].join("\r");
    expect(() => parseHl7Message(message)).toThrow(Hl7ParseError);
  });

  it("rejects a message without a PID segment", () => {
    const message =
      "MSH|^~\\&|REG|HOSP|HIP|HOSP|20261212090000||ADT^A04|MSG00013|P|2.5";
    expect(() => parseHl7Message(message)).toThrow(Hl7ParseError);
  });
});
