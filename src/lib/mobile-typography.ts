import { useEffect } from "react";

// Only presentation text is touched; inputs, saved values and document files stay intact.
const shortWords = /(?<![\p{L}\p{N}_])(без|в|во|для|до|за|из|к|ко|на|над|о|об|обо|от|по|под|при|про|с|со|у|через|и|а|но|не)[ \t]+(?=\S)/giu;

export function useMobileTypography() {
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const originals = new WeakMap<Text, { source: string; formatted: string }>();
    const update = () => {
      document.querySelectorAll(".app-shell, [data-mobile-typography]").forEach((root) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let current = walker.nextNode();
        while (current) {
          if (current instanceof Text && !current.parentElement?.closest("input, textarea, script, style, code, pre, [contenteditable], [data-user-text]")) {
            const prior = originals.get(current);
            const source = prior && current.data === prior.formatted ? prior.source : current.data;
            const formatted = source.replace(shortWords, "$1\u00a0");
            originals.set(current, { source, formatted });
            const next = media.matches ? formatted : source;
            if (current.data !== next) current.data = next;
          }
          current = walker.nextNode();
        }
      });
    };
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    media.addEventListener("change", update);
    update();
    return () => { observer.disconnect(); media.removeEventListener("change", update); };
  }, []);
}