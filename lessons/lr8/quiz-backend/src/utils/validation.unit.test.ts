import { describe, expect, it } from "vitest";
import {
  AdminQuestionParamSchema,
  AnswerSchema,
  PaginationQuerySchema,
  QuestionBatchSchema,
  QuestionSchema,
  SessionParamSchema,
  SubmitSessionSchema,
  UpdateQuestionSchema,
  githubCallbackSchema,
} from "./validation.js";

describe("validation schemas unit", () => {
  it("parses valid github callback payload", () => {
    const parsed = githubCallbackSchema.safeParse({ code: "oauth-code-123" });
    expect(parsed.success).toBe(true);
  });

  it("rejects callback payload with empty code", () => {
    const parsed = githubCallbackSchema.safeParse({ code: "" });
    expect(parsed.success).toBe(false);
  });

  it("accepts session params with non-empty id", () => {
    const parsed = SessionParamSchema.safeParse({ id: "session_1" });
    expect(parsed.success).toBe(true);
  });

  it("rejects answer payload with invalid userAnswer array item type", () => {
    const parsed = AnswerSchema.safeParse({
      sessionId: "s1",
      questionId: "q1",
      userAnswer: ["A", 42],
    });
    expect(parsed.success).toBe(false);
  });

  it("applies default points for question schema", () => {
    const parsed = QuestionSchema.safeParse({
      text: "What is API?",
      type: "essay",
      categoryId: "cat_1",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.points).toBe(1);
    }
  });

  it("rejects invalid partial payload in question update schema", () => {
    const parsed = UpdateQuestionSchema.safeParse({ text: "" });
    expect(parsed.success).toBe(false);
  });

  it("coerces pagination query from strings", () => {
    const parsed = PaginationQuerySchema.safeParse({ page: "2", limit: "15" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(2);
      expect(parsed.data.limit).toBe(15);
    }
  });

  it("rejects pagination query with too large limit", () => {
    const parsed = PaginationQuerySchema.safeParse({ page: 1, limit: 101 });
    expect(parsed.success).toBe(false);
  });

  it("rejects empty batch questions payload", () => {
    const parsed = QuestionBatchSchema.safeParse({ questions: [] });
    expect(parsed.success).toBe(false);
  });

  it("uses default skipDuplicates in batch schema", () => {
    const parsed = QuestionBatchSchema.safeParse({
      questions: [
        {
          text: "Choose right option",
          type: "single-select",
          categoryId: "cat_1",
          correctAnswer: "A",
          points: 2,
        },
      ],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.skipDuplicates).toBe(true);
    }
  });

  it("accepts optional submitSession body without sessionId", () => {
    const parsed = SubmitSessionSchema.safeParse({});
    expect(parsed.success).toBe(true);
  });

  it("rejects admin question params with empty id", () => {
    const parsed = AdminQuestionParamSchema.safeParse({ id: "" });
    expect(parsed.success).toBe(false);
  });
});
