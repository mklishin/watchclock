export function isMobile(): boolean {
  const ua = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (ua?.mobile !== undefined) return ua.mobile;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
}
export const load = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
