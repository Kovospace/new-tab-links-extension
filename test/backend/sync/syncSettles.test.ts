import { beforeEach, describe, expect, it } from "vitest";

import { AppStateRepository } from "../../../src/backend/repository/AppStateRepository";
import { ProfileRepository } from "../../../src/backend/repository/ProfileRepository";
import { recordClosedTab } from "../../../src/backend/repository/ClosedTabsRepository";
import { readVisits, recordVisit } from "../../../src/backend/repository/VisitsRepository";
import { stateWithLinks } from "../../support/profileDataFixtures";
import { ApiResult } from "../../../src/backend/sync/BackendApiClient";
import { installationIdentity } from "../../../src/backend/sync/InstallationIdentity";
import { SessionRepository } from "../../../src/backend/sync/SessionRepository";
import { SyncBaselineRepository } from "../../../src/backend/sync/SyncBaselineRepository";
import { SyncCoordinator } from "../../../src/backend/sync/SyncCoordinator";
import { SyncOperation, SyncPushResult, SyncSnapshot } from "../../../src/backend/sync/SyncContracts";
import { FakeAccount } from "../../support/fakeAccount";

/**
 *  **Does synchronising ever finish?**
 *
 *  Every other test here asks whether one change reaches the account. This one asks the
 *  question underneath all of them: once a device has pushed and pulled, does it still believe
 *  it has something to say? If it does, it will say it again on the next trigger and for ever
 *  after - and because every push draws a change notification, a second connected browser will
 *  pull, compute the same difference from its own side, push, and notify back. Two devices
 *  then talk to each other as fast as the network allows while nothing at all changes.
 *
 *  That happened, and none of the existing tests could have caught it: they assert what one
 *  synchronisation sends, and the fault is in what the *second* one sends. The account here
 *  applies what it is pushed and serves it back, so a field that does not survive the round
 *  trip shows up as an operation that will not go away.
 */
describe("synchronisation settles", () => {

    let appState: AppStateRepository;
    let profiles: ProfileRepository;
    let sessions: SessionRepository;
    let baselines: SyncBaselineRepository;
    let account: FakeAccount;
    let pushes: SyncOperation[][];

    beforeEach(async () => {
        await installationIdentity.init();

        profiles = new ProfileRepository();
        await profiles.init();

        appState = new AppStateRepository();
        // A device with links of its own: workspaces, groups, subgroups, links.
        await appState.init(stateWithLinks(), profiles.getActiveProfileId());

        sessions = new SessionRepository();
        await sessions.init();
        await sessions.storeTokenPair({
            accessToken: "access", accessTokenExpiresInSeconds: 900, refreshToken: "refresh",
            userId: "owner", username: "kovo"
        });

        baselines = new SyncBaselineRepository();
        await baselines.init();

        account = new FakeAccount();
        pushes = [];
    });

    /** A coordinator talking to the fake account. */
    function coordinator(): SyncCoordinator {
        const apiClient = {
            fetchSnapshot: () => Promise.resolve(
                { outcome: "success", data: account.snapshot() } as ApiResult<SyncSnapshot>),
            pushChanges: (request: { operations: SyncOperation[] }) => {
                pushes.push(request.operations);
                account.apply(request.operations);
                return Promise.resolve({
                    outcome: "success",
                    data: { appliedAt: "2026-01-01T00:00:00Z", remaps: [], rejected: [] }
                } as ApiResult<SyncPushResult>);
            }
        };
        return new SyncCoordinator(
            appState, profiles, sessions, baselines, apiClient as never);
    }

    /** What the second synchronisation has to say, which should be nothing. */
    async function operationsOfTheSecondPass(): Promise<SyncOperation[]> {
        const coordinating = coordinator();
        await coordinating.synchronizeNow();
        pushes = [];
        await coordinating.synchronizeNow();
        return pushes.flat();
    }

    it("has nothing to say the second time, for the data a fresh install starts with", async () => {
        expect(await operationsOfTheSecondPass()).toEqual([]);
    });

    it("has nothing to say the second time, with closed tabs in the account", async () => {
        await recordClosedTab(profiles.getActiveProfileId(), {
            url: "https://example.com/one", title: "One", closedAt: 1_700_000_000_000,
            deviceName: "Laptop"
        });
        await recordClosedTab(profiles.getActiveProfileId(), {
            url: "https://example.com/two", title: "", closedAt: 1_700_000_001_000
        });

        expect(await operationsOfTheSecondPass()).toEqual([]);
    });

    it("has nothing to say the second time, with a coloured subgroup that catches links",
        async () => {
            const workspace = appState.getCurrentEnvironmentId()!;
            const group = appState.getGroups(workspace)[0];
            const state = await appState.createSubGroup(group.id, workspace, "Reading", "Later");
            const created = Object.values(state.subgroups)
                .find(subgroup => subgroup.title === "Reading")!;
            await appState.setSubgroupColor(created.id, "purple");
            await appState.toggleSubgroupCatchLinksIntoTabGroup(created.id);

            expect(await operationsOfTheSecondPass()).toEqual([]);
        });

    it("has nothing to say the second time, with favorites on and a favorite link (#183)", async () => {
        await profiles.updateSettings({ enableFavorites: true });
        const anyLink = Object.values(appState.state$.get().links)[0];
        await appState.setLinkFavorite(anyLink.id, true);

        expect(await operationsOfTheSecondPass()).toEqual([]);
        expect(appState.state$.get().links[anyLink.id].favorite).toBe(true);
    });

    it("has nothing to say the second time, with a group shown on every workspace (#229)", async () => {
        const workspace = appState.getCurrentEnvironmentId()!;
        const group = appState.getGroups(workspace)[0];
        await appState.addWorkspace("Second");
        await appState.mirrorGroupOnAllWorkspaces(group.id);
        const mirrorId = appState.state$.get().groups[group.id].mirrorId;
        expect(mirrorId).toBeDefined();

        expect(await operationsOfTheSecondPass()).toEqual([]);
        const copies = Object.values(appState.state$.get().groups).filter(one => one.mirrorId === mirrorId);
        expect(copies.length).toBe(Object.keys(appState.state$.get().environments).length);
    });

    it("has nothing to say the second time, with the profile's settings turned on", async () => {
        await profiles.updateSettings({
            enableDragAndDrop: true, hideTips: true,
            dismissedTips: ["hide-tips", "disable-ads"]
        });

        expect(await operationsOfTheSecondPass()).toEqual([]);
    });

    it("has nothing to say about closed tabs the account holds twice over", async () => {
        // Two browsers close the same page, so the account holds two rows for one address -
        // it cannot refuse them, a unique constraint there would make a legitimate push fail.
        // Whatever this device makes of that, it must not be something it has to say again on
        // every synchronisation for the rest of the day.
        const profileId = profiles.getActiveProfileId();
        account.apply([
            {
                op: "upsert", type: "closedTab", id: "from-laptop", profileId,
                url: "https://example.com/page", title: "Page",
                closedAt: "2026-01-01T10:00:00Z"
            },
            {
                op: "upsert", type: "closedTab", id: "from-desktop", profileId,
                url: "https://example.com/page", title: "Page",
                closedAt: "2026-01-01T11:00:00Z"
            }
        ]);

        expect(await operationsOfTheSecondPass()).toEqual([]);
    });

    it("has nothing to say about more closed tabs than it keeps", async () => {
        // Two devices filling the list mean the account can hold more than this one keeps.
        const profileId = profiles.getActiveProfileId();
        account.apply(Array.from({ length: 60 }, (_, index) => ({
            op: "upsert" as const, type: "closedTab" as const, id: `tab-${index}`, profileId,
            url: `https://example.com/${index}`, title: `Page ${index}`,
            closedAt: new Date(1_700_000_000_000 + index * 1000).toISOString()
        })));

        expect(await operationsOfTheSecondPass()).toEqual([]);
    });

    it("empties closed tabs the account still holds for a profile that stopped recording them",
        async () => {
            // Another device recorded a tab before it heard recording was turned off, and
            // pushed it. The pull stores it exactly as the account holds it; this device then
            // deletes it as a write and pushes the deletion - and after that, says nothing.
            const coordinating = coordinator();
            await coordinating.synchronizeNow();

            // After first contact, so the tab names the profile by the identifier the account
            // knows it under.
            const profileId = profiles.getActiveProfileId();
            await profiles.updateSettings({ recordClosedTabs: false });
            account.apply([{
                op: "upsert", type: "closedTab", id: "0199aaaa-0000-7000-8000-0000000c1o5e",
                profileId, url: "https://example.com/late", title: "Late",
                closedAt: "2026-01-01T10:00:00Z"
            }]);

            await coordinating.synchronizeNow();
            await coordinating.synchronizeNow();

            expect(account.snapshot().closedTabs ?? []).toEqual([]);
            pushes = [];
            await coordinating.synchronizeNow();
            expect(pushes.flat()).toEqual([]);
        });

    it("has nothing to say the second time, with browsing history in the account", async () => {
        await profiles.updateSettings({ recordBrowsingHistory: true });
        await recordVisit(profiles.getActiveProfileId(), {
            url: "https://example.com/one", title: "One", visitedAt: 1_700_000_000_000,
            deviceName: "Laptop"
        }, 50);
        await recordVisit(profiles.getActiveProfileId(), {
            url: "https://example.com/two", title: "", visitedAt: 1_700_000_001_000
        }, 50);

        expect(await operationsOfTheSecondPass()).toEqual([]);
    });

    it("empties history the account still holds for a profile that stopped recording it",
        async () => {
            const coordinating = coordinator();
            await coordinating.synchronizeNow();

            const profileId = profiles.getActiveProfileId();
            account.apply([{
                op: "upsert", type: "visit", id: "0199aaaa-0000-7000-8000-00000000v151",
                profileId, url: "https://example.com/late", title: "Late",
                visitedAt: "2026-01-01T10:00:00Z"
            }]);

            await coordinating.synchronizeNow();
            await coordinating.synchronizeNow();

            expect(account.snapshot().visits ?? []).toEqual([]);
            pushes = [];
            await coordinating.synchronizeNow();
            expect(pushes.flat()).toEqual([]);
        });

    it("sends no history to an account that has never heard of it, and keeps its own", async () => {
        // A push naming the kind would fail as a whole - links, groups and all.
        account = new FakeAccount(false);
        await profiles.updateSettings({ recordBrowsingHistory: true });
        await recordVisit(profiles.getActiveProfileId(), {
            url: "https://example.com/mine", title: "Mine", visitedAt: 1_700_000_000_000
        }, 50);

        const coordinating = coordinator();
        await coordinating.synchronizeNow();
        await coordinating.synchronizeNow();

        expect(pushes.flat().some(operation => operation.type === "visit")).toBe(false);
        expect(account.snapshot().links.length).toBeGreaterThan(0);
        expect(Object.values(await readVisits(profiles.getActiveProfileId())).map(visit => visit.url))
            .toEqual(["https://example.com/mine"]);
    });

    it("has nothing to say the third time either", async () => {
        // A difference that alternates rather than repeats would settle in the second pass and
        // come back in the third.
        const coordinating = coordinator();
        await coordinating.synchronizeNow();
        await coordinating.synchronizeNow();
        pushes = [];
        await coordinating.synchronizeNow();

        expect(pushes.flat()).toEqual([]);
    });
});
