import {
    devicePreferencesRepository, DevicePreferencesRepository
} from "../backend/repository/DevicePreferencesRepository";
import { ObservableValue } from "../utils/observableValue";

type UsedPreferences = Pick<DevicePreferencesRepository, "preferences$" | "setContextMenuMode">;

/**
 *  The application menu's "Fast link grabbing mode" checkbox - the same device preference as
 *  Settings → UI and behavior → "Browser context menu actions", one click away: it is switched on
 *  for an hour of collecting and off again after it, which is too often to go to Settings for.
 *
 *  Follows `preferences$` rather than keeping a copy, so a choice made in Settings or on another
 *  page of this browser ticks or unticks it here too.
 */
export class FastGrabbingMenuViewModel {

    /** Whether Flash save stands alone in the browser's right-click menu. */
    public readonly enabled$: ObservableValue<boolean>;

    constructor(private readonly devicePreferences: UsedPreferences = devicePreferencesRepository) {
        this.enabled$ = new ObservableValue<boolean>(this.isOn());
        devicePreferences.preferences$.subscribe(() => {
            // Any preference arrives here; the menu is redrawn only for this one.
            if (this.enabled$.get() !== this.isOn()) {
                this.enabled$.set(this.isOn());
            }
        });
    }

    /** Switches the mode over; the checkbox follows through `preferences$`. */
    public async toggle(): Promise<void> {
        await this.devicePreferences.setContextMenuMode(this.isOn() ? "standard" : "flashSave");
    }

    private isOn(): boolean {
        return this.devicePreferences.preferences$.get().contextMenuMode === "flashSave";
    }
}
