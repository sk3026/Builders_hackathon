import { Router } from "express";
import { getApplication, saveApplication } from "../services/companyStore.js";
import { runReActVerification } from "../services/reactVerifier.js";

const router = Router();

function sendEvent(response, eventName, data) {
  response.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
}

router.get("/api/applications/:id/stream", async (request, response) => {
  const application = getApplication(request.params.id);
  if (!application) {
    response.status(404).json({ error: "Application not found." });
    return;
  }

  response.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  response.flushHeaders();

  let clientDisconnected = false;
  response.on("close", () => {
    clientDisconnected = true;
  });

  try {
    const result = await runReActVerification(application, (step) => {
      if (!clientDisconnected && !response.writableEnded) {
        sendEvent(response, "step", step);
      }
    });

    saveApplication({
      ...application,
      verificationResult: result,
      status: result.status,
    });

    if (!clientDisconnected && !response.writableEnded) {
      sendEvent(response, "complete", {
        applicationId: application.id,
        ...result,
      });
      response.end();
    }
  } catch (error) {
    console.error("Application verification stream failed:", error);
    saveApplication({
      ...application,
      verificationError:
        error instanceof Error ? error.message : "Verification failed.",
    });
    if (!clientDisconnected && !response.writableEnded) {
      sendEvent(response, "error", {
        error:
          error instanceof Error
            ? error.message
            : "Verification could not be completed.",
      });
      response.end();
    }
  }
});

export default router;
