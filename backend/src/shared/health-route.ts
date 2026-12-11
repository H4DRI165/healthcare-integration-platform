import express from "express";
import type { Router } from "express";
import type { Db } from "./database.js";

export function createHealthRouter(db: Db): Router {
  const router = express.Router();

  router.get("/health", async (_req, res) => {
    try {
      await db.query("SELECT 1");
      res.json({ status: "ok", database: "ok" });
    } catch (error) {
      // Log the message only. Never send internal details to the client.
      const reason = error instanceof Error ? error.message : "unknown error";
      console.error("Health check: database unreachable:", reason);
      res.status(500).json({ status: "error", database: "unreachable" });
    }
  });

  return router;
}
