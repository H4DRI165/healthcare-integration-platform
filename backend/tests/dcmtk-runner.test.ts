import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DcmtkRunError,
  DcmtkTimeoutError,
  DcmtkToolMissingError,
  createDcmtkRunner,
  dcm2jsonMaxBufferBytes,
} from "../src/modules/dicom/dcmtk-runner.js";
import type { ExecFileFn } from "../src/modules/dicom/dcmtk-runner.js";

interface Call {
  file: string;
  args: readonly string[];
}

function recordingExec(stdout: string): { calls: Call[]; exec: ExecFileFn } {
  const calls: Call[] = [];
  const exec: ExecFileFn = (file, args) => {
    calls.push({ file, args });
    return Promise.resolve(stdout);
  };
  return { calls, exec };
}

function failingExec(error: Error): ExecFileFn {
  return () => Promise.reject(error);
}

// execFile rejects with an Error that carries the platform fields we inspect.
function execError(message: string, fields: Record<string, unknown>): Error {
  return Object.assign(new Error(message), fields);
}

describe("createDcmtkRunner", () => {
  it("runs dcm2json with the file as a single argument", async () => {
    const { calls, exec } = recordingExec('{"00100020":{"vr":"LO"}}');
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: 4096,
      exec,
    });

    const json = await runner.dcm2json("C:/tmp/upload-1.dcm");

    expect(json).toBe('{"00100020":{"vr":"LO"}}');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.file).toMatch(/dcm2json(\.exe)?$/);
    // One argument, no shell string: a name with spaces or quotes stays a name.
    expect(calls[0]?.args).toEqual(["C:/tmp/upload-1.dcm"]);
  });

  it("joins DCMTK_PATH with the tool name when the variable is set", async () => {
    const { calls, exec } = recordingExec("{}");
    const dcmtkPath = path.join("C:", "dcmtk", "bin");
    const runner = createDcmtkRunner({
      dcmtkPath,
      maxBufferBytes: 4096,
      exec,
    });

    await runner.dcm2json("C:/tmp/upload-1.dcm");

    const expected = process.platform === "win32" ? "dcm2json.exe" : "dcm2json";
    expect(calls[0]?.file).toBe(path.join(dcmtkPath, expected));
  });

  it("passes the timeout and buffer to execFile", async () => {
    const seen: { timeout: number; maxBuffer: number }[] = [];
    const exec: ExecFileFn = (_file, _args, options) => {
      seen.push(options);
      return Promise.resolve("{}");
    };
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: 8192,
      timeoutMs: 2500,
      exec,
    });

    await runner.dcm2json("C:/tmp/upload-1.dcm");

    expect(seen[0]).toEqual({ timeout: 2500, maxBuffer: 8192 });
  });

  it("reports a missing tool with an install hint", async () => {
    const runner = createDcmtkRunner({
      dcmtkPath: "C:\\dcmtk\\bin",
      maxBufferBytes: 4096,
      exec: failingExec(
        execError("spawn dcm2json.exe ENOENT", { code: "ENOENT" }),
      ),
    });

    const error = await runner.dcm2json("C:/tmp/upload-1.dcm").then(
      () => null,
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(DcmtkToolMissingError);
    expect(error).toBeInstanceOf(Error);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("not found");
    expect(message).toContain("DCMTK_PATH");
    expect(message).toContain("C:\\dcmtk\\bin");
  });

  it("tells a missing tool on the PATH to install DCMTK", async () => {
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: 4096,
      exec: failingExec(execError("spawn ENOENT", { code: "ENOENT" })),
    });

    const error = await runner.dcm2json("C:/tmp/upload-1.dcm").then(
      () => null,
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(DcmtkToolMissingError);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("Install DCMTK");
  });

  it("reports a timeout as a timeout, not a failed run", async () => {
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: 4096,
      timeoutMs: 1000,
      exec: failingExec(
        execError("Command failed: dcm2json", {
          killed: true,
          signal: "SIGTERM",
          code: null,
        }),
      ),
    });

    await expect(runner.dcm2json("C:/tmp/upload-1.dcm")).rejects.toBeInstanceOf(
      DcmtkTimeoutError,
    );
    await expect(runner.dcm2json("C:/tmp/upload-1.dcm")).rejects.toThrow(
      "1000 ms",
    );
  });

  it("reports a non-zero exit with the DCMTK error text", async () => {
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: 4096,
      exec: failingExec(
        execError("Command failed: dcm2json", {
          code: 1,
          killed: false,
          stderr:
            "E: DcmItem: Length of element (0008,0016) is odd\nE: Invalid DICOM file",
        }),
      ),
    });

    const error = await runner.dcm2json("C:/tmp/upload-1.dcm").then(
      () => null,
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(DcmtkRunError);
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("Invalid DICOM file");
  });

  it("reports an oversized output as a failed run with a clear message", async () => {
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: 4096,
      exec: failingExec(
        execError("stdout maxBuffer length exceeded", {
          code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER",
        }),
      ),
    });

    await expect(runner.dcm2json("C:/tmp/upload-1.dcm")).rejects.toThrow(
      "larger than the allowed buffer",
    );
  });

  it("runs the real dcm2json on the synthetic CT sample", async () => {
    const sample = fileURLToPath(
      new URL("../../samples/dicom/ct-study.dcm", import.meta.url),
    );
    const runner = createDcmtkRunner({
      dcmtkPath: null,
      maxBufferBytes: dcm2jsonMaxBufferBytes(50),
    });

    const json = await runner.dcm2json(sample);

    // Tag keys have no comma in dcm2json output: (0010,0020) becomes 00100020.
    expect(json).toContain('"00100020"');
    expect(json).toContain("MRN0001");
  });
});
