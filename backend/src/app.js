import express from "express";
import streamRoutes from "./routes/streamRoutes.js";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(streamRoutes);
  return app;
}

const app = createApp();
export default app;
