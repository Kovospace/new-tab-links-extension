import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    drawSavedMessage, SAVED_MESSAGE_MILLIS, showSavedMessage
} from "../../../../src/backend/worker/module/savedMessage";

const messages = () => Array.from(document.querySelectorAll("#tabilinks-saved-message"))
    .map(host => host.shadowRoot?.textContent);

describe("drawSavedMessage", () => {

    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => {
        vi.useRealTimers();
        document.querySelectorAll("#tabilinks-saved-message").forEach(host => host.remove());
    });

    it("is on the page for a second and no longer", () => {
        expect(SAVED_MESSAGE_MILLIS).toBeLessThanOrEqual(1_000);
        drawSavedMessage("Tabilinks - saved", SAVED_MESSAGE_MILLIS);
        expect(messages()).toEqual(["Tabilinks - saved"]);

        vi.advanceTimersByTime(SAVED_MESSAGE_MILLIS);
        expect(messages()).toEqual([]);
    });

    it("is replaced by the next save's, which gets its own full second", () => {
        drawSavedMessage("first", 1_000);
        vi.advanceTimersByTime(600);
        drawSavedMessage("second", 1_000);
        expect(messages()).toEqual(["second"]);

        vi.advanceTimersByTime(600);
        expect(messages()).toEqual(["second"]);
        vi.advanceTimersByTime(400);
        expect(messages()).toEqual([]);
    });

    it("shows the text as text", () => {
        drawSavedMessage("<b>saved</b>", 1_000);
        expect(messages()).toEqual(["<b>saved</b>"]);
    });

    // Chrome sends the function's source to the page, where nothing around it exists.
    it("works from its source alone", () => {
        const fromSource = new Function(`return (${drawSavedMessage.toString()})`)() as typeof drawSavedMessage;
        fromSource("Tabilinks - saved", 1_000);
        expect(messages()).toEqual(["Tabilinks - saved"]);
    });
});

describe("showSavedMessage", () => {

    it("takes a page that refuses it quietly: the link is saved either way", async () => {
        vi.stubGlobal("chrome", { ...chrome,
            scripting: { executeScript: vi.fn().mockRejectedValue(new Error("Cannot access")) } });
        await expect(showSavedMessage(1, "Tabilinks - saved")).resolves.toBeUndefined();
        vi.unstubAllGlobals();
    });
});
