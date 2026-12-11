import cors from "cors";
import express from "express";
import type { Express } from "express";
import type { Config } from "./shared/config.js";
import { healthRouter } from "./shared/health-route.js";

export function createApp(config: Config): Express {
  const app = express();

  // CORS is limited to the local frontend origin (docs/02, section 9).
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.use("/api", healthRouter);

  return app;
}
