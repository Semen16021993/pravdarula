import { afterEach, describe, expect, it } from "vitest";
import { initializeMetrika, isMetrikaHost, METRIKA_COUNTER_ID } from "./metrika";

afterEach(() => {
  document.querySelectorAll('script[src*="mc.yandex.ru/metrika/"]').forEach((script) => script.remove());
  delete window.ym;
  delete window.dataLayer;
});

describe("Yandex Metrika", () => {
  it("enables the counter only on the real site, not Preview or lookalike hosts", () => {
    expect(isMetrikaHost("pravdarula.ru")).toBe(true);
    expect(isMetrikaHost("www.pravdarula.ru")).toBe(true);
    for (const host of ["localhost", "twelve-twenty-seven-hub.lovable.app", "id-preview--6ab06a73-9e5d-4a06-854b-efc1831a70e7.lovable.app", "pravdarula.ru.example.com"]) {
      expect(isMetrikaHost(host)).toBe(false);
      initializeMetrika(host);
    }
    expect(window.ym).toBeUndefined();
    expect(document.querySelector('script[src*="mc.yandex.ru/metrika/"]')).toBeNull();
  });

  it("initializes the supplied counter and settings once, including on repeated mounting", () => {
    initializeMetrika("pravdarula.ru");
    initializeMetrika("pravdarula.ru");
    expect(METRIKA_COUNTER_ID).toBe(114863232);
    expect(window.ym?.a).toEqual([[114863232, "init", {
      ssr: true, webvisor: true, clickmap: true, ecommerce: "dataLayer",
      referrer: document.referrer, url: window.location.href,
      accurateTrackBounce: true, trackLinks: true,
    }]]);
    expect(window.dataLayer).toEqual([]);
    expect(document.querySelectorAll('script[src="https://mc.yandex.ru/metrika/tag.js?id=114863232"]')).toHaveLength(1);
  });
});