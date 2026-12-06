import { useId } from "react";

export default function Input({
  label,
  hint,
  error,
  icon,
  id,
  className = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className="ui-field">
      {label && (
        <label className="ui-label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="ui-input-wrap">
        {icon && <span className="ui-input-icon" aria-hidden="true">{icon}</span>}
        <input
          id={inputId}
          className={["ui-input", icon ? "has-icon" : "", className].filter(Boolean).join(" ")}
          aria-invalid={Boolean(error) || undefined}
          {...props}
        />
      </div>
      {hint && !error && <span className="ui-hint">{hint}</span>}
      {error && <span className="ui-error-text">{error}</span>}
    </div>
  );
}
