import { describe, expect, it } from 'vitest';
import type { OpenTab } from '../shared/models';
import {
  externallyChanged,
  hasUnsavedTabs,
  isTabDirty,
  markTabSaved,
  openOrActivateTab,
  removeTab,
  updateTabContent,
} from '../src/store/tabState';

const tab: OpenTab = {
  path: 'C:\\projeto\\main.py',
  name: 'main.py',
  language: 'python',
  content: 'print(1)',
  savedContent: 'print(1)',
};

describe('gerenciamento de abas', () => {
  it('não duplica uma aba já aberta', () => {
    expect(openOrActivateTab([tab], { ...tab })).toHaveLength(1);
  });

  it('deriva o estado alterado do conteúdo e limpa depois de salvar', () => {
    const changed = updateTabContent([tab], tab.path, 'print(2)');
    expect(isTabDirty(changed[0])).toBe(true);
    expect(hasUnsavedTabs(changed)).toBe(true);
    expect(isTabDirty(markTabSaved(changed, tab.path, 'print(2)')[0])).toBe(false);
  });

  it('seleciona uma aba vizinha ao fechar a aba ativa', () => {
    const second = { ...tab, path: 'C:\\projeto\\outro.py', name: 'outro.py' };
    const result = removeTab([tab, second], tab.path, tab.path);
    expect(result.activePath).toBe(second.path);
    expect(result.tabs).toEqual([second]);
  });

  it('detecta conflito quando o disco muda e há alterações locais', () => {
    const dirty = { ...tab, content: 'print("local")' };
    expect(externallyChanged(dirty, 'print("disco")')).toBe('conflict');
    expect(externallyChanged(tab, 'print("disco")')).toBe('reload');
    expect(externallyChanged(tab, tab.content)).toBe('unchanged');
  });
});
