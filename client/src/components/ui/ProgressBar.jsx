export default function ProgressBar({ value = 0, max = 10, label }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / (max || 1)) * 100)));

  return (
    <div style={{ width: "100%" }}>
      {label && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "var(--text-caption)",
            color: "var(--text-muted)",
            marginBottom: "4px"
          }}
        >
          <span>{label}</span>
          <span>{pct}%</span>
        </div>
      )}
      <div className="ui-progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="ui-progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CircularMeter({ value = 0, max = 10, size = 44 }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div
      style={{
        position: "relative",
        width: `${size}px`,
        height: `${size}px`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0
      }}
      title={`Match score: ${value}`}
    >
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <span
        style={{
          position: "absolute",
          fontSize: "12px",
          fontWeight: 600,
          color: "var(--text)"
        }}
      >
        {value}
      </span>
    </div>
  );
}
