import type { AppApi } from '../../shared/ipc-types';

declare global {
  interface Window {
    ide: AppApi;
  }
}

export {};
