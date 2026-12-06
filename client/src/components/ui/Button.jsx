import { Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

/**
 * Reusable Button supporting variants ("primary", "secondary", "ghost", "danger"),
 * sizes ("sm", "md"), loading spinner, and optional react-router `to` navigation.
 */
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  to,
  className = "",
  children,
  type = "button",
  ...props
}) {
  const classes = [
    "ui-btn",
    `ui-btn-${variant}`,
    size === "sm" ? "ui-btn-sm" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  if (to) {
    return (
      <Link className={classes} to={to} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 size={15} className="ui-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
