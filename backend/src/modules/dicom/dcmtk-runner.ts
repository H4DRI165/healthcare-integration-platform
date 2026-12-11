import { execFile } from "node:child_process";
import path from "node:path";

// ADR-005: DCMTK runs through execFile with an argument array, so no shell is
// started and a file path can never become a command. The output format is
// dcm2json, not dcmdump text, because dcmdump prints values raw and a value
// containing a delimiter would break the parser.
export type DcmtkFailureKind = "MISSING_TOOL" | "TIMEOUT" | "FAILED";

// Base class so the DICOM route can tell DCMTK problems apart from its own
// validation errors and choose the status code.
export class DcmtkError extends Error {
  readonly kind: DcmtkFailureKind;

  constructor(kind: DcmtkFailureKind, message: string) {
    super(message);
    this.name = new.target.name;
    this.kind = kind;
  }
}

// A missing executable is a setup problem on this machine, not a bad upload,
// so the message names both the file and how to fix it (risk R-02).
export class DcmtkToolMissingError extends DcmtkError {
  readonly fileName: string;

  constructor(fileName: string, dcmtkPath: string | null) {
    const hint =
      dcmtkPath === null
        ? "Install DCMTK or set DCMTK_PATH."
        : `Check that DCMTK_PATH points at the DCMTK bin folder: ${dcmtkPath}`;
    super("MISSING_TOOL", `DCMTK tool not found: ${fileName}. ${hint}`);
    this.fileName = fileName;
  }
}

export class DcmtkTimeoutError extends DcmtkError {
  readonly tool: string;
  readonly timeoutMs: number;

  constructor(tool: string, timeoutMs: number) {
    super(
      "TIMEOUT",
      `DCMTK tool ${tool} did not finish within ${String(timeoutMs)} ms`,
    );
    this.tool = tool;
    this.timeoutMs = timeoutMs;
  }
}

// Raised for a non-zero exit code, which for dcm2json means the file could not
// be read as a DICOM data set. The DICOM route turns this into a 422.
export class DcmtkRunError extends DcmtkError {
  readonly stderr: string;

  constructor(tool: string, stderr: string) {
    const trimmed = stderr.trim();
    const detail = trimmed === "" ? "no error output" : trimmed;
    super("FAILED", `DCMTK tool ${tool} failed: ${detail}`);
    this.stderr = stderr;
  }
}

export interface ExecOptions {
  timeout: number;
  maxBuffer: number;
}

// Thin seam over execFile so tests can simulate a missing tool and a timeout
// without installing anything.
export type ExecFileFn = (
  file: string,
  args: readonly string[],
  options: ExecOptions,
) => Promise<string>;

// execFile reports failures as an Error with extra fields. Wrapping it in our
// own Error keeps those fields while giving reject() an unambiguous Error.
class ExecFileFailure extends Error {
  readonly code: string | null;
  readonly killed: boolean;
  readonly stderr: string;

  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : "execFile failed");
    this.name = "ExecFileFailure";
    this.code = errorCode(cause);
    this.killed = wasKilled(cause);
    this.stderr = stderrOf(cause);
  }
}

const runExecFile: ExecFileFn = (file, args, options) =>
  new Promise<string>((resolve, reject) => {
    execFile(
      file,
      [...args],
      {
        encoding: "utf8",
        timeout: options.timeout,
        maxBuffer: options.maxBuffer,
        windowsHide: true,
      },
      (error, stdout) => {
        if (error === null) {
          resolve(stdout);
          return;
        }
        reject(new ExecFileFailure(error));
      },
    );
  });

export interface DcmtkRunner {
  // Raw JSON text produced by dcm2json. Parsing is the tag parser's job.
  dcm2json(filePath: string): Promise<string>;
}

export interface DcmtkRunnerOptions {
  dcmtkPath: string | null;
  maxBufferBytes: number;
  timeoutMs?: number;
  exec?: ExecFileFn;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_BUFFER_HEADROOM_BYTES = 1024 * 1024;

// dcm2json writes pixel data inline as base64, so the JSON is about 4/3 of the
// file size. Sizing the buffer from the upload limit keeps a legal upload from
// failing with a buffer error (ADR-005).
export function dcm2jsonMaxBufferBytes(uploadMaxMb: number): number {
  return (
    Math.ceil(uploadMaxMb * 1024 * 1024 * (4 / 3)) + MAX_BUFFER_HEADROOM_BYTES
  );
}

// An empty DCMTK_PATH means the tools are on the PATH: pass the bare name.
function toolPath(dcmtkPath: string | null, tool: string): string {
  const fileName = process.platform === "win32" ? `${tool}.exe` : tool;
  return dcmtkPath === null ? fileName : path.join(dcmtkPath, fileName);
}

function errorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    return typeof error.code === "string" ? error.code : null;
  }
  return null;
}

// execFile kills the child with SIGTERM when the timeout expires and marks the
// error as killed. Checked before the exit code, because the code is null then.
function wasKilled(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "killed" in error &&
    error.killed === true
  );
}

function stderrOf(error: unknown): string {
  if (typeof error === "object" && error !== null && "stderr" in error) {
    return typeof error.stderr === "string" ? error.stderr : "";
  }
  return "";
}

export function createDcmtkRunner(options: DcmtkRunnerOptions): DcmtkRunner {
  const exec = options.exec ?? runExecFile;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function run(tool: string, args: string[]): Promise<string> {
    const file = toolPath(options.dcmtkPath, tool);
    try {
      return await exec(file, args, {
        timeout: timeoutMs,
        maxBuffer: options.maxBufferBytes,
      });
    } catch (error) {
      if (errorCode(error) === "ENOENT") {
        throw new DcmtkToolMissingError(file, options.dcmtkPath);
      }
      if (wasKilled(error)) {
        throw new DcmtkTimeoutError(tool, timeoutMs);
      }
      if (errorCode(error) === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
        throw new DcmtkRunError(
          tool,
          "the output was larger than the allowed buffer",
        );
      }
      throw new DcmtkRunError(tool, stderrOf(error));
    }
  }

  return {
    dcm2json: (filePath) => run("dcm2json", [filePath]),
  };
}
