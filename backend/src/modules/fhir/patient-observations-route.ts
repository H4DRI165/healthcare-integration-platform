import express from "express";
import type { Router } from "express";
import { parseId } from "../../shared/resource-id.js";
import type { ObservationsService } from "./observations-service.js";

// Dashboard read (ADR-013). Pass the unlogged service.
export function createPatientObservationsRouter(
  observations: ObservationsService,
): Router {
  const router = express.Router();

  router.get("/:id/observations", async (req, res) => {
    const patientId = parseId(req.params.id);
    res.json(await observations.listByPatient(patientId));
  });

  return router;
}
