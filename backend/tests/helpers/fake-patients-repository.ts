import type { Patient } from "../../src/modules/patients/patient.js";
import type { PatientsRepository } from "../../src/modules/patients/patients-repository.js";
import { createPatientsService } from "../../src/modules/patients/patients-service.js";
import type { PatientsService } from "../../src/modules/patients/patients-service.js";
import { ConflictError } from "../../src/shared/errors.js";
// In-memory stand-in for the SQL repository. It mimics the unique MRN rule.
// Real SQL is tested against a test database in sub-phase 2.6.
export function createFakePatientsRepository(): PatientsRepository {
  const rows = new Map<number, Patient>();
  let nextId = 1;

  function mrnTaken(mrn: string, exceptId?: number): boolean {
    for (const patient of rows.values()) {
      if (patient.mrn === mrn && patient.id !== exceptId) {
        return true;
      }
    }
    return false;
  }

  return {
    list: () => Promise.resolve([...rows.values()]),

    search: (filter) =>
      Promise.resolve(
        [...rows.values()].filter((patient) => {
          const familyOk =
            filter.family === undefined ||
            patient.familyName.toLowerCase() === filter.family.toLowerCase();
          const identifierOk =
            filter.identifier === undefined ||
            patient.mrn === filter.identifier;
          return familyOk && identifierOk;
        }),
      ),

    findById: (id) => Promise.resolve(rows.get(id) ?? null),

    findByMrn: (mrn) =>
      Promise.resolve(
        [...rows.values()].find((patient) => patient.mrn === mrn) ?? null,
      ),

    create: (input) => {
      if (mrnTaken(input.mrn)) {
        return Promise.reject(new ConflictError("MRN already exists"));
      }
      const now = new Date().toISOString();
      const patient: Patient = {
        id: nextId,
        ...input,
        createdAt: now,
        updatedAt: now,
      };
      nextId += 1;
      rows.set(patient.id, patient);
      return Promise.resolve(patient);
    },

    update: (id, input) => {
      const existing = rows.get(id);
      if (existing === undefined) {
        return Promise.resolve(null);
      }
      if (mrnTaken(input.mrn, id)) {
        return Promise.reject(new ConflictError("MRN already exists"));
      }
      const updated: Patient = {
        ...existing,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      rows.set(id, updated);
      return Promise.resolve(updated);
    },

    delete: (id) => Promise.resolve(rows.delete(id)),
  };
}

export function createTestPatientsService(): PatientsService {
  return createPatientsService(createFakePatientsRepository());
}
