import { describe, expect, it } from "vitest";
import { ACK_CODES, buildAck } from "../src/modules/hl7v2/hl7-ack.js";

const fixed = new Date(2026, 11, 12, 9, 0, 0);

function segments(ack: string): string[] {
  return ack.split("\r").filter((segment) => segment.length > 0);
}

function msaFields(ack: string): string[] {
  const msa = segments(ack)[1];
  if (msa === undefined) {
    throw new Error("ACK has no MSA segment");
  }
  return msa.split("|");
}

describe("buildAck", () => {
  it("returns AA with the echoed control id and text", () => {
    const ack = buildAck({
      code: "AA",
      controlId: "MSG00001",
      triggerEvent: "A04",
      text: "Patient created",
      now: fixed,
    });
    expect(msaFields(ack)).toEqual([
      "MSA",
      "AA",
      "MSG00001",
      "Patient created",
    ]);
  });

  it("returns AE and AR codes", () => {
    for (const code of ["AE", "AR"] as const) {
      const ack = buildAck({
        code,
        controlId: "MSG00002",
        triggerEvent: "A08",
        text: "Not applied",
        now: fixed,
      });
      expect(msaFields(ack)[1]).toBe(code);
      expect(msaFields(ack)[2]).toBe("MSG00002");
    }
  });

  it("puts the trigger event in MSH-9 and a timestamped ACK id in MSH-10", () => {
    const msh = segments(
      buildAck({
        code: "AA",
        controlId: "MSG00001",
        triggerEvent: "A04",
        text: "ok",
        now: fixed,
      }),
    )[0]?.split("|");
    expect(msh?.[6]).toBe("20261212090000");
    expect(msh?.[8]).toBe("ACK^A04");
    expect(msh?.[9]).toMatch(/^ACK20261212090000\d{4}$/);
  });

  it("uses plain ACK when the trigger is unknown", () => {
    const msh = segments(
      buildAck({
        code: "AR",
        controlId: "MSG00003",
        text: "Unparseable",
        now: fixed,
      }),
    )[0]?.split("|");
    expect(msh?.[8]).toBe("ACK");
  });

  it("strips separators and line breaks from the MSA text", () => {
    const text = msaFields(
      buildAck({
        code: "AR",
        controlId: "MSG00004",
        text: "bad|text\r\nnext",
        now: fixed,
      }),
    )[3];
    expect(text).toContain("bad");
    expect(text).not.toMatch(/[|\r\n]/);
  });

  it("exports exactly the three ACK codes", () => {
    expect(ACK_CODES).toEqual(["AA", "AE", "AR"]);
  });

  it("swaps sender and receiver from the inbound MSH", () => {
    const msh = segments(
      buildAck({
        code: "AA",
        controlId: "MSG00005",
        text: "ok",
        now: fixed,
        sendingApplication: "REG",
        sendingFacility: "HOSP",
        receivingApplication: "HIP",
        receivingFacility: "CLINIC",
      }),
    )[0]?.split("|");
    // MSH-3 to MSH-6 sit at indexes 2 to 5.
    expect(msh?.slice(2, 6)).toEqual(["HIP", "CLINIC", "REG", "HOSP"]);
  });
});
