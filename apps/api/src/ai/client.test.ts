jest.mock("@google/genai", () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    initialized: true,
  })),
}));

import { GoogleGenAI } from "@google/genai";

describe("Gemini client configuration", () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  const mockGoogleGenAI = GoogleGenAI as jest.Mock;

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }

    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }

    jest.resetModules();
    jest.clearAllMocks();
  });

  function loadGeminiClient() {
    jest.doMock("../env", () => ({
      env: {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_MODEL: process.env.GEMINI_MODEL,
      },
    }));

    let clientModule!: typeof import("./client");

    jest.isolateModules(() => {
      clientModule = require("./client");
    });

    return clientModule;
  }

  it("initializes Gemini using the configured API key and model", () => {
    process.env.GEMINI_API_KEY = "unit-test-key";
    process.env.GEMINI_MODEL = "test-model";

    const {
      getGeminiConfiguration,
      isGeminiConfigured,
    } = loadGeminiClient();

    expect(isGeminiConfigured()).toBe(true);

    const configuration = getGeminiConfiguration();

    expect(mockGoogleGenAI).toHaveBeenCalledTimes(1);
    expect(mockGoogleGenAI).toHaveBeenCalledWith({
      apiKey: "unit-test-key",
    });

    expect(configuration.model).toBe("test-model");
    expect(configuration.client).toEqual({
      initialized: true,
    });
  });

  it("throws when the API key is missing", () => {
    delete process.env.GEMINI_API_KEY;
    process.env.GEMINI_MODEL = "test-model";

    const {
      getGeminiConfiguration,
      isGeminiConfigured,
      GeminiConfigurationError,
    } = loadGeminiClient();

    expect(isGeminiConfigured()).toBe(false);

    expect(() => getGeminiConfiguration()).toThrow(
      GeminiConfigurationError
    );

    expect(mockGoogleGenAI).not.toHaveBeenCalled();
  });

  it("uses the default model when GEMINI_MODEL is missing", () => {
    process.env.GEMINI_API_KEY = "unit-test-key";
    delete process.env.GEMINI_MODEL;

    const {
      getGeminiConfiguration,
      isGeminiConfigured,
      DEFAULT_GEMINI_MODEL,
    } = loadGeminiClient();

    expect(isGeminiConfigured()).toBe(true);

    expect(getGeminiConfiguration().model).toBe(
      DEFAULT_GEMINI_MODEL
    );

    expect(DEFAULT_GEMINI_MODEL).toBe(
      "gemini-3.5-flash-lite"
    );
  });
});