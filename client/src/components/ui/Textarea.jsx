import { useId } from "react";

export default function Textarea({
  label,
  labelRight,
  hint,
  error,
  id,
  className = "",
  ...props
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;

  return (
    <div className="ui-field">
      {(label || labelRight) && (
        <div className="ui-label-row">
          {label && (
            <label className="ui-label" htmlFor={textareaId}>
              {label}
            </label>
          )}
          {labelRight}
        </div>
      )}
      <textarea
        id={textareaId}
        className={["ui-textarea", className].filter(Boolean).join(" ")}
        aria-invalid={Boolean(error) || undefined}
        {...props}
      />
      {hint && !error && <span className="ui-hint">{hint}</span>}
      {error && <span className="ui-error-text">{error}</span>}
    </div>
  );
}
