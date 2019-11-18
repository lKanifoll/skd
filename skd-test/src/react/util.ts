import { IpcRenderer } from 'electron'

export const ipc: IpcRenderer = (window as any).ipcRenderer
