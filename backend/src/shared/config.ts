export interface Config {
  port: number;
  corsOrigin: string;
  databaseUrl: string;
}

type Env = Record<string, string | undefined>;

function requireVar(env: Env, name: string): string {
  const value = env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value.trim();
}

// Every value comes from the environment (NFR-08). No hidden defaults.
export function loadConfig(env: Env = process.env): Config {
  const portText = requireVar(env, "PORT");
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer from 1 to 65535, got "${portText}"`,
    );
  }
  const corsOrigin = requireVar(env, "CORS_ORIGIN");
  const databaseUrl = requireVar(env, "DATABASE_URL");
  return { port, corsOrigin, databaseUrl };
}
