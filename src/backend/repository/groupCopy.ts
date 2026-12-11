import { Group, GroupItem, Link, ProfileData, Subgroup } from "../entity/AppStateEntity";
import { normalizeUrl } from "../worker/module/linkTabGroupCatcher";
import { uid } from "./AppStateRepositoryUtils";

/**
 *  What a copied group does when the target workspace already has a group of its name (#228).
 *
 *  - `merge`: the copy's links and subgroups go into that group. A subgroup of the same name
 *    takes the copied subgroup's links; a link whose address is already in the place it would
 *    go is left out.
 *  - `replace`: that group, with everything in it, is deleted, and the copy takes its place.
 *
 *  With no such group there is nothing to decide, and the copy is simply added at the end.
 */
export type GroupClashResolution = "merge" | "replace";

/** The three collections a copy changes. */
export type GroupRecords = Pick<ProfileData, "groups" | "subgroups" | "links">;

/** Names compared as a reader would: around spaces, case and accents aside. */
const NAMES = new Intl.Collator(undefined, { sensitivity: "base" });

export function sameName(one: string, other: string): boolean {
    return NAMES.compare(one.trim(), other.trim()) === 0;
}

/** An address as the favorites and the tab catcher compare it: a trailing slash is not a difference. */
export function addressKey(url: string): string {
    return normalizeUrl(url) ?? url;
}

/**
 *  The group of a workspace that a copy named `title` would clash with, or null.
 *
 *  @param records     the profile's records
 *  @param workspaceId the target workspace
 *  @param title       the copied group's name
 */
export function sameNamedGroup(
    records: Pick<ProfileData, "groups">, workspaceId: string, title: string
): Group | null {
    return Object.values(records.groups)
        .find(group => group.environmentId === workspaceId && sameName(group.title, title)) ?? null;
}

/** One sequence of a group, in the order it is drawn - root links and subgroups together. */
export function sequenceOf(records: GroupRecords, groupId: string, subGroupId?: string): GroupItem[] {
    const items: GroupItem[] = subGroupId
        ? Object.values(records.links).filter(link => link.subGroupId === subGroupId)
        : [
            ...Object.values(records.links).filter(link => link.groupId === groupId && !link.subGroupId),
            ...Object.values(records.subgroups).filter(subgroup => subgroup.groupId === groupId)
        ];
    return items.sort((one, other) =>
        one.position - other.position
        || Number(one.type === "subgroup") - Number(other.type === "subgroup")
        || one.createdAt - other.createdAt);
}

/** The position after the last item of a sequence; 0 for an empty one. */
function nextPosition(records: GroupRecords, groupId: string, subGroupId?: string): number {
    const items = sequenceOf(records, groupId, subGroupId);
    return items.length === 0 ? 0 : Math.max(...items.map(item => item.position)) + 1;
}

/** Everything in a group, deleted. */
function withoutGroup(records: GroupRecords, groupId: string): GroupRecords {
    const groups = { ...records.groups };
    delete groups[groupId];
    const subgroups = Object.fromEntries(Object.entries(records.subgroups)
        .filter(([, subgroup]) => subgroup.groupId !== groupId));
    const links = Object.fromEntries(Object.entries(records.links)
        .filter(([, link]) => link.groupId !== groupId));
    return { groups, subgroups, links };
}

/**
 *  A group's subgroups and links copied under another group, with new identifiers.
 *
 *  Positions are kept as they are: the target is a group made for the copy, empty until now.
 */
function copiedContents(
    records: GroupRecords, sourceGroupId: string, target: Group, now: number
): Pick<GroupRecords, "subgroups" | "links"> {
    const subgroups: Record<string, Subgroup> = {};
    const subgroupIds = new Map<string, string>();
    Object.values(records.subgroups)
        .filter(subgroup => subgroup.groupId === sourceGroupId)
        .forEach(subgroup => {
            const id = uid();
            subgroupIds.set(subgroup.id, id);
            subgroups[id] = {
                ...subgroup, id, groupId: target.id, environmentId: target.environmentId, createdAt: now
            };
        });

    const links: Record<string, Link> = {};
    Object.values(records.links)
        .filter(link => link.groupId === sourceGroupId)
        .forEach(link => {
            const id = uid();
            links[id] = {
                ...link, id, groupId: target.id, environmentId: target.environmentId, createdAt: now,
                subGroupId: link.subGroupId ? subgroupIds.get(link.subGroupId) : undefined
            };
        });
    return { subgroups, links };
}

/** A new group carrying a copy of everything in the source, at the given place. */
export function addedCopy(
    records: GroupRecords, source: Group, workspaceId: string, order: number, now: number
): GroupRecords {
    const group: Group = { ...source, id: uid(), environmentId: workspaceId, createdAt: now, order };
    const contents = copiedContents(records, source.id, group, now);
    return {
        groups: { ...records.groups, [group.id]: group },
        subgroups: { ...records.subgroups, ...contents.subgroups },
        links: { ...records.links, ...contents.links }
    };
}

/**
 *  The source group's links and subgroups merged into an existing group.
 *
 *  Taken in the order the source draws them and appended after what the target holds. A
 *  subgroup meets the target's subgroup of the same name when there is one, and its links are
 *  appended there; a link whose address the place already holds is left out, so merging the
 *  same group twice adds nothing the second time.
 */
function mergedInto(records: GroupRecords, source: Group, target: Group, now: number): GroupRecords {
    const subgroups = { ...records.subgroups };
    const links = { ...records.links };
    const current = (): GroupRecords => ({ groups: records.groups, subgroups, links });

    const addLink = (link: Link, subGroupId: string | undefined): void => {
        const held = sequenceOf(current(), target.id, subGroupId)
            .filter((item): item is Link => item.type === "link")
            .map(item => addressKey(item.url));
        if (held.includes(addressKey(link.url))) {
            return;
        }
        const id = uid();
        links[id] = {
            ...link, id, groupId: target.id, subGroupId, environmentId: target.environmentId,
            createdAt: now, position: nextPosition(current(), target.id, subGroupId)
        };
    };

    for (const item of sequenceOf(records, source.id)) {
        if (item.type !== "subgroup") {
            addLink(item as Link, undefined);
            continue;
        }
        const sourceSubgroup = item as Subgroup;
        let targetSubgroupId = Object.values(subgroups)
            .find(subgroup => subgroup.groupId === target.id && sameName(subgroup.title, sourceSubgroup.title))?.id;
        if (!targetSubgroupId) {
            targetSubgroupId = uid();
            subgroups[targetSubgroupId] = {
                ...sourceSubgroup, id: targetSubgroupId, groupId: target.id,
                environmentId: target.environmentId, createdAt: now,
                position: nextPosition(current(), target.id)
            };
        }
        for (const nested of sequenceOf(records, source.id, sourceSubgroup.id)) {
            addLink(nested as Link, targetSubgroupId);
        }
    }
    return { groups: records.groups, subgroups, links };
}

/**
 *  The records after copying a group into a workspace (#228). Pure: nothing is stored, and
 *  limits are the caller's to check on the result.
 *
 *  Everything copied gets a new identifier - a copy is a record of its own, and the two are
 *  edited apart from then on. Favorite marks travel with the links, as the rest of a link does.
 *
 *  @param records        the profile's groups, subgroups and links
 *  @param groupId        the group to copy
 *  @param workspaceId    where the copy goes
 *  @param nextGroupOrder the order a group added at the end of that workspace takes
 *  @param resolution     what to do about a same-named group there; ignored when there is none
 *  @param now            the creation time the copies carry
 */
export function copyGroup(
    records: GroupRecords,
    groupId: string,
    workspaceId: string,
    nextGroupOrder: number,
    resolution: GroupClashResolution,
    now: number = Date.now()
): GroupRecords {
    const original = records.groups[groupId];
    if (!original) {
        return records;
    }
    // A copy made by hand is a group of its own, never one more copy of a mirrored group (#229).
    const { mirrorId: _mirrorId, ...source } = original;
    const clash = sameNamedGroup(records, workspaceId, source.title);
    if (!clash || clash.id === source.id) {
        return addedCopy(records, source, workspaceId, nextGroupOrder, now);
    }
    if (resolution === "merge") {
        return mergedInto(records, source, clash, now);
    }
    // Replaced in its own place among the columns, not moved to the end.
    return addedCopy(withoutGroup(records, clash.id), source, workspaceId, clash.order ?? 0, now);
}
