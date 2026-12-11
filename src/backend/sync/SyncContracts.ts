/**
 *  The wire contract shared with the backend.
 *
 *  Every type here mirrors a record in the backend's sync module and must not drift from it.
 *  The backend is the authority: see its `sync/dtos` package, and `SyncSnapshotDto` in
 *  particular. Only the fields this extension actually reads or sends are mirrored.
 */

/**
 *  The longest name the backend will store, for any record that has one.
 *
 *  Its `name` column is `varchar(120)` and the push DTO carries `@Size(max = 120)`, and that
 *  annotation is validated over the whole request: one over-long name does not come back as a
 *  rejected operation among the accepted ones, it fails the entire batch with a 400 and
 *  nothing is applied. So a name is checked before it is allowed into local state, not after -
 *  otherwise one long profile name would quietly stop every other change reaching the account.
 */
export const MAX_NAME_LENGTH = 120;

/**
 *  The longest description the backend will store, for any record that has one.
 *
 *  `@Size(max = 500)` on the push DTO, and validated over the whole request exactly as the
 *  name is - so the same argument applies: it is refused in the dialog rather than after the
 *  fact, because one over-long description fails the entire batch.
 */
export const MAX_DESCRIPTION_LENGTH = 500;

/** The longest link title the backend will store: `@Size(max = 200)`. */
export const MAX_TITLE_LENGTH = 200;

/** The longest address the backend will store: `@Size(max = 2048)`. */
export const MAX_URL_LENGTH = 2048;

/**
 *  The longest tab group colour name the backend will store: `@Size(max = 16)`.
 *
 *  Nothing here comes close - the longest of Chrome's nine is "yellow" - and it is written
 *  down so that it stays that way: the backend takes any string rather than an enum, on
 *  purpose, so that a colour a future Chrome adds needs no release there.
 */
export const MAX_COLOR_LENGTH = 16;

/**
 *  How many tips a profile may hold dismissed, and how long a tip's identifier may be - both
 *  `@Size` on the backend's push, so either broken fails the whole batch. The list is trimmed
 *  to the first where it is written; the second is a rule for whoever writes `tips.json`, and
 *  `test/viewModel/tipsViewModel.test.ts` enforces it.
 */
export const MAX_DISMISSED_TIPS = 100;
export const MAX_TIP_ID_LENGTH = 64;

/**
 *  Whether a name can be stored, both here and on the account.
 *
 *  Blank is refused because the backend refuses it (`MISSING_REQUIRED_VALUE`), and over-long
 *  because the backend refuses the whole batch for it. One predicate rather than the same two
 *  comparisons written at each call site, so the rule cannot drift between the paths that
 *  create a profile and the one that renames it.
 *
 *  @param name the name to check; leading and trailing whitespace is not significant
 *  @return true when the name is storable as it stands
 */
export function isStorableName(name: string): boolean {
    const trimmed = name.trim();
    return trimmed.length > 0 && trimmed.length <= MAX_NAME_LENGTH;
}

/** What kind of record an operation is about. */
export type SyncEntityKind =
    "profile" | "environment" | "group" | "subgroup" | "link" | "closedTab" | "visit";

/** What an operation does to the record it names. */
export type SyncOperationKind = "upsert" | "delete";

/**
 *  One change to push.
 *
 *  It is one flat shape for all five kinds of record rather than a union, because that is
 *  how the backend accepts it: fields that do not apply to the kind are simply absent.
 */
export interface SyncOperation {
    op: SyncOperationKind;
    type: SyncEntityKind;
    id: string;

    /** Parent profile, for an environment. */
    profileId?: string;
    /** Parent environment, for a group. */
    environmentId?: string;
    /** Parent group, for a subgroup or a link. */
    parentGroupId?: string;
    /** Parent subgroup, for a link nested in one; null means directly in the group. */
    parentSubgroupId?: string | null;

    /** Display name, for a profile, environment, group or subgroup. */
    name?: string;
    /** Free text, for an environment, group or subgroup. */
    description?: string | null;
    /** Display text, for a link. */
    title?: string;
    /** Address, for a link. */
    url?: string;
    /** Cached favicon address, for a link. */
    faviconUrl?: string | null;

    /**
     *  Whether this profile lets its links and groups be rearranged by dragging.
     *
     *  A profile's settings ride on the profile record rather than in a store of their own -
     *  see `entity/ProfileSettings.ts`.
     *
     *  **Every profile upsert has to carry it, including one that only renames.** An upsert
     *  replaces every synchronised field, and the backend reads an absent flag as `false` -
     *  the same rule `collapsed` and `catchLinksIntoTabGroup` are applied under. So an
     *  operation built without this would not leave the account's value alone, it would turn
     *  the setting off on every device. `ChangeSetBuilder.profileUpsert()` is the one place
     *  that builds these, which is what keeps that true.
     */
    enableDragAndDrop?: boolean;

    /**
     *  Whether this profile has dismissed the tips on the workspace background.
     *
     *  Carried on every profile upsert, for the reason above: an upsert replaces every
     *  synchronised field, so an operation without it turns the setting off rather than
     *  leaving it alone.
     */
    hideTips?: boolean;

    /**
     *  The tips this profile dismissed one at a time, by their identifier.
     *
     *  Carried on every profile upsert for the same reason again - and the backend reads an
     *  absent list as an empty one, so leaving it out would bring every dismissed tip back.
     *  At most `MAX_DISMISSED_TIPS`, each at most `MAX_TIP_ID_LENGTH` characters.
     */
    dismissedTips?: string[];

    /**
     *  Whether this profile records closed tabs. Carried on every profile upsert like the
     *  rest. Unlike them it defaults to on, and the backend reads an absent value as "leave
     *  it as it is" (on for a new profile), so an older extension that never sends it cannot
     *  turn recording off.
     */
    recordClosedTabs?: boolean;

    /**
     *  Whether this profile records browsing history. Carried on every profile upsert; the
     *  backend reads an absent value as "leave it as it is" (off for a new profile).
     */
    recordBrowsingHistory?: boolean;

    /**
     *  Whether this profile uses favorites (#183). Carried on every profile upsert like the
     *  rest; the backend reads an absent value as off.
     */
    enableFavorites?: boolean;

    /**
     *  Whether a link is a favorite (#183). **Every link upsert carries it**: an upsert replaces
     *  every synchronised field and the backend reads an absent value as `false`, so a rename
     *  built without it would quietly unfavorite the link on every device.
     */
    favorite?: boolean;

    /**
     *  The mirror set a group's copy belongs to (#229), null when it is not mirrored. **Every
     *  group upsert carries it**, null included: an upsert replaces the row, and one built
     *  without it would stop the group being mirrored on every device.
     */
    mirrorId?: string | null;

    /** Whether a subgroup is folded away right now. */
    collapsed?: boolean;
    /** Whether a subgroup starts folded away. */
    defaultCollapsed?: boolean;
    /** Whether a subgroup pulls tabs opened on its links into its tab group. */
    catchLinksIntoTabGroup?: boolean;

    /**
     *  The colour Chrome paints a subgroup's tab group: one of nine names it accepts.
     *
     *  Null, not absent and not a default, for a subgroup that has never been given one - the
     *  account has to be able to hold "no colour", because that is what every subgroup stored
     *  before colours existed is in, and the device that next sees it assigns one.
     *
     *  **Every subgroup upsert has to carry it**, for the same reason the profile's settings
     *  flag does: an upsert replaces every synchronised field, so an operation built without
     *  it - a rename, a reorder - would not leave the account's colour alone, it would clear
     *  it on every device. One place builds these operations, which is what keeps that true.
     *
     *  The backend stores it as a plain string of at most `MAX_COLOR_LENGTH`, so a colour a
     *  future Chrome adds needs no backend release. Over-long is not one rejected operation
     *  but a 400 for the whole batch, exactly as an over-long name is.
     */
    color?: string | null;

    /**
     *  When a closed tab was closed, as an ISO instant.
     *
     *  Sent by the device that closed it rather than stamped by the server: the row may
     *  reach the account minutes later, over a connection that was not there at the time,
     *  and the list is ordered by when the thing happened.
     */
    closedAt?: string;

    /** When a page was visited, as an ISO instant, for the reason `closedAt` is one. */
    visitedAt?: string;

    /** Which device closed a tab or visited a page, when that device has a name. */
    deviceName?: string | null;

    /** Zero based position among the record's siblings. */
    position?: number;
}

/** A batch of changes one device made, in the order it made them. */
export interface SyncPushRequest {
    originDeviceId: string;
    operations: SyncOperation[];
}

/** An identifier the server could not keep, and what it stored instead. */
export interface SyncIdentifierRemap {
    type: SyncEntityKind;
    clientId: string;
    serverId: string;
}

/** An operation the server did not apply, and why. */
export interface SyncRejectedOperation {
    index: number;
    type: SyncEntityKind;
    id: string;
    reason: string;
}

/** What became of a pushed batch. */
export interface SyncPushResult {
    appliedAt: string;
    remaps: SyncIdentifierRemap[];
    rejected: SyncRejectedOperation[];
}

// ------------------------------------------------------------------ the snapshot

export interface SnapshotProfileDto {
    id: string;
    ownerId: string;
    name: string;
    position: number;
    /**
     *  Always sent by a backend that stores it, which the deployed one now does. Optional
     *  here for the window in which it did not, and read as off in that case.
     */
    enableDragAndDrop?: boolean;
    /** Same again: absent only from a backend that does not store it yet, and read as off. */
    hideTips?: boolean;
    /** Same again, and read as none dismissed. */
    dismissedTips?: string[];
    /** Same again, and read as on - which is what a profile did before the setting existed. */
    recordClosedTabs?: boolean;
    /** Same again, and read as off. */
    recordBrowsingHistory?: boolean;
    /** Same again, and read as off (#183). */
    enableFavorites?: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface SnapshotEnvironmentDto {
    id: string;
    ownerId: string;
    profileId: string;
    name: string;
    description: string | null;
    position: number;
    createdAt: string;
    updatedAt: string;
}

export interface SnapshotGroupDto {
    id: string;
    environmentId: string;
    name: string;
    description: string | null;
    position: number;
    /** Null for a group that is not mirrored; absent from a backend that does not store it yet (#229). */
    mirrorId?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface SnapshotSubgroupDto {
    id: string;
    parentGroupId: string;
    name: string;
    description: string | null;
    position: number;
    collapsed: boolean;
    defaultCollapsed: boolean;
    /** Absent from a backend that does not store this yet, and read as off when it is. */
    catchLinksIntoTabGroup?: boolean;
    /** Null for a subgroup that has never been given one; absent from an older backend. */
    color?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface SnapshotLinkDto {
    id: string;
    parentGroupId: string;
    parentSubgroupId: string | null;
    title: string;
    url: string;
    faviconUrl: string | null;
    position: number;
    /** Absent only from a backend that does not store it yet, and read as not a favorite (#183). */
    favorite?: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface SnapshotClosedTabDto {
    id: string;
    profileId: string;
    url: string;
    title: string;
    faviconUrl: string | null;
    /** ISO instant, as the device that closed the tab reported it. */
    closedAt: string;
    deviceName: string | null;
}

export interface SnapshotVisitDto {
    id: string;
    profileId: string;
    url: string;
    title: string;
    faviconUrl: string | null;
    /** ISO instant, as the device that visited the page reported it. */
    visitedAt: string;
    deviceName: string | null;
}

/**
 *  Everything one account owns, as flat collections keyed by identifier.
 *
 *  Flat rather than nested on purpose: this extension stores its state as flat maps, so a
 *  flat snapshot maps onto it without taking a tree apart.
 */
export interface SyncSnapshot {
    owner: { id: string; username: string };
    profiles: SnapshotProfileDto[];
    environments: SnapshotEnvironmentDto[];
    groups: SnapshotGroupDto[];
    subgroups: SnapshotSubgroupDto[];
    links: SnapshotLinkDto[];
    /** Absent from a backend that does not store closed tabs yet, and read as none. */
    closedTabs?: SnapshotClosedTabDto[];
    /**
     *  Absent from a backend that does not store browsing history yet. The difference between
     *  absent and empty is what tells this extension whether a `visit` operation may be sent
     *  at all - one the server has no vocabulary for fails the whole push.
     */
    visits?: SnapshotVisitDto[];
    /**
     *  The account's standing and the limits in force for it, the same object
     *  `GET /api/v1/users/me/plan-limits` returns. Absent from an older backend.
     */
    planLimits?: PlanLimitsDto;
    capturedAt: string;
}

// ------------------------------------------------------------------ the limits

/**
 *  The account's standing and its effective limits. `limits` is read through
 *  `planLimitsFrom`, so a number missing from it keeps the compiled default.
 */
export interface PlanLimitsDto {
    premium: boolean;
    limits: {
        profiles?: number;
        workspacesPerProfile?: number;
        groupsPerWorkspace?: number;
        subgroupsPerGroup?: number;
        linksPerWorkspace?: number;
        closedTabs?: number;
        browsingHistory?: number;
        devices?: number;
    };
}

/** One of the account's profiles as `GET /api/v1/profiles` lists it; only what is read. */
export interface AccountProfileDto {
    id: string;
    name: string;
    position: number;
    /** When the profile first reached the account: the order slots are taken in. */
    createdAt: string;
}

/** One of the account's workspaces as `GET /api/v1/environments` lists it; only what is read. */
export interface AccountEnvironmentDto {
    id: string;
    profileId: string;
    name: string;
    position: number;
    /** When the workspace first reached the account: the order slots are taken in. */
    createdAt: string;
}

// --------------------------------------------------------------- the inventory

/**
 *  Whether something on this installation synchronises, and if not, why not.
 *
 *  `SYNCHRONISED`: it holds a slot and is in step with the account. `LOCAL_ONLY_FREE_LIMIT`:
 *  it found no free slot under the plan. `LOCAL_ONLY_FAIR_USE`: it is over a Fair Use cap, or
 *  found no slot under premium's caps. `EXAMPLE`: untouched first-run example data.
 */
export type InventorySyncState =
    | "SYNCHRONISED"
    | "LOCAL_ONLY_FREE_LIMIT"
    | "LOCAL_ONLY_FAIR_USE"
    | "EXAMPLE";

/** One workspace in the inventory: its name and counts, never a group name or an address. */
export interface InventoryWorkspaceDto {
    /** The account's identifier for it, or null while it is local only. */
    accountId: string | null;
    name: string;
    syncState: InventorySyncState;
    groupCount: number;
    subgroupCount: number;
    linkCount: number;
}

/** One profile in the inventory. */
export interface InventoryProfileDto {
    accountId: string | null;
    name: string;
    syncState: InventorySyncState;
    workspaces: InventoryWorkspaceDto[];
}

/** What this installation holds, for the website's device page. */
export interface DeviceInventoryDto {
    profiles: InventoryProfileDto[];
}
