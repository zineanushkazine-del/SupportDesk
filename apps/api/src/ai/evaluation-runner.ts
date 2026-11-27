import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";

import { suggestCategoryAndPriority } from "./categorize-priority.service";

interface EvaluationTicket {
  title: string;
  description: string;
  expectedCategory: string;
  expectedPriority: "P1" | "P2" | "P3" | "P4";
}

const datasetPath = path.join(__dirname, "evaluation-dataset.json");

const dataset = JSON.parse(
  readFileSync(datasetPath, "utf8")
) as EvaluationTicket[];

async function runEvaluation() {
  let categoryCorrect = 0;
  let priorityCorrect = 0;
  let successfulPredictions = 0;
  let failures = 0;

  console.log(`Starting evaluation for ${dataset.length} tickets...\n`);

  for (const ticket of dataset) {
    try {
      const prediction = await suggestCategoryAndPriority({
        title: ticket.title,
        description: ticket.description,
      });

      successfulPredictions++;

      const categoryMatches =
        prediction.category === ticket.expectedCategory;

      const priorityMatches =
        prediction.priority === ticket.expectedPriority;

      if (categoryMatches) categoryCorrect++;
      if (priorityMatches) priorityCorrect++;

      console.log(
        `${ticket.title}\n` +
        `Category: ${prediction.category} | Expected: ${ticket.expectedCategory}\n` +
        `Priority: ${prediction.priority} | Expected: ${ticket.expectedPriority}\n`
      );
    } catch (error) {
      failures++;
      console.error(`Failed ticket: ${ticket.title}`);
      console.error(error instanceof Error ? error.message : error);
    }
  }

  const total = dataset.length;

  console.log("\n========== EVALUATION REPORT ==========");
  console.log(`Total tickets: ${total}`);
  console.log(`Successful predictions: ${successfulPredictions}`);
  console.log(`Failed predictions: ${failures}`);
  console.log(
    `Category accuracy: ${((categoryCorrect / total) * 100).toFixed(2)}%`
  );
  console.log(
    `Priority accuracy: ${((priorityCorrect / total) * 100).toFixed(2)}%`
  );
  console.log(
    `Combined accuracy: ${
      (((categoryCorrect + priorityCorrect) / (total * 2)) * 100).toFixed(2)
    }%`
  );
}

runEvaluation().catch(console.error);