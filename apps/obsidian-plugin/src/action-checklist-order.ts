import { Modal } from "obsidian";
import type FjgTaskManagerPlugin from "../main";
import type { IndexedTask } from "./workspace-service";

type Action = { id: string; title: string };
type Plugin = Pick<FjgTaskManagerPlugin, "app" | "workspaceService" | "refreshDashboard">;

export function renderChecklistOrderButton(parent: HTMLElement, task: IndexedTask, actions: readonly Action[],
  plugin: Plugin, onLocalRefresh?: () => void): void {
  const record = task.record;
  if (actions.length < 2 || task.archived || record.__fjgSourceArchived ||
      record.status === "archived" || record.status === "completed" || record.converted_to) return;
  const expectedIds = record.subtasks.map(item => item.id);
  const observedPath = task.taskFile.path;
  if (new Set(expectedIds).size !== expectedIds.length) return;
  const control = parent.createEl("button", { text: "Reorder actions", cls: "fjg-checklist-reorder",
    attr: { type: "button" } });
  control.addEventListener("click", () => {
    const { task_id: id, title } = record;
    new ActionOrderModal(plugin.app, title, actions, async order => {
      await plugin.workspaceService.reorderChecklistActions(id, observedPath, expectedIds, order);
      plugin.refreshDashboard();
      if (control.isConnected) onLocalRefresh?.();
    }).open();
  });
}

export class ActionOrderModal extends Modal {
  private readonly original: readonly Action[];
  private items: Action[];
  private saving = false;
  constructor(app: Plugin["app"], private title: string, actions: readonly Action[],
    private save: (order: readonly string[]) => Promise<void>) {
    super(app);
    this.original = actions.map(({ id, title }) => ({ id, title }));
    this.items = [...this.original];
  }

  onOpen(): void {
    this.setTitle("Reorder actions");
    this.modalEl.addClass("fjg-action-order-modal");
    this.contentEl.createEl("p", { text: this.title, cls: "fjg-action-order-objective" });
    this.contentEl.createEl("p", {
      text: "Choose a new position for an action. Only the actions shown move. Save order to apply.",
      cls: "fjg-action-order-help"
    });
    const feedback = this.contentEl.createDiv({ attr: { role: "status", "aria-live": "polite" }, cls: "fjg-action-order-feedback" });
    const list = this.contentEl.createEl("ol", { cls: "fjg-action-order-list", attr: { "aria-label": "Checklist order" } });
    const controls = this.contentEl.createDiv({ cls: "fjg-action-order-controls" });
    const cancel = controls.createEl("button", { text: "Cancel", attr: { type: "button" } });
    const apply = controls.createEl("button", { text: "Save order", cls: "mod-cta", attr: { type: "button" } });

    const redraw = (focus?: string) => {
      const scroll = list.scrollTop;
      list.empty();
      let selected: HTMLSelectElement | undefined;
      this.items.forEach((item, index) => {
        const row = list.createEl("li", { cls: "fjg-action-order-row" });
        row.createSpan({ text: item.title, cls: "fjg-action-order-title" });
        const picker = row.createEl("select", { attr: { "aria-label": `Position for ${item.title} (currently ${index + 1})` } });
        const addPosition = (i: number) => picker.createEl("option", { text: String(i + 1), value: String(i) });
        addPosition(index);
        const allPositions = () => {
          if (picker.options.length > 1) return;
          picker.empty();
          this.items.forEach((_, i) => addPosition(i));
          picker.value = String(index);
        };
        picker.addEventListener("focus", allPositions);
        picker.addEventListener("pointerdown", allPositions);
        picker.addEventListener("change", () => {
          const target = Number(picker.value);
          if (this.saving || picker.value === "" || !Number.isInteger(target) ||
              target < 0 || target >= this.items.length || target === index) return;
          this.items.splice(index, 1);
          this.items.splice(target, 0, item);
          feedback.setText(`Moved to position ${target + 1} of ${this.items.length}.`);
          redraw(item.id);
        });
        if (focus === item.id) selected = picker;
      });
      list.scrollTop = scroll;
      if (selected) {
        selected.focus({ preventScroll: true });
        selected.scrollIntoView({ block: "nearest" });
      }
      apply.disabled = this.items.every((item, index) => item.id === this.original[index].id);
    };

    cancel.addEventListener("click", () => this.close());
    apply.addEventListener("click", async () => {
      if (this.saving || apply.disabled) return;
      this.saving = true;
      apply.disabled = cancel.disabled = true;
      const pickers = Array.from(list.querySelectorAll("select"));
      pickers.forEach(picker => { picker.disabled = true; });
      feedback.setText("Saving order…");
      try {
        await this.save(this.items.map(item => item.id));
        this.saving = false;
        this.close();
      } catch (error) {
        feedback.setText(error instanceof Error ? error.message : "Could not save the action order.");
        this.saving = apply.disabled = cancel.disabled = false;
        pickers.forEach(picker => { picker.disabled = false; });
      }
    });
    redraw();
  }

  override close(): void { if (!this.saving) super.close(); }
  onClose(): void { this.contentEl.empty(); }
}
