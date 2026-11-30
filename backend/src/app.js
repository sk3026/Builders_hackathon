import express from "express";
import streamRoutes from "./routes/streamRoutes.js";
import authRoutes from "./routes/authRoutes.js";
export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(streamRoutes);
  app.use("/api/auth",authRoutes);
  return app;
}

const app = createApp();
export default app;
