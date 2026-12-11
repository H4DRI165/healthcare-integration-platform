import { NotFoundError } from "../../shared/errors.js";
import type { Patient, PatientInput, PatientSearch } from "./patient.js";
import type { PatientsRepository } from "./patients-repository.js";

// The one place that creates and updates patients. The HL7, FHIR and DICOM
// modules call this, so there is one rule set (docs/02, section 3).
export interface PatientsService {
  list(): Promise<Patient[]>;
  search(filter: PatientSearch): Promise<Patient[]>;
  getById(id: number): Promise<Patient>;
  findByMrn(mrn: string): Promise<Patient | null>;
  create(input: PatientInput): Promise<Patient>;
  update(id: number, input: PatientInput): Promise<Patient>;
  delete(id: number): Promise<void>;
}

function notFound(id: number): NotFoundError {
  return new NotFoundError(`Patient ${String(id)} not found`);
}

export function createPatientsService(
  repository: PatientsRepository,
): PatientsService {
  return {
    list: () => repository.list(),

    search: (filter) => repository.search(filter),

    findByMrn: (mrn) => repository.findByMrn(mrn),

    async getById(id) {
      const patient = await repository.findById(id);
      if (patient === null) {
        throw notFound(id);
      }
      return patient;
    },

    create: (input) => repository.create(input),

    async update(id, input) {
      const patient = await repository.update(id, input);
      if (patient === null) {
        throw notFound(id);
      }
      return patient;
    },

    async delete(id) {
      const deleted = await repository.delete(id);
      if (!deleted) {
        throw notFound(id);
      }
    },
  };
}
