"use client";

export type UpdateToastProps = {
  open: boolean;
  onRefresh: () => void;
  onDismiss: () => void;
};

/** Bottom toast announcing a waiting service worker update with one-tap refresh. */
export function UpdateToast({ open, onRefresh, onDismiss }: UpdateToastProps) {
  if (!open) return null;
  return (
    <div className="toast" role="status" aria-live="polite" data-testid="update-toast">
      <span className="toast-text">A new version of PhoneBot is ready.</span>
      <span className="toast-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={onRefresh}>
          Refresh
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
          Later
        </button>
      </span>
    </div>
  );
}
