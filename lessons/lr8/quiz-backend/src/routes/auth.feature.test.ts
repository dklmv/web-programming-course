import { sign } from "hono/jwt";
import { testClient } from "hono/testing";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { createTestApp } from "../../tests/setup/test-app.js";
import { resetTestDb } from "../../tests/setup/test-db.js";

type AuthMeClient = {
  api: {
    auth: {
      me: {
        $get: (
          args: Record<string, never>,
          options: { headers: { Authorization: string } },
        ) => Promise<Response>;
      };
    };
  };
};

describe("auth routes feature", () => {
  beforeAll(() => {
    process.env.JWT_SECRET = "test-secret";
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  it("returns 400 for malformed callback payload", async () => {
    const app = createTestApp();

    const res = await app.request("/api/auth/github/callback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "" }),
    });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      error: "Invalid request body",
    });
  });

  it("upserts existing user by githubId on callback", async () => {
    await prisma.user.create({
      data: {
        githubId: "123456",
        email: "old@example.com",
        name: "Old Name",
        role: "student",
      },
    });

    const app = createTestApp();
    const res = await app.request("/api/auth/github/callback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "test_relogin" }),
    });

    expect(res.status).toBe(200);

    const saved = await prisma.user.findUnique({ where: { githubId: "123456" } });
    expect(saved).toMatchObject({
      email: "testuser@example.com",
      name: "Test User",
    });
  });

  it("reads current user via testClient with a valid token", async () => {
    const user = await prisma.user.create({
      data: {
        githubId: "gh-auth-client",
        email: "client@example.com",
        name: "Client User",
        role: "student",
      },
    });
    const token = await sign(
      {
        userId: user.id,
        email: user.email,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      },
      "test-secret",
    );

    const client = testClient(createTestApp()) as AuthMeClient;
    const res = await client.api.auth.me.$get(
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.user).toMatchObject({
      id: user.id,
      email: "client@example.com",
      githubId: "gh-auth-client",
    });
  });
});
