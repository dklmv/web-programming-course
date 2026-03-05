import { beforeEach, describe, expect, it, vi } from "vitest";

const { transactionMock, txMock, scoreMultipleSelectMock } = vi.hoisted(() => ({
  transactionMock: vi.fn(),
  txMock: {
    session: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    question: {
      findUnique: vi.fn(),
    },
    answer: {
      upsert: vi.fn(),
    },
  },
  scoreMultipleSelectMock: vi.fn(),
}));

vi.mock("../db/client.js", () => ({
  prisma: {
    $transaction: transactionMock,
  },
}));

vi.mock("./scoringService.js", () => ({
  scoringService: {
    scoreMultipleSelect: scoreMultipleSelectMock,
  },
}));

import { SessionService } from "./sessionService.js";

describe("SessionService unit (Prisma mocked)", () => {
  const service = new SessionService();

  beforeEach(() => {
    vi.clearAllMocks();
    transactionMock.mockImplementation(async (callback: (tx: typeof txMock) => unknown) => callback(txMock));
  });

  it("throws when session does not exist and does not query question", async () => {
    txMock.session.findUnique.mockResolvedValueOnce(null);

    await expect(service.submitAnswer("s1", "q1", "A")).rejects.toThrow("Session not found");
    expect(txMock.question.findUnique).not.toHaveBeenCalled();
    expect(txMock.answer.upsert).not.toHaveBeenCalled();
  });

  it("marks session as expired and throws for expired session", async () => {
    txMock.session.findUnique.mockResolvedValueOnce({
      id: "s1",
      status: "in_progress",
      expiresAt: new Date(Date.now() - 1000),
    });
    txMock.session.update.mockResolvedValueOnce({ id: "s1", status: "expired" });

    await expect(service.submitAnswer("s1", "q1", "A")).rejects.toThrow("Session expired");
    expect(txMock.session.update).toHaveBeenCalledWith({
      where: { id: "s1" },
      data: { status: "expired" },
    });
  });

  it("delegates multiple-select scoring and persists computed score", async () => {
    txMock.session.findUnique.mockResolvedValueOnce({
      id: "s1",
      status: "in_progress",
      expiresAt: new Date(Date.now() + 1000 * 60),
    });
    txMock.question.findUnique.mockResolvedValueOnce({
      id: "q1",
      type: "multiple-select",
      points: 3,
      correctAnswer: ["A", "B"],
    });
    scoreMultipleSelectMock.mockReturnValueOnce(1.5);
    txMock.answer.upsert.mockResolvedValueOnce({ id: "a1", score: 1.5, isCorrect: false });

    await service.submitAnswer("s1", "q1", ["A", "X"]);

    expect(scoreMultipleSelectMock).toHaveBeenCalledWith(["A", "B"], ["A", "X"]);
    expect(txMock.answer.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          sessionId_questionId: { sessionId: "s1", questionId: "q1" },
        },
        update: expect.objectContaining({ score: 1.5, isCorrect: false }),
      }),
    );
  });
});
