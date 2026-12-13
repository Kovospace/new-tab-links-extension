import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { OptionsMenu } from "../../../src/ui/partials/optionsMenu";
import { ELEM_OPTIONS_MENU_ITEM } from "../../../src/constants";

/** A menu item that adds something is green, as the add buttons outside the menus are. */
it("marks only the items that add something", () => {
    new OptionsMenu(document.body, { openMenuButtonId: "menu" }, [
        { actionTitle: "Add link", adding: true, onClick: () => {} },
        { actionTitle: "Edit title", onClick: () => {} }
    ]);
    const marked = Array.from(document.querySelectorAll(ELEM_OPTIONS_MENU_ITEM))
        .map(item => item.classList.contains("add"));
    expect(marked).toEqual([true, false]);
});

it("keeps the green under the pointer in aero, whose item hover outweighs the menu's own", () => {
    const aero = readFileSync(resolve("src/ui/styles/_aero.css"), "utf8");
    expect(aero).toMatch(/options-menu-item:hover[^,{]*:not\(\.add\)/);
});
