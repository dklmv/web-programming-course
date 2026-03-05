import { Hono } from "hono";
import authRoutes from "../../src/routes/auth.js";
import sessionsRoutes from "../../src/routes/sessions.js";
import adminRoutes from "../../src/routes/admin.js";

export function createTestApp() {
  const app = new Hono();

  app.get("/health", (c) => c.json({ status: "ok" }));
  app.route("/api/auth", authRoutes);
  app.route("/api/sessions", sessionsRoutes);
  app.route("/api/admin", adminRoutes);

  return app;
}
