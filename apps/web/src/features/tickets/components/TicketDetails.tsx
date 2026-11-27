import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  addTicketComment,
  getTicketById,
  getTicketComments,
  streamSuggestedReply,
  suggestTicketCategoryAndPriority,
  updateTicket,
  type TicketCategorizationSuggestion,
  type TicketComment,
  type TicketDetails as TicketDetailsData,
  type TicketPriority,
  type TicketStatus,
  type TicketUpdateInput,
} from "../api/tickets.api";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";
import Badge from "../../../components/ui/Badge";
import StatusMessage from "../../../components/ui/StatusMessage";
import "./TicketDetails.css";

function formatPriority(priority: TicketDetailsData["priority"]) {
  const labels = {
    P1: "Urgent",
    P2: "High",
    P3: "Normal",
    P4: "Low",
  } satisfies Record<TicketDetailsData["priority"], string>;

  return `${priority} - ${labels[priority]}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

const ticketStatuses: TicketStatus[] = [
  "open",
  "in_progress",
  "waiting_on_customer",
  "resolved",
  "closed",
];
const ticketPriorities: TicketPriority[] = ["P1", "P2", "P3", "P4"];

export default function TicketDetails({
  adminMode = false,
  agentMode = false,
  canSuggestReply = adminMode || agentMode,
}: {
  adminMode?: boolean;
  agentMode?: boolean;
  canSuggestReply?: boolean;
}) {
  const { ticketId } = useParams<{ ticketId: string }>();
  const location = useLocation();
  const routeState = location.state;
  const returnTo =
    routeState &&
    typeof routeState === "object" &&
    "returnTo" in routeState &&
    routeState.returnTo === "/agent/all-tickets"
      ? "/agent/all-tickets"
      : "/agent/tickets";

  return (
    <TicketDetailsPage
      key={ticketId ?? "missing"}
      ticketId={ticketId}
      adminMode={adminMode}
      agentMode={agentMode}
      returnTo={returnTo}
      canSuggestReply={canSuggestReply}
    />
  );
}

function TicketDetailsPage({
  ticketId,
  adminMode,
  agentMode,
  returnTo,
  canSuggestReply,
}: {
  ticketId: string | undefined;
  adminMode: boolean;
  agentMode: boolean;
  returnTo: string;
  canSuggestReply: boolean;
}) {
  const [ticket, setTicket] = useState<TicketDetailsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentSubmitError, setCommentSubmitError] = useState<string | null>(
    null
  );
  const [suggestReplyError, setSuggestReplyError] = useState<string | null>(
    null
  );
  const [suggestingReply, setSuggestingReply] = useState(false);
  const [suggestedReplyDraft, setSuggestedReplyDraft] = useState("");
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [triageSuggestion, setTriageSuggestion] =
    useState<TicketCategorizationSuggestion | null>(null);
  const [triageMessage, setTriageMessage] = useState<string | null>(null);
  const [agentTicketDraft, setAgentTicketDraft] = useState<{
    ticketId: string;
    status: TicketStatus;
    priority: TicketPriority;
  } | null>(null);
  const [ticketSaving, setTicketSaving] = useState(false);
  const [ticketUpdateError, setTicketUpdateError] = useState<string | null>(
    null
  );
  const [ticketUpdateMessage, setTicketUpdateMessage] = useState<string | null>(
    null
  );
  const commentRequestId = useRef(0);
  const suggestAbortController = useRef<AbortController | null>(null);
  const currentTicketDraft =
    ticket && agentTicketDraft?.ticketId === ticket.id
      ? agentTicketDraft
      : null;

  useEffect(
    () => () => {
      suggestAbortController.current?.abort();
      suggestAbortController.current = null;
    },
    []
  );

  const refreshComments = async () => {
    const requestId = ++commentRequestId.current;

    if (!ticketId) {
      setCommentsError("A ticket ID was not provided.");
      return;
    }

    setCommentsLoading(true);
    setCommentsError(null);

    try {
      const ticketComments = await getTicketComments(ticketId);
      if (commentRequestId.current === requestId) {
        setComments(ticketComments);
      }
    } catch (requestError) {
      if (commentRequestId.current === requestId) {
        setCommentsError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the conversation."
        );
      }
    } finally {
      if (commentRequestId.current === requestId) {
        setCommentsLoading(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    const requestId = ++commentRequestId.current;

    if (!ticketId) {
      void Promise.resolve().then(() => {
        if (active) {
          setCommentsError("A ticket ID was not provided.");
          setCommentsLoading(false);
        }
      });

      return () => {
        active = false;
        commentRequestId.current += 1;
      };
    }

    void getTicketComments(ticketId)
      .then((ticketComments) => {
        if (active && commentRequestId.current === requestId) {
          setComments(ticketComments);
        }
      })
      .catch((requestError: unknown) => {
        if (active && commentRequestId.current === requestId) {
          setCommentsError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load the conversation."
          );
        }
      })
      .finally(() => {
        if (active && commentRequestId.current === requestId) {
          setCommentsLoading(false);
        }
      });

    return () => {
      active = false;
      commentRequestId.current += 1;
    };
  }, [ticketId]);

  useEffect(() => {
    let active = true;

    if (!ticketId) {
      void Promise.resolve().then(() => {
        if (active) {
          setError("A ticket ID was not provided.");
          setLoading(false);
        }
      });

      return () => {
        active = false;
      };
    }

    void getTicketById(ticketId)
      .then((ticketDetails) => {
        if (active) {
          setTicket(ticketDetails);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load ticket details."
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [ticketId]);

  const handleCommentSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const content = commentDraft.trim();

    if (!content) {
      setCommentSubmitError("Comment cannot be empty.");
      return;
    }

    if (!ticketId) {
      setCommentSubmitError("A ticket ID was not provided.");
      return;
    }

    setCommentSubmitting(true);
    setCommentSubmitError(null);

    try {
      const createdComment = await addTicketComment(ticketId, content);
      setCommentDraft("");
      setComments((currentComments) => [...currentComments, createdComment]);
      await refreshComments();
    } catch (requestError) {
      setCommentSubmitError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to add your comment."
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleSuggestReply = async () => {
    if (
      !ticketId ||
      !canSuggestReply ||
      suggestingReply ||
      commentSubmitting ||
      ticketSaving
    ) {
      return;
    }

    const controller = new AbortController();
    suggestAbortController.current = controller;
    setSuggestingReply(true);
    setSuggestReplyError(null);
    setSuggestedReplyDraft("");

    try {
      await streamSuggestedReply(
        ticketId,
        (text) =>
          setSuggestedReplyDraft((currentDraft) => currentDraft + text),
        controller.signal
      );
    } catch (requestError) {
      if (!controller.signal.aborted) {
        controller.abort();
        setSuggestedReplyDraft("");
        setSuggestReplyError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to generate a reply draft right now."
        );
      }
    } finally {
      if (suggestAbortController.current === controller) {
        suggestAbortController.current = null;
        setSuggestingReply(false);
      }
    }
  };

  const handleSuggestTriage = async () => {
    if (!ticket || triageLoading || ticketSaving) {
      return;
    }

    setTriageLoading(true);
    setTriageError(null);
    setTriageMessage(null);

    try {
      const suggestion = await suggestTicketCategoryAndPriority({
        title: ticket.title,
        description: ticket.description,
      });
      setTriageSuggestion(suggestion);
    } catch (requestError) {
      setTriageError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to suggest a category and priority right now."
      );
    } finally {
      setTriageLoading(false);
    }
  };

  const handleStopSuggestReply = () => {
    suggestAbortController.current?.abort();
    suggestAbortController.current = null;
    setSuggestingReply(false);
  };

  const handleAgentTicketSave = async () => {
    if (!ticket || !currentTicketDraft || ticketSaving) {
      return;
    }

    const updates: TicketUpdateInput = {};
    if (currentTicketDraft.status !== ticket.status) {
      updates.status = currentTicketDraft.status;
    }
    if (currentTicketDraft.priority !== ticket.priority) {
      updates.priority = currentTicketDraft.priority;
    }
    if (Object.keys(updates).length === 0) {
      return;
    }

    setTicketSaving(true);
    setTicketUpdateError(null);
    setTicketUpdateMessage(null);

    try {
      await updateTicket(ticket.id, updates);
      const refreshedTicket = await getTicketById(ticket.id);
      setTicket(refreshedTicket);
      setAgentTicketDraft(null);
      setTicketUpdateMessage("Ticket details are up to date.");
    } catch (requestError) {
      setTicketUpdateError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update this ticket."
      );
    } finally {
      setTicketSaving(false);
    }
  };

  const commentForm = (
    <form className="ticket-comment-form" onSubmit={handleCommentSubmit}>
      <Field
        id="ticket-comment-content"
        label="Add a comment"
        as="textarea"
        variant="default"
        required
        rows={4}
        value={commentDraft}
        onChange={(event) => {
          setCommentDraft(event.target.value);
          setCommentSubmitError(null);
        }}
        placeholder="Write a reply..."
        disabled={commentSubmitting || suggestingReply || ticketSaving}
        error={commentSubmitError}
      />
      <Button
        type="submit"
        variant="primary"
        size="sm"
        className="ticket-comment-submit"
        loading={commentSubmitting}
        loadingLabel="Sending..."
        disabled={suggestingReply || ticketSaving}
      >
        Send comment
      </Button>
    </form>
  );
  const showConversation = Boolean(ticketId) && (agentMode || ticket !== null);

  return (
    <main
      className={`ticket-details-page${agentMode ? " ticket-details-agent-mode" : ""}`}
    >
      <div className="ticket-details-content">
        <Link
          className="ticket-details-back"
          to={adminMode ? "/admin/tickets" : agentMode ? returnTo : "/dashboard#my-tickets"}
        >
          <span aria-hidden="true">←</span>{" "}
          {adminMode
            ? "Back to All Tickets"
            : agentMode
              ? "Back to Tickets"
              : "Back to My Tickets"}
        </Link>

        {loading && (
          <StatusMessage variant="loading" className="ticket-details-message">
            Loading ticket details...
          </StatusMessage>
        )}

        {error && (
          <StatusMessage
            variant="error"
            className="ticket-details-message ticket-details-error"
          >
            {error}
          </StatusMessage>
        )}

        {ticket && (
          <article className="ticket-details-card">
            <header className="ticket-details-header">
              <div>
                <span className="ticket-details-eyebrow">SUPPORT REQUEST</span>
                <h1>{ticket.title}</h1>
              </div>
              <Badge
                kind="status"
                status={ticket.status}
                size="details"
              />
            </header>

            <section className="ticket-details-description" aria-labelledby="ticket-description-heading">
              <h2 id="ticket-description-heading">Description</h2>
              <p>{ticket.description}</p>
            </section>

            <dl className="ticket-details-meta">
              <div>
                <dt>Ticket ID</dt>
                <dd className="ticket-details-id">{ticket.id}</dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>{formatPriority(ticket.priority)}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDate(ticket.createdAt)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{formatDate(ticket.updatedAt)}</dd>
              </div>
              <div>
                <dt>Assigned support person</dt>
                <dd>{ticket.assignee?.name ?? "Not assigned"}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>
                  {ticket.tags.length > 0
                    ? ticket.tags.map((tag) => tag.name).join(", ")
                    : "—"}
                </dd>
              </div>
              {agentMode && (
                <div>
                  <dt>Customer</dt>
                  <dd className="agent-ticket-customer-details">
                    <strong>{ticket.customer.name}</strong>
                    <span>{ticket.customer.email}</span>
                  </dd>
                </div>
              )}
            </dl>
          </article>
        )}

        {showConversation && (
          <section className="ticket-conversation" aria-labelledby="ticket-conversation-heading">
            <header className="ticket-conversation-header">
              <div>
                <span className="ticket-details-eyebrow">KEEP IN TOUCH</span>
                <h2 id="ticket-conversation-heading">Conversation</h2>
              </div>
              {canSuggestReply && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="ticket-suggest-reply"
                  loading={suggestingReply}
                  loadingLabel="Drafting reply..."
                  disabled={commentSubmitting || ticketSaving}
                  onClick={() => {
                    void handleSuggestReply();
                  }}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="m10 2 1.65 5.35L17 9l-5.35 1.65L10 16l-1.65-5.35L3 9l5.35-1.65L10 2Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="m16 13 .8 2.2L19 16l-2.2.8L16 19l-.8-2.2L13 16l2.2-.8L16 13Z"
                      fill="currentColor"
                    />
                  </svg>
                  AI Suggest Reply
                </Button>
              )}
            </header>

            {suggestReplyError && (
              <StatusMessage
                variant="error"
                className="ticket-conversation-error"
              >
                {suggestReplyError}
              </StatusMessage>
            )}

            {(suggestingReply || suggestedReplyDraft.length > 0) && (
              <section
                className="ticket-ai-reply-draft"
                aria-labelledby="ticket-ai-reply-draft-title"
                aria-busy={suggestingReply}
              >
                <div className="ticket-ai-reply-draft-heading">
                  <h3 id="ticket-ai-reply-draft-title">
                    AI reply draft
                  </h3>
                  {suggestingReply && (
                    <div className="ticket-ai-reply-draft-status">
                      <span role="status" aria-live="polite">
                        Generating draft...
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleStopSuggestReply}
                      >
                        Stop
                      </Button>
                    </div>
                  )}
                </div>
                <Field
                  id="ticket-ai-reply-draft-content"
                  label="Edit suggested reply"
                  as="textarea"
                  variant="default"
                  rows={4}
                  value={suggestedReplyDraft}
                  disabled={suggestingReply}
                  onChange={(event) =>
                    setSuggestedReplyDraft(event.target.value)
                  }
                />
                {!suggestingReply && (
                  <div className="ticket-ai-reply-draft-actions">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={!suggestedReplyDraft.trim()}
                      onClick={() => {
                        setCommentDraft(suggestedReplyDraft);
                        setSuggestedReplyDraft("");
                      }}
                    >
                      Use draft in reply
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setSuggestedReplyDraft("")}
                    >
                      Discard draft
                    </Button>
                  </div>
                )}
              </section>
            )}

            {agentMode && commentForm}

            {commentsLoading && comments.length === 0 && (
              <StatusMessage
                variant="loading"
                as="p"
                className="ticket-conversation-message"
              >
                Loading conversation...
              </StatusMessage>
            )}

            {commentsError && (
              <StatusMessage
                variant="error"
                className="ticket-conversation-error"
              >
                <span>{commentsError}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void refreshComments();
                  }}
                >
                  Retry
                </Button>
              </StatusMessage>
            )}

            {comments.length > 0 ? (
              <ol className="ticket-comments">
                {comments.map((comment) => (
                  <li className="ticket-comment" key={comment.id}>
                    <div className="ticket-comment-meta">
                      <strong>{comment.author.name}</strong>
                      <time dateTime={comment.createdAt}>
                        {formatDate(comment.createdAt)}
                      </time>
                    </div>
                    <p>{comment.content}</p>
                  </li>
                ))}
              </ol>
            ) : (
              !commentsLoading &&
              !commentsError && (
                <StatusMessage
                  variant="empty"
                  as="p"
                  className="ticket-conversation-message"
                >
                  No comments yet. Start the conversation.
                </StatusMessage>
              )
            )}

            {commentsLoading && comments.length > 0 && (
              <StatusMessage
                variant="loading"
                as="p"
                className="ticket-conversation-refreshing"
              >
                Refreshing conversation...
              </StatusMessage>
            )}

            {!agentMode && commentForm}
          </section>
        )}

        {ticket && agentMode && (
          <section
            className="agent-ticket-management-card"
            aria-label="Ticket management"
          >
            <section
              className="agent-ticket-update"
              aria-labelledby="agent-ticket-update-title"
            >
              <div className="agent-ticket-update-header">
                <h2 id="agent-ticket-update-title">Update ticket</h2>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="ticket-suggest-reply"
                  loading={triageLoading}
                  loadingLabel="Analyzing..."
                  disabled={ticketSaving}
                  onClick={() => void handleSuggestTriage()}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="m10 2 1.65 5.35L17 9l-5.35 1.65L10 16l-1.65-5.35L3 9l5.35-1.65L10 2Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="m16 13 .8 2.2L19 16l-2.2.8L16 19l-.8-2.2L13 16l2.2-.8L16 13Z"
                      fill="currentColor"
                    />
                  </svg>
                  Suggest Category &amp; Priority with AI
                </Button>
              </div>
              {triageError && (
                <StatusMessage
                  variant="error"
                  className="agent-ticket-update-message"
                >
                  {triageError}
                </StatusMessage>
              )}
              {triageSuggestion && (
                <section
                  className="ticket-ai-triage"
                  aria-labelledby="ticket-ai-triage-title"
                >
                  <div className="ticket-ai-triage-header">
                    <h3 id="ticket-ai-triage-title">AI triage suggestion</h3>
                  </div>
                  <dl className="ticket-ai-triage-grid">
                    <div>
                      <dt>Suggested category</dt>
                      <dd>
                        {triageSuggestion.category ??
                          "No matching category available"}
                      </dd>
                    </div>
                    <div>
                      <dt>Suggested priority</dt>
                      <dd>{formatPriority(triageSuggestion.priority)}</dd>
                    </div>
                  </dl>
                  <p>{triageSuggestion.rationale}</p>
                  <div className="ticket-ai-triage-actions">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setTicketUpdateError(null);
                        setTicketUpdateMessage(null);
                        setAgentTicketDraft({
                          ticketId: ticket.id,
                          status: currentTicketDraft?.status ?? ticket.status,
                          priority: triageSuggestion.priority,
                        });
                        setTriageSuggestion(null);
                        setTriageMessage(
                          "Suggested priority applied to the draft. Review and save changes when ready."
                        );
                      }}
                    >
                      Apply suggested priority
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setTriageSuggestion(null);
                        setTriageMessage("AI triage suggestion dismissed.");
                      }}
                    >
                      Dismiss
                    </Button>
                  </div>
                </section>
              )}
              {triageMessage && (
                <StatusMessage
                  variant="success"
                  className="agent-ticket-update-message"
                >
                  {triageMessage}
                </StatusMessage>
              )}
              <div className="agent-ticket-update-fields">
                <Field
                  id="agent-ticket-detail-status"
                  label="Status"
                  as="select"
                  variant="default"
                  value={currentTicketDraft?.status ?? ticket.status}
                  disabled={ticketSaving}
                  onChange={(event) => {
                    setTicketUpdateError(null);
                    setTicketUpdateMessage(null);
                    setAgentTicketDraft({
                      ticketId: ticket.id,
                      status: event.target.value as TicketStatus,
                      priority: currentTicketDraft?.priority ?? ticket.priority,
                    });
                  }}
                >
                  {ticketStatuses.map((status) => (
                    <option value={status} key={status}>
                      {status.replaceAll("_", " ")}
                    </option>
                  ))}
                </Field>
                <Field
                  id="agent-ticket-detail-priority"
                  label="Priority"
                  as="select"
                  variant="default"
                  value={currentTicketDraft?.priority ?? ticket.priority}
                  disabled={ticketSaving}
                  onChange={(event) => {
                    setTicketUpdateError(null);
                    setTicketUpdateMessage(null);
                    setAgentTicketDraft({
                      ticketId: ticket.id,
                      status: currentTicketDraft?.status ?? ticket.status,
                      priority: event.target.value as TicketPriority,
                    });
                  }}
                >
                  {ticketPriorities.map((priority) => (
                    <option value={priority} key={priority}>
                      {formatPriority(priority)}
                    </option>
                  ))}
                </Field>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={ticketSaving}
                  loadingLabel="Saving..."
                  disabled={
                    !currentTicketDraft ||
                    (currentTicketDraft.status === ticket.status &&
                      currentTicketDraft.priority === ticket.priority)
                  }
                  onClick={() => void handleAgentTicketSave()}
                >
                  Save changes
                </Button>
              </div>
            </section>
            {ticketUpdateError && (
              <StatusMessage
                variant="error"
                className="agent-ticket-update-message"
              >
                {ticketUpdateError}
              </StatusMessage>
            )}
            {ticketUpdateMessage && (
              <StatusMessage
                variant="success"
                className="agent-ticket-update-message"
              >
                {ticketUpdateMessage}
              </StatusMessage>
            )}
            <section
              className="agent-ticket-timeline"
              aria-labelledby="agent-ticket-timeline-title"
            >
              <h2 id="agent-ticket-timeline-title">Ticket Timeline</h2>
              <ol>
                <li>
                  <strong>Ticket created</strong>
                  <time dateTime={ticket.createdAt}>
                    {formatDate(ticket.createdAt)}
                  </time>
                </li>
                {ticket.updatedAt !== ticket.createdAt && (
                  <li>
                    <strong>Last updated</strong>
                    <time dateTime={ticket.updatedAt}>
                      {formatDate(ticket.updatedAt)}
                    </time>
                  </li>
                )}
              </ol>
            </section>
          </section>
        )}
      </div>
    </main>
  );
}
