export interface Config {
  port: number;
  corsOrigin: string;
  databaseUrl: string;
  // Directory that holds the DCMTK tools, or null when they are on the PATH.
  dcmtkPath: string | null;
  uploadMaxMb: number;
  storageDir: string;
  tmpDir: string;
}

type Env = Record<string, string | undefined>;

function requireVar(env: Env, name: string): string {
  const value = env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value.trim();
}

// Absent and blank both mean "not set", which is how DCMTK_PATH works: an
// empty value means the tools are on the PATH.
function optionalVar(env: Env, name: string): string | null {
  const value = env[name];
  if (value === undefined || value.trim() === "") {
    return null;
  }
  return value.trim();
}

function requireInteger(
  env: Env,
  name: string,
  min: number,
  max: number,
): number {
  const text = requireVar(env, name);
  const value = Number(text);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `${name} must be an integer from ${String(min)} to ${String(max)}, got "${text}"`,
    );
  }
  return value;
}

// Every value comes from the environment (NFR-08). No hidden defaults.
export function loadConfig(env: Env = process.env): Config {
  const port = requireInteger(env, "PORT", 1, 65535);
  const corsOrigin = requireVar(env, "CORS_ORIGIN");
  const databaseUrl = requireVar(env, "DATABASE_URL");
  const dcmtkPath = optionalVar(env, "DCMTK_PATH");
  const uploadMaxMb = requireInteger(env, "UPLOAD_MAX_MB", 1, 1024);
  const storageDir = requireVar(env, "STORAGE_DIR");
  const tmpDir = requireVar(env, "TMP_DIR");
  return {
    port,
    corsOrigin,
    databaseUrl,
    dcmtkPath,
    uploadMaxMb,
    storageDir,
    tmpDir,
  };
}

// Migrations need only the database URL, not the upload or DCMTK settings.
export function loadDatabaseUrl(env: Env = process.env): string {
  return requireVar(env, "DATABASE_URL");
}
