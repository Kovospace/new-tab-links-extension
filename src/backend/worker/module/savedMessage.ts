import { Logger } from "../../../utils/logger";

const LOG = new Logger("SavedMessage");

/** How long the message is on the page, its fading out included: read at a glance, never in the way. */
export const SAVED_MESSAGE_MILLIS = 1_000;

/**
 *  Says "Tabilinks - saved" on the page the user is looking at, for a second.
 *
 *  Drawn by `chrome.scripting` at the moment of a save, rather than by a content script waiting in
 *  every page: nothing of ours is in a page nobody saved from, and nothing is read from this one.
 *  Not a system notification: that takes a permission Chrome asks the user about - disabling the
 *  extension until it is answered - and the system, not us, decides how long it stays.
 *
 *  Pages Chrome lets no extension touch - the Web Store, a site the user took access to away from
 *  us - refuse it. That is an ordinary outcome: the tick on the toolbar icon says the same.
 *
 *  @param tabId the tab the link was saved from
 *  @param text  what to say, already in the user's language
 */
export async function showSavedMessage(tabId: number, text: string): Promise<void> {
    try {
        await chrome.scripting.executeScript({
            target: { tabId },
            func: drawSavedMessage,
            args: [text, SAVED_MESSAGE_MILLIS]
        });
    } catch (error) {
        LOG.debug("showSavedMessage", String(error));
    }
}

/**
 *  Runs in the page, not in the worker: Chrome sends over its source alone, so it may use nothing
 *  from outside itself - no import, no constant of this file.
 *
 *  A popover, so it is in the top layer above whatever the site stacks, and takes no focus; in a
 *  shadow root, so the site's styles do not reach it; and lets every click through. A second save
 *  while the first message is up replaces it.
 */
export function drawSavedMessage(text: string, visibleMillis: number): void {
    const hostId = "tabilinks-saved-message";
    document.getElementById(hostId)?.remove();

    const host = document.createElement("div");
    host.id = hostId;
    host.setAttribute("role", "status");
    host.style.cssText = "all: initial; position: fixed; inset: 16px 16px auto auto; margin: 0; padding: 0;"
        + " border: 0; background: none; overflow: visible; pointer-events: none; z-index: 2147483647;";

    const message = document.createElement("div");
    message.textContent = text;
    message.style.cssText = "padding: 10px 16px; border-radius: 10px; border: 2px solid #e0a100;"
        + " background: #111; color: #eee; font: bold 16px/1.25 system-ui, sans-serif;"
        + " box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);";
    host.attachShadow({ mode: "open" }).appendChild(message);
    document.documentElement.appendChild(host);

    if (typeof host.showPopover === "function") {
        host.setAttribute("popover", "manual");
        host.showPopover();
    }
    // Gone in the last fifth of its time, so the whole of it fits in the time given.
    message.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
        { duration: visibleMillis, fill: "forwards" });
    setTimeout(() => host.remove(), visibleMillis);
}
