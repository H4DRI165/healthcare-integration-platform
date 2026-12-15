import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/global-setup.ts"],
    // Integration tests share one test database, so files run one at a time.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      // NFR-06 covers parsers and validators only, so only those are measured.
      include: [
        "src/modules/hl7v2/hl7-parser.ts",
        "src/modules/hl7v2/hl7-ack.ts",
        "src/modules/hl7v2/adt-handler.ts",
        "src/modules/patients/patient-validation.ts",
        "src/modules/fhir/patient-validator.ts",
        "src/modules/fhir/observation-validator.ts",
        "src/modules/logs/log-validation.ts",
        "src/modules/dicom/dicom-tag-parser.ts",
        "src/shared/resource-id.ts",
        "src/shared/config.ts",
      ],
      reporter: ["text", "html"],
      reportsDirectory: "coverage",
      // Each file must reach 80 percent lines (NFR-06).
      thresholds: { lines: 80, perFile: true },
    },
  },
});
