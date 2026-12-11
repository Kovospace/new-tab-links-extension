import { beforeEach, describe, expect, it } from "vitest";

import { AppStateRepository } from "../../src/backend/repository/AppStateRepository";
import { ProfileRepository } from "../../src/backend/repository/ProfileRepository";
import { appStateInit } from "../../src/backend/datasource/init/AppStateInit";
import { GroupViewModel } from "../../src/viewModel/groupViewModel";
import { GroupDTO } from "../../src/viewModel/abstract/dtos";
import { toGroupDTO } from "../../src/viewModel/abstract/mappers";
import { environment, group, profileOf } from "../support/profileDataFixtures";

const OTHER = "0199bbbb-0000-7000-8000-00000000000e";

/**
 *  What the group view model publishes is what the component draws. A group shown on every
 *  space (#229) is drawn with the accent colour and a ticked menu item only if `mirrored`
 *  reaches the component - and the component's DTO is the one it was built with, from before
 *  the group was mirrored. The view model used to republish that DTO's fields and nothing
 *  else, so a mirrored group was never drawn as one.
 */
describe("GroupViewModel publishing a group shown on every space", () => {

    let appState: AppStateRepository;

    beforeEach(async () => {
        const profiles = new ProfileRepository();
        await profiles.init();
        appState = new AppStateRepository();
        await appState.init(appStateInit, profiles.getActiveProfileId());
        await profiles.upsertProfile({ id: OTHER, name: "Mirroring", createdAt: 0 });
        await appState.saveProfileData(OTHER, profileOf({
            environments: [environment("env-a", "A"), environment("env-b", "B", 1)],
            groups: [group("grp-a", "Tools", "env-a")],
            activeEnvironmentId: "env-a"
        }));
        await appState.switchProfile(OTHER);
    });

    it("says the group is mirrored once it is, and not after it stops", async () => {
        const viewModel = new GroupViewModel(toGroupDTO(appState.state$.get().groups["grp-a"]), appState);
        viewModel.initialize();
        const published = (): GroupDTO => viewModel.observables.group.get();
        expect(published().mirrored).toBe(false);

        await appState.mirrorGroupOnAllWorkspaces("grp-a");
        expect(published().mirrored).toBe(true);

        await appState.stopMirroringGroup("grp-a");
        expect(published().mirrored).toBe(false);
    });
});
