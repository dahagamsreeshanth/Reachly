import { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description = "", variant = "info", duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      if (duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div className="ui-toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div key={toast.id} className="ui-toast" role="status">
            <span style={{ marginTop: "2px", flexShrink: 0 }}>
              {toast.variant === "success" && <CheckCircle2 size={18} color="var(--success)" />}
              {toast.variant === "danger" && <AlertCircle size={18} color="var(--danger)" />}
              {toast.variant !== "success" && toast.variant !== "danger" && (
                <Info size={18} color="var(--primary)" />
              )}
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{toast.title}</div>
              {toast.description && (
                <div style={{ fontSize: "var(--text-caption)", color: "var(--text-secondary)", marginTop: "2px" }}>
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              className="ui-btn ui-btn-ghost ui-btn-sm"
              style={{ height: "24px", padding: "0 4px" }}
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      dismiss: () => {}
    };
  }
  return ctx;
}
