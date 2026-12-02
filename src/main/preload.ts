import { contextBridge, ipcRenderer } from 'electron';
import type { TokenDexApi } from '../shared/ipc';
import type { VaultStatus } from '../vault-core/types';

const api: TokenDexApi = {
  getStatus: () => ipcRenderer.invoke('vault:getStatus'),
  unlock: (password) => ipcRenderer.invoke('vault:unlock', password),
  lock: () => ipcRenderer.invoke('vault:lock'),
  listEntries: () => ipcRenderer.invoke('vault:listEntries'),
  createEntry: (input) => ipcRenderer.invoke('vault:createEntry', input),
  updateEntry: (id, input) => ipcRenderer.invoke('vault:updateEntry', id, input),
  deleteEntry: (id) => ipcRenderer.invoke('vault:deleteEntry', id),
  getSettings: () => ipcRenderer.invoke('vault:getSettings'),
  updateSettings: (partial) => ipcRenderer.invoke('vault:updateSettings', partial),
  enablePassword: (newPassword) =>
    ipcRenderer.invoke('vault:enablePassword', newPassword),
  disablePassword: (currentPassword) =>
    ipcRenderer.invoke('vault:disablePassword', currentPassword),
  changePassword: (currentPassword, newPassword) =>
    ipcRenderer.invoke('vault:changePassword', currentPassword, newPassword),
  exportBackupDialog: (backupPassword) =>
    ipcRenderer.invoke('vault:exportBackupDialog', backupPassword),
  openBackupFileDialog: () => ipcRenderer.invoke('vault:openBackupFileDialog'),
  previewBackupFile: (filePath, backupPassword) =>
    ipcRenderer.invoke('vault:previewBackupFile', filePath, backupPassword),
  importBackupFile: (filePath, backupPassword, mode) =>
    ipcRenderer.invoke('vault:importBackupFile', filePath, backupPassword, mode),
  copyToClipboard: (text) => ipcRenderer.invoke('app:copyToClipboard', text),
  reportActivity: () => {
    ipcRenderer.send('app:activity');
  },
  onVaultLocked: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, status: VaultStatus) => {
      callback(status);
    };
    ipcRenderer.on('vault:locked', handler);
    return () => {
      ipcRenderer.removeListener('vault:locked', handler);
    };
  },
  onVaultUpdated: (callback) => {
    const handler = () => {
      callback();
    };
    ipcRenderer.on('vault:updated', handler);
    return () => {
      ipcRenderer.removeListener('vault:updated', handler);
    };
  },
  openMainApp: () => ipcRenderer.invoke('app:openMain'),
  toggleQuickPopup: () => ipcRenderer.invoke('app:toggleQuickPopup'),
  hideQuickPopup: () => ipcRenderer.invoke('app:hideQuickPopup'),
  bubbleMoveBy: (dx, dy) => {
    ipcRenderer.send('bubble:moveBy', dx, dy);
  },
  bubbleDragEnd: () => ipcRenderer.invoke('bubble:dragEnd'),
  bubbleSetHover: (hovered) => {
    ipcRenderer.send('bubble:setHover', hovered);
  },
  bubbleShowContextMenu: () => {
    ipcRenderer.send('bubble:showContextMenu');
  },
};

contextBridge.exposeInMainWorld('tokenDex', api);
