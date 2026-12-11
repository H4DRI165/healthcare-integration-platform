import express from "express";
import type { Router } from "express";
import { parseLogFilter } from "./log-validation.js";
import type { LogsService } from "./logs-service.js";

// HTTP only: parse the filter, call the service, shape the response.
export function createLogsRouter(service: LogsService): Router {
  const router = express.Router();

  router.get("/", async (req, res) => {
    res.json(await service.list(parseLogFilter(req.query)));
  });

  return router;
}
