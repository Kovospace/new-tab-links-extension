import { beforeEach, describe, expect, it } from "vitest";

import { copyGroup, GroupRecords, sameNamedGroup } from "../../../src/backend/repository/groupCopy";
import { AppStateRepository } from "../../../src/backend/repository/AppStateRepository";
import { ProfileRepository } from "../../../src/backend/repository/ProfileRepository";
import { appStateInit } from "../../../src/backend/datasource/init/AppStateInit";
import { environment, group, link, profileOf, subgroup } from "../../support/profileDataFixtures";

/**
 *  The source: group "Tools" in Work, a root link, a subgroup "Search" with two links.
 *  Home holds "Other" and a "tools" of its own (another case) with one link already there.
 */
function records(): GroupRecords {
    const data = profileOf({
        environments: [environment("env-work", "Work"), environment("env-home", "Home", 1)],
        groups: [
            group("grp-tools", "Tools", "env-work", 0),
            group("grp-other", "Other", "env-home", 0),
            group("grp-home-tools", " tools ", "env-home", 1)
        ],
        subgroups: [subgroup("sub-search", "Search", "grp-tools", "env-work", 1)],
        links: [
            link("lnk-chat", "Chat", "https://chat.example/", "grp-tools", "env-work", { position: 0 }),
            link("lnk-ddg", "DDG", "https://ddg.example", "grp-tools", "env-work",
                { subGroupId: "sub-search", position: 0 }),
            link("lnk-goo", "Google", "https://google.example", "grp-tools", "env-work",
                { subGroupId: "sub-search", position: 1 }),
            link("lnk-home-chat", "Chat", "https://chat.example", "grp-home-tools", "env-home",
                { position: 0 })
        ]
    });
    return { groups: data.groups, subgroups: data.subgroups, links: data.links };
}

const inGroup = (result: GroupRecords, groupId: string) =>
    Object.values(result.links).filter(one => one.groupId === groupId);

describe("copyGroup", () => {

    it("finds a same-named group regardless of case and surrounding spaces", () => {
        expect(sameNamedGroup(records(), "env-home", "Tools")?.id).toBe("grp-home-tools");
        expect(sameNamedGroup(records(), "env-home", "Nothing")).toBeNull();
    });

    it("adds a full copy with new identifiers at the end of a workspace with no clash", () => {
        const before = records();
        delete before.groups["grp-home-tools"];
        delete before.links["lnk-home-chat"];

        const result = copyGroup(before, "grp-tools", "env-home", 1, "merge");

        const copy = Object.values(result.groups).find(one => one.environmentId === "env-home" && one.title === "Tools")!;
        expect(copy.id).not.toBe("grp-tools");
        expect(copy.order).toBe(1);
        const sub = Object.values(result.subgroups).find(one => one.groupId === copy.id)!;
        expect(sub.id).not.toBe("sub-search");
        expect(sub.environmentId).toBe("env-home");
        const links = inGroup(result, copy.id);
        expect(links.map(one => one.title).sort()).toEqual(["Chat", "DDG", "Google"]);
        expect(links.filter(one => one.subGroupId === sub.id)).toHaveLength(2);
        expect(links.every(one => one.environmentId === "env-home")).toBe(true);
        // The source is untouched.
        expect(inGroup(result, "grp-tools")).toHaveLength(3);
        expect(result.groups["grp-tools"]).toEqual(before.groups["grp-tools"]);
    });

    it("merges into the same-named group, skipping addresses it already holds", () => {
        const result = copyGroup(records(), "grp-tools", "env-home", 2, "merge");

        expect(Object.values(result.groups).filter(one => one.environmentId === "env-home")).toHaveLength(2);
        const merged = inGroup(result, "grp-home-tools");
        // Chat is there already (trailing slash aside); the subgroup and its two links arrive.
        expect(merged.filter(one => one.title === "Chat")).toHaveLength(1);
        const sub = Object.values(result.subgroups).find(one => one.groupId === "grp-home-tools")!;
        expect(sub.title).toBe("Search");
        expect(sub.position).toBe(1);
        expect(merged.filter(one => one.subGroupId === sub.id).map(one => one.title)).toEqual(["DDG", "Google"]);
    });

    it("adds nothing when the same group is merged a second time", () => {
        const once = copyGroup(records(), "grp-tools", "env-home", 2, "merge");
        const twice = copyGroup(once, "grp-tools", "env-home", 2, "merge");

        expect(Object.keys(twice.links).sort()).toEqual(Object.keys(once.links).sort());
        expect(Object.keys(twice.subgroups).sort()).toEqual(Object.keys(once.subgroups).sort());
    });

    it("merges a subgroup into the target's subgroup of the same name", () => {
        const before = records();
        before.subgroups["sub-home-search"] = {
            ...subgroup("sub-home-search", "search", "grp-home-tools", "env-home", 1)
        };
        before.links["lnk-home-ddg"] = link("lnk-home-ddg", "DDG", "https://ddg.example",
            "grp-home-tools", "env-home", { subGroupId: "sub-home-search", position: 0 });

        const result = copyGroup(before, "grp-tools", "env-home", 2, "merge");

        expect(Object.values(result.subgroups).filter(one => one.groupId === "grp-home-tools")).toHaveLength(1);
        const nested = Object.values(result.links).filter(one => one.subGroupId === "sub-home-search");
        expect(nested.map(one => [one.title, one.position])).toEqual([["DDG", 0], ["Google", 1]]);
    });

    it("replaces the same-named group, in its place, with everything in it", () => {
        const result = copyGroup(records(), "grp-tools", "env-home", 2, "replace");

        expect(result.groups["grp-home-tools"]).toBeUndefined();
        expect(result.links["lnk-home-chat"]).toBeUndefined();
        const copy = Object.values(result.groups).find(one => one.environmentId === "env-home" && one.title === "Tools")!;
        expect(copy.order).toBe(1);
        expect(inGroup(result, copy.id)).toHaveLength(3);
    });
});

describe("AppStateRepository.copyGroupToWorkspace", () => {

    const OTHER = "0199bbbb-0000-7000-8000-00000000000c";
    let appState: AppStateRepository;

    beforeEach(async () => {
        const profiles = new ProfileRepository();
        await profiles.init();
        appState = new AppStateRepository();
        await appState.init(appStateInit, profiles.getActiveProfileId());
        await profiles.upsertProfile({ id: OTHER, name: "Copying", createdAt: 0 });
        const data = records();
        await appState.saveProfileData(OTHER, profileOf({
            environments: [environment("env-work", "Work"), environment("env-home", "Home", 1)],
            groups: Object.values(data.groups),
            subgroups: Object.values(data.subgroups),
            links: Object.values(data.links),
            activeEnvironmentId: "env-work"
        }));
        await appState.switchProfile(OTHER);
    });

    it("stores the copy at the end of the target workspace", async () => {
        const state = await appState.copyGroupToWorkspace("grp-other", "env-work", "merge");

        const copy = Object.values(state.groups).find(one => one.environmentId === "env-work" && one.title === "Other")!;
        expect(copy).toBeDefined();
        expect(copy.order).toBe(1);
        expect(state.groups["grp-other"].environmentId).toBe("env-home");
    });

    it("changes nothing when the target workspace does not exist", async () => {
        const before = appState.state$.get();

        const state = await appState.copyGroupToWorkspace("grp-tools", "env-gone", "merge");

        expect(state.groups).toEqual(before.groups);
        expect(state.links).toEqual(before.links);
    });
});
