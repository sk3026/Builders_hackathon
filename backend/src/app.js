import express from "express";
import streamRoutes from "./routes/streamRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
export function createApp() {
  const app = express();
  app.use(express.json());
  
  app.use(streamRoutes);
  app.use("/api/auth",authRoutes);
  app.use("/api/applications", applicationRoutes);
  return app;
}

const app = createApp();
export default app;
