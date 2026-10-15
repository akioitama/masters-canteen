"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";

export function Modal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="modal-title" className="mb-4 text-xl font-bold text-slate-900">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmBar({
  onCancel,
  confirmLabel,
  onConfirm,
  pending,
  variant = "primary",
}: {
  onCancel: () => void;
  confirmLabel: string;
  onConfirm: () => void;
  pending?: boolean;
  variant?: "primary" | "danger";
}) {
  return (
    <div className="mt-6 flex justify-end gap-3">
      <Button variant="secondary" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button variant={variant} onClick={onConfirm} disabled={pending}>
        {pending ? "Please wait..." : confirmLabel}
      </Button>
    </div>
  );
}
