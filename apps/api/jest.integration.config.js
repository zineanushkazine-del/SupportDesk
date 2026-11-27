module.exports = {
  rootDir: "../..",
  preset: "ts-jest",
  testEnvironment: "node",
  setupFiles: ["<rootDir>/apps/api/test-env.js"],
  testMatch: ["<rootDir>/apps/api/src/integration/**/*.integration.test.ts"],
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
};
