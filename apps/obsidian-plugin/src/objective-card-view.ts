import { ItemView, type ViewStateResult, type WorkspaceLeaf } from "obsidian";
import type FjgTaskManagerPlugin from "../main";
import { OBJECTIVE_CARD_VIEW } from "./objective-card-view-type";
import { ObjectiveWorkspaceContent } from "./objective-workspace-modal";

/** A native workspace tab displaying the existing interactive objective workspace. */
export class ObjectiveCardView extends ItemView {
  private taskId = "";
  private title = "";
  private card?: ObjectiveWorkspaceContent;

  constructor(leaf: WorkspaceLeaf, private readonly plugin: FjgTaskManagerPlugin) { super(leaf); }
  getViewType(): string { return OBJECTIVE_CARD_VIEW; }
  getIcon(): string { return "list-checks"; }
  getDisplayText(): string { return this.title || "Objective"; }
  getState(): Record<string, unknown> { return { objectiveId: this.taskId }; }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const id = (state as { objectiveId?: unknown } | undefined)?.objectiveId;
    const taskId = typeof id === "string" ? id : "";
    if (taskId !== this.taskId) {
      this.card?.dispose();
      this.card = undefined;
      this.taskId = taskId;
    }
    this.refresh();
    await super.setState(state, result);
  }

  refresh(): void {
    if (!this.taskId) return;
    if (!this.card) {
      const parent = this.contentEl;
      parent.empty();
      parent.addClass("fjg-objective-card-view");
      const heading = parent.createEl("h2", { text: "Objective" });
      this.card = new ObjectiveWorkspaceContent(this.app, this.plugin, this.taskId, parent.createDiv(),
        title => { this.title = title; heading.setText(title); }, false, false, true);
    }
    this.card.refresh();
  }

  async onClose(): Promise<void> { this.card?.dispose(); this.card = undefined; }
}
