import type {
  ReactNode,
  TextareaHTMLAttributes,
  InputHTMLAttributes,
  SelectHTMLAttributes,
} from "react";
import "./Field.css";

export type FieldType = "text" | "email" | "password" | "search";
export type FieldVariant = "auth" | "default" | "filter";

type BaseFieldProps = {
  id: string;
  label?: ReactNode;
  labelHidden?: boolean;
  helperText?: ReactNode;
  error?: ReactNode;
  icon?: ReactNode;
  variant?: FieldVariant;
  className?: string;
};

export type FieldProps =
  | (BaseFieldProps &
      Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> & {
        as?: "input";
        type?: FieldType;
        children?: never;
      })
  | (BaseFieldProps &
      Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
        as: "textarea";
        type?: never;
        children?: never;
      })
  | (BaseFieldProps &
      Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
        as: "select";
        type?: never;
        children: ReactNode;
      });

export default function Field(props: FieldProps) {
  const {
    id,
    label,
    labelHidden = false,
    helperText,
    error,
    icon,
    variant = "default",
    className,
    as,
  } = props;

  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const existingDescribedBy =
    "aria-describedby" in props ? props["aria-describedby"] : undefined;
  const describedBy =
    [existingDescribedBy, helperId, errorId].filter(Boolean).join(" ") || undefined;

  const sharedProps = {
    id,
    className: "ui-field__control",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };

  let control: ReactNode;

  if (as === "textarea") {
    const {
      id: _id,
      label: _label,
      labelHidden: _labelHidden,
      helperText: _helperText,
      error: _error,
      icon: _icon,
      variant: _variant,
      className: _className,
      as: _as,
      children: _children,
      ...textareaProps
    } = props;
    control = (
      <textarea
        {...textareaProps}
        {...sharedProps}
        className={sharedProps.className}
      />
    );
  } else if (as === "select") {
    const {
      id: _id,
      label: _label,
      labelHidden: _labelHidden,
      helperText: _helperText,
      error: _error,
      icon: _icon,
      variant: _variant,
      className: _className,
      as: _as,
      children: selectChildren,
      ...selectProps
    } = props;
    control = (
      <select
        {...selectProps}
        {...sharedProps}
        className={sharedProps.className}
      >
        {selectChildren}
      </select>
    );
  } else {
    const {
      id: _id,
      label: _label,
      labelHidden: _labelHidden,
      helperText: _helperText,
      error: _error,
      icon: _icon,
      variant: _variant,
      className: _className,
      as: _as,
      children: _children,
      ...inputProps
    } = props;
    control = (
      <input
        {...inputProps}
        {...sharedProps}
        type={props.type ?? "text"}
        className={sharedProps.className}
      />
    );
  }

  return (
    <div
      className={[
        "ui-field",
        `ui-field--${variant}`,
        icon ? "ui-field--with-icon" : "",
        error ? "ui-field--error" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {label && (
        <label
          className={labelHidden ? "ui-field__label ui-field__label--hidden" : "ui-field__label"}
          htmlFor={id}
        >
          {label}
          {props.required && <span className="ui-field__required" aria-hidden="true"> *</span>}
        </label>
      )}
      <div className="ui-field__control-wrap">
        {icon && <span className="ui-field__icon" aria-hidden="true">{icon}</span>}
        {control}
      </div>
      {helperText && (
        <p className="ui-field__helper" id={helperId}>
          {helperText}
        </p>
      )}
      {error && (
        <p className="ui-field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
