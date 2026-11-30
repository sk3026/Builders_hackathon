import { randomUUID } from "node:crypto";
import express from "express";
import { saveApplication } from "./services/companyStore.js";
import streamRoutes from "./routes/streamRoutes.js";
import authRoutes from "./routes/authRoutes.js";
export function createApp() {
  const app = express();
  app.use(express.json());
  app.post("/api/applications", (request, response) => {
    const body = request.body ?? {};
    const formData =
      body.formData && typeof body.formData === "object" && !Array.isArray(body.formData)
        ? body.formData
        : body;
    const applicationFields = {
      customerEmail: body.customerEmail ?? formData.customerEmail ?? formData.email,
      fullName: body.fullName ?? formData.fullName ?? formData.name,
      dob: body.dob ?? formData.dateOfBirth ?? formData.dob,
      address: body.address ?? formData.address,
      accountType: body.accountType ?? formData.accountType,
      documentName: body.documentName ?? body.fileName,
      rawDocText: body.rawDocText ?? body.rawDocumentText,
    };

    if (
      Object.values(applicationFields).some(
        (value) => typeof value !== "string" || !value.trim(),
      )
    ) {
      response.status(400).json({
        error:
          "customerEmail, fullName, dob, address, accountType, documentName, and rawDocText are required strings.",
      });
      return;
    }

    const application = {
      id: randomUUID(),
      ...applicationFields,
      formData: {
        fullName: applicationFields.fullName,
        dateOfBirth: applicationFields.dob,
        address: applicationFields.address,
        customerEmail: applicationFields.customerEmail,
        accountType: applicationFields.accountType,
      },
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
