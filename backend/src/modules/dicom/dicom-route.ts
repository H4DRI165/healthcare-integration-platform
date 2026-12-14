import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { copyFile, open, rm } from "node:fs/promises";
import path from "node:path";
import express from "express";
import type { RequestHandler, Router } from "express";
import multer from "multer";
import type { Config } from "../../shared/config.js";
import {
  AppError,
  UnprocessableError,
  ValidationError,
} from "../../shared/errors.js";
import { parseId } from "../../shared/resource-id.js";
import type { LogStatus } from "../logs/log.js";
import type { LogsService } from "../logs/logs-service.js";
import { toClientError } from "./dcmtk-error-mapper.js";
import { DcmtkError } from "./dcmtk-runner.js";
import type { DcmtkRunner } from "./dcmtk-runner.js";
import { parseDicomTags } from "./dicom-tag-parser.js";
import type { ImagingStudiesService } from "./imaging-studies-service.js";
import type { ImagingStudy } from "./imaging-study.js";

const DICM_OFFSET = 128;
const DICM_MARKER = "DICM";

export interface DicomUploadOptions {
  dcmtk: DcmtkRunner;
  studies: ImagingStudiesService;
  logs: LogsService;
  config: Pick<Config, "uploadMaxMb" | "storageDir" | "tmpDir">;
}

// A DICOM file has a 128-byte preamble and then the marker. Checking it first
// gives a clear 422 for other files, without starting DCMTK (FR-34).
async function hasDicmMarker(filePath: string): Promise<boolean> {
  const file = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(DICM_MARKER.length);
    await file.read(buffer, 0, buffer.length, DICM_OFFSET);
    // A short file leaves zero bytes in the buffer, so it cannot match.
    return buffer.toString("ascii") === DICM_MARKER;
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
    console.error(`Could not remove file ${filePath}:`, reason);
  }
}

function recordUpload(
  logs: LogsService,
  status: LogStatus,
  patientId: number | null,
  message: string,
): Promise<void> {
  return logs.record({
    source: "DICOM",
    action: "STUDY_UPLOAD",
    status,
    patientId,
    message,
    rawPayload: null,
  });
}

// multer and its parser report bad requests as their own errors. Turn those
// into a 400. Disk errors carry `syscall` and stay unexpected (500).
function toUploadError(error: unknown, maxMb: number): unknown {
  if (error instanceof multer.MulterError) {
    return new ValidationError(
      error.code === "LIMIT_FILE_SIZE"
        ? `File is larger than ${String(maxMb)} MB`
        : 'Send exactly one file in the multipart field "file" and nothing else',
    );
  }
  if (error instanceof Error && !("syscall" in error)) {
    return new ValidationError("Multipart request body is malformed");
  }
  return error;
}

// POST /api/dicom/upload. One multipart file, saved under a generated name.
export function createDicomUploadRouter(options: DicomUploadOptions): Router {
  const { dcmtk, studies, logs, config } = options;
  const router = express.Router();

  // The folders come from the environment (NFR-08) and may not exist yet.
  mkdirSync(config.tmpDir, { recursive: true });
  mkdirSync(config.storageDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: config.tmpDir,
      // The original name is never used on disk (docs/02, section 9).
      filename: (_req, _file, callback) => {
        callback(null, `${randomUUID()}.dcm`);
      },
    }),
    limits: {
      fileSize: config.uploadMaxMb * 1024 * 1024,
      files: 1,
      fields: 0,
    },
  }).single("file");

  const receiveFile: RequestHandler = (req, res, next) => {
    upload(req, res, (error: unknown) => {
      if (error === undefined || error === null) {
        next();
        return;
      }
      const mapped = toUploadError(error, config.uploadMaxMb);
      if (!(mapped instanceof AppError)) {
        next(mapped);
        return;
      }
      mapped.logged = true;
      // record() never rejects.
      void recordUpload(logs, "ERROR", null, mapped.message).then(() => {
        next(mapped);
      });
    });
  };

  // Reads the temp file and stores the study. The permanent copy is removed
  // again if the study cannot be saved.
  async function ingest(
    tempPath: string,
    fileName: string,
  ): Promise<ImagingStudy> {
    if (!(await hasDicmMarker(tempPath))) {
      throw new UnprocessableError(
        "File is not a DICOM file: the DICM marker at byte 128 is missing",
      );
    }
    const tags = parseDicomTags(await dcmtk.dcm2json(tempPath));
    const storedPath = path.join(config.storageDir, fileName);
    try {
      // Copy, not rename: rename fails when the folders are on two drives.
      await copyFile(tempPath, storedPath);
      return await studies.storeStudy(tags, fileName);
    } catch (error) {
      await removeFile(storedPath);
      throw error;
    }
  }

  router.post("/upload", receiveFile, async (req, res) => {
    const file = req.file;
    let study: ImagingStudy;
    try {
      if (file === undefined) {
        throw new ValidationError(
          'No file uploaded; send one file in the multipart field "file"',
        );
      }
      study = await ingest(file.path, file.filename);
    } catch (error) {
      const mapped = error instanceof DcmtkError ? toClientError(error) : error;
      // Unexpected errors are logged by the error middleware.
      if (mapped instanceof AppError) {
        await recordUpload(logs, "ERROR", null, mapped.message);
        mapped.logged = true;
      }
      throw mapped;
    } finally {
      if (file !== undefined) {
        await removeFile(file.path);
      }
    }

    const link =
      study.patientId === null
        ? "stored unlinked"
        : `linked to patient ${String(study.patientId)}`;
    await recordUpload(
      logs,
      "SUCCESS",
      study.patientId,
      `Study ${String(study.id)} ${link}`,
    );
    res
      .location(`/api/imaging-studies/${String(study.id)}`)
      .status(201)
      .json(study);
  });

  return router;
}

// GET /api/imaging-studies and /{id}. Plain REST reads are not logged, as on
// /api/patients.
export function createImagingStudiesRouter(
  studies: ImagingStudiesService,
): Router {
  const router = express.Router();

    router.get("/", async (req, res) => {
    const { patientId } = req.query;
    res.json(
      patientId === undefined
        ? await studies.list()
        : await studies.listByPatient(parseId(patientId, "patientId")),
    );
  });

  router.get("/:id", async (req, res) => {
    res.json(await studies.getById(parseId(req.params.id)));
  });

  return router;
}
