import { afterEach, expect, it, vi } from 'vitest';
import { watchAvailability } from './availability';

let stop;
afterEach(() => {
  stop?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('backs off healthy probes, pauses hidden tabs and recovers quickly', async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const probe = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', probe);
  const report = vi.fn();
  stop = watchAvailability('/health', report);
  await vi.advanceTimersByTimeAsync(59_999);
  expect(probe).toHaveBeenCalledTimes(1);
  probe.mockRejectedValueOnce(new Error('offline'));
  await vi.advanceTimersByTimeAsync(1);
  expect(report).toHaveBeenLastCalledWith(false);
  await vi.advanceTimersByTimeAsync(15_000);
  expect(report).toHaveBeenLastCalledWith(true);
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(120_000);
  expect(probe).toHaveBeenCalledTimes(3);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(probe).toHaveBeenCalledTimes(4);
  stop();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(report).toHaveBeenCalledTimes(3);
  expect(probe).toHaveBeenCalledTimes(4);
});
