export const ACK_CODES = ["AA", "AE", "AR"] as const;
export type AckCode = (typeof ACK_CODES)[number];

export interface AckInput {
  code: AckCode;
  controlId: string; // inbound MSH-10, echoed in MSA-2
  triggerEvent?: string; // inbound MSH-9.2, used in the ACK MSH-9
  text: string; // short human-readable result
  version?: string;
  // Inbound MSH-3 to MSH-6. The ACK swaps them: the inbound receiver becomes
  // the ACK sender. Missing values fall back to HIP and SENDER.
  sendingApplication?: string;
  sendingFacility?: string;
  receivingApplication?: string;
  receivingFacility?: string;
  now?: Date; // injected in tests; production uses the current time
}

let sequence = 0;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatTimestamp(date: Date): string {
  return [
    String(date.getFullYear()),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join("");
}

// A pipe, component or line break inside MSA-3 would corrupt the ACK.
function cleanText(text: string): string {
  return text.replace(/[|^~\\\r\n]/g, " ").trim();
}

// Echoed MSH fields may hold components, so only the field separator and
// line breaks are removed.
function echoField(value: string | undefined, fallback: string): string {
  if (value === undefined) {
    return fallback;
  }
  const cleaned = value.replace(/[|\r\n]/g, "").trim();
  return cleaned === "" ? fallback : cleaned;
}

// Builds the ACK text described in docs/03, section 3.1: MSH plus MSA.
export function buildAck(input: AckInput): string {
  const now = input.now ?? new Date();
  const timestamp = formatTimestamp(now);
  sequence += 1;
  const ackControlId = `ACK${timestamp}${String(sequence).padStart(4, "0")}`;
  const messageType =
    input.triggerEvent === undefined || input.triggerEvent === ""
      ? "ACK"
      : `ACK^${input.triggerEvent}`;
  const version =
    input.version === undefined || input.version === "" ? "2.5" : input.version;

  const msh = [
    "MSH",
    "^~\\&",
    echoField(input.receivingApplication, "HIP"),
    echoField(input.receivingFacility, "HIP"),
    echoField(input.sendingApplication, "SENDER"),
    echoField(input.sendingFacility, "SENDER"),
    timestamp,
    "",
    messageType,
    ackControlId,
    "P",
    version,
  ].join("|");
  const msa = ["MSA", input.code, input.controlId, cleanText(input.text)].join(
    "|",
  );
  return `${msh}\r${msa}\r`;
}
