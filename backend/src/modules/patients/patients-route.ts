import express from "express";
import type { Router } from "express";
import { ValidationError } from "../../shared/errors.js";
import { parsePatientInput } from "./patient-validation.js";
import type { PatientsService } from "./patients-service.js";

const MAX_INT4 = 2147483647;

// The id column is a 4-byte integer. A larger number would make Postgres
// fail with a 500, so reject it here with a clear 400.
function parseId(raw: unknown): number {
  if (typeof raw === "string" && /^\d+$/.test(raw)) {
    const id = Number(raw);
    if (id >= 1 && id <= MAX_INT4) {
      return id;
    }
  }
  throw new ValidationError("Patient id must be a positive integer", [
    { field: "id", message: "id must be a positive integer" },
  ]);
}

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
    res.json(await service.getById(parseId(req.params.id)));
  });

  router.put("/:id", async (req, res) => {
    const id = parseId(req.params.id);
    const input = parsePatientInput(req.body);
    res.json(await service.update(id, input));
  });

  router.delete("/:id", async (req, res) => {
    await service.delete(parseId(req.params.id));
    res.status(204).end();
  });

  return router;
}
