// A hidden tab should not keep polling. Recheck immediately on return.
export function watchAvailability(url, report) {
  let timer;
  let pending;
  const stop = () => {
    clearTimeout(timer);
    pending?.abort();
    pending = undefined;
  };
  const check = async () => {
    stop();
    if (document.hidden) return;
    const request = new AbortController();
    pending = request;
    const timeout = setTimeout(() => request.abort(), 12_000);
    let ok = false;
    try {
      ok = (await fetch(url, { cache: 'no-store', signal: request.signal })).ok;
    } catch {
      // Network errors and timeouts retry quickly. Cancelled checks are stale.
    } finally {
      clearTimeout(timeout);
    }
    if (pending !== request) return;
    pending = undefined;
    timer = setTimeout(check, ok ? 60_000 : 15_000);
    report(ok);
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  void check();
  return () => {
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('online', check);
    stop();
  };
}
