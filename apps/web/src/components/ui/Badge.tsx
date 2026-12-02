import type {
  TicketPriority,
  TicketStatus,
} from "../../features/tickets/api/tickets.api";
import "./Badge.css";

export type BadgeSize = "sm" | "md" | "details";

export type BadgeProps =
  | {
      kind: "status";
      status: TicketStatus;
      size?: BadgeSize;
      className?: string;
    }
  | {
      kind: "priority";
      priority: TicketPriority;
      display?: "code" | "full";
      size?: BadgeSize;
      className?: string;
    };

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting_on_customer: "Waiting on customer",
  resolved: "Resolved",
  closed: "Closed",
};

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  P1: "P1 - Urgent",
  P2: "P2 - High",
  P3: "P3 - Normal",
  P4: "P4 - Low",
};

export default function Badge(props: BadgeProps) {
  const size = props.size ?? "md";
  const className = props.className ? ` ${props.className}` : "";

  if (props.kind === "status") {
    return (
      <span
        className={`ui-badge ui-badge--status ui-badge--${size} ui-badge--status-${props.status}${className}`}
      >
        {STATUS_LABELS[props.status]}
      </span>
    );
  }

  const display = props.display ?? "code";
  const label =
    display === "full"
      ? PRIORITY_LABELS[props.priority]
      : props.priority;

  return (
    <span
      className={`ui-badge ui-badge--priority ui-badge--${size} ui-badge--priority-${props.priority.toLowerCase()}${className}`}
    >
      {label}
    </span>
  );
}
