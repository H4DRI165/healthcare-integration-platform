import express from "express";
import type { Router } from "express";
import { ValidationError } from "../../shared/errors.js";
import { parsePatientId } from "../../shared/patient-id.js";
import { toFhirObservation } from "./fhir-observation.js";
import { toFhirPatient } from "./fhir-patient.js";
import { toSearchBundle } from "./fhir-types.js";
import type { ObservationsService } from "./observations-service.js";
import { parseFhirObservation } from "./observation-validator.js";
import { parseFhirPatient } from "./patient-validator.js";
import type { PatientSearch } from "../patients/patient.js";
import type { PatientsService } from "../patients/patients-service.js";

// An empty query value means no filter; a repeated parameter is ambiguous.
function readSearchText(value: unknown, field: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new ValidationError(`${field} must be given once`, [
      { field, message: `${field} must be a single value` },
    ]);
  }
  const text = value.trim();
  return text === "" ? undefined : text;
}

// FHIR routes: HTTP only. Conversion and validation live in their own files
// (docs/02, section 3). Errors reach the error middleware, which renders an
// OperationOutcome for /fhir paths.
export function createFhirRouter(
  patients: PatientsService,
  observations: ObservationsService,
): Router {
  const router = express.Router();

  router.post("/Patient", async (req, res) => {
    const input = parseFhirPatient(req.body);
    const patient = await patients.create(input);
    res
      .location(`/fhir/Patient/${String(patient.id)}`)
      .status(201)
      .json(toFhirPatient(patient));
  });

  router.get("/Patient", async (req, res) => {
    const filter: PatientSearch = {
      family: readSearchText(req.query.family, "family"),
      identifier: readSearchText(req.query.identifier, "identifier"),
    };
    const found = await patients.search(filter);
    res.json(toSearchBundle(found.map(toFhirPatient)));
  });

  router.get("/Patient/:id", async (req, res) => {
    const patient = await patients.getById(parsePatientId(req.params.id));
    res.json(toFhirPatient(patient));
  });

  router.put("/Patient/:id", async (req, res) => {
    const id = parsePatientId(req.params.id);
    const input = parseFhirPatient(req.body);
    const patient = await patients.update(id, input);
    res.json(toFhirPatient(patient));
  });

  router.post("/Observation", async (req, res) => {
    const input = parseFhirObservation(req.body);
    const observation = await observations.create(input);
    res
      .location(`/fhir/Observation/${String(observation.id)}`)
      .status(201)
      .json(toFhirObservation(observation));
  });

  router.get("/Observation", async (req, res) => {
    const patientText = readSearchText(req.query.patient, "patient");
    if (patientText === undefined) {
      throw new ValidationError("patient query parameter is required", [
        { field: "patient", message: "patient is required" },
      ]);
    }
    const patientId = parsePatientId(patientText);
    const found = await observations.listByPatient(patientId);
    res.json(toSearchBundle(found.map(toFhirObservation)));
  });

  router.get("/Observation/:id", async (req, res) => {
    const observation = await observations.getById(
      parsePatientId(req.params.id),
    );
    res.json(toFhirObservation(observation));
  });

  return router;
}
