import { Group, Link, ProfileData, ProfileMeta, Subgroup } from "../entity/AppStateEntity";
import { ClosedTab, storableClosedTab } from "../entity/ClosedTabEntity";
import { storableVisit, Visit } from "../entity/VisitEntity";
import { settingsOf } from "../entity/ProfileSettings";
import { SyncEntityKind, SyncOperation } from "./SyncContracts";

/**
 *  The order deletions have to reach the backend in: a record is never removed while
 *  something still points at it.
 *
 *  Profiles come last rather than first. Profile deletions are collected before any of the
 *  records beneath them, so without this the batch asked the backend to delete a profile
 *  whose environments it had not been told about yet.
 */
const DELETION_ORDER: SyncEntityKind[] =
    ["visit", "closedTab", "link", "subgroup", "group", "environment", "profile"];

/** What the device believes the account already holds. */
export interface SyncBaseline {

    /** Profile descriptors as last confirmed by the server. */
    profiles: ProfileMeta[];

    /** Each profile's data as last confirmed by the server. */
    dataByProfileId: Record<string, ProfileData>;

    /**
     *  Each profile's closed tabs as last confirmed by the server.
     *
     *  Beside the data rather than inside it, because that is how they are stored: the
     *  service worker owns that key. Absent for a baseline written before closed tabs
     *  existed, which reads as "the account has none" and pushes this device's as additions.
     */
    closedTabsByProfileId?: Record<string, Record<string, ClosedTab>>;

    /**
     *  Whether the account stores closed tabs at all, as the last snapshot showed.
     *
     *  Absent means "not known to", which is the safe answer: a backend that does not know
     *  the record refuses the entire batch it appears in, so one unsupported kind stops links,
     *  groups and everything else from reaching the account too.
     */
    closedTabsSupported?: boolean;

    /** Each profile's browsing history as last confirmed, beside the data like closed tabs. */
    visitsByProfileId?: Record<string, Record<string, Visit>>;

    /**
     *  Whether the account stores browsing history at all, as the last snapshot showed - the
     *  same guard as `closedTabsSupported`, for the same whole-batch reason.
     */
    visitsSupported?: boolean;
}

/**
 *  Works out what to send by comparing what the device has against what the server is
 *  believed to hold.
 *
 *  **Why a difference rather than a queue of changes.** Every mutation in this extension
 *  already funnels through one save, so recording operations as they happen would be easy -
 *  but a queue then has to be persisted, replayed in order, reconciled after a partial
 *  failure, and compacted when the same link is edited five times offline. A difference has
 *  none of those problems: it is computed fresh every time, a failed push simply leaves the
 *  baseline where it was so the next attempt sends the same thing again, and five edits to
 *  one link collapse into one operation for free. Deletions need no tombstones either - a
 *  record in the baseline that is no longer present has plainly been deleted.
 *
 *  Operations come out in dependency order: parents are created before their children, and
 *  children are deleted before their parents, which is the order the backend applies them in.
 */
export class ChangeSetBuilder {

    /**
     *  Builds every operation needed to make the account match this device.
     *
     *  @param baseline what the server is believed to hold
     *  @param profiles the profile descriptors the device has now
     *  @param dataByProfileId the data the device has now, per profile
     *  @return the operations, in the order they must be applied
     */
    public static build(
        baseline: SyncBaseline,
        profiles: ProfileMeta[],
        dataByProfileId: Record<string, ProfileData>,
        closedTabsByProfileId: Record<string, Record<string, ClosedTab>> = {},
        visitsByProfileId: Record<string, Record<string, Visit>> = {}
    ): SyncOperation[] {

        const upserts: SyncOperation[] = [];
        const deletes: SyncOperation[] = [];

        this.collectProfileChanges(baseline, profiles, upserts, deletes);

        for (const profile of profiles) {
            const current = dataByProfileId[profile.id];
            if (!current) {
                // The device holds no copy of this profile's data - it has never been loaded
                // on this machine. Saying nothing about it is right; emptying it would be
                // catastrophic and is exactly the mistake this guard exists to prevent.
                continue;
            }
            this.collectProfileDataChanges(
                profile.id,
                baseline.dataByProfileId[profile.id],
                current,
                upserts,
                deletes);
        }

        // Closed tabs, per profile, from the store the worker writes rather than from the
        // profile's data. Every profile is looked at, including one this device holds no
        // data for: an empty list is a real answer here, where an empty ProfileData is not.
        //
        // Only when the account has shown it keeps them. An operation naming a record the
        // backend has no vocabulary for is not one rejected operation - it fails to
        // deserialise, which refuses the whole request, so sending it would stop every other
        // change on this device from reaching the account for as long as it was there.
        for (const profile of baseline.closedTabsSupported === true ? profiles : []) {
            this.collect(
                "closedTab",
                baseline.closedTabsByProfileId?.[profile.id] ?? {},
                closedTabsByProfileId[profile.id] ?? {},
                (raw: ClosedTab) => {
                    // Cut again here, not only where it was recorded: an entry stored before
                    // that rule existed, or pulled from a device that never had it, would
                    // otherwise fail the whole batch on its way back out.
                    const tab = storableClosedTab(raw);
                    return {
                        op: "upsert" as const, type: "closedTab" as const, id: tab.id,
                        profileId: profile.id,
                        title: tab.title,
                        url: tab.url,
                        faviconUrl: tab.faviconUrl ?? null,
                        // An instant, not epoch milliseconds: Jackson reads a bare number as
                        // seconds, which files a tab in the year 58664 and pins it to the top
                        // of every list for ever.
                        closedAt: new Date(tab.closedAt).toISOString(),
                        deviceName: tab.deviceName ?? null
                    };
                },
                upserts, deletes);
        }

        // Browsing history, by exactly the rules closed tabs follow - including the guard.
        for (const profile of baseline.visitsSupported === true ? profiles : []) {
            this.collect(
                "visit",
                baseline.visitsByProfileId?.[profile.id] ?? {},
                visitsByProfileId[profile.id] ?? {},
                (raw: Visit) => {
                    const visit = storableVisit(raw);
                    return {
                        op: "upsert" as const, type: "visit" as const, id: visit.id,
                        profileId: profile.id,
                        title: visit.title,
                        url: visit.url,
                        faviconUrl: visit.faviconUrl ?? null,
                        visitedAt: new Date(visit.visitedAt).toISOString(),
                        deviceName: visit.deviceName ?? null
                    };
                },
                upserts, deletes);
        }
        return [...upserts, ...this.childrenFirst(deletes)];
    }

    /**
     *  Puts deletions in dependency order, children before their parents.
     *
     *  A stable sort, so two records of the same kind keep the order they were collected in.
     *
     *  @param deletes the deletions, in whatever order they were collected
     *  @return the same deletions, safe to apply one after another
     */
    private static childrenFirst(deletes: SyncOperation[]): SyncOperation[] {
        return [...deletes].sort((one, other) =>
            DELETION_ORDER.indexOf(one.type) - DELETION_ORDER.indexOf(other.type));
    }

    // ----------------------------------------------------------------- profiles

    private static collectProfileChanges(
        baseline: SyncBaseline,
        profiles: ProfileMeta[],
        upserts: SyncOperation[],
        deletes: SyncOperation[]
    ): void {

        const baselineById = this.byId(baseline.profiles);

        profiles.forEach((profile, index) => {
            const operation: SyncOperation = this.profileUpsert(profile, index);
            const previous = baselineById.get(profile.id);
            if (!previous || this.differs(operation, this.profileOperation(previous, baseline))) {
                upserts.push(operation);
            }
        });

        const stillPresent = new Set(profiles.map(profile => profile.id));
        for (const profile of baseline.profiles) {
            if (!stillPresent.has(profile.id)) {
                deletes.push({ op: "delete", type: "profile", id: profile.id });
            }
        }
    }

    /**
     *  The operation that puts one profile on the account.
     *
     *  Settings are part of it, which is what makes them synchronise at all: they live on the
     *  profile record rather than in a store of their own, so a settings change is a
     *  difference in this operation and needs nothing else to notice it. They are read
     *  through settingsOf(), so a profile stored before settings existed sends the defaults
     *  rather than nothing - the two mean the same to the backend, and only one of them
     *  compares equal to what a later save will send.
     *
     *  @param profile  the profile as this device holds it
     *  @param position where it sits among the profiles
     */
    private static profileUpsert(profile: ProfileMeta, position: number): SyncOperation {
        return {
            op: "upsert", type: "profile", id: profile.id,
            name: profile.name,
            // Every setting, every time. The backend replaces every synchronised field on an
            // upsert, so one left out here is not left alone - it is switched off, account
            // wide, by whatever unrelated change caused the operation.
            enableDragAndDrop: settingsOf(profile).enableDragAndDrop,
            hideTips: settingsOf(profile).hideTips,
            dismissedTips: settingsOf(profile).dismissedTips,
            recordClosedTabs: settingsOf(profile).recordClosedTabs,
            recordBrowsingHistory: settingsOf(profile).recordBrowsingHistory,
            enableFavorites: settingsOf(profile).enableFavorites,
            position
        };
    }

    /** The operation that would have been sent for a profile as the baseline holds it. */
    private static profileOperation(profile: ProfileMeta, baseline: SyncBaseline): SyncOperation {
        return this.profileUpsert(
            profile,
            baseline.profiles.findIndex(candidate => candidate.id === profile.id));
    }

    // ------------------------------------------------------------- profile data

    private static collectProfileDataChanges(
        profileId: string,
        baseline: ProfileData | undefined,
        current: ProfileData,
        upserts: SyncOperation[],
        deletes: SyncOperation[]
    ): void {

        const previous = baseline ?? {
            environments: {}, groups: {}, subgroups: {}, links: {}, activeEnvironmentId: null
        };

        this.collect(
            "environment",
            previous.environments, current.environments,
            environment => ({
                op: "upsert", type: "environment", id: environment.id,
                profileId,
                name: environment.name,
                description: environment.description ?? null,
                position: environment.order ?? 0
            }),
            upserts, deletes);

        this.collect(
            "group",
            previous.groups, current.groups,
            (group: Group) => ({
                op: "upsert", type: "group", id: group.id,
                environmentId: group.environmentId,
                name: group.title,
                description: group.description ?? null,
                position: group.order ?? 0,
                // Null as well as a value: an upsert without it would unmirror the group (#229).
                mirrorId: group.mirrorId ?? null
            }),
            upserts, deletes);

        this.collect(
            "subgroup",
            previous.subgroups, current.subgroups,
            (subgroup: Subgroup) => ({
                op: "upsert", type: "subgroup", id: subgroup.id,
                parentGroupId: subgroup.groupId,
                name: subgroup.title,
                description: subgroup.description ?? null,
                collapsed: subgroup.collapsed,
                defaultCollapsed: subgroup.defaultCollapsed,
                catchLinksIntoTabGroup: subgroup.catchLinksIntoTabGroup ?? false,
                // Null rather than a default: a colour is not a flag, and "never given one"
                // is a state the account has to be able to hold - it is what every subgroup
                // stored before colours existed is in.
                color: subgroup.color ?? null,
                position: subgroup.position
            }),
            upserts, deletes);

        this.collect(
            "link",
            previous.links, current.links,
            (link: Link) => ({
                op: "upsert", type: "link", id: link.id,
                parentGroupId: link.groupId,
                parentSubgroupId: link.subGroupId ?? null,
                title: link.title,
                url: link.url,
                position: link.position,
                // Every time, as false when it is not one: absent, the backend reads false
                // anyway, and a rename sent without it would unfavorite the link (#183).
                favorite: link.favorite === true
            }),
            upserts, deletes);
    }

    /**
     *  Compares one kind of record and appends what changed.
     *
     *  Equality is decided on the operation that would be sent, not on the stored record, so
     *  a field this extension keeps but never synchronises cannot by itself cause a push.
     */
    private static collect<RECORD extends { id: string }>(
        entityKind: SyncEntityKind,
        previous: Record<string, RECORD>,
        current: Record<string, RECORD>,
        toOperation: (record: RECORD) => SyncOperation,
        upserts: SyncOperation[],
        deletes: SyncOperation[]
    ): void {

        for (const record of Object.values(current)) {
            const operation = toOperation(record);
            const before = previous[record.id];

            if (!before || this.differs(operation, toOperation(before))) {
                upserts.push(operation);
            }
        }

        for (const identifier of Object.keys(previous)) {
            if (!current[identifier]) {
                deletes.push({ op: "delete", type: entityKind, id: identifier });
            }
        }
    }

    /**
     *  Whether two operations would tell the server different things.
     *
     *  Both are built by the same function from the same shape, so their keys are inserted in
     *  the same order and serialising them is a sound comparison.
     */
    private static differs(one: SyncOperation, other: SyncOperation): boolean {
        return JSON.stringify(one) !== JSON.stringify(other);
    }

    private static byId(profiles: ProfileMeta[]): Map<string, ProfileMeta> {
        return new Map(profiles.map(profile => [profile.id, profile]));
    }
}
