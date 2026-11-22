import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  addTicketComment,
  getTicketById,
  getTicketComments,
  type TicketComment,
  type TicketDetails as TicketDetailsData,
} from "../api/tickets.api";
import "./TicketDetails.css";

function formatStatus(status: TicketDetailsData["status"]) {
  return status.replaceAll("_", " ");
}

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

export default function TicketDetails({
  adminMode = false,
}: {
  adminMode?: boolean;
}) {
  const { ticketId } = useParams<{ ticketId: string }>();
  return (
    <TicketDetailsPage
      key={ticketId ?? "missing"}
      ticketId={ticketId}
      adminMode={adminMode}
    />
  );
}

function TicketDetailsPage({
  ticketId,
  adminMode,
}: {
  ticketId: string | undefined;
  adminMode: boolean;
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
  const commentRequestId = useRef(0);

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

  return (
    <main className="ticket-details-page">
      <div className="ticket-details-content">
        <Link
          className="ticket-details-back"
          to={adminMode ? "/admin/tickets" : "/dashboard#my-tickets"}
        >
          <span aria-hidden="true">←</span>{" "}
          {adminMode ? "Back to All Tickets" : "Back to My Tickets"}
        </Link>

        {loading && (
          <div className="ticket-details-message" role="status">
            Loading ticket details...
          </div>
        )}

        {error && (
          <div className="ticket-details-message ticket-details-error" role="alert">
            {error}
          </div>
        )}

        {ticket && (
          <article className="ticket-details-card">
            <header className="ticket-details-header">
              <div>
                <span className="ticket-details-eyebrow">SUPPORT REQUEST</span>
                <h1>{ticket.title}</h1>
              </div>
              <span className={`ticket-details-status status-${ticket.status}`}>
                {formatStatus(ticket.status)}
              </span>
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
            </dl>
          </article>
        )}

        {ticket && (
          <section className="ticket-conversation" aria-labelledby="ticket-conversation-heading">
            <header className="ticket-conversation-header">
              <div>
                <span className="ticket-details-eyebrow">KEEP IN TOUCH</span>
                <h2 id="ticket-conversation-heading">Conversation</h2>
              </div>
            </header>

            {commentsLoading && comments.length === 0 && (
              <p className="ticket-conversation-message" role="status">
                Loading conversation...
              </p>
            )}

            {commentsError && (
              <div className="ticket-conversation-error" role="alert">
                <span>{commentsError}</span>
                <button
                  type="button"
                  onClick={() => {
                    void refreshComments();
                  }}
                >
                  Retry
                </button>
              </div>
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
                <p className="ticket-conversation-message">
                  No comments yet. Start the conversation.
                </p>
              )
            )}

            {commentsLoading && comments.length > 0 && (
              <p className="ticket-conversation-refreshing" role="status">
                Refreshing conversation...
              </p>
            )}

            <form className="ticket-comment-form" onSubmit={handleCommentSubmit}>
              <label htmlFor="ticket-comment-content">Add a comment</label>
              <textarea
                id="ticket-comment-content"
                required
                rows={4}
                value={commentDraft}
                onChange={(event) => {
                  setCommentDraft(event.target.value);
                  setCommentSubmitError(null);
                }}
                placeholder="Write a reply..."
                disabled={commentSubmitting}
              />
              {commentSubmitError && (
                <p className="ticket-comment-form-error" role="alert">
                  {commentSubmitError}
                </p>
              )}
              <button
                type="submit"
                className="ticket-comment-submit"
                disabled={commentSubmitting}
              >
                {commentSubmitting ? "Sending..." : "Send comment"}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
