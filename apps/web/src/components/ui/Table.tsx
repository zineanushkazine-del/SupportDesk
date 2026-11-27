import type { Key, ReactNode } from "react";
import "./Table.css";

export type TableAlignment = "left" | "center" | "right";

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: TableAlignment;
  rowHeader?: boolean;
}

export interface TableProps<T> {
  caption: string;
  rows: readonly T[];
  columns: readonly TableColumn<T>[];
  getRowKey: (row: T) => Key;
  emptyMessage?: ReactNode;
  className?: string;
}

export default function Table<T>({
  caption,
  rows,
  columns,
  getRowKey,
  emptyMessage = "No data available.",
  className,
}: TableProps<T>) {
  return (
    <div
      className={`ui-table-scroll${className ? ` ${className}` : ""}`}
      role="region"
      aria-label={`${caption} table`}
      tabIndex={0}
    >
      <table className="ui-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                style={{ textAlign: column.align ?? "left" }}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? (
            rows.map((row) => (
              <tr key={getRowKey(row)}>
                {columns.map((column) => {
                  const content = column.render(row);
                  const style = { textAlign: column.align ?? "left" };

                  return column.rowHeader ? (
                    <th key={column.key} scope="row" style={style}>
                      {content}
                    </th>
                  ) : (
                    <td key={column.key} style={style}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))
          ) : (
            <tr>
              <td className="ui-table__empty" colSpan={Math.max(columns.length, 1)}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
