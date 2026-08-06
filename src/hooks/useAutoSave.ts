import { useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { isTabDirty } from '../store/tabState';

export function useAutoSave(): void {
  const enabled = useAppStore((state) => state.settings.autoSave);
  const activePath = useAppStore((state) => state.activePath);
  const tabs = useAppStore((state) => state.tabs);
  const saveActive = useAppStore((state) => state.saveActive);
  const active = tabs.find((tab) => tab.path === activePath);

  useEffect(() => {
    if (!enabled || !active || !isTabDirty(active)) return;
    const timer = window.setTimeout(() => void saveActive(), 900);
    return () => window.clearTimeout(timer);
  }, [active, enabled, saveActive]);
}
