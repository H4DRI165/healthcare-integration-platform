import express from "express";
import type { Router } from "express";
import type { LogsService } from "../logs/logs-service.js";
import type { PatientsService } from "../patients/patients-service.js";
import { handleAdtMessage } from "./adt-handler.js";
import { buildAck } from "./hl7-ack.js";
import { Hl7ApplicationError, Hl7ParseError } from "./hl7-errors.js";
import { parseHl7Message } from "./hl7-parser.js";
import type { Hl7Message } from "./hl7-types.js";

export interface Hl7RouterOptions {
  patients: PatientsService;
  logs: LogsService;
}

// A parse failure may still leave MSH-10 readable, so the AR can echo it.
function bestEffortControlId(text: string): string {
  const msh = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)[0];
  if (msh === undefined || !msh.startsWith("MSH|")) {
    return "";
  }
  return msh.split("|")[9] ?? "";
}

// HTTP only: read plain text, parse, apply, acknowledge and log. The ACK is
// returned with HTTP 200 for AA, AE and AR, as HL7 senders expect.
export function createHl7Router(options: Hl7RouterOptions): Router {
  const router = express.Router();

  router.post(
    "/messages",
    express.text({
      type: [
        "text/plain",
        "application/hl7-v2",
        "application/hl7-v2+er7",
        "x-application/hl7-v2+er7",
      ],
    }),
    async (req, res) => {
      const raw = typeof req.body === "string" ? req.body : "";
      const fallbackControlId = bestEffortControlId(raw);
      let message: Hl7Message | undefined;

      try {
        message = parseHl7Message(raw);
        const result = await handleAdtMessage(message, options.patients);
        const classText =
          message.patientClass === null ? "" : ` (PV1 ${message.patientClass})`;
        await options.logs.record({
          source: "HL7V2",
          action: `ADT_${message.triggerEvent}`,
          status: "SUCCESS",
          patientId: result.patientId,
          message: `${result.text}${classText}`,
          rawPayload: raw === "" ? null : raw,
        });
        res
          .type("text/plain")
          .status(200)
          .send(
            buildAck({
              code: "AA",
              controlId: message.controlId,
              triggerEvent: message.triggerEvent,
              text: result.text,
              version: message.version,
              sendingApplication: message.sendingApplication,
              sendingFacility: message.sendingFacility,
              receivingApplication: message.receivingApplication,
              receivingFacility: message.receivingFacility,
            }),
          );
      } catch (error) {
        const isParseError = error instanceof Hl7ParseError;
        const isApplicationError = error instanceof Hl7ApplicationError;
        if (!isParseError && !isApplicationError) {
          throw error;
        }

        const code = isParseError ? "AR" : "AE";
        const text = error.message;
        await options.logs.record({
          source: "HL7V2",
          action: isParseError
            ? "HL7_PARSE_ERROR"
            : `ADT_${message?.triggerEvent ?? ""}`,
          status: "ERROR",
          patientId: null,
          message: text,
          rawPayload: raw === "" ? null : raw,
        });
        res
          .type("text/plain")
          .status(200)
          .send(
            buildAck({
              code,
              controlId: message?.controlId ?? fallbackControlId,
              triggerEvent: message?.triggerEvent,
              text,
              version: message?.version,
              sendingApplication: message?.sendingApplication,
              sendingFacility: message?.sendingFacility,
              receivingApplication: message?.receivingApplication,
              receivingFacility: message?.receivingFacility,
            }),
          );
      }
    },
  );

  return router;
}
