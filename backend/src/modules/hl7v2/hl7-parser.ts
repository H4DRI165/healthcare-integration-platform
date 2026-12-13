import { Hl7ParseError } from "./hl7-errors.js";
import type { Hl7Message } from "./hl7-types.js";

const FIELD_SEPARATOR = "|";
const COMPONENT_SEPARATOR = "^";
const REPETITION_SEPARATOR = "~";

function readField(fields: string[], index: number): string {
  return fields[index] ?? "";
}

function readComponent(value: string, index: number): string {
  const components = value.split(COMPONENT_SEPARATOR);
  return components[index] ?? "";
}

// PID-3 and PID-7 can repeat; the first repetition is the one this project uses.
function firstRepetition(value: string): string {
  const repetitions = value.split(REPETITION_SEPARATOR);
  return repetitions[0] ?? "";
}

function splitSegments(text: string): string[] {
  // Accept CR (the standard), LF (edited on Windows) and CRLF.
  return text
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .filter((segment) => segment.length > 0);
}

// Reads the subset of MSH, PID and PV1 used by ADT^A04 and ADT^A08
// (docs/03, section 3.1). Structural problems throw Hl7ParseError.
export function parseHl7Message(text: string): Hl7Message {
  if (text.includes("\u0000")) {
    throw new Hl7ParseError("Message must not contain a NUL character");
  }
  const segments = splitSegments(text);
  const msh = segments[0];
  if (msh === undefined || !msh.startsWith(`MSH${FIELD_SEPARATOR}`)) {
    throw new Hl7ParseError("Message must start with an MSH segment");
  }

  const mshFields = msh.split(FIELD_SEPARATOR);
  const messageTypeField = readField(mshFields, 8);
  const typeParts = messageTypeField.split(COMPONENT_SEPARATOR);
  const messageType = typeParts[0] ?? "";
  const triggerEvent = typeParts[1] ?? "";
  const controlId = readField(mshFields, 9);
  const version = readField(mshFields, 11);
  // mshFields[0] is "MSH", so MSH-n sits at index n - 1.
  const sendingApplication = readField(mshFields, 2);
  const sendingFacility = readField(mshFields, 3);
  const receivingApplication = readField(mshFields, 4);
  const receivingFacility = readField(mshFields, 5);

  if (messageType === "" || triggerEvent === "") {
    throw new Hl7ParseError("MSH-9 must contain a message type and trigger");
  }
  if (controlId === "") {
    throw new Hl7ParseError("MSH-10 message control id is required");
  }

  const pid = segments.find((segment) =>
    segment.startsWith(`PID${FIELD_SEPARATOR}`),
  );
  if (pid === undefined) {
    throw new Hl7ParseError("PID segment is required");
  }

  const pidFields = pid.split(FIELD_SEPARATOR);
  const mrn = readComponent(firstRepetition(readField(pidFields, 3)), 0);
  const name = readField(pidFields, 5);
  const familyName = readComponent(name, 0);
  const givenName = readComponent(name, 1);
  const birthDate = readComponent(firstRepetition(readField(pidFields, 7)), 0);
  const sex = readComponent(firstRepetition(readField(pidFields, 8)), 0);

  let patientClass: string | null = null;
  const pv1 = segments.find((segment) =>
    segment.startsWith(`PV1${FIELD_SEPARATOR}`),
  );
  if (pv1 !== undefined) {
    const className = readComponent(
      readField(pv1.split(FIELD_SEPARATOR), 2),
      0,
    );
    patientClass = className === "" ? null : className;
  }

  return {
    messageType,
    triggerEvent,
    controlId,
    version,
    sendingApplication,
    sendingFacility,
    receivingApplication,
    receivingFacility,
    patient: { mrn, familyName, givenName, birthDate, sex },
    patientClass,
  };
}
