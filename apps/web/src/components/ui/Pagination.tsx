import Button from "./Button";
import "./Pagination.css";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  ariaLabel,
  disabled = false,
  className,
}: PaginationProps) {
  return (
    <nav
      className={`ui-pagination${className ? ` ${className}` : ""}`}
      aria-label={ariaLabel}
    >
      <Button
        type="button"
        variant="primary"
        size="sm"
        aria-label="Previous page"
        disabled={disabled || currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        Previous
      </Button>
      <span>
        Page {currentPage} of {totalPages}
      </span>
      <Button
        type="button"
        variant="primary"
        size="sm"
        aria-label="Next page"
        disabled={disabled || currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
