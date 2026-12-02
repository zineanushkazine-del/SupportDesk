jest.mock("../repositories/ticket.repository", () => ({
  getTicketCategoryOptions: jest.fn(),
}));

const mockGeminiClient = {
  models: {
    generateContent: jest.fn(),
  },
};

jest.mock("./client", () => ({
  getGeminiConfiguration: () => ({
    client: mockGeminiClient,
    model: "test-model",
  }),
}));

import { getTicketCategoryOptions } from "../repositories/ticket.repository";
import {
  CategorizePriorityOutputError,
  CategorizePriorityProviderError,
  CATEGORIZE_PRIORITY_PROMPT_VERSION,
  CATEGORIZE_TITLE_MAX_LENGTH,
  CATEGORIZE_DESCRIPTION_MAX_LENGTH,
  maskPersonalInformation,
  suggestCategoryAndPriority,
} from "./categorize-priority.service";

const mockGetTicketCategoryOptions = jest.mocked(
  getTicketCategoryOptions
);

const mockGenerateContent = jest.mocked(
  mockGeminiClient.models.generateContent
);

describe("suggestCategoryAndPriority", () => {
  let consoleInfoSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();

    consoleInfoSpy = jest
      .spyOn(console, "info")
      .mockImplementation(() => {});

    mockGetTicketCategoryOptions.mockResolvedValue([
      "Account",
      "Billing",
    ]);

    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        category: "Billing",
        priority: "P2",
        rationale: "The ticket reports a payment failure.",
      }),
      usageMetadata: {
        promptTokenCount: 70,
        candidatesTokenCount: 18,
        totalTokenCount: 88,
      },
    } as never);
  });

  afterEach(() => {
    consoleInfoSpy.mockRestore();
  });

  it("returns a validated category and priority from Gemini", async () => {
    await expect(
      suggestCategoryAndPriority({
        title: "Payment failed",
        description: "My latest payment was declined.",
      })
    ).resolves.toEqual({
      category: "Billing",
      priority: "P2",
      rationale: "The ticket reports a payment failure.",
      categoryOptions: ["Account", "Billing"],
    });

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);

    const request = mockGenerateContent.mock.calls[0][0];

    expect(request.model).toBe("test-model");
    expect(request.contents).toEqual(expect.any(String));

    expect(request.config).toEqual(
      expect.objectContaining({
        abortSignal: expect.any(AbortSignal),
        responseMimeType: "application/json",
        systemInstruction: expect.any(String),
      })
    );

    const sentContent = JSON.parse(request.contents as string);

    expect(sentContent).toEqual(
      expect.objectContaining({
        ticket: {
          title: "Payment failed",
          description: "My latest payment was declined.",
        },
        categoryOptions: ["Account", "Billing"],
        priorityLabels: {
          P1: "Urgent",
          P2: "High",
          P3: "Normal",
          P4: "Low",
        },
      })
    );

    expect(consoleInfoSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        `"promptVersion":"${CATEGORIZE_PRIORITY_PROMPT_VERSION}"`
      )
    );
  });

  it("rejects a category not supplied by the backend", async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        category: "Invented category",
        priority: "P3",
        rationale: "A rationale.",
      }),
      usageMetadata: null,
    } as never);

    await expect(
      suggestCategoryAndPriority({
        title: "Issue",
        description: "Details",
      })
    ).rejects.toBeInstanceOf(CategorizePriorityOutputError);
  });

  it("allows null category when no categories are configured", async () => {
    mockGetTicketCategoryOptions.mockResolvedValue([]);

    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        category: null,
        priority: "P4",
        rationale: "The ticket describes a minor issue.",
      }),
      usageMetadata: null,
    } as never);

    await expect(
      suggestCategoryAndPriority({
        title: "Question",
        description: "Details",
      })
    ).resolves.toMatchObject({
      category: null,
      priority: "P4",
      categoryOptions: [],
    });
  });

  it("rejects malformed JSON output", async () => {
    mockGenerateContent.mockResolvedValue({
      text: "not JSON",
      usageMetadata: null,
    } as never);

    await expect(
      suggestCategoryAndPriority({
        title: "Issue",
        description: "Details",
      })
    ).rejects.toBeInstanceOf(CategorizePriorityOutputError);
  });

  it("rejects an invalid priority", async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        category: "Billing",
        priority: "P5",
        rationale: "Invalid priority.",
      }),
      usageMetadata: null,
    } as never);

    await expect(
      suggestCategoryAndPriority({
        title: "Issue",
        description: "Details",
      })
    ).rejects.toBeInstanceOf(CategorizePriorityOutputError);
  });

  it("rejects missing required output fields", async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        category: "Billing",
        priority: "P2",
      }),
      usageMetadata: null,
    } as never);

    await expect(
      suggestCategoryAndPriority({
        title: "Issue",
        description: "Details",
      })
    ).rejects.toBeInstanceOf(CategorizePriorityOutputError);
  });

  it("sanitizes provider errors", async () => {
    mockGenerateContent.mockRejectedValue(
      new Error("provider internals")
    );

    await expect(
      suggestCategoryAndPriority({
        title: "Issue",
        description: "Details",
      })
    ).rejects.toBeInstanceOf(CategorizePriorityProviderError);
  });

  it("masks common personal information", () => {
    const input =
      "Contact me at test@example.com or 9876543210. PAN ABCDE1234F.";

    const result = maskPersonalInformation(input);

    expect(result).toContain("[REDACTED_EMAIL]");
    expect(result).toContain("[REDACTED_PHONE]");
    expect(result).toContain("[REDACTED_PAN]");

    expect(result).not.toContain("test@example.com");
    expect(result).not.toContain("9876543210");
    expect(result).not.toContain("ABCDE1234F");
  });

  it("limits ticket title and description before sending to Gemini", async () => {
    const title = "T".repeat(CATEGORIZE_TITLE_MAX_LENGTH + 50);
    const description = "D".repeat(
      CATEGORIZE_DESCRIPTION_MAX_LENGTH + 100
    );

    await suggestCategoryAndPriority({
      title,
      description,
    });

    const request = mockGenerateContent.mock.calls[0][0];
    const sentContent = JSON.parse(request.contents as string);

    expect(sentContent.ticket.title).toHaveLength(
      CATEGORIZE_TITLE_MAX_LENGTH
    );

    expect(sentContent.ticket.description).toHaveLength(
      CATEGORIZE_DESCRIPTION_MAX_LENGTH
    );
  });
});