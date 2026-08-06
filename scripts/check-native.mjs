import { app } from 'electron';
import process from 'node:process';

app.whenReady().then(async () => {
  try {
    await import('node-pty');
    process.stdout.write('NODE_PTY_OK\n');
    app.exit(0);
  } catch (error) {
    process.stderr.write(`NODE_PTY_ERROR ${String(error)}\n`);
    app.exit(1);
  }
});
