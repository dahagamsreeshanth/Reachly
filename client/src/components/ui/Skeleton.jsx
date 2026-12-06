export default function Skeleton({ width = "100%", height = "16px", radius = "6px", style = {} }) {
  return (
    <div
      className="ui-skeleton"
      aria-hidden="true"
      style={{ width, height, borderRadius: radius, ...style }}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="ui-card" aria-hidden="true">
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
        <Skeleton width="40px" height="40px" radius="999px" />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
          <Skeleton width="45%" height="15px" />
          <Skeleton width="65%" height="12px" />
        </div>
      </div>
      <Skeleton width="90%" height="12px" style={{ marginBottom: "8px" }} />
      <Skeleton width="72%" height="12px" />
    </div>
  );
}
