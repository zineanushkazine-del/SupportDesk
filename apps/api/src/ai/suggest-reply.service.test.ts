jest.mock("../services/ticket.service", () => ({
  fetchTicketById: jest.fn(),
}));

jest.mock("../services/comment.service", () => ({
  listRecentTicketComments: jest.fn(),
}));

const mockGeminiClient = {
  models: {
    generateContentStream: jest.fn(),
  },
};

jest.mock("./client", () => ({
  getGeminiConfiguration: () => ({
    client: mockGeminiClient,
    model: "test-model",
  }),
}));

import { fetchTicketById } from "../services/ticket.service";
import { listRecentTicketComments } from "../services/comment.service";
import {
  getSuggestReplyContext,
  createSuggestReplyStream,
  SuggestReplyTicketNotFoundError,
  SuggestReplyEmptyContextError,
  SuggestReplyProviderError,
  SUGGEST_REPLY_TITLE_MAX_LENGTH,
  SUGGEST_REPLY_DESCRIPTION_MAX_LENGTH,
  SUGGEST_REPLY_COMMENT_MAX_LENGTH,
} from "./suggest-reply.service";

const mockFetchTicket = jest.mocked(fetchTicketById);
const mockListComments = jest.mocked(listRecentTicketComments);
const mockGenerateStream = jest.mocked(
  mockGeminiClient.models.generateContentStream
);

describe("Suggest Reply service", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockFetchTicket.mockResolvedValue({
      id: "ticket-1",
      title: "Payment issue",
      description: "My payment failed.",
      status: "open",
      priority: "P2",
    } as never);

    mockListComments.mockResolvedValue([
      {
        content: "Please help me resolve this.",
        createdAt: new Date("2026-01-01T10:00:00Z"),
      },
    ] as never);
  });

  describe("getSuggestReplyContext", () => {
    it("returns ticket and recent comments", async () => {
      const result = await getSuggestReplyContext(
        "ticket-1",
        "user-1",
        "agent"
      );

      expect(result.ticket.title).toBe("Payment issue");
      expect(result.recentComments[0].content).toBe(
        "Please help me resolve this."
      );
    });

    it("limits title, description, and comment lengths", async () => {
      mockFetchTicket.mockResolvedValue({
        id: "ticket-1",
        title: "T".repeat(SUGGEST_REPLY_TITLE_MAX_LENGTH + 100),
        description: "D".repeat(
          SUGGEST_REPLY_DESCRIPTION_MAX_LENGTH + 100
        ),
        status: "open",
        priority: "P2",
      } as never);

      mockListComments.mockResolvedValue([
        {
          content: "C".repeat(
            SUGGEST_REPLY_COMMENT_MAX_LENGTH + 100
          ),
          createdAt: new Date("2026-01-01T10:00:00Z"),
        },
      ] as never);

      const result = await getSuggestReplyContext(
        "ticket-1",
        "user-1",
        "agent"
      );

      expect(result.ticket.title).toHaveLength(
        SUGGEST_REPLY_TITLE_MAX_LENGTH
      );
      expect(result.ticket.description).toHaveLength(
        SUGGEST_REPLY_DESCRIPTION_MAX_LENGTH
      );
      expect(result.recentComments[0].content).toHaveLength(
        SUGGEST_REPLY_COMMENT_MAX_LENGTH
      );
    });

    it("throws when ticket does not exist", async () => {
      mockFetchTicket.mockResolvedValue(null as never);

      await expect(
        getSuggestReplyContext("ticket-1", "user-1", "agent")
      ).rejects.toBeInstanceOf(SuggestReplyTicketNotFoundError);
    });

    it("throws when ticket context is empty", async () => {
      mockFetchTicket.mockResolvedValue({
        id: "ticket-1",
        title: "",
        description: "",
        status: "open",
        priority: "P2",
      } as never);

      mockListComments.mockResolvedValue([] as never);

      await expect(
        getSuggestReplyContext("ticket-1", "user-1", "agent")
      ).rejects.toBeInstanceOf(SuggestReplyEmptyContextError);
    });
  });

  describe("createSuggestReplyStream", () => {
    it("streams reply text and completion", async () => {
      mockGenerateStream.mockResolvedValue({
        async *[Symbol.asyncIterator]() {
          yield { text: "Hello, " };
          yield { text: "we can help." };
        },
      } as never);

      const stream = await createSuggestReplyStream(
        {
          ticket: {
            id: "ticket-1",
            title: "Payment issue",
            description: "Payment failed.",
            status: "open",
            priority: "P2",
          },
          recentComments: [],
        },
        new AbortController().signal
      );

      const events = [];

      for await (const event of stream) {
        events.push(event);
      }

      expect(events).toEqual([
        { type: "delta", text: "Hello, " },
        { type: "delta", text: "we can help." },
        { type: "completed", usage: null },
      ]);
    });

    it("throws a safe error when provider fails to start", async () => {
      mockGenerateStream.mockRejectedValue(
        new Error("Provider internal error")
      );

      await expect(
        createSuggestReplyStream(
          {
            ticket: {
              id: "ticket-1",
              title: "Issue",
              description: "Details",
              status: "open",
              priority: "P2",
            },
            recentComments: [],
          },
          new AbortController().signal
        )
      ).rejects.toBeInstanceOf(SuggestReplyProviderError);
    });

    it("emits provider_error when stream fails", async () => {
      mockGenerateStream.mockResolvedValue({
        async *[Symbol.asyncIterator]() {
          yield { text: "Partial reply" };
          throw new Error("Provider interrupted");
        },
      } as never);

      const stream = await createSuggestReplyStream(
        {
          ticket: {
            id: "ticket-1",
            title: "Issue",
            description: "Details",
            status: "open",
            priority: "P2",
          },
          recentComments: [],
        },
        new AbortController().signal
      );

      const events = [];

      for await (const event of stream) {
        events.push(event);
      }

      expect(events[events.length - 1]).toEqual({
        type: "provider_error",
        usage: null,
      });
    });
  });
});