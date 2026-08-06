import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['electron/main.ts', 'electron/preload.ts'],
  format: ['cjs'],
  outDir: 'dist-electron',
  external: ['electron', 'node-pty'],
  sourcemap: true,
  clean: true,
  outExtension: () => ({ js: '.cjs' }),
});
