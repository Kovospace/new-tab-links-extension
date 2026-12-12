
// data layer
import {AppState, Environment, Link, Subgroup} from "../backend/entity/AppStateEntity";

// model layer
import {AbstractViewModel} from "../viewModel/abstract/abstractViewModel"
import {GroupDTO, GroupItemDTO, SubgroupDTO, LinkDTO, WorkspaceDTO} from "../viewModel/abstract/dtos"
import {toSubGroupDTO, toLinkDTO, toWorkspaceDTO} from "../viewModel/abstract/mappers"

// utils
import {ObservableValue} from "../utils/observableValue";
import {LinkSortOrder} from "../backend/repository/linkSorting";
import {GroupSize, GroupSizeRepository, groupSizeRepository} from "../backend/repository/GroupSizeRepository";
import {isItemInGroupAndEnv, isRootGroupLink, isSubGroupLink, isSubGroup} from "./groupViewModelUtils"
import { GroupClashResolution, sameNamedGroup } from "../backend/repository/groupCopy";



type GroupObservables = {
  group: ObservableValue<GroupDTO>
};

export class GroupViewModel extends AbstractViewModel<GroupDTO> {

    protected createObservables(): GroupObservables {
        return {
            group: new ObservableValue(null as any)
        };
    }

    protected subscribed(attrs: AppState) {

        const currentEnvironmentId = attrs.activeEnvironmentId!;
        const links: Link[] = Object.values(attrs.links);
        const subGroups: Subgroup[] = Object.values(attrs.subgroups);

        const result: GroupItemDTO[] = [];

        // fill "root group" links into viewModel structure
        result.push(...links
            .filter((link: Link) =>
                isItemInGroupAndEnv(currentEnvironmentId, this.DTO.id)(link)
                && isRootGroupLink()(link))
            .map(toLinkDTO)
            .map(linkDto => linkDto as GroupItemDTO));

        // fill root groups into viewModel structure
        result.push(...subGroups
            .filter((subgroup: Subgroup) =>
                isItemInGroupAndEnv(currentEnvironmentId, this.DTO.id)(subgroup)
                && isSubGroup()(subgroup))
            .map(toSubGroupDTO));

        // fill "subgroup" links into each subgroups
        result
            .filter((groupItem: GroupItemDTO) => groupItem.type === "subgroup")
            .map(groupItem => groupItem as SubgroupDTO)
            .forEach((subGroup: SubgroupDTO) => {
                if (!subGroup.links) {
                    return;
                }
                subGroup.links!
                    .push(...links
                        .filter((link: Link) => isSubGroupLink()(link))
                        .filter((link: Link) => link.subGroupId === subGroup.id)
                        .map(toLinkDTO)
                        .filter((link): link is LinkDTO => link !== null));
                // sort links inside subgroup
                if (subGroup.links) {
                    subGroup.links
                        .sort((a, b) => a.position - b.position);
                }
            });

        // sort 1st order items of group
        result
            .sort((a, b) => a.position - b.position);

        this.observables.group.set({
            id: this.DTO.id,
            items: result,
            title: this.DTO.title,
            description: this.DTO.description,
            order: this.DTO.order,
            // From the state, not from the DTO the component was built with: ticking "Show on
            // all spaces" changes the stored group, and the DTO would never hear of it (#229).
            mirrored: attrs.groups[this.DTO.id]?.mirrorId !== undefined
        } satisfies GroupDTO);
    }

    public editGroupTitle(groupId: string, title: string, description: string) {
      title = title.trim();
      if (!title) {
        // The dialog refuses to submit this, so reaching here means a caller that did not go
        // through one. Refusing rather than renaming the group to nothing.
        this.LOG.debug("editGroupTitle", "Refusing a group with no title");
        return;
      }
      this.REPOSITORY.renameGroup(groupId, title, description);
    }

    /**
     *  Puts this group where a drop asked for it, among the groups of its workspace.
     *
     *  @param index where it goes; clamped by the repository
     */
    public moveTo(index: number): void {
        this.LOG.debug("moveTo", `${this.DTO.id} -> ${index}`);
        this.REPOSITORY.moveGroupTo(this.DTO.id, index);
    }

    /**
     *  Takes another group into this one's place in the row.
     *
     *  @param draggedId the group that was dropped
     *  @param index     where it goes, counted in the row as it is drawn
     */
    public acceptGroup(draggedId: string, index: number): void {
        this.LOG.debug("acceptGroup", `${draggedId} -> beside ${this.DTO.id} at ${index}`);
        this.REPOSITORY.moveGroupTo(draggedId, index);
    }

    /** Where this group sits among its workspace's groups, for a drop beside it. */
    public indexAmongGroups(): number {
        return this.REPOSITORY.indexAmongGroups(this.DTO.id);
    }

    /**
     *  Takes a link into this group, at the end of it.
     *
     *  What a drop on the group's own body means: the link belongs here now, and "here" with
     *  no more said is the bottom of the list.
     */
    public takeLink(linkId: string): void {
        this.LOG.debug("takeLink", `${linkId} -> group ${this.DTO.id}`);
        this.REPOSITORY.moveLinkTo(linkId, this.DTO.id, undefined, Number.MAX_SAFE_INTEGER);
    }

    /**
     *  Takes a subgroup into this group, at the end of it - and its links with it.
     *
     *  What a drop on the group's own body means for a subgroup, as it does for a link.
     */
    public takeSubgroup(subgroupId: string): void {
        this.LOG.debug("takeSubgroup", `${subgroupId} -> group ${this.DTO.id}`);
        this.REPOSITORY.moveSubgroupTo(subgroupId, this.DTO.id, Number.MAX_SAFE_INTEGER);
    }

    /**
     *  Makes a link out of something dropped that was not one: a closed tab.
     *
     *  At the end of the group, which is what a drop on the group itself means. The closed
     *  tab is left where it was - it is a record of something that happened, and it happened
     *  whether or not the page has since been kept. The panel marks it as kept instead.
     */
    public takeClosedTab(url: string, title: string): void {
        this.LOG.debug("takeClosedTab", `${url} -> group ${this.DTO.id}`);
        this.REPOSITORY.createLink(url, title, this.DTO.id);
    }

    public deleteGroup(id: string) {
        this.REPOSITORY.deleteGroup(id);
        void this.sizes.forget(id);
    }

    /** Where this browser keeps hand-set group sizes (#173); replaceable in tests. */
    protected sizes: GroupSizeRepository = groupSizeRepository;

    /** The size this group was given by hand on this browser, or null for its automatic one. */
    public getSize(): GroupSize | null {
        return this.sizes.get(this.DTO.id);
    }

    public setSize(size: GroupSize): Promise<void> {
        return this.sizes.set(this.DTO.id, size);
    }

    public resetSize(): Promise<void> {
        return this.sizes.forget(this.DTO.id);
    }

    public addLink(url: string | null, title: string | null, groupId: string, subGroupId?: string, favorite = false): void {
        this.LOG.debug(
            "addLink",
            `groupId: ${groupId}, subGroupId: ${subGroupId}, url: ${url}, title: ${title}`);
        // Backstops, all three. The dialog will not submit a link without a title or an
        // address, so what these catch is a caller that did not come through the dialog -
        // and the user is told by the dialog, not from here.
        if (!groupId) {
            this.LOG.debug("addLink", "Refusing a link that names no group");
            return;
        }
        if (!url) {
            this.LOG.debug("addLink", "Refusing a link with no address");
            return;
        }
        if (!title) {
            this.LOG.debug("addLink", "Refusing a link with no title");
            return;
        }
        this.REPOSITORY.createLink(url, title, groupId, subGroupId, favorite);
    }

    /**
     * The workspaces this group could be moved into: every one of the loaded profile except
     * the one it is already in.
     *
     * Read on demand rather than published as an observable, because it is only ever wanted
     * at the moment the menu item is picked - and a list held in an observable would be one
     * more thing to keep in step with a workspace being renamed or deleted.
     */
    public getWorkspacesToMigrateInto(): WorkspaceDTO[] {
        const currentWorkspaceId = this.REPOSITORY.getCurrentEnvironmentId();
        return this.REPOSITORY
            .getWorkspaces()
            .filter((workspace: Environment) => workspace.id !== currentWorkspaceId)
            .map(toWorkspaceDTO);
    }

    /**
     * Moves this group, with its subgroups and links, into another workspace.
     *
     * @param workspaceId the workspace to move into
     */
    public migrateToWorkspace(workspaceId: string | null): void {
        this.LOG.debug("migrateToWorkspace", `groupId: ${this.DTO.id}, workspaceId: ${workspaceId}`);
        if (!workspaceId) {
            this.LOG.debug("migrateToWorkspace", "no workspace chosen");
            return;
        }
        this.REPOSITORY.moveGroupToWorkspace(this.DTO.id, workspaceId);
    }

    /**
     * Whether the workspace already has a group this one's copy would clash with by name
     * (#228) - which is when the user is asked to merge or replace.
     *
     * @param workspaceId the workspace the copy would go into
     */
    public hasSameNamedGroupIn(workspaceId: string): boolean {
        return sameNamedGroup(this.REPOSITORY.state$.get(), workspaceId, this.DTO.title) !== null;
    }

    /**
     * Copies this group, with its subgroups and links, into another workspace (#228).
     *
     * @param workspaceId the workspace to copy into
     * @param resolution  what to do about a same-named group there; ignored when there is none
     */
    public copyToWorkspace(workspaceId: string, resolution: GroupClashResolution): void {
        this.LOG.debug("copyToWorkspace", `groupId: ${this.DTO.id}, workspaceId: ${workspaceId}`);
        void this.REPOSITORY.copyGroupToWorkspace(this.DTO.id, workspaceId, resolution);
    }

    /** Whether this group is shown on every workspace (#229). */
    public isMirrored(): boolean {
        return this.REPOSITORY.state$.get().groups[this.DTO.id]?.mirrorId !== undefined;
    }

    /** The names of the workspaces whose same-named group mirroring this one would merge in. */
    public workspacesMirroringWouldMerge(): string[] {
        const environments = this.REPOSITORY.state$.get().environments;
        return this.REPOSITORY.groupsMirroringWouldMerge(this.DTO.id)
            .map(group => environments[group.environmentId]?.name ?? "");
    }

    /** Puts a copy of this group on every workspace and keeps them alike (#229). */
    public mirrorOnAllWorkspaces(): void {
        void this.REPOSITORY.mirrorGroupOnAllWorkspaces(this.DTO.id);
    }

    /** Stops keeping this group's copies alike; every copy stays where it is (#229). */
    public stopMirroring(): void {
        void this.REPOSITORY.stopMirroringGroup(this.DTO.id);
    }

    public moveGroupUp(): void {
        if ((this.DTO.order ?? 0) <= 0) return;
        this.REPOSITORY.moveGroupUp(this.DTO.id);
    }

    public moveGroupDown(): void {
        this.REPOSITORY.moveGroupDown(this.DTO.id);
    }

    /** Puts this group's links in an order, once (#184). */
    public sortLinks(order: LinkSortOrder): void {
        this.REPOSITORY.sortLinksInGroup(this.DTO.id, order);
    }

    public addSubGroup(title: string | null, description?: string | null) {
        if (!title) {
            // The dialog refuses this; the backstop is for callers that are not the dialog.
            this.LOG.debug("addSubGroup", "Refusing a subgroup with no title");
            return;
        }
        if (!description) {
            // Not a refusal: a description is optional, and one that was left blank simply
            // is not passed on.
            this.REPOSITORY.createSubGroup(this.DTO.id, this.REPOSITORY.getCurrentEnvironmentId(), title);
            return;
        }
        this.REPOSITORY.createSubGroup(this.DTO.id, this.REPOSITORY.getCurrentEnvironmentId(), title, description);
    }

}

