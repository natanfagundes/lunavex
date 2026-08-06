import type { OpenTab } from '../../shared/models';

export function isTabDirty(tab: OpenTab): boolean {
  return tab.content !== tab.savedContent;
}

export function openOrActivateTab(tabs: OpenTab[], incoming: OpenTab): OpenTab[] {
  return tabs.some((tab) => tab.path === incoming.path) ? tabs : [...tabs, incoming];
}

export function updateTabContent(tabs: OpenTab[], path: string, content: string): OpenTab[] {
  return tabs.map((tab) => (tab.path === path ? { ...tab, content } : tab));
}

export function markTabSaved(tabs: OpenTab[], path: string, content: string): OpenTab[] {
  return tabs.map((tab) =>
    tab.path === path ? { ...tab, content, savedContent: content } : tab,
  );
}

export function removeTab(
  tabs: OpenTab[],
  activePath: string | null,
  pathToRemove: string,
): { tabs: OpenTab[]; activePath: string | null } {
  const index = tabs.findIndex((tab) => tab.path === pathToRemove);
  if (index < 0) return { tabs, activePath };
  const nextTabs = tabs.filter((tab) => tab.path !== pathToRemove);
  if (activePath !== pathToRemove) return { tabs: nextTabs, activePath };
  return { tabs: nextTabs, activePath: nextTabs[Math.min(index, nextTabs.length - 1)]?.path ?? null };
}

export function hasUnsavedTabs(tabs: OpenTab[]): boolean {
  return tabs.some(isTabDirty);
}

export function externallyChanged(tab: OpenTab, diskContent: string): 'unchanged' | 'reload' | 'conflict' {
  if (diskContent === tab.content) return 'unchanged';
  return isTabDirty(tab) ? 'conflict' : 'reload';
}
