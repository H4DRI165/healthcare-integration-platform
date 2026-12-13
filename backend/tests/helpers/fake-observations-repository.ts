import type { Observation } from "../../src/modules/fhir/observation.js";
import type { ObservationsRepository } from "../../src/modules/fhir/observations-repository.js";

// In-memory stand-in for the SQL repository. Patient existence is checked by
// the service, not here.
export function createFakeObservationsRepository(): ObservationsRepository {
  const rows = new Map<number, Observation>();
  let nextId = 1;

  return {
    create: (input) => {
      const observation: Observation = {
        id: nextId,
        ...input,
        createdAt: new Date().toISOString(),
      };
      nextId += 1;
      rows.set(observation.id, observation);
      return Promise.resolve(observation);
    },

    findById: (id) => Promise.resolve(rows.get(id) ?? null),

    listByPatient: (patientId) =>
      Promise.resolve(
        [...rows.values()].filter(
          (observation) => observation.patientId === patientId,
        ),
      ),
  };
}
