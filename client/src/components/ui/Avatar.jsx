const TINTS = [
  { bg: "#EEF2FF", fg: "#4338CA" },
  { bg: "#ECFEFF", fg: "#0E7490" },
  { bg: "#F0FDF4", fg: "#15803D" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#FCE7F3", fg: "#BE185D" }
];

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickTint(name) {
  let hash = 0;
  for (const ch of String(name || "")) {
    hash = (hash * 31 + ch.charCodeAt(0)) % TINTS.length;
  }
  return TINTS[Math.abs(hash) % TINTS.length];
}

export default function Avatar({ name, size = 40 }) {
  const tint = pickTint(name);
  const fontSize = Math.round(size * 0.36);

  return (
    <span
      className="ui-avatar"
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        fontSize: `${fontSize}px`,
        backgroundColor: tint.bg,
        color: tint.fg
      }}
    >
      {getInitials(name)}
    </span>
  );
}
