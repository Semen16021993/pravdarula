export const METRIKA_COUNTER_ID = 114863232;
const TAG_URL = `https://mc.yandex.ru/metrika/tag.js?id=${METRIKA_COUNTER_ID}`;

type MetrikaCommand = [number, string, Record<string, unknown>];
type Metrika = ((...args: MetrikaCommand) => void) & {
  a?: MetrikaCommand[];
  l?: number;
};

declare global {
  interface Window {
    ym?: Metrika;
    dataLayer?: unknown[];
  }
}

export function isMetrikaHost(hostname: string): boolean {
  return ["pravdarula.ru", "www.pravdarula.ru"].includes(hostname.toLowerCase());
}

/** Called after hydration only; Preview must not pollute the live counter. */
export function initializeMetrika(hostname = window.location.hostname): void {
  if (!isMetrikaHost(hostname) || document.querySelector(`script[src="${TAG_URL}"]`)) return;

  const ym: Metrika = window.ym ?? Object.assign(
    (...args: MetrikaCommand) => { (ym.a ??= []).push(args); },
    { l: Date.now() },
  );
  window.ym = ym;
  window.dataLayer ??= [];
  ym(METRIKA_COUNTER_ID, "init", {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: "dataLayer",
    referrer: document.referrer,
    url: window.location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });

  const script = document.createElement("script");
  script.async = true;
  script.src = TAG_URL;
  document.head.appendChild(script);
}