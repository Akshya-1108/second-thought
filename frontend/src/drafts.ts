import { useEffect } from "react";

// Track presence only. No learner draft is copied into storage or coach state.
const pending = new Set<symbol>();

export function confirmDiscard() {
  return (
    !pending.size ||
    window.confirm("Discard your unsaved changes? Cancel to keep writing.")
  );
}

export function useDraftGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const id = Symbol();
    pending.add(id);
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      pending.delete(id);
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);
}
