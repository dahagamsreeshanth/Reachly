import { useId } from "react";

export default function Tooltip({ content, children }) {
  const id = useId();
  return (
    <span className="ui-tooltip-wrap" aria-describedby={id}>
      {children}
      <span id={id} role="tooltip" className="ui-tooltip-bubble">
        {content}
      </span>
    </span>
  );
}
