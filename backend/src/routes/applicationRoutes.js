import { randomUUID } from "node:crypto";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { PDFParse } from "pdf-parse";
import db from "../db.js";
import {
  getApplication,
  saveApplication,
  updateApplication
} from "../services/companyStore.js";
import { requireRole } from "./authRoutes.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const isPdf = extension === ".pdf" && file.mimetype === "application/pdf";
    const isTxt = extension === ".txt" && file.mimetype === "text/plain";

    if (!isPdf && !isTxt) {
      const error = new Error("Upload a PDF or TXT document");
      error.status = 400;
      return callback(error);
    }

    return callback(null, true);
  }
});

const selectApplicationIds = db.prepare(`
  SELECT id
  FROM applications
  ORDER BY created_at DESC
`);

const insertAuditLog = db.prepare(`
  INSERT INTO audit_logs (
    id,
    application_id,
    action,
    details_json,
    timestamp
  ) VALUES (?, ?, ?, ?, ?)
`);

const upsertCustomerRecord = db.prepare(`
  INSERT INTO company_customer_records (
    customer_email,
    full_name,
    dob,
    address,
    account_type,
    source_application_id,
    updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(customer_email) DO UPDATE SET
    full_name = excluded.full_name,
    dob = excluded.dob,
    address = excluded.address,
    account_type = excluded.account_type,
    source_application_id = excluded.source_application_id,
    updated_at = excluded.updated_at
`);

function writeAuditLog(applicationId, action, details) {
  insertAuditLog.run(
    randomUUID(),
    applicationId,
    action,
    JSON.stringify(details),
    new Date().toISOString()
  );
}

async function extractDocumentText(file) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (extension === ".txt") {
    const text = file.buffer.toString("utf8").trim();

    if (!text) {
      const error = new Error("The TXT document is empty");
      error.status = 422;
      throw error;
    }

    return text;
  }

  const parser = new PDFParse({ data: file.buffer });

  try {
    const result = await parser.getText();
    const text = result.text?.trim();

    if (!text) {
      const error = new Error(
        "No text found. Scanned PDFs need OCR, which is not implemented."
      );
      error.status = 422;
      throw error;
    }

    return text;
  } finally {
    await parser.destroy();
  }
}

function publicApplication(application) {
  const { rawDocText, ...safeApplication } = application;
  const verificationResult = application.verificationResult;
  return {
    ...safeApplication,
    aiReport: verificationResult?.aiReport ?? null,
    deterministicChecks: verificationResult?.deterministicChecks ?? null,
    reasoningTrace: verificationResult?.trace ?? [],
  };
}

router.post(
  "/",
  requireRole("CUSTOMER"),
  upload.single("document"),
  async (req, res, next) => {
    try {
      const { fullName, dob, address, accountType, previousApplicationId } =
        req.body ?? {};

      if (
        !fullName?.trim() ||
        !dob?.trim() ||
        !address?.trim() ||
        !accountType?.trim()
      ) {
        return res.status(400).json({
          error: "fullName, dob, address, and accountType are required"
        });
      }

      if (!req.file) {
        return res.status(400).json({
          error: "A PDF or TXT document is required"
        });
      }

      const previousId = previousApplicationId?.trim() || null;

      if (previousId) {
        const previous = getApplication(previousId);

        if (
          !previous ||
          previous.customerEmail !== req.user.email ||
          previous.status !== "CLARIFICATION_REQUESTED"
        ) {
          return res.status(400).json({
            error: "Invalid application to resubmit"
          });
        }
      }

      const rawDocText = await extractDocumentText(req.file);
      const now = new Date().toISOString();

      const application = {
        id: randomUUID(),
        customerEmail: req.user.email,
        fullName: fullName.trim(),
        dob: dob.trim(),
        address: address.trim(),
        accountType: accountType.trim(),
        documentName: path.basename(req.file.originalname),
        rawDocText,
        formData: {
          customerEmail: req.user.email,
          fullName: fullName.trim(),
          dateOfBirth: dob.trim(),
          address: address.trim(),
          accountType: accountType.trim()
        },
        status: "SUBMITTED",
        storedInCompanyDb: false,
        verificationResult: null,
        verificationError: null,
        finalMessage: null,
        previousApplicationId: previousId,
        createdAt: now,
        updatedAt: now,
        decidedAt: null
      };

      const saveSubmission = db.transaction(() => {
        saveApplication(application);
        writeAuditLog(application.id, "SUBMISSION", {
          actor: req.user.email,
          status: application.status,
          previousApplicationId: previousId
        });
      });

      saveSubmission();

      return res.status(201).json({
        applicationId: application.id,
        status: application.status
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  "/",
  requireRole("REVIEWER"),
  (req, res, next) => {
    try {
      const applications = selectApplicationIds
        .all()
        .map(({ id }) => getApplication(id))
        .filter(Boolean)
        .map(publicApplication);

      return res.json(applications);
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  "/:id",
  requireRole("CUSTOMER", "REVIEWER"),
  (req, res, next) => {
    try {
      const application = getApplication(req.params.id);

      if (
        !application ||
        (
          req.user.role === "CUSTOMER" &&
          application.customerEmail !== req.user.email
        )
      ) {
        return res.status(404).json({ error: "Application not found" });
      }

      return res.json(publicApplication(application));
    } catch (error) {
      return next(error);
    }
  }
);

router.post(
  "/:id/decision",
  requireRole("REVIEWER"),
  (req, res, next) => {
    try {
      const { decision, finalMessage = "" } = req.body ?? {};
      const allowedDecisions = new Set([
        "APPROVED",
        "CLARIFICATION_REQUESTED",
        "ESCALATED"
      ]);

      if (!allowedDecisions.has(decision)) {
        return res.status(400).json({
          error:
            "decision must be APPROVED, CLARIFICATION_REQUESTED, or ESCALATED"
        });
      }

      if (typeof finalMessage !== "string" || finalMessage.length > 2000) {
        return res.status(400).json({
          error: "finalMessage must be a string up to 2000 characters"
        });
      }

      const application = getApplication(req.params.id);

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      if (application.status === "PROCESSING") {
        return res.status(409).json({
          error: "Wait for verification to finish before deciding"
        });
      }

      const now = new Date().toISOString();

      const saveDecision = db.transaction(() => {
        const updated = updateApplication(application.id, {
          status: decision,
          finalMessage: finalMessage.trim(),
          storedInCompanyDb: decision === "APPROVED",
          decidedAt: now,
          updatedAt: now
        });

        if (decision === "APPROVED") {
          upsertCustomerRecord.run(
            updated.customerEmail,
            updated.fullName,
            updated.dob,
            updated.address,
            updated.accountType,
            updated.id,
            now
          );
        }

        writeAuditLog(application.id, "HUMAN_DECISION", {
          actor: req.user.email,
          decision,
          finalMessage: finalMessage.trim()
        });

        return updated;
      });

      const updatedApplication = saveDecision();
      return res.json(publicApplication(updatedApplication));
    } catch (error) {
      return next(error);
    }
  }
);

export default router;