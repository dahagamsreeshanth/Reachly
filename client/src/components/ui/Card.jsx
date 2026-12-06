export default function Card({
  interactive = false,
  compact = false,
  className = "",
  children,
  ...props
}) {
  const classes = [
    "ui-card",
    compact ? "ui-card-compact" : "",
    interactive ? "ui-card-interactive" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className = "" }) {
  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "var(--space-12)",
        marginBottom: "var(--space-16)",
        flexWrap: "wrap"
      }}
    >
      <div>
        {title && <h2 className="ui-section-title">{title}</h2>}
        {description && (
          <p style={{ margin: "4px 0 0", color: "var(--text-secondary)", fontSize: "var(--text-body)" }}>
            {description}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
