import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GroupRecords } from "../../../src/backend/repository/groupCopy";
import {
    contentSignature, mirrorGroup, mirrorsForWorkspace, reconcileMirrors, sameNamedElsewhere, unmirrorGroup
} from "../../../src/backend/repository/groupMirroring";
import { AppStateRepository } from "../../../src/backend/repository/AppStateRepository";
import { ProfileRepository } from "../../../src/backend/repository/ProfileRepository";
import { appStateInit } from "../../../src/backend/datasource/init/AppStateInit";
import { environment, group, link, profileOf, subgroup } from "../../support/profileDataFixtures";
import { setStanding } from "../../support/standing";

const WORKSPACES = ["env-a", "env-b", "env-c"];

/** "Tools" in A (a link and a subgroup with one); B has "Other" and a "tools" of its own; C nothing. */
function records(): GroupRecords {
    const data = profileOf({
        environments: [environment("env-a", "A"), environment("env-b", "B", 1), environment("env-c", "C", 2)],
        groups: [
            group("grp-tools", "Tools", "env-a", 0),
            group("grp-other", "Other", "env-b", 0),
            group("grp-b-tools", "tools", "env-b", 1)
        ],
        subgroups: [subgroup("sub-search", "Search", "grp-tools", "env-a", 1)],
        links: [
            link("lnk-chat", "Chat", "https://chat.example", "grp-tools", "env-a", { position: 0 }),
            link("lnk-ddg", "DDG", "https://ddg.example", "grp-tools", "env-a",
                { subGroupId: "sub-search", position: 0 }),
            link("lnk-b-mail", "Mail", "https://mail.example", "grp-b-tools", "env-b", { position: 0 })
        ]
    });
    return { groups: data.groups, subgroups: data.subgroups, links: data.links };
}

const nextOrder = (data: GroupRecords) => (workspaceId: string) =>
    Object.values(data.groups).filter(one => one.environmentId === workspaceId).length;

const copiesOf = (data: GroupRecords, groupId: string) =>
    Object.values(data.groups).filter(one => one.mirrorId && one.mirrorId === data.groups[groupId].mirrorId);

describe("mirrorGroup", () => {

    it("puts a copy on every workspace, merging the same-named one and keeping its place", () => {
        const before = records();
        expect(sameNamedElsewhere(before, WORKSPACES, "grp-tools").map(one => one.id)).toEqual(["grp-b-tools"]);

        const result = mirrorGroup(before, "grp-tools", WORKSPACES, nextOrder(before));

        const copies = copiesOf(result, "grp-tools");
        expect(copies.map(one => one.environmentId).sort()).toEqual(WORKSPACES);
        expect(result.groups["grp-b-tools"].order).toBe(1);
        const signatures = new Set(copies.map(copy => contentSignature(result, copy.id)));
        expect(signatures.size).toBe(1);
        // The union: Chat, Mail at the root, Search with DDG.
        const titles = Object.values(result.links).filter(one => one.groupId === "grp-b-tools").map(one => one.title).sort();
        expect(titles).toEqual(["Chat", "DDG", "Mail"]);
        // The merged group kept its own identifier and its own link.
        expect(result.links["lnk-b-mail"].groupId).toBe("grp-b-tools");
        expect(result.groups["grp-b-tools"].title).toBe("Tools");
    });

    it("gives every copy identifiers of its own", () => {
        const before = records();
        const result = mirrorGroup(before, "grp-tools", WORKSPACES, nextOrder(before));

        const copyInC = copiesOf(result, "grp-tools").find(one => one.environmentId === "env-c")!;
        const linksInC = Object.values(result.links).filter(one => one.groupId === copyInC.id);
        expect(linksInC.length).toBe(3);
        expect(linksInC.every(one => !(one.id in before.links))).toBe(true);
        expect(linksInC.every(one => one.environmentId === "env-c")).toBe(true);
    });
});

describe("reconcileMirrors", () => {

    function mirrored(): GroupRecords {
        const before = records();
        return mirrorGroup(before, "grp-tools", WORKSPACES, nextOrder(before));
    }

    it("makes the other copies follow the one that changed, keeping their identifiers", () => {
        const previous = mirrored();
        const copyInC = copiesOf(previous, "grp-tools").find(one => one.environmentId === "env-c")!;
        const chatInC = Object.values(previous.links).find(one => one.groupId === copyInC.id && one.title === "Chat")!;
        const current: GroupRecords = {
            ...previous,
            links: { ...previous.links, "lnk-chat": { ...previous.links["lnk-chat"], title: "ChatGPT", url: "https://chatgpt.example" } }
        };

        const result = reconcileMirrors(previous, current, "env-a");

        expect(result.links[chatInC.id].title).toBe("ChatGPT");
        expect(result.links[chatInC.id].url).toBe("https://chatgpt.example");
        expect(new Set(copiesOf(result, "grp-tools").map(copy => contentSignature(result, copy.id))).size).toBe(1);
    });

    it("deletes from the other copies what was deleted from one", () => {
        const previous = mirrored();
        const links = { ...previous.links };
        delete links["lnk-chat"];

        const result = reconcileMirrors(previous, { ...previous, links }, "env-a");

        expect(Object.values(result.links).filter(one => one.title === "Chat")).toHaveLength(0);
    });

    it("leaves copies that already agree untouched", () => {
        const previous = mirrored();

        expect(reconcileMirrors(previous, previous, "env-a")).toBe(previous);
    });

    it("does not copy whether a subgroup is folded right now", () => {
        const previous = mirrored();
        const searchInB = Object.values(previous.subgroups).find(one => one.groupId === "grp-b-tools")!;
        const current: GroupRecords = {
            ...previous,
            subgroups: { ...previous.subgroups, [searchInB.id]: { ...searchInB, collapsed: !searchInB.collapsed } }
        };

        expect(reconcileMirrors(previous, current, "env-b")).toBe(current);
    });
});

describe("mirrorsForWorkspace and unmirrorGroup", () => {

    it("gives a new workspace a copy of every mirrored group", () => {
        const before = records();
        const mirrored = mirrorGroup(before, "grp-tools", WORKSPACES, nextOrder(before));

        const result = mirrorsForWorkspace(mirrored, "env-new", 0);

        const copy = copiesOf(result, "grp-tools").find(one => one.environmentId === "env-new")!;
        expect(copy.order).toBe(0);
        expect(contentSignature(result, copy.id)).toBe(contentSignature(result, "grp-tools"));
    });

    it("keeps every copy when mirroring is turned off, only unmarked", () => {
        const before = records();
        const mirrored = mirrorGroup(before, "grp-tools", WORKSPACES, nextOrder(before));
        const copyIds = copiesOf(mirrored, "grp-tools").map(one => one.id);

        const result = unmirrorGroup(mirrored, "grp-b-tools");

        expect(copyIds.every(id => id in result.groups)).toBe(true);
        expect(copyIds.every(id => result.groups[id].mirrorId === undefined)).toBe(true);
    });
});

describe("AppStateRepository with a mirrored group", () => {

    const OTHER = "0199bbbb-0000-7000-8000-00000000000d";
    let appState: AppStateRepository;

    beforeEach(async () => {
        const profiles = new ProfileRepository();
        await profiles.init();
        appState = new AppStateRepository();
        await appState.init(appStateInit, profiles.getActiveProfileId());
        await profiles.upsertProfile({ id: OTHER, name: "Mirroring", createdAt: 0 });
        const data = records();
        await appState.saveProfileData(OTHER, profileOf({
            environments: [environment("env-a", "A"), environment("env-b", "B", 1), environment("env-c", "C", 2)],
            groups: Object.values(data.groups),
            subgroups: Object.values(data.subgroups),
            links: Object.values(data.links),
            activeEnvironmentId: "env-a"
        }));
        await appState.switchProfile(OTHER);
        await appState.mirrorGroupOnAllWorkspaces("grp-tools");
    });

    afterEach(() => setStanding(false));

    it("carries a link added to one copy to every other", async () => {
        const state = await appState.createLink("https://new.example", "New", "grp-b-tools");

        expect(Object.values(state.links).filter(one => one.title === "New").map(one => one.environmentId).sort())
            .toEqual(WORKSPACES);
    });

    it("deletes only the copy of the workspace it is deleted from", async () => {
        const state = await appState.deleteGroup("grp-b-tools");

        const remaining = Object.values(state.groups).filter(one => one.title === "Tools");
        expect(remaining.map(one => one.environmentId).sort()).toEqual(["env-a", "env-c"]);
        expect(Object.values(state.links).filter(one => one.title === "Chat")).toHaveLength(2);
    });

    it("gives a workspace added later its copy", async () => {
        // A fourth workspace is past the free plan's two.
        setStanding(true);
        const state = await appState.addWorkspace("D");

        const copies = Object.values(state.groups).filter(one => one.mirrorId === state.groups["grp-tools"].mirrorId);
        expect(copies).toHaveLength(4);
    });

    it("does not move a mirrored group to another workspace", async () => {
        const state = await appState.moveGroupToWorkspace("grp-tools", "env-b");

        expect(state.groups["grp-tools"].environmentId).toBe("env-a");
    });
});
