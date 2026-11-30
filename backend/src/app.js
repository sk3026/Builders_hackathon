import { randomUUID } from "node:crypto";
import express from "express";
import { saveApplication } from "./services/companyStore.js";
import streamRoutes from "./routes/streamRoutes.js";
import authRoutes from "./routes/authRoutes.js";
export function createApp() {
  const app = express();
  app.use(express.json());
  app.post("/api/applications", (request, response) => {
    const { formData, rawDocText } = request.body ?? {};
    if (
      !formData ||
      typeof formData !== "object" ||
      Array.isArray(formData) ||
      typeof rawDocText !== "string"
    ) {
      response.status(400).json({
        error: "formData must be an object and rawDocText must be a string.",
      });
      return;
    }

    const application = {
      id: randomUUID(),
      formData,
      rawDocText,
      status: "SUBMITTED",
    };
    saveApplication(application);
    response.status(201).json({
      id: application.id,
      status: application.status,
    });
  });
  app.use(streamRoutes);
  app.use("/api/auth",authRoutes);
  return app;
}

const app = createApp();
export default app;
