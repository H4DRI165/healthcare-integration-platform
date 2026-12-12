import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { open, rename, rm } from "node:fs/promises";
import path from "node:path";
import express from "express";
import multer from "multer";
import type { RequestHandler, Router } from "express";
import type { Config } from "../../shared/config.js";
import {
  AppError,
  UnprocessableError,
  ValidationError,
} from "../../shared/errors.js";
import { parsePositiveId } from "../../shared/positive-id.js";
import type { LogStatus } from "../logs/log.js";
import type { LogsService } from "../logs/logs-service.js";
import { parseDicomTags } from "./dicom-tag-parser.js";
import {
  DcmtkRunError,
  DcmtkTimeoutError,
  DcmtkToolMissingError,
} from "./dcmtk-runner.js";
import type { DcmtkRunner } from "./dcmtk-runner.js";
import type { ImagingStudiesService } from "./imaging-studies-service.js";

const DICM_OFFSET = 128;
const DICM_MARKER = "DICM";
const MAX_FILE_MB_LIMIT = 1024;

export interface DicomRouterOptions {
  dcmtk: DcmtkRunner;
  studies: ImagingStudiesService;
  logs: LogsService;
  config: Config;
}

// Standard DICOM files start with 128 bytes of preamble, then the marker.
// Checking it before DCMTK gives a clear 422 for files that are not DICOM at
// all, instead of a tool error (FR-34).
async function hasDicmMarker(filePath: string): Promise<boolean> {
  const file = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(DICM_OFFSET + DICM_MARKER.length);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    if (bytesRead < buffer.length) {
      return false;
    }
    return (
      buffer.toString(
        "ascii",
        DICM_OFFSET,
        DICM_OFFSET + DICM_MARKER.length,
      ) === DICM_MARKER
    );
  } finally {
    await file.close();
  }
}

// Best effort: a leftover file must never turn a good response into an error.
async function removeFile(filePath: string): Promise<void> {
  try {
    await rm(filePath, { force: true });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    console.error(`Could not remove temporary file ${filePath}:`, reason);
  }
}

async function record(
  logs: LogsService,
  action: string,
  status: LogStatus,
  patientId: number | null,
  message: string,
): Promise<void> {
  await logs.record({
    source: "DICOM",
    action,
    status,
    patientId,
    message,
    rawPayload: null,
  });
}

// A missing tool is a setup problem, so the client gets a safe 500 and the
// console gets the actionable message (NFR-08, R-02). A file DCMTK cannot read
// is the client's problem, so it becomes a 422 (FR-34).
function toHttpError(error: unknown): unknown {
  if (error instanceof DcmtkToolMissingError) {
    console.error("DCMTK is not available:", error.message);
    return new AppError(
      "INTERNAL_ERROR",
      500,
      "DICOM processing is not available on this server",
    );
  }
  if (error instanceof DcmtkTimeoutError) {
    return new UnprocessableError("DICOM processing timed out");
  }
  if (error instanceof DcmtkRunError) {
    return new UnprocessableError("File could not be read as a DICOM file");
  }
  return error;
}

function multerError(
  error: multer.MulterError,
  maxMb: number,
): ValidationError {
  if (error.code === "LIMIT_FILE_SIZE") {
    return new ValidationError(`File is larger than ${String(maxMb)} MB`);
  }
  if (error.code === "LIMIT_UNEXPECTED_FILE") {
    return new ValidationError(
      'Send exactly one file in the multipart field "file"',
    );
  }
  return new ValidationError(`Upload failed: ${error.message}`);
}

// POST /api/dicom/upload. Multipart only, one file, generated name on disk.
export function createDicomUploadRouter(options: DicomRouterOptions): Router {
  const router = express.Router();
  const maxMb = Math.min(options.config.uploadMaxMb, MAX_FILE_MB_LIMIT);

  // The folders come from the environment (NFR-08) and may not exist yet.
  mkdirSync(options.config.tmpDir, { recursive: true });
  mkdirSync(options.config.storageDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: options.config.tmpDir,
      // The original name is never used on disk (docs/02, section 9).
      filename: (_req, _file, callback) => {
        callback(null, `${randomUUID()}.dcm`);
      },
    }),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
  }).single("file");

  // multer reports its own errors, so translate them to the app's error body.
  const uploadMiddleware: RequestHandler = (req, res, next) => {
    upload(req, res, (error: unknown) => {
      if (error === undefined || error === null) {
        next();
        return;
      }
      if (error instanceof multer.MulterError) {
        next(multerError(error, maxMb));
        return;
      }
      next(error);
    });
  };

  router.post("/upload", uploadMiddleware, async (req, res) => {
    const file = req.file;
    if (file === undefined) {
      const error = new ValidationError(
        'No file uploaded; send one file in the multipart field "file"',
      );
      await record(options.logs, "STUDY_UPLOAD", "ERROR", null, error.message);
      throw error;
    }

    let storedPath: string | null = null;
    try {
      if (!(await hasDicmMarker(file.path))) {
        throw new UnprocessableError(
          "File is not a DICOM file: the DICM marker at byte 128 is missing",
        );
      }

      const tags = parseDicomTags(await options.dcmtk.dcm2json(file.path));

      // The temp file only becomes permanent once the study is accepted. The
      // folder is not served, so the name only has to stay unique.
      storedPath = path.join(options.config.storageDir, `${randomUUID()}.dcm`);
      await rename(file.path, storedPath);
      const study = await options.studies.storeStudy(
        tags,
        path.basename(storedPath),
      );

      const link =
        study.patientId === null
          ? "stored unlinked"
          : `linked to patient ${String(study.patientId)}`;
      await record(
        options.logs,
        "STUDY_UPLOAD",
        "SUCCESS",
        study.patientId,
        `Study ${String(study.id)} ${link}`,
      );

      res
        .location(`/api/imaging-studies/${String(study.id)}`)
        .status(201)
        .json(study);
    } catch (error) {
      // Nothing may be left behind, in the temp folder or in storage.
      await removeFile(file.path);
      if (storedPath !== null) {
        await removeFile(storedPath);
      }
      const mapped = toHttpError(error);
      if (mapped instanceof AppError) {
        await record(
          options.logs,
          "STUDY_UPLOAD",
          "ERROR",
          null,
          mapped.message,
        );
      }
      throw mapped;
    }
  });

  return router;
}

// GET /api/imaging-studies and GET /api/imaging-studies/{id}.
export function createImagingStudiesRouter(
  options: DicomRouterOptions,
): Router {
  const router = express.Router();

  router.get("/", async (_req, res) => {
    const studies = await options.studies.list();
    await record(
      options.logs,
      "STUDY_LIST",
      "SUCCESS",
      null,
      `${String(studies.length)} imaging studies listed`,
    );
    res.json(studies);
  });

  router.get("/:id", async (req, res) => {
    const id = parsePositiveId(req.params.id, "id");
    try {
      const study = await options.studies.getById(id);
      await record(
        options.logs,
        "STUDY_READ",
        "SUCCESS",
        study.patientId,
        `Study ${String(study.id)} read`,
      );
      res.json(study);
    } catch (error) {
      if (error instanceof AppError) {
        await record(options.logs, "STUDY_READ", "ERROR", null, error.message);
      }
      throw error;
    }
  });

  return router;
}
