/** A single cancelable celebration delay owned by one mounted arcade round. */
export function createRoundTransition(delayMs: number) {
  let pending: ReturnType<typeof setTimeout> | null = null;

  return {
    isPending: () => pending !== null,
    schedule(callback: () => void) {
      if (pending !== null) return false;
      pending = setTimeout(() => {
        pending = null;
        callback();
      }, delayMs);
      return true;
    },
    cancel() {
      if (pending === null) return;
      clearTimeout(pending);
      pending = null;
    }
  };
}
