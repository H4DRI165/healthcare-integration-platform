import express from "express";
import type { Router } from "express";

export const healthRouter: Router = express.Router();

// Sub-phase 2.2 adds the database check to this response.
healthRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
