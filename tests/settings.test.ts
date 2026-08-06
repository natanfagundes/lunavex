import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../shared/constants';
import { validateSettings } from '../electron/ipc/settings';

describe('configurações', () => {
  it('aceita valores válidos e ignora valores fora dos limites', () => {
    const valid = validateSettings({ fontSize: 18, tabSize: 2, minimap: false }, DEFAULT_SETTINGS);
    expect(valid).toMatchObject({ fontSize: 18, tabSize: 2, minimap: false });

    const invalid = validateSettings({ fontSize: 99, tabSize: 3, shell: 'malware.exe' }, valid);
    expect(invalid).toMatchObject({ fontSize: 18, tabSize: 2, shell: valid.shell });
  });
});
