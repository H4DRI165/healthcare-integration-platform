import { NotFoundError } from "../../shared/errors.js";
import type { PatientsService } from "../patients/patients-service.js";
import type { Observation, ObservationInput } from "./observation.js";
import type { ObservationsRepository } from "./observations-repository.js";

export interface ObservationsService {
  create(input: ObservationInput): Promise<Observation>;
  getById(id: number): Promise<Observation>;
  listByPatient(patientId: number): Promise<Observation[]>;
}

function observationNotFound(id: number): NotFoundError {
  return new NotFoundError(`Observation ${String(id)} not found`);
}

export function createObservationsService(
  patients: PatientsService,
  repository: ObservationsRepository,
): ObservationsService {
  return {
    // The patients service is the only place patient identity is checked, so
    // an unknown subject gives 404 before a foreign key error can happen.
    async create(input) {
      await patients.getById(input.patientId);
      return repository.create(input);
    },

    async getById(id) {
      const observation = await repository.findById(id);
      if (observation === null) {
        throw observationNotFound(id);
      }
      return observation;
    },

    async listByPatient(patientId) {
      await patients.getById(patientId);
      return repository.listByPatient(patientId);
    },
  };
}
