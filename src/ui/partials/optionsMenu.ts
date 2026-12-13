
import {Logger} from "../../utils/logger";
import { t } from "../../i18n/i18n";

import { CLASS_HAS_OPEN_MENU, ELEM_OPTIONS_MENU, ELEM_OPTIONS_MENU_ITEM} from "../../constants"
import { ICON, renderButton, renderUnsyncedMark } from "../partials/wrappedHtmlElements"
import { confirmDestructiveAction } from "./confirmations";
import { liftClosed, liftOpen, makePopover } from "./popover";

/**
 *  A divider between groups of actions. It carries no label and nothing happens when it is
 *  clicked, which is why it is a separate shape rather than an action with empty fields: the
 *  renderer already returns early for one, and a single type with every field optional made
 *  `actionTitle` and `onClick` optional for real menu items too.
 */
export type OptionsMenuSeparator = {
    separator: true,
    noBorder?: boolean
}

/** Something the user can pick out of the menu. */
export type OptionsMenuAction = {
    actionTitle: string,
    dangerous?: boolean,
    /** Adds something new - a link, a group - and is drawn green, as every add button is. */
    adding?: boolean,
    active?: boolean,
    /**
     *  Draws the item as a checkbox, ticked while `active`.
     *
     *  For an item that is a setting rather than a command: the menu is where its current
     *  value is read, so the highlight `active` gives on its own is not enough to say
     *  whether picking it would turn the thing on or off.
     */
    checkable?: boolean,
    /**
     *  Draws a filled circle of this colour before the text.
     *
     *  For an item whose subject is a colour: "Grouped tabs color" says what it does, and the
     *  circle says what it is set to, which no wording can do as quickly.
     */
    swatchColor?: string,
    /**
     *  Draws the crossed-out sync mark after the text, with this as its tooltip: for a
     *  profile that does not synchronise, saying why.
     */
    notSynced?: string,
    noBorder?: boolean,
    /** Drawn greyed out and does nothing when picked - for an item that cannot be used yet. */
    disabled?: boolean,
    dangerConfirmation?: string,
    separator?: false,
    onClick: () => void
}

export type OptionsMenuItem = OptionsMenuSeparator | OptionsMenuAction

type MenuRenderData = {
    openMenuButtonId: string,
    openMenuButtonClass?: string | string[],
    openMenuButtonTooltipText?: string
    openMenuButtonContent?: string
    /**
     * What the menu is about - a group, a subgroup - marked while the menu is open, so it keeps
     * its hover look: the menu sits in the top layer, the pointer leaves the element for it, and
     * without the mark nothing on the page would say which element the menu belongs to.
     */
    owner?: HTMLElement
}

export class OptionsMenu {

    private LOG!: Logger

    private parentElement!: HTMLElement;
    private openingElement!: HTMLButtonElement;
    private menuElement!: HTMLElement;

    private renderData!: MenuRenderData;
    private options!: OptionsMenuItem[];
    private metadata?: any;

    constructor(
        parentElement: HTMLElement,
        renderData: MenuRenderData,
        options?: OptionsMenuItem[],
        metadata?: any
    ) {
        this.LOG = new Logger("OptionsMenu");
        this.parentElement = parentElement;
        this.renderData = renderData;
        if (metadata) {
            this.setMetadata(metadata);
        }
        if (options) {
            this.setOptions(options);
            this.render();
        }
    }

    public setOptions(options: OptionsMenuItem[]) {
        this.options = options;
    }

    public setMetadata(metadata: any) {
        this.metadata = metadata;
    }

    /** Replace all menu items without re-creating the menu element or button. */
    public updateOptions(options: OptionsMenuItem[]) {
        this.options = options;
        this.menuElement.replaceChildren();
        this.options.forEach(option => this.appendMenuItem(option));
    }

    /** Update the label text of the opening button without disturbing the nested menu element. */
    public updateButtonContent(content: string) {
        const textNode = Array.from(this.openingElement.childNodes)
            .find(node => node.nodeType === Node.TEXT_NODE);
        if (textNode) {
            textNode.textContent = content;
        }
    }

    public render() {
        this.renderButton();
        this.renderMenu();
        this.attachListeners();
    }

    private renderButton() {
        this.openingElement = renderButton(
            this.renderData.openMenuButtonContent ? this.renderData.openMenuButtonContent : ICON.MORE,
            "",
            this.renderData.openMenuButtonClass
                ? [
                    ...(Array.isArray(this.renderData.openMenuButtonClass)
                        ? this.renderData.openMenuButtonClass
                        : [this.renderData.openMenuButtonClass])
                  ]
                : [],
            this.renderData.openMenuButtonTooltipText,
            (event) => {
                this.LOG.debug("neu open clicked");
                event.stopPropagation();
                this.toggleMenu();
            }
        );
        this.openingElement.id = this.renderData.openMenuButtonId;
        this.parentElement.appendChild(this.openingElement);
    }

    private renderMenu(openingElement?: HTMLButtonElement) {
        if (openingElement) {
            this.openingElement = openingElement;
        }

        this.menuElement = document.createElement(ELEM_OPTIONS_MENU);
        // Shown in the top layer, above every stacking context on the page - see popover.ts.
        // Still a child of its button in the document, so clicks inside it bubble as before.
        makePopover(this.menuElement);
        this.openingElement.appendChild(this.menuElement);

        this.options.forEach((option: OptionsMenuItem) => this.appendMenuItem(option));
    }

    private appendMenuItem(option: OptionsMenuItem) {
        const optionElem = document.createElement(ELEM_OPTIONS_MENU_ITEM);
        if (option.noBorder) {
            optionElem.classList.add("no-bordered");
        }
        if (option.separator) {
            optionElem.classList.add("separator");
            this.menuElement.appendChild(optionElem);
            return;
        }
        optionElem.textContent = option.actionTitle;
        optionElem.setAttribute('defaultText', option.actionTitle);
        if (option.swatchColor) {
            // Before the text, and inserted rather than appended, so it reads as "this
            // colour, that action".
            const swatch = document.createElement('span');
            swatch.classList.add('options-menu__swatch');
            swatch.style.backgroundColor = option.swatchColor;
            optionElem.insertBefore(swatch, optionElem.firstChild);
        }
        if (option.notSynced) {
            optionElem.appendChild(renderUnsyncedMark(option.notSynced));
        }
        if (option.dangerous) {
            optionElem.classList.add("danger");
        }
        if (option.adding) {
            optionElem.classList.add("add");
        }
        if (option.checkable) {
            optionElem.classList.add("checkable");
        }
        if (option.active) {
            optionElem.classList.add("active");
        }
        if (option.disabled) {
            optionElem.classList.add("disabled");
            optionElem.setAttribute("aria-disabled", "true");
        }

        optionElem.addEventListener('click', async (event: MouseEvent) => {
            if (option.disabled) {
                // Kept from bubbling too, so the menu stays open on an item that did nothing.
                event.stopPropagation();
                return;
            }
            this.LOG.debug(`Menu item clicked: ${option.actionTitle}`);
            this.LOG.debug("Metadata: " + this.metadata);
            if (option.dangerous) {
                // The item's own wording heads the dialog and names the button that goes ahead,
                // so "Delete workspace" is answered by a button saying the same, never "OK".
                const confirmed = await confirmDestructiveAction(
                    option.actionTitle,
                    option.dangerConfirmation ?? t("common.areYouSure"),
                    option.actionTitle);
                if (!confirmed) {
                    return;
                }
            }
            option.onClick();
        });

        this.menuElement.appendChild(optionElem);
    }

    private attachListeners() {
        document.addEventListener("mousedown", (event) => {
            if (document.querySelector('dialog[open]')) return;
            if (
                !this.menuElement.contains(event.target as Node) &&
                !this.openingElement.contains(event.target as Node)
            ) {
                if (this.menuElement.classList.contains("visible")) {
                    swallowTheClickOfThisPress();
                }
                this.menuElement.classList.remove("visible");
                this.openingElement.classList.remove("active");
                liftClosed(this.menuElement);
                this.markOwner(false);
            }
        });
    }

    private toggleMenu() {
        this.openingElement.classList.toggle("active");
        const willBeVisible = !this.menuElement.classList.contains('visible');
        // In the right half of the window a menu opens leftwards from its button's right edge,
        // so it does not run off the screen.
        const rect = this.openingElement.getBoundingClientRect();
        const isRightHalf = rect.left > window.innerWidth / 2;
        if (willBeVisible) {
            this.menuElement.classList.toggle('align-right', isRightHalf);
        }
        this.menuElement.classList.toggle('visible');
        if (willBeVisible) {
            liftOpen(this.menuElement, this.openingElement, isRightHalf ? "end" : "start");
        } else {
            liftClosed(this.menuElement);
        }
        this.markOwner(willBeVisible);
    }

    /** Marks or unmarks the element the menu is about; see `owner` in the render data. */
    private markOwner(open: boolean): void {
        this.renderData.owner?.classList.toggle(CLASS_HAS_OPEN_MENU, open);
    }
}

/**
 *  Keeps the click that belongs to the press which closed a menu from reaching whatever is
 *  under the pointer.
 *
 *  Pressing outside an open menu means "close it", not "and open the link I happened to land
 *  on". That used to be the overlay's doing - it covered the page while a menu was open, so the
 *  click landed on it - and the overlay is gone. The click of this press is dropped on its way
 *  down. If the press ends without one, the listener goes too: right after its mouseup (dragged
 *  away), or - when no mouseup ever comes, the button released outside the window - as soon as
 *  the next press begins. Either way no later click is ever eaten.
 */
function swallowTheClickOfThisPress(): void {
    const swallow = (event: MouseEvent): void => {
        event.preventDefault();
        event.stopPropagation();
        stop();
    };
    const stopSoon = (): void => { setTimeout(stop, 0); };
    function stop(): void {
        document.removeEventListener('click', swallow, { capture: true });
        document.removeEventListener('mouseup', stopSoon, { capture: true });
        document.removeEventListener('mousedown', stop, { capture: true });
    }
    document.addEventListener('click', swallow, { capture: true });
    document.addEventListener('mouseup', stopSoon, { capture: true });
    // Registered after this press has finished dispatching, so it is the *next* press that ends it.
    setTimeout(() => document.addEventListener('mousedown', stop, { capture: true }), 0);
}
