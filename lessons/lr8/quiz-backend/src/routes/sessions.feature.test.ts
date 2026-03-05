import { sign } from "hono/jwt";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db/client.js";
import { createTestApp } from "../../tests/setup/test-app.js";
import { resetTestDb } from "../../tests/setup/test-db.js";

async function makeToken(userId: string, email: string) {
  return sign(
    {
      userId,
      email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    "test-secret",
  );
}

describe("sessions routes feature", () => {
  beforeAll(() => {
    process.env.JWT_SECRET = "test-secret";
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  it("creates session with category filter and returns only category totalQuestions", async () => {
    const app = createTestApp();
    const authRes = await app.request("/api/auth/github/callback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "test_session_category_filter" }),
    });
    const authJson = await authRes.json();
    const token = authJson.token as string;

    const categoryMath = await prisma.category.create({
      data: { name: "Math", slug: "math" },
    });
    const categoryHistory = await prisma.category.create({
      data: { name: "History", slug: "history" },
    });

    await prisma.question.createMany({
      data: [
        {
          text: "Math 1",
          type: "single-select",
          categoryId: categoryMath.id,
          correctAnswer: "A",
          points: 1,
        },
        {
          text: "Math 2",
          type: "essay",
          categoryId: categoryMath.id,
          points: 2,
        },
        {
          text: "History 1",
          type: "single-select",
          categoryId: categoryHistory.id,
          correctAnswer: "B",
          points: 1,
        },
      ],
    });

    const res = await app.request("/api/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ categoryId: categoryMath.id }),
    });

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.session.totalQuestions).toBe(2);
    expect(json.session.categoryId).toBe(categoryMath.id);
  });

  it("returns 400 when submit body sessionId does not match route id", async () => {
    const user = await prisma.user.create({
      data: {
        githubId: "gh-mismatch",
        email: "mismatch@example.com",
        name: "Mismatch User",
        role: "student",
      },
    });
    const session = await prisma.session.create({
      data: {
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const token = await makeToken(user.id, user.email);

    const app = createTestApp();
    const res = await app.request(`/api/sessions/${session.id}/submit`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sessionId: "another-session-id" }),
    });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      error: "Invalid request body",
    });
  });

  it("blocks student role from admin questions endpoint", async () => {
    const student = await prisma.user.create({
      data: {
        githubId: "gh-student-role",
        email: "student-role@example.com",
        name: "Student Role",
        role: "student",
      },
    });
    const studentToken = await makeToken(student.id, student.email);

    const app = createTestApp();
    const res = await app.request("/api/admin/questions", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${studentToken}`,
      },
    });

    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: "Forbidden" });
  });

  it("allows admin role to read admin questions endpoint", async () => {
    const admin = await prisma.user.create({
      data: {
        githubId: "gh-admin-role",
        email: "admin-role@example.com",
        name: "Admin Role",
        role: "admin",
      },
    });
    const adminToken = await makeToken(admin.id, admin.email);

    const app = createTestApp();
    const res = await app.request("/api/admin/questions", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.questions)).toBe(true);
  });
});
