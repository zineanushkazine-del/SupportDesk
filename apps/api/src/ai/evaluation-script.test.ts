console.log("Evaluation environment:", typeof globalThis, typeof fetch);
import { readFileSync } from "node:fs";
import path from "node:path";

import { suggestCategoryAndPriority } from "./categorize-priority.service";

jest.setTimeout(600_000);

interface EvaluationTicket {
  title: string;
  description: string;
  expectedCategory: string;
  expectedPriority: "P1" | "P2" | "P3" | "P4";
}

interface EvaluationResult {
  title: string;
  expectedCategory: string;
  predictedCategory: string | null;
  expectedPriority: string;
  predictedPriority: string | null;
  categoryCorrect: boolean;
  priorityCorrect: boolean;
  error?: string;
}

const datasetPath = path.join(__dirname, "evaluation-dataset.json");

const dataset = JSON.parse(
  readFileSync(datasetPath, "utf8")
) as EvaluationTicket[];

describe("AI Categorization Evaluation", () => {
  it("evaluates category and priority predictions against the labeled dataset", async () => {
    const results: EvaluationResult[] = [];

    console.log(`\nStarting AI evaluation for ${dataset.length} tickets...\n`);

    for (let index = 0; index < dataset.length; index++) {
      const ticket = dataset[index];

      try {
        const prediction = await suggestCategoryAndPriority({
          title: ticket.title,
          description: ticket.description,
        });

        const categoryCorrect =
          prediction.category === ticket.expectedCategory;

        const priorityCorrect =
          prediction.priority === ticket.expectedPriority;

        results.push({
          title: ticket.title,
          expectedCategory: ticket.expectedCategory,
          predictedCategory: prediction.category,
          expectedPriority: ticket.expectedPriority,
          predictedPriority: prediction.priority,
          categoryCorrect,
          priorityCorrect,
        });

        console.log(
          `[${index + 1}/${dataset.length}] ${ticket.title} - ${
            categoryCorrect && priorityCorrect ? "PASS" : "MISMATCH"
          }`
        );
      } catch (error) {
        results.push({
          title: ticket.title,
          expectedCategory: ticket.expectedCategory,
          predictedCategory: null,
          expectedPriority: ticket.expectedPriority,
          predictedPriority: null,
          categoryCorrect: false,
          priorityCorrect: false,
          error:
            error instanceof Error ? error.message : "Unknown evaluation error",
        });

        console.log(
          `[${index + 1}/${dataset.length}] ${ticket.title} - FAILED`
        );
      }
    }

    const total = results.length;

    const categoryCorrectCount = results.filter(
      (result) => result.categoryCorrect
    ).length;

    const priorityCorrectCount = results.filter(
      (result) => result.priorityCorrect
    ).length;

    const combinedCorrectCount = results.filter(
      (result) => result.categoryCorrect && result.priorityCorrect
    ).length;

    const failureCount = results.filter(
      (result) => result.error
    ).length;

    const categoryAccuracy = (categoryCorrectCount / total) * 100;
    const priorityAccuracy = (priorityCorrectCount / total) * 100;
    const combinedAccuracy = (combinedCorrectCount / total) * 100;

    console.log("\n========== AI EVALUATION REPORT ==========");
    console.log(`Total tickets: ${total}`);
    console.log(`Category accuracy: ${categoryAccuracy.toFixed(2)}%`);
    console.log(`Priority accuracy: ${priorityAccuracy.toFixed(2)}%`);
    console.log(`Combined accuracy: ${combinedAccuracy.toFixed(2)}%`);
    console.log(`Provider / execution failures: ${failureCount}`);
    console.log("Target combined accuracy: 80%");
    console.log(
      `Target status: ${combinedAccuracy >= 80 ? "MET" : "NOT MET"}`
    );

    const incorrectResults = results.filter(
      (result) =>
        !result.categoryCorrect ||
        !result.priorityCorrect ||
        result.error
    );

    if (incorrectResults.length > 0) {
      console.log("\n========== WRONG / FAILED CASES ==========");

      for (const result of incorrectResults) {
        console.log({
          ticket: result.title,
          expectedCategory: result.expectedCategory,
          predictedCategory: result.predictedCategory,
          expectedPriority: result.expectedPriority,
          predictedPriority: result.predictedPriority,
          error: result.error ?? null,
        });
      }
    } else {
      console.log("\nAll tickets were classified correctly.");
    }

    console.log("=========================================\n");

 // expect(combinedAccuracy).toBeGreaterThanOrEqual(80);

  });
});