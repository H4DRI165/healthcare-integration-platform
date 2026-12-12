import { AppError, UnprocessableError } from "../../shared/errors.js";
import type { DcmtkError } from "./dcmtk-runner.js";

// DCMTK messages hold temp file paths, stderr and DCMTK_PATH. Log them on
// the server and give the client only a generic message.
export function toClientError(error: DcmtkError): AppError {
  console.error(`DCMTK ${error.kind}:`, error.message);
  if (error.kind === "FAILED") {
    return new UnprocessableError("File could not be read as a DICOM data set");
  }
  // Missing tool or timeout is a server problem, not a bad upload.
  return new AppError("INTERNAL_ERROR", 500, "DICOM processing is unavailable");
}
