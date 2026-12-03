import { Notice } from "obsidian";
import type FjgTaskManagerPlugin from "../main";

export function visibleChecklistActions<T extends { completed: boolean }>(actions: readonly T[], hideCompleted: boolean): readonly T[] {
  return hideCompleted ? actions.filter(action => !action.completed) : actions;
}

export const actionProgressLabel = (completed: number, total: number): string =>
  `Actions · ${completed} of ${total} complete`;

export function renderActionProgress(parent: HTMLElement, completed: number, total: number): void {
  parent.createEl("progress", { cls: "fjg-subtask-progress",
    attr: { max: String(total), value: String(completed), "aria-label": "Action completion" } });
}

export function renderCompletedActionToggle(
  parent: HTMLElement,
  plugin: Pick<FjgTaskManagerPlugin, "settings" | "saveSettings" | "refreshDashboard">,
  onLocalRefresh?: () => void,
  focusKey?: string
): void {
  const hidden = plugin.settings.hideCompletedActions;
  const toggle = parent.createEl("button", {
    cls: "fjg-checklist-visibility-toggle",
    text: hidden ? "Show completed actions" : "Hide completed actions",
    attr: { type: "button", ...(focusKey ? { "data-focus-key": focusKey } : {}) },
  });
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    const previous = plugin.settings.hideCompletedActions;
    plugin.settings.hideCompletedActions = !previous;
    try {
      await plugin.saveSettings();
    } catch {
      plugin.settings.hideCompletedActions = previous;
      toggle.disabled = false;
      new Notice("Could not save completed-action visibility.");
      return;
    }
    // The dashboard and App View refresh together; stand-alone workspaces refresh locally.
    toggle.disabled = false;
    plugin.refreshDashboard();
    if (toggle.isConnected) onLocalRefresh?.();
  });
}
