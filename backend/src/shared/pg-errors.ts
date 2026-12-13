// PostgreSQL error codes the application translates (SQLSTATE).
export const UNIQUE_VIOLATION = "23505";
export const FOREIGN_KEY_VIOLATION = "23503";
export const CHARACTER_NOT_IN_REPERTOIRE = "22021";
export const UNTRANSLATABLE_CHARACTER = "22P05";

// pg errors carry the SQLSTATE in a `code` property.
export function hasPgCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
