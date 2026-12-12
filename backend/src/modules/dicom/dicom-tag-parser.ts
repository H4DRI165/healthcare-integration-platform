import { UnprocessableError } from "../../shared/errors.js";
import { isRealDate } from "../patients/patient-validation.js";

// Tag numbers exactly as dcm2json prints them: uppercase hex, no comma.
// docs/03 section 3.3 lists the mapping.
const TAG = {
  patientId: "00100020",
  patientName: "00100010",
  patientBirthDate: "00100030",
  patientSex: "00100040",
  studyInstanceUid: "0020000D",
  studyDate: "00080020",
  modality: "00080060",
  studyDescription: "00081030",
} as const;

// The raw dcm2json elements for the tags above, stored in the metadata column.
export type DicomMetadata = Record<string, unknown>;

export interface DicomTags {
  // Used to link the study to a patient by MRN (FR-32). Null when absent.
  patientId: string | null;
  patientName: string | null;
  patientBirthDate: string | null;
  patientSex: string | null;
  // The one tag a study cannot be stored without: the column is NOT NULL and
  // unique, and it is the natural key of a DICOM study.
  studyInstanceUid: string;
  studyDate: string | null;
  modality: string | null;
  studyDescription: string | null;
  metadata: DicomMetadata;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// A single JSON value as text. Person names are objects with an "Alphabetic"
// component; IS and DS values arrive as JSON numbers.
function valueToText(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (isRecord(value)) {
    const alphabetic = value["Alphabetic"];
    if (typeof alphabetic === "string") {
      const trimmed = alphabetic.trim();
      return trimmed === "" ? null : trimmed;
    }
  }
  return null;
}

// dcm2json puts a value list under "Value". A tag with no value has no
// "Value" key at all, and a binary tag uses "InlineBinary" instead.
function textOf(root: Record<string, unknown>, tag: string): string | null {
  const element = root[tag];
  if (!isRecord(element)) {
    return null;
  }
  const values = element["Value"];
  if (!Array.isArray(values)) {
    return null;
  }
  const first: unknown = values[0];
  return valueToText(first);
}

const DICOM_DATE = /^(\d{4})(\d{2})(\d{2})$/;

// DICOM DA is YYYYMMDD; the column is a date. A malformed date becomes null
// rather than an invented date, because the raw value stays in metadata.
function toIsoDate(raw: string | null): string | null {
  if (raw === null) {
    return null;
  }
  const match = DICOM_DATE.exec(raw);
  if (match === null) {
    return null;
  }
  const [, year, month, day] = match;
  if (year === undefined || month === undefined || day === undefined) {
    return null;
  }
  const text = `${year}-${month}-${day}`;
  // A well-formed but impossible date (20261340) would fail in Postgres.
  return isRealDate(text) ? text : null;
}

// Maps dcm2json output to the fields in docs/03 section 3.3. Throws an
// UnprocessableError (422) when the output is not a DICOM data set or lacks
// the study instance UID, so the upload route can reject the file clearly.
export function parseDicomTags(json: string): DicomTags {
  let document: unknown;
  try {
    document = JSON.parse(json);
  } catch {
    throw new UnprocessableError("DCMTK output is not valid JSON");
  }
  if (!isRecord(document)) {
    throw new UnprocessableError("DCMTK output is not a DICOM data set");
  }

  const metadata: DicomMetadata = {};
  for (const tag of Object.values(TAG)) {
    const element = document[tag];
    if (isRecord(element)) {
      metadata[tag] = element;
    }
  }

  const studyInstanceUid = textOf(document, TAG.studyInstanceUid);
  if (studyInstanceUid === null) {
    throw new UnprocessableError(
      "DICOM file has no Study Instance UID (0020,000D)",
      [
        {
          field: "StudyInstanceUID",
          message: "Study Instance UID is required to store a study",
        },
      ],
    );
  }

  return {
    patientId: textOf(document, TAG.patientId),
    patientName: textOf(document, TAG.patientName),
    patientBirthDate: toIsoDate(textOf(document, TAG.patientBirthDate)),
    patientSex: textOf(document, TAG.patientSex),
    studyInstanceUid,
    studyDate: toIsoDate(textOf(document, TAG.studyDate)),
    modality: textOf(document, TAG.modality),
    studyDescription: textOf(document, TAG.studyDescription),
    metadata,
  };
}
