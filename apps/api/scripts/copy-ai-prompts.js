const fs = require("node:fs");
const path = require("node:path");

const sourceDirectory = path.join(__dirname, "..", "src", "ai", "prompts");
const destinationDirectory = path.join(__dirname, "..", "dist", "ai", "prompts");
const promptFiles = [
  "suggest-reply.v1.md",
  "categorize-priority.v1.md",
];

fs.mkdirSync(destinationDirectory, { recursive: true });

for (const promptFile of promptFiles) {
  fs.copyFileSync(
    path.join(sourceDirectory, promptFile),
    path.join(destinationDirectory, promptFile)
  );
}
