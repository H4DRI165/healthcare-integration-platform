import express from "express";
import type { Router } from "express";
import { parsePatientId } from "../../shared/patient-id.js";
import { parsePatientInput } from "./patient-validation.js";
import type { PatientsService } from "./patients-service.js";

// HTTP only: parse input, call the service, shape the response.
// Express 5 forwards errors from async handlers to the error middleware.
export function createPatientsRouter(service: PatientsService): Router {
  const router = express.Router();

  router.get("/", async (_req, res) => {
    res.json(await service.list());
  });

  router.post("/", async (req, res) => {
    const input = parsePatientInput(req.body);
    res.status(201).json(await service.create(input));
  });

  router.get("/:id", async (req, res) => {
    res.json(await service.getById(parsePatientId(req.params.id)));
  });

  router.put("/:id", async (req, res) => {
    const id = parsePatientId(req.params.id);
    const input = parsePatientInput(req.body);
    res.json(await service.update(id, input));
  });

  router.delete("/:id", async (req, res) => {
    await service.delete(parsePatientId(req.params.id));
    res.status(204).end();
  });

  return router;
}
