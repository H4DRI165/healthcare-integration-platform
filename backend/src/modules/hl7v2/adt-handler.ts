import { ConflictError } from "../../shared/errors.js";
import type { Gender, PatientInput } from "../patients/patient.js";
import { isRealDate } from "../patients/patient-validation.js";
import type { PatientsService } from "../patients/patients-service.js";
import { Hl7ApplicationError, Hl7ParseError } from "./hl7-errors.js";
import type { Hl7Message } from "./hl7-types.js";

const SEX_TO_GENDER: Record<string, Gender> = {
  M: "male",
  F: "female",
  O: "other",
  U: "unknown",
};

const HL7_DATE = /^(\d{4})(\d{2})(\d{2})$/;

function convertBirthDate(raw: string): string {
  const match = HL7_DATE.exec(raw.trim());
  if (match === null) {
    throw new Hl7ApplicationError("PID-7 must be a date in YYYYMMDD format");
  }
  const year = match[1] ?? "";
  const month = match[2] ?? "";
  const day = match[3] ?? "";
  const text = `${year}-${month}-${day}`;
  if (!isRealDate(text)) {
    throw new Hl7ApplicationError("PID-7 must be a real calendar date");
  }
  return text;
}

function toPatientInput(message: Hl7Message): PatientInput {
  const mrn = message.patient.mrn.trim();
  const familyName = message.patient.familyName.trim();
  const givenName = message.patient.givenName.trim();
  if (mrn === "" || familyName === "" || givenName === "") {
    throw new Hl7ApplicationError(
      "PID-3 and PID-5 must contain an MRN, family name and given name",
    );
  }

  const birthDate = convertBirthDate(message.patient.birthDate);
  const gender = SEX_TO_GENDER[message.patient.sex.trim().toUpperCase()];
  if (gender === undefined) {
    throw new Hl7ApplicationError("PID-8 must be one of M, F, O or U");
  }

  return { mrn, familyName, givenName, birthDate, gender };
}

export interface AdtResult {
  code: "AA";
  patientId: number;
  text: string;
}

// Applies ADT^A04 (create) or ADT^A08 (update) through the patients service.
// Unsupported types are unparseable for this project and give AR; values that
// cannot be applied give AE (docs/03, section 3.1).
export async function handleAdtMessage(
  message: Hl7Message,
  patients: PatientsService,
): Promise<AdtResult> {
  if (
    message.messageType !== "ADT" ||
    (message.triggerEvent !== "A04" && message.triggerEvent !== "A08")
  ) {
    throw new Hl7ParseError(
      `Unsupported message type ${message.messageType}^${message.triggerEvent}`,
    );
  }

  const input = toPatientInput(message);

  if (message.triggerEvent === "A04") {
    try {
      const patient = await patients.create(input);
      return {
        code: "AA",
        patientId: patient.id,
        text: `Patient ${patient.mrn} created`,
      };
    } catch (error) {
      if (error instanceof ConflictError) {
        throw new Hl7ApplicationError(
          `Patient with MRN ${input.mrn} already exists`,
        );
      }
      throw error;
    }
  }

  const matches = await patients.search({ identifier: input.mrn });
  const existing = matches[0];
  if (existing === undefined) {
    throw new Hl7ApplicationError(
      `Patient with MRN ${input.mrn} was not found`,
    );
  }
  const updated = await patients.update(existing.id, input);
  return {
    code: "AA",
    patientId: updated.id,
    text: `Patient ${updated.mrn} updated`,
  };
}
