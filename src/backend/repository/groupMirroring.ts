import { Group, GroupItem, Link, Subgroup } from "../entity/AppStateEntity";
import { addedCopy, addressKey, copyGroup, GroupRecords, sameNamedGroup, sequenceOf } from "./groupCopy";
import { uid } from "./AppStateRepositoryUtils";

/**
 *  Groups shown on every workspace (#229).
 *
 *  **A mirrored group is a set of copies, one per workspace, sharing a `mirrorId`.** Each copy
 *  is an ordinary group with identifiers of its own, so its place among the columns and its
 *  size belong to its workspace, and deleting it removes it from that workspace only. Turning
 *  mirroring off leaves every copy where it is and only stops keeping them alike.
 *
 *  **What is kept alike is the content**: the group's name and description, its subgroups
 *  (name, description, colour, tab catching, how they start folded) and its links (title,
 *  address, favorite mark), in the same order. Not whether a subgroup is folded right now -
 *  that is how a workspace is being looked at.
 *
 *  One function does it, `reconcileMirrors`, called on every save with the state before and
 *  after: the copy that changed is the one the others are made like. It reuses the
 *  identifiers the other copies already have wherever it can match an item, so an edit
 *  synchronises as updates rather than as a deletion and a new row.
 */

/** The copies of every mirrored group, by their shared `mirrorId`. */
export function mirrorSets(records: Pick<GroupRecords, "groups">): Map<string, Group[]> {
    const sets = new Map<string, Group[]>();
    for (const group of Object.values(records.groups)) {
        if (group.mirrorId) {
            sets.set(group.mirrorId, [...(sets.get(group.mirrorId) ?? []), group]);
        }
    }
    return sets;
}

/** Everything a copy holds that the others have to agree with, as one comparable string. */
export function contentSignature(records: GroupRecords, groupId: string): string {
    const group = records.groups[groupId];
    const linkPart = (link: Link) => [link.title, link.url, link.favorite === true];
    const items = sequenceOf(records, groupId).map(item => item.type === "subgroup"
        ? ["s", item.title, (item as Subgroup).description ?? "", (item as Subgroup).color ?? "",
            (item as Subgroup).catchLinksIntoTabGroup === true, (item as Subgroup).defaultCollapsed,
            sequenceOf(records, groupId, item.id).map(nested => linkPart(nested as Link))]
        : ["l", ...linkPart(item as Link)]);
    return JSON.stringify([group?.title, group?.description ?? "", items]);
}

/**
 *  Pairs the items of two sequences, so an edit reuses the target's identifiers.
 *
 *  First by key - an address for a link, a name for a subgroup - taken in order, so two links
 *  of one address pair up one by one. Then whatever is left on both sides, in order: a link
 *  whose address was edited keeps its identifier that way.
 *
 *  @return for every source item, its counterpart's identifier in the target, or undefined
 */
function pairItems<ITEM extends GroupItem>(
    source: ITEM[], target: ITEM[], keyOf: (item: ITEM) => string
): Map<string, string | undefined> {
    const pairs = new Map<string, string | undefined>();
    const unclaimed = [...target];
    for (const item of source) {
        const index = unclaimed.findIndex(candidate => keyOf(candidate) === keyOf(item));
        if (index >= 0) {
            pairs.set(item.id, unclaimed[index].id);
            unclaimed.splice(index, 1);
        }
    }
    for (const item of source) {
        if (!pairs.has(item.id)) {
            pairs.set(item.id, unclaimed.shift()?.id);
        }
    }
    return pairs;
}

const linkKey = (link: Link) => addressKey(link.url);
const subgroupKey = (subgroup: Subgroup) => subgroup.title.trim().toLocaleLowerCase();

/**
 *  One copy made like another: same name and content, its own identifiers kept where an item
 *  could be paired, its own place, size and folded subgroups left alone.
 */
function alignCopy(records: GroupRecords, sourceId: string, targetId: string, now: number): GroupRecords {
    const source = records.groups[sourceId];
    const target = records.groups[targetId];
    const groups = { ...records.groups, [targetId]: { ...target, title: source.title, description: source.description } };
    const subgroups = { ...records.subgroups };
    const links = { ...records.links };

    const sourceSubgroups = Object.values(records.subgroups).filter(one => one.groupId === sourceId);
    const targetSubgroups = Object.values(records.subgroups).filter(one => one.groupId === targetId);
    const subgroupPairs = pairItems(sourceSubgroups, targetSubgroups, subgroupKey);

    const keptSubgroups = new Set<string>();
    const subgroupIdInTarget = new Map<string, string>();
    for (const sourceSubgroup of sourceSubgroups) {
        const pairedId = subgroupPairs.get(sourceSubgroup.id);
        const id = pairedId ?? uid();
        const existing = pairedId ? records.subgroups[pairedId] : undefined;
        subgroups[id] = {
            ...sourceSubgroup,
            id, groupId: targetId, environmentId: target.environmentId,
            createdAt: existing?.createdAt ?? now,
            collapsed: existing?.collapsed ?? sourceSubgroup.collapsed
        };
        keptSubgroups.add(id);
        subgroupIdInTarget.set(sourceSubgroup.id, id);
    }
    targetSubgroups.filter(one => !keptSubgroups.has(one.id)).forEach(one => delete subgroups[one.id]);

    // Links, one sequence at a time: the root, then each subgroup - an address can be in two.
    const keptLinks = new Set<string>();
    const scopes: Array<[string | undefined, string | undefined]> = [
        [undefined, undefined],
        ...sourceSubgroups.map(one => [one.id, subgroupIdInTarget.get(one.id)] as [string, string])
    ];
    for (const [sourceSubgroupId, targetSubgroupId] of scopes) {
        const sourceLinks = Object.values(records.links)
            .filter(link => link.groupId === sourceId && link.subGroupId === sourceSubgroupId);
        const targetLinks = Object.values(records.links)
            .filter(link => link.groupId === targetId && !keptLinks.has(link.id)
                && (targetSubgroupId === undefined ? !link.subGroupId : link.subGroupId === targetSubgroupId));
        const linkPairs = pairItems(sourceLinks, targetLinks, linkKey);
        for (const sourceLink of sourceLinks) {
            const pairedId = linkPairs.get(sourceLink.id);
            const id = pairedId ?? uid();
            const { favorite: _favorite, ...rest } = sourceLink;
            links[id] = {
                ...rest,
                ...(sourceLink.favorite ? { favorite: true } : {}),
                id, groupId: targetId, subGroupId: targetSubgroupId,
                environmentId: target.environmentId,
                createdAt: pairedId ? records.links[pairedId].createdAt : now
            };
            keptLinks.add(id);
        }
    }
    Object.values(records.links)
        .filter(link => link.groupId === targetId && !keptLinks.has(link.id))
        .forEach(link => delete links[link.id]);

    return { groups, subgroups, links };
}

/**
 *  Every mirrored group's copies made alike again, after a save (#229).
 *
 *  Which copy the others follow: one whose content changed in this save - the one in the open
 *  workspace when several did - and otherwise one that existed before it (a copy just made for
 *  a new workspace is the one that has to catch up, not the one to follow). A set whose copies
 *  already agree is left untouched, which is what makes a second pass change nothing.
 *
 *  @param previous           the state before the change
 *  @param current            the state after it
 *  @param openWorkspaceId    the workspace the user is looking at, preferred as the source
 *  @param now                the creation time new items carry
 */
export function reconcileMirrors(
    previous: GroupRecords, current: GroupRecords, openWorkspaceId: string | null, now: number = Date.now()
): GroupRecords {
    let records = current;
    for (const copies of mirrorSets(current).values()) {
        if (copies.length < 2) {
            continue;
        }
        const signatures = new Map(copies.map(copy => [copy.id, contentSignature(records, copy.id)]));
        if (new Set(signatures.values()).size === 1) {
            continue;
        }
        const existed = (copy: Group) => copy.id in previous.groups;
        const changed = (copy: Group) => existed(copy) && contentSignature(previous, copy.id) !== signatures.get(copy.id);
        const open = (copy: Group) => copy.environmentId === openWorkspaceId;
        const source = copies.find(copy => changed(copy) && open(copy))
            ?? copies.find(changed)
            ?? copies.find(copy => existed(copy) && open(copy))
            ?? copies.find(existed)
            ?? copies[0];
        for (const copy of copies) {
            if (copy.id !== source.id && signatures.get(copy.id) !== signatures.get(source.id)) {
                records = alignCopy(records, source.id, copy.id, now);
            }
        }
    }
    return records;
}

/**
 *  The groups of other workspaces a group's mirroring would take in: one of the same name in
 *  each, which the user is asked about before they are merged.
 */
export function sameNamedElsewhere(
    records: GroupRecords, workspaceIds: readonly string[], groupId: string
): Group[] {
    const group = records.groups[groupId];
    if (!group) {
        return [];
    }
    return workspaceIds
        .filter(workspaceId => workspaceId !== group.environmentId)
        .map(workspaceId => sameNamedGroup(records, workspaceId, group.title))
        .filter((found): found is Group => found !== null && !found.mirrorId);
}

/**
 *  A group put on every workspace (#229).
 *
 *  A workspace holding a group of the same name has it merged in: its links and subgroups join
 *  the mirrored group's (as copying with "merge" does), and it becomes that workspace's copy,
 *  keeping its place. Every other workspace gets a new copy at the end. The caller asks the
 *  user before calling this when there are same-named groups, and checks limits on the result.
 *
 *  @param records       the profile's groups, subgroups and links
 *  @param groupId       the group to show everywhere
 *  @param workspaceIds  every workspace of the profile
 *  @param nextOrderOf   the order a group added at the end of a workspace takes
 */
export function mirrorGroup(
    records: GroupRecords,
    groupId: string,
    workspaceIds: readonly string[],
    nextOrderOf: (workspaceId: string) => number,
    now: number = Date.now()
): GroupRecords {
    const group = records.groups[groupId];
    if (!group || group.mirrorId) {
        return records;
    }
    const mirrorId = uid();
    let result = records;
    const joining = sameNamedElsewhere(records, workspaceIds, groupId);

    // Their content into the group first, so the copies all start from the union.
    for (const other of joining) {
        result = copyGroup(result, other.id, group.environmentId, 0, "merge", now);
    }
    const marked = (id: string) => ({ ...result.groups[id], mirrorId });
    result = {
        ...result,
        groups: {
            ...result.groups,
            [groupId]: marked(groupId),
            ...Object.fromEntries(joining.map(other => [other.id, marked(other.id)]))
        }
    };

    const holding = new Set([group.environmentId, ...joining.map(other => other.environmentId)]);
    for (const workspaceId of workspaceIds.filter(id => !holding.has(id))) {
        result = addedCopy(result, result.groups[groupId], workspaceId, nextOrderOf(workspaceId), now);
    }
    return reconcileMirrors(records, result, group.environmentId, now);
}

/**
 *  Copies of every mirrored group for a workspace that has none yet - a workspace just made.
 *
 *  @param records     the profile's groups, subgroups and links
 *  @param workspaceId the workspace to fill
 *  @param firstOrder  the order the first copy takes; the rest follow it
 */
export function mirrorsForWorkspace(
    records: GroupRecords, workspaceId: string, firstOrder: number, now: number = Date.now()
): GroupRecords {
    let result = records;
    let order = firstOrder;
    for (const copies of mirrorSets(records).values()) {
        if (copies.some(copy => copy.environmentId === workspaceId)) {
            continue;
        }
        result = addedCopy(result, copies[0], workspaceId, order++, now);
    }
    return result;
}

/** Mirroring turned off: every copy stays where it is and is no longer kept alike. */
export function unmirrorGroup(records: GroupRecords, groupId: string): GroupRecords {
    const mirrorId = records.groups[groupId]?.mirrorId;
    if (!mirrorId) {
        return records;
    }
    const groups = { ...records.groups };
    for (const group of Object.values(groups)) {
        if (group.mirrorId === mirrorId) {
            const { mirrorId: _mirrorId, ...rest } = group;
            groups[group.id] = rest;
        }
    }
    return { ...records, groups };
}

