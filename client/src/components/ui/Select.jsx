import { useId } from "react";

export default function Select({
  label,
  hint,
  error,
  options,
  id,
  className = "",
  children,
  ...props
}) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className="ui-field">
      {label && (
        <label className="ui-label" htmlFor={selectId}>
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={["ui-select", className].filter(Boolean).join(" ")}
        aria-invalid={Boolean(error) || undefined}
        {...props}
      >
        {Array.isArray(options)
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {hint && !error && <span className="ui-hint">{hint}</span>}
      {error && <span className="ui-error-text">{error}</span>}
    </div>
  );
}
