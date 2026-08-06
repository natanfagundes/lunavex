export type CommandId =
  | 'open-folder'
  | 'new-file'
  | 'save'
  | 'save-as'
  | 'quick-open'
  | 'run'
  | 'stop'
  | 'toggle-terminal'
  | 'restart-terminal'
  | 'clear-terminal'
  | 'toggle-theme'
  | 'settings'
  | 'close-tab'
  | 'command-palette';

export interface AppCommand {
  id: CommandId;
  label: string;
  shortcut?: string;
  keywords?: string;
  disabled?: boolean;
}
