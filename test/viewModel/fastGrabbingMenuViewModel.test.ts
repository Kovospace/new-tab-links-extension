import { describe, expect, it, vi } from "vitest";
import { FastGrabbingMenuViewModel } from "../../src/viewModel/fastGrabbingMenuViewModel";
import {
    ContextMenuMode, DevicePreferences
} from "../../src/backend/repository/DevicePreferencesRepository";
import { ObservableValue } from "../../src/utils/observableValue";

/** The two members the view model uses, kept the way the repository keeps them. */
function fakePreferences(contextMenuMode: ContextMenuMode) {
    const preferences$ = new ObservableValue<DevicePreferences>(
        { contextMenuMode } as unknown as DevicePreferences);
    return {
        preferences$,
        setContextMenuMode: async (wanted: string): Promise<void> => {
            preferences$.set({ ...preferences$.get(), contextMenuMode: wanted as ContextMenuMode });
        }
    };
}

describe("FastGrabbingMenuViewModel", () => {

    it("is ticked only while Flash save stands alone in the right-click menu", () => {
        expect(new FastGrabbingMenuViewModel(fakePreferences("standard")).enabled$.get()).toBe(false);
        expect(new FastGrabbingMenuViewModel(fakePreferences("flashSave")).enabled$.get()).toBe(true);
    });

    it("switches the preference on, and back to the standard menu", async () => {
        const preferences = fakePreferences("standard");
        const viewModel = new FastGrabbingMenuViewModel(preferences);

        await viewModel.toggle();
        expect(preferences.preferences$.get().contextMenuMode).toBe("flashSave");
        expect(viewModel.enabled$.get()).toBe(true);

        await viewModel.toggle();
        expect(preferences.preferences$.get().contextMenuMode).toBe("standard");
        expect(viewModel.enabled$.get()).toBe(false);
    });

    it("follows a choice made in Settings, and stays quiet about other preferences", () => {
        const preferences = fakePreferences("standard");
        const viewModel = new FastGrabbingMenuViewModel(preferences);
        const redraw = vi.fn();
        viewModel.enabled$.subscribe(redraw);
        redraw.mockClear();

        preferences.preferences$.set({ ...preferences.preferences$.get(), theme: "dark" });
        expect(redraw).not.toHaveBeenCalled();

        preferences.preferences$.set({ ...preferences.preferences$.get(), contextMenuMode: "flashSave" });
        expect(redraw).toHaveBeenCalledTimes(1);
        expect(viewModel.enabled$.get()).toBe(true);
    });
});
