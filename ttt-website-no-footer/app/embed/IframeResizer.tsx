"use client";

import { useEffect } from "react";

/**
 * Sends the page's scroll height to the parent window so the host iframe
 * can resize itself dynamically.
 *
 * Uses MutationObserver (not ResizeObserver) deliberately — ResizeObserver
 * on document.body would fire when the *parent* resizes the iframe container,
 * creating an infinite grow loop. MutationObserver only fires when the actual
 * DOM content changes.
 */
export default function IframeResizer() {
    useEffect(() => {
        const sendHeight = () => {
            // Measure the content wrapper's offsetHeight — NOT body.scrollHeight.
            // With overflow:hidden on body, scrollHeight equals the iframe viewport
            // height, so the old +1px buffer caused a 1px-per-cycle grow loop.
            // offsetHeight of the actual content div is never influenced by the
            // iframe container size — no feedback loop possible.
            const content = document.querySelector("[data-embed-content]") as HTMLElement | null;
            const height = content ? content.offsetHeight : document.documentElement.offsetHeight;
            window.parent.postMessage({ type: "FORM_HEIGHT", height }, "*");
        };

        // Fire immediately on mount
        sendHeight();

        // Tell the host a new page loaded inside the iframe (e.g. hub → calculator),
        // so it can scroll the iframe's top back into view. Hosts that don't
        // listen for this message type simply ignore it.
        window.parent.postMessage({ type: "EMBED_PAGE_LOADED" }, "*");

        // Fire on window resize (user resizing the browser window)
        window.addEventListener("resize", sendHeight);

        // Fire when DOM content changes (e.g. form steps, accordions, dynamic content).
        // MutationObserver does NOT fire when the iframe container is resized by the
        // parent — so there is no feedback loop.
        const mo = new MutationObserver(sendHeight);
        mo.observe(document.body, { childList: true, subtree: true, attributes: true });

        // TTTFG-5925 (Daniel, 2 Dec 2026): the WordPress page's resize script is held back by LiteSpeed until the
        // visitor's first scroll or mouse move, so the messages above arrive before anyone listens and the frame
        // keeps its small starting height, with its own scrollbar, until something on the form changes. Repeating
        // the height every second while the tab is visible reaches the listener within a second of it starting.
        // The message is a few bytes and the page ignores an unchanged height.
        const beat = window.setInterval(() => { if (document.visibilityState === "visible") sendHeight(); }, 1000);

        return () => {
            window.removeEventListener("resize", sendHeight);
            mo.disconnect();
            window.clearInterval(beat);
        };
    }, []);

    return null;
}
