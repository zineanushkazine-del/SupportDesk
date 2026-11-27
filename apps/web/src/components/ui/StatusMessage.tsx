import type { ReactNode } from "react";
import "./StatusMessage.css";

export type StatusMessageVariant = "loading" | "error" | "success" | "empty";

type StatusMessageElement = "div" | "p";

export interface StatusMessageProps {
  variant: StatusMessageVariant;
  children: ReactNode;
  className?: string;
  as?: StatusMessageElement;
}

export default function StatusMessage({
  variant,
  children,
  className,
  as: Element = "div",
}: StatusMessageProps) {
  const role = variant === "error" ? "alert" : "status";
  const ariaLive = variant === "error" ? "assertive" : "polite";

  return (
    <Element
      className={`ui-status-message ui-status-message--${variant}${className ? ` ${className}` : ""}`}
      role={role}
      aria-live={ariaLive}
      aria-atomic="true"
    >
      {children}
    </Element>
  );
}
