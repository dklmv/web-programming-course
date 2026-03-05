import { describe, expect, it } from "vitest";
import { ScoringService } from "./scoringService.js";

describe("ScoringService unit", () => {
  const service = new ScoringService();

  describe("scoreMultipleSelect", () => {
    it("returns fractional score when right and wrong picks are mixed", () => {
      const score = service.scoreMultipleSelect(["A", "B", "C"], ["A", "X", "C", "Y"]);
      expect(score).toBe(1);
    });

    it("does not reward duplicated entries in correct answer list", () => {
      const score = service.scoreMultipleSelect(["A", "A", "B"], ["A", "B"]);
      expect(score).toBe(2);
    });

    it("floors score at zero when there are only wrong picks", () => {
      const score = service.scoreMultipleSelect(["A"], ["Q", "W", "E", "R"]);
      expect(score).toBe(0);
    });

    it("keeps bonus from duplicate correct picks in student answers", () => {
      const score = service.scoreMultipleSelect(["A", "B"], ["A", "A", "Z"]);
      expect(score).toBe(1.5);
    });
  });

  describe("scoreEssay", () => {
    it("accumulates repeated criterion grades and caps by rubric max", () => {
      const score = service.scoreEssay(
        [
          { criterion: "logic", points: 1.5 },
          { criterion: "logic", points: 2.5 },
          { criterion: "structure", points: 2 },
        ],
        [
          { criterion: "logic", maxPoints: 3 },
          { criterion: "structure", maxPoints: 2 },
        ],
      );

      expect(score).toBe(5);
    });

    it("ignores unknown criteria and negative points", () => {
      const score = service.scoreEssay(
        [
          { criterion: "depth", points: 2 },
          { criterion: "bonus", points: 5 },
          { criterion: "depth", points: -3 },
        ],
        [{ criterion: "depth", maxPoints: 4 }],
      );

      expect(score).toBe(2);
    });
  });
});
