import { Notice } from "obsidian";
import type FjgTaskManagerPlugin from "../main";
import type { TaskManagerSettings } from "./settings";

type VisibilitySettings = Pick<TaskManagerSettings, "hideCompletedActions" | "hideDelegatedActions">;

export function visibleChecklistActions<T extends { completed: boolean; status: string }>(
  actions: readonly T[],
  { hideCompletedActions, hideDelegatedActions }: VisibilitySettings
): readonly T[] {
  if (!hideCompletedActions && !hideDelegatedActions) return actions;
  return actions.filter(action => !(hideCompletedActions && action.completed)
    && !(hideDelegatedActions && action.status === "delegate"));
}

export function hiddenChecklistMessage(actions: readonly { completed: boolean; status: string }[]): string {
  if (actions.every(action => action.completed)) return "All actions complete. Completed actions are hidden.";
  if (actions.every(action => action.status === "delegate")) return "All actions are delegated and hidden.";
  return "No visible actions. Completed and delegated actions are hidden.";
}

export const actionProgressLabel = (completed: number, total: number): string =>
  `Actions · ${completed} of ${total} complete`;

export function renderActionProgress(parent: HTMLElement, completed: number, total: number): void {
  parent.createEl("progress", { cls: "fjg-subtask-progress",
    attr: { max: String(total), value: String(completed), "aria-label": "Action completion" } });
}

export function renderChecklistVisibilityToggles(
  parent: HTMLElement,
  plugin: Pick<FjgTaskManagerPlugin, "settings" | "saveSettings" | "refreshDashboard">,
  onLocalRefresh?: () => void,
  focusKey?: string
): void {
  const group = parent.createDiv({ cls: "fjg-checklist-visibility-controls" });
  const filters = [
    ["hideCompletedActions", "completed"],
    ["hideDelegatedActions", "delegated"]
  ] as const;
  const buttons = filters.map(([key, label]) => group.createEl("button", {
    cls: "fjg-checklist-visibility-toggle",
    text: plugin.settings[key] ? `Show ${label} actions` : `Hide ${label} actions`,
    attr: { type: "button", ...(focusKey ? { "data-focus-key": `${focusKey}-${label}` } : {}) },
  }));
  buttons.forEach((toggle, index) => {
    const [key, label] = filters[index];
    toggle.addEventListener("click", async () => {
      for (const button of buttons) button.disabled = true;
      const previous = plugin.settings[key];
      plugin.settings[key] = !previous;
      try {
        await plugin.saveSettings();
      } catch {
        plugin.settings[key] = previous;
        new Notice(`Could not save ${label}-action visibility.`);
        return;
      } finally {
        for (const button of buttons) button.disabled = false;
      }
      // The dashboard and App View refresh together; stand-alone workspaces refresh locally.
      plugin.refreshDashboard();
      if (toggle.isConnected) onLocalRefresh?.();
    });
  });
}
