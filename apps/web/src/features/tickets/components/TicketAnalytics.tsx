import type {
  TicketListItem,
  TicketPriority,
  TicketStatus,
} from "../api/tickets.api";
import type { TicketDashboardData } from "../hooks/useTicketDashboard";

type Totals = TicketDashboardData["totals"];

const statusDetails: {
  status: TicketStatus;
  label: string;
  color: string;
}[] = [
  { status: "resolved", label: "Resolved", color: "var(--status-progress-text)" },
  { status: "in_progress", label: "In progress", color: "var(--color-teal)" },
  { status: "open", label: "Open", color: "var(--status-open-text)" },
  { status: "waiting_on_customer", label: "Waiting", color: "var(--status-waiting-text)" },
  { status: "closed", label: "Closed", color: "var(--status-closed-text)" },
];

const priorities: TicketPriority[] = ["P1", "P2", "P3", "P4"];
const circumference = 2 * Math.PI * 43;

function getStatusTotal(totals: Totals, status: TicketStatus) {
  switch (status) {
    case "open":
      return totals.open;
    case "in_progress":
      return totals.inProgress;
    case "resolved":
      return totals.resolved;
    case "waiting_on_customer":
      return totals.waiting;
    case "closed":
      return totals.closed;
  }
}

function getDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function getWeeklyCounts(tickets: TicketListItem[]) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return {
      key: getDayKey(date),
      label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date),
      count: 0,
    };
  });
  const countsByDay = new Map(days.map((day) => [day.key, day]));

  tickets.forEach((ticket) => {
    const day = countsByDay.get(getDayKey(new Date(ticket.createdAt)));
    if (day) {
      day.count += 1;
    }
  });

  return days;
}

function getSampleCaption(tickets: TicketListItem[], total: number) {
  return tickets.length < total
    ? `Latest ${tickets.length} of ${total} tickets`
    : "All tickets";
}

function ChartEmpty({ children }: { children: string }) {
  return <p className="analytics-empty">{children}</p>;
}

function StatusDistribution({
  totals,
}: {
  totals: Totals;
}) {
  if (totals.total === 0) {
    return <ChartEmpty>No tickets to display yet.</ChartEmpty>;
  }

  const segments = statusDetails
    .map((item) => ({ ...item, value: getStatusTotal(totals, item.status) }))
    .filter((item) => item.value > 0);

  return (
    <div className="analytics-donut-layout">
      <div className="analytics-donut">
        <svg viewBox="0 0 120 120" role="img" aria-label="Ticket status distribution">
          <circle className="analytics-donut-track" cx="60" cy="60" r="43" />
          {segments.map((segment, index) => {
            const length = (segment.value / totals.total) * circumference;
            const currentOffset = segments
              .slice(0, index)
              .reduce(
                (sum, previous) => sum + (previous.value / totals.total) * circumference,
                0
              );

            return (
              <circle
                key={segment.status}
                cx="60"
                cy="60"
                r="43"
                fill="none"
                stroke={segment.color}
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-currentOffset}
                strokeWidth="14"
                transform="rotate(-90 60 60)"
              />
            );
          })}
        </svg>
        <span className="analytics-donut-center">
          <strong>{totals.total}</strong>
          <small>Tickets</small>
        </span>
      </div>
      <ul className="analytics-legend">
        {segments.map((segment) => (
          <li key={segment.status}>
            <span className="analytics-legend-label">
              <i style={{ backgroundColor: segment.color }} />
              {segment.label} ({segment.value})
            </span>
            <strong>{Math.round((segment.value / totals.total) * 100)}%</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WeeklyBars({ tickets }: { tickets: TicketListItem[] }) {
  const days = getWeeklyCounts(tickets);
  const max = Math.max(...days.map((day) => day.count));
  if (max === 0) {
    return <ChartEmpty>No ticket activity in the last 7 days.</ChartEmpty>;
  }

  return (
    <div className="analytics-weekly-bars" role="img" aria-label="Tickets created over the last 7 days">
      {[1, 0.75, 0.5, 0.25].map((line) => (
        <span className="analytics-gridline" style={{ bottom: `${line * 80 + 20}%` }} key={line} />
      ))}
      {days.map((day) => (
        <div className="analytics-bar-column" key={day.key}>
          <span className="analytics-bar-value">{day.count || ""}</span>
          <span
            className="analytics-bar"
            style={{ height: `${Math.max((day.count / max) * 78, day.count ? 5 : 0)}%` }}
            title={`${day.label}: ${day.count} tickets`}
          />
          <span className="analytics-day-label">{day.label}</span>
        </div>
      ))}
    </div>
  );
}

function WeeklyTrend({ tickets }: { tickets: TicketListItem[] }) {
  const days = getWeeklyCounts(tickets);
  const max = Math.max(...days.map((day) => day.count));
  if (max === 0) {
    return <ChartEmpty>No ticket trends in the last 7 days.</ChartEmpty>;
  }

  const points = days
    .map((day, index) => {
      const x = 26 + index * 64;
      const y = 132 - (day.count / max) * 106;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="analytics-line-wrap">
      <svg className="analytics-line-chart" viewBox="0 0 436 165" role="img" aria-label="Ticket trends over the last 7 days">
        {[26, 79, 132].map((y) => (
          <line key={y} x1="20" x2="420" y1={y} y2={y} className="analytics-chart-grid" />
        ))}
        <polyline points={points} fill="none" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {days.map((day, index) => {
          const x = 26 + index * 64;
          const y = 132 - (day.count / max) * 106;
          return <circle key={day.key} cx={x} cy={y} r="4" fill="var(--color-teal)" />;
        })}
      </svg>
      <div className="analytics-line-labels">
        {days.map((day) => <span key={day.key}>{day.label}</span>)}
      </div>
    </div>
  );
}

function PriorityBars({
  tickets,
  priorityTotals,
}: {
  tickets: TicketListItem[];
  priorityTotals?: Record<TicketPriority, number>;
}) {
  const counts = priorities.map((priority) => ({
    priority,
    count:
      priorityTotals?.[priority] ??
      tickets.filter((ticket) => ticket.priority === priority).length,
  }));
  const max = Math.max(...counts.map((item) => item.count));
  if (max === 0) {
    return <ChartEmpty>No priority data to display.</ChartEmpty>;
  }

  return (
    <div className="analytics-horizontal-bars">
      {counts.map(({ priority, count }) => (
        <div className="analytics-horizontal-row" key={priority}>
          <span>{priority}</span>
          <span className="analytics-horizontal-track">
            <i style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <strong>{count}</strong>
        </div>
      ))}
    </div>
  );
}

function AgentBars({ tickets }: { tickets: TicketListItem[] }) {
  const counts = new Map<string, number>();
  tickets.forEach((ticket) => {
    if (ticket.assigneeId) {
      const name = ticket.assignee?.name ?? "Assigned agent";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  });
  const agents = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);
  const max = Math.max(...agents.map((agent) => agent.count));
  if (max === 0) {
    return <ChartEmpty>No assigned tickets in the available ticket data.</ChartEmpty>;
  }

  return (
    <div className="analytics-horizontal-bars">
      {agents.map(({ name, count }) => (
        <div className="analytics-horizontal-row analytics-agent-row" key={name}>
          <span title={name}>{name}</span>
          <span className="analytics-horizontal-track">
            <i style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <strong>{count}</strong>
        </div>
      ))}
    </div>
  );
}

export default function TicketAnalytics({
  totals,
  tickets,
  totalTicketCount,
  admin = false,
  agent = false,
  priorityTotals,
}: {
  totals: Totals;
  tickets: TicketListItem[];
  totalTicketCount: number;
  admin?: boolean;
  agent?: boolean;
  priorityTotals?: Record<TicketPriority, number>;
}) {
  const sampleCaption = getSampleCaption(tickets, totalTicketCount);

  return (
    <section className={`analytics-grid${admin ? " analytics-grid-admin" : ""}`} aria-label="Ticket analytics">
      <article className="analytics-card analytics-status-card">
        <h2>Ticket Status Distribution</h2>
        <StatusDistribution totals={totals} />
      </article>
      {!agent && (
        <article className="analytics-card">
          <div className="analytics-card-heading">
            <h2>{admin ? "Ticket Trends" : "My Ticket Activity"}</h2>
            <span>{sampleCaption}</span>
          </div>
          {admin ? <WeeklyTrend tickets={tickets} /> : <WeeklyBars tickets={tickets} />}
        </article>
      )}
      {agent && (
        <article className="analytics-card">
          <div className="analytics-card-heading">
            <h2>Priority Distribution</h2>
            <span>All assigned tickets</span>
          </div>
          <PriorityBars tickets={tickets} priorityTotals={priorityTotals} />
        </article>
      )}
      {admin && (
        <>
          <article className="analytics-card">
            <div className="analytics-card-heading">
              <h2>Tickets by Priority</h2>
              <span>{sampleCaption}</span>
            </div>
            <PriorityBars tickets={tickets} />
          </article>
          <article className="analytics-card">
            <div className="analytics-card-heading">
              <h2>Agent Workload</h2>
              <span>{sampleCaption}</span>
            </div>
            <AgentBars tickets={tickets} />
          </article>
        </>
      )}
    </section>
  );
}
