import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import db from "./db.js";
import streamRoutes from "./routes/streamRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const frontendDirectory = resolve(currentDirectory, "../../Frontend/dist");
const frontendIndex = resolve(frontendDirectory, "index.html");

export function createApp() {
  const app = express();
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json());

  app.get("/api/health", (_req, res, next) => {
    try {
      db.prepare("SELECT 1").get();
      res.json({ status: "ok" });
    } catch (error) {
      next(error);
    }
  });

  app.use(streamRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/applications", applicationRoutes);

  app.use(express.static(frontendDirectory));
  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      req.path === "/api" ||
      req.path.startsWith("/api/") ||
      !existsSync(frontendIndex)
    ) {
      next();
      return;
    }
    res.sendFile(frontendIndex, (error) => {
      if (error) next(error);
    });
  });

  app.use((error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const errorStatus = error.status ?? error.statusCode;
    const status = Number.isInteger(errorStatus) ? errorStatus : 500;
    res.status(status).json({
      error: status >= 500 ? "The request could not be completed." : error.message,
    });
  });

  return app;
}

const app = createApp();
export default app;
