import fs from 'node:fs/promises';
import path from 'node:path';
import {
  app,
  BaseWindow,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  session,
  Tray,
} from 'electron';
import {
  VaultService,
  type ApiKeyEntryInput,
  type BackupImportMode,
  type BubblePosition,
  type UpdatableVaultSettings,
} from '../vault-core';
import { ElectronSecretProtector } from './secret-protector';

const isDev = !app.isPackaged && process.env.NODE_ENV === 'development';

// Token Dex is 100% offline, so Chromium's HTTP disk/memory cache is unnecessary overhead.
app.commandLine.appendSwitch('disable-http-cache');

const BUBBLE_SIZE = 48;
const BUBBLE_MARGIN = 14;
const POPUP_WIDTH = 316;
const POPUP_HEIGHT = 368;
const POPUP_IDLE_DISPOSE_MS = 20_000;
const GLOBAL_SHORTCUT_ACCEL = 'CommandOrControl+Shift+K';

let mainWindow: BrowserWindow | null = null;
let hiddenOwnerWindow: BaseWindow | null = null;
let bubbleWindow: BrowserWindow | null = null;
let quickPopupWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

let vaultService: VaultService | null = null;
let lastActivityAt = Date.now();
let lastPopupBlurAt = 0;
let autoLockTimer: NodeJS.Timeout | null = null;
let quickPopupDisposeTimer: NodeJS.Timeout | null = null;
let isQuitting = false;

let cachedBehavior: {
  runInBackground: boolean;
  floatingBubbleEnabled: boolean;
  globalShortcutEnabled: boolean;
  bubblePosition: BubblePosition | null;
} = {
  runInBackground: false,
  floatingBubbleEnabled: false,
  globalShortcutEnabled: false,
  bubblePosition: null,
};

function touchActivity(): void {
  lastActivityAt = Date.now();
}

function getVaultService(): VaultService {
  if (!vaultService) {
    throw new Error('Vault service is not ready.');
  }
  return vaultService;
}

function getAppIconPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '../../build/icon.png');
}

function loadRendererView(win: BrowserWindow, view?: 'bubble' | 'quick-popup'): void {
  if (isDev) {
    const url = view
      ? `http://localhost:5173/?view=${view}`
      : 'http://localhost:5173';
    win.loadURL(url);
  } else {
    const filePath = path.join(__dirname, '../renderer/index.html');
    win.loadFile(filePath, view ? { search: `view=${view}` } : undefined);
  }
}

function broadcastVaultUpdated(): void {
  for (const win of [mainWindow, quickPopupWindow, bubbleWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('vault:updated');
    }
  }
}

function broadcastVaultLocked(): void {
  if (!vaultService) return;
  const nextStatus = vaultService.getStatus();
  for (const win of [mainWindow, quickPopupWindow, bubbleWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('vault:locked', nextStatus);
    }
  }
}

function enforceOfflineNetworkPolicy(): void {
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url;
    const isLocalFile = url.startsWith('file://');
    const isDataOrBlob =
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('devtools://');
    const isDevServer =
      isDev &&
      (url.startsWith('http://localhost:5173') ||
        url.startsWith('ws://localhost:5173'));

    if (isLocalFile || isDataOrBlob || isDevServer) {
      callback({ cancel: false });
      return;
    }

    // 100% offline guarantee: block every external request
    callback({ cancel: true });
  });
}

function startAutoLockWatcher(): void {
  if (autoLockTimer) {
    clearInterval(autoLockTimer);
  }
  autoLockTimer = setInterval(() => {
    if (!vaultService) return;
    const status = vaultService.getStatus();
    if (!status.passwordEnabled || status.locked || status.autoLockMinutes <= 0) {
      return;
    }
    const elapsedMs = Date.now() - lastActivityAt;
    if (elapsedMs >= status.autoLockMinutes * 60_000) {
      vaultService.lock();
      broadcastVaultLocked();
    }
  }, 10_000);
}

function showAndFocusMainWindow(): void {
  hideQuickPopupWindow();
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function getDefaultBubblePosition(): BubblePosition {
  const workArea = screen.getPrimaryDisplay().workArea;
  return {
    x: workArea.x + workArea.width - BUBBLE_SIZE - BUBBLE_MARGIN,
    y: workArea.y + Math.round(workArea.height * 0.45),
  };
}

function clampAndSnapBubblePosition(
  rawX: number,
  rawY: number,
  snapToEdge: boolean
): BubblePosition {
  const center = {
    x: rawX + Math.round(BUBBLE_SIZE / 2),
    y: rawY + Math.round(BUBBLE_SIZE / 2),
  };
  const workArea = screen.getDisplayNearestPoint(center).workArea;

  const minY = workArea.y + BUBBLE_MARGIN;
  const maxY = workArea.y + workArea.height - BUBBLE_SIZE - BUBBLE_MARGIN;
  const clampedY = Math.max(minY, Math.min(maxY, Math.round(rawY)));

  const leftEdge = workArea.x + BUBBLE_MARGIN;
  const rightEdge = workArea.x + workArea.width - BUBBLE_SIZE - BUBBLE_MARGIN;

  if (!snapToEdge) {
    return {
      x: Math.max(leftEdge, Math.min(rightEdge, Math.round(rawX))),
      y: clampedY,
    };
  }

  const distLeft = Math.abs(center.x - (workArea.x + BUBBLE_MARGIN));
  const distRight = Math.abs(
    center.x - (workArea.x + workArea.width - BUBBLE_MARGIN)
  );
  return {
    x: distLeft <= distRight ? leftEdge : rightEdge,
    y: clampedY,
  };
}

function keepOffTaskbar(win: BrowserWindow): void {
  const enforce = () => {
    if (!win.isDestroyed()) {
      win.setSkipTaskbar(true);
    }
  };
  enforce();
  win.on('show', enforce);
  win.on('focus', enforce);
  win.on('blur', enforce);
}

function ensureHiddenOwnerWindow(): BaseWindow {
  if (hiddenOwnerWindow && !hiddenOwnerWindow.isDestroyed()) {
    return hiddenOwnerWindow;
  }
  hiddenOwnerWindow = new BaseWindow({
    width: 0,
    height: 0,
    x: -32000,
    y: -32000,
    title: '',
    frame: false,
    transparent: true,
    thickFrame: false,
    roundedCorners: false,
    show: false,
    skipTaskbar: true,
    hasShadow: false,
  });
  hiddenOwnerWindow.setSkipTaskbar(true);
  hiddenOwnerWindow.on('closed', () => {
    hiddenOwnerWindow = null;
  });
  return hiddenOwnerWindow;
}

function destroyHiddenOwnerWindow(): void {
  if (hiddenOwnerWindow && !hiddenOwnerWindow.isDestroyed()) {
    hiddenOwnerWindow.destroy();
  }
  hiddenOwnerWindow = null;
}

function cleanupHiddenOwnerIfUnused(): void {
  if (
    (!bubbleWindow || bubbleWindow.isDestroyed()) &&
    (!quickPopupWindow || quickPopupWindow.isDestroyed())
  ) {
    destroyHiddenOwnerWindow();
  }
}

function ensureBubbleWindow(): void {
  if (bubbleWindow && !bubbleWindow.isDestroyed()) {
    bubbleWindow.showInactive();
    bubbleWindow.setSkipTaskbar(true);
    return;
  }

  const pos = cachedBehavior.bubblePosition
    ? clampAndSnapBubblePosition(
        cachedBehavior.bubblePosition.x,
        cachedBehavior.bubblePosition.y,
        true
      )
    : getDefaultBubblePosition();

  bubbleWindow = new BrowserWindow({
    parent: ensureHiddenOwnerWindow(),
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    x: pos.x,
    y: pos.y,
    title: '',
    frame: false,
    transparent: true,
    thickFrame: false,
    roundedCorners: false,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  bubbleWindow.setAlwaysOnTop(true, 'screen-saver');
  bubbleWindow.setTitle('');
  keepOffTaskbar(bubbleWindow);
  bubbleWindow.on('page-title-updated', (event) => {
    event.preventDefault();
  });
  bubbleWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  bubbleWindow.once('ready-to-show', () => {
    if (bubbleWindow && !bubbleWindow.isDestroyed()) {
      bubbleWindow.showInactive();
      bubbleWindow.setSkipTaskbar(true);
    }
  });

  bubbleWindow.on('close', (event) => {
    if (
      !isQuitting &&
      cachedBehavior.runInBackground &&
      cachedBehavior.floatingBubbleEnabled
    ) {
      event.preventDefault();
    }
  });

  bubbleWindow.on('closed', () => {
    bubbleWindow = null;
  });

  loadRendererView(bubbleWindow, 'bubble');
}

function destroyBubbleWindow(): void {
  if (bubbleWindow && !bubbleWindow.isDestroyed()) {
    bubbleWindow.destroy();
  }
  bubbleWindow = null;
  cleanupHiddenOwnerIfUnused();
}

function clearQuickPopupDisposeTimer(): void {
  if (quickPopupDisposeTimer) {
    clearTimeout(quickPopupDisposeTimer);
    quickPopupDisposeTimer = null;
  }
}

function destroyQuickPopupWindow(): void {
  clearQuickPopupDisposeTimer();
  if (quickPopupWindow && !quickPopupWindow.isDestroyed()) {
    quickPopupWindow.destroy();
  }
  quickPopupWindow = null;
  cleanupHiddenOwnerIfUnused();
}

function scheduleQuickPopupDispose(): void {
  clearQuickPopupDisposeTimer();
  quickPopupDisposeTimer = setTimeout(() => {
    quickPopupDisposeTimer = null;
    if (
      quickPopupWindow &&
      !quickPopupWindow.isDestroyed() &&
      !quickPopupWindow.isVisible()
    ) {
      destroyQuickPopupWindow();
    }
  }, POPUP_IDLE_DISPOSE_MS);
}

function hideQuickPopupWindow(): void {
  if (!quickPopupWindow || quickPopupWindow.isDestroyed()) return;
  if (quickPopupWindow.isVisible()) {
    quickPopupWindow.hide();
  }
  scheduleQuickPopupDispose();
}

function ensureQuickPopupWindow(): BrowserWindow {
  clearQuickPopupDisposeTimer();

  if (quickPopupWindow && !quickPopupWindow.isDestroyed()) {
    return quickPopupWindow;
  }

  const isLight =
    vaultService && !vaultService.getStatus().locked
      ? vaultService.getStatus().theme === 'light'
      : false;

  quickPopupWindow = new BrowserWindow({
    parent: ensureHiddenOwnerWindow(),
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT,
    title: '',
    frame: false,
    transparent: false,
    backgroundColor: isLight ? '#f2f4f7' : '#191a1f',
    resizable: false,
    maximizable: false,
    minimizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  quickPopupWindow.setAlwaysOnTop(true, 'screen-saver');
  quickPopupWindow.setTitle('');
  keepOffTaskbar(quickPopupWindow);
  quickPopupWindow.on('page-title-updated', (event) => {
    event.preventDefault();
  });
  quickPopupWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  quickPopupWindow.on('show', () => {
    clearQuickPopupDisposeTimer();
  });

  quickPopupWindow.on('hide', () => {
    scheduleQuickPopupDispose();
  });

  quickPopupWindow.on('blur', () => {
    lastPopupBlurAt = Date.now();
    hideQuickPopupWindow();
  });

  quickPopupWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      hideQuickPopupWindow();
    }
  });

  quickPopupWindow.on('closed', () => {
    clearQuickPopupDisposeTimer();
    quickPopupWindow = null;
  });

  loadRendererView(quickPopupWindow, 'quick-popup');
  return quickPopupWindow;
}

function positionAndShowQuickPopup(): void {
  clearQuickPopupDisposeTimer();
  const popup = ensureQuickPopupWindow();

  let targetX: number;
  let targetY: number;

  if (bubbleWindow && !bubbleWindow.isDestroyed() && bubbleWindow.isVisible()) {
    const [bx, by] = bubbleWindow.getPosition();
    const workArea = screen.getDisplayNearestPoint({
      x: bx + Math.round(BUBBLE_SIZE / 2),
      y: by + Math.round(BUBBLE_SIZE / 2),
    }).workArea;

    const isOnLeftSide = bx < workArea.x + workArea.width / 2;
    targetX = isOnLeftSide
      ? bx + BUBBLE_SIZE + 10
      : bx - POPUP_WIDTH - 10;
    targetY = by + Math.round(BUBBLE_SIZE / 2) - Math.round(POPUP_HEIGHT / 2);

    targetX = Math.max(
      workArea.x + 12,
      Math.min(workArea.x + workArea.width - POPUP_WIDTH - 12, targetX)
    );
    targetY = Math.max(
      workArea.y + 12,
      Math.min(workArea.y + workArea.height - POPUP_HEIGHT - 12, targetY)
    );
  } else {
    const cursor = screen.getCursorScreenPoint();
    const workArea = screen.getDisplayNearestPoint(cursor).workArea;
    targetX = workArea.x + Math.round((workArea.width - POPUP_WIDTH) / 2);
    targetY = workArea.y + Math.round(workArea.height * 0.22);
  }

  popup.setBounds({
    x: targetX,
    y: targetY,
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT,
  });

  const reveal = () => {
    if (!popup.isDestroyed()) {
      const isLight =
        vaultService && !vaultService.getStatus().locked
          ? vaultService.getStatus().theme === 'light'
          : false;
      popup.setBackgroundColor(isLight ? '#f2f4f7' : '#191a1f');
      popup.webContents.send('vault:updated');
      app.focus({ steal: true });
      popup.show();
      popup.focus();
    }
  };

  if (popup.webContents.isLoading()) {
    popup.webContents.once('did-finish-load', reveal);
  } else {
    reveal();
  }
}

function toggleQuickPopup(): void {
  if (
    quickPopupWindow &&
    !quickPopupWindow.isDestroyed() &&
    quickPopupWindow.isVisible()
  ) {
    hideQuickPopupWindow();
    return;
  }
  // If blur just hid the popup because the user clicked the floating bubble itself, keep it closed
  if (Date.now() - lastPopupBlurAt < 220) {
    return;
  }
  positionAndShowQuickPopup();
}

function syncTray(): void {
  if (!cachedBehavior.runInBackground) {
    if (tray) {
      tray.destroy();
      tray = null;
    }
    return;
  }

  if (!tray) {
    const icon = nativeImage.createFromPath(getAppIconPath());
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
    tray.setToolTip('Token Dex — Offline API Key Vault');
    tray.on('click', () => {
      showAndFocusMainWindow();
    });
    tray.on('double-click', () => {
      showAndFocusMainWindow();
    });
  }

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Token Dex',
      click: () => showAndFocusMainWindow(),
    },
    {
      label: 'Quick-Copy Popup (Ctrl+Shift+K)',
      click: () => toggleQuickPopup(),
    },
    ...(cachedBehavior.floatingBubbleEnabled
      ? [
          {
            label: 'Hide Floating Bubble',
            click: async () => {
              if (vaultService && !vaultService.getStatus().locked) {
                const updated = await vaultService.updateSettings({
                  floatingBubbleEnabled: false,
                });
                syncFromSettings(updated);
                broadcastVaultUpdated();
              } else {
                cachedBehavior.floatingBubbleEnabled = false;
                destroyBubbleWindow();
                syncTray();
              }
            },
          },
        ]
      : []),
    { type: 'separator' },
    {
      label: 'Quit Token Dex',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
}

function syncGlobalShortcut(): void {
  globalShortcut.unregisterAll();
  if (cachedBehavior.runInBackground && cachedBehavior.globalShortcutEnabled) {
    try {
      globalShortcut.register(GLOBAL_SHORTCUT_ACCEL, () => {
        toggleQuickPopup();
      });
    } catch {
      // Ignore if shortcut is already claimed by another OS application
    }
  }
}

function syncFromSettings(settings: {
  runInBackground: boolean;
  floatingBubbleEnabled: boolean;
  globalShortcutEnabled: boolean;
  bubblePosition: BubblePosition | null;
}): void {
  cachedBehavior = {
    runInBackground: settings.runInBackground,
    floatingBubbleEnabled: settings.runInBackground && settings.floatingBubbleEnabled,
    globalShortcutEnabled: settings.runInBackground && settings.globalShortcutEnabled,
    bubblePosition: settings.bubblePosition,
  };

  syncTray();
  syncGlobalShortcut();

  if (cachedBehavior.runInBackground && cachedBehavior.floatingBubbleEnabled) {
    ensureBubbleWindow();
  } else {
    destroyBubbleWindow();
    if (!cachedBehavior.runInBackground) {
      destroyQuickPopupWindow();
    }
  }
}

function createMainWindow(): void {
  const isLight =
    vaultService && !vaultService.getStatus().locked
      ? vaultService.getStatus().theme === 'light'
      : false;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 640,
    title: 'Token Dex',
    icon: getAppIconPath(),
    backgroundColor: isLight ? '#f2f4f7' : '#121316',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', () => {
    if (!isQuitting && cachedBehavior.runInBackground) {
      // Allow the heavy main renderer to close and free its RAM while Tray/Bubble stay alive
      if (cachedBehavior.floatingBubbleEnabled) {
        ensureBubbleWindow();
      }
      return;
    }
    // Shutting down completely
    isQuitting = true;
    destroyBubbleWindow();
    destroyQuickPopupWindow();
    destroyHiddenOwnerWindow();
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedDev = isDev && url.startsWith('http://localhost:5173');
    const allowedProd = !isDev && url.startsWith('file://');
    if (!allowedDev && !allowedProd) {
      event.preventDefault();
    }
  });

  loadRendererView(mainWindow);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.on('app:activity', () => {
    touchActivity();
  });

  ipcMain.handle('app:copyToClipboard', (_event, text: string) => {
    touchActivity();
    clipboard.writeText(typeof text === 'string' ? text : '');
  });

  ipcMain.handle('app:openMain', () => {
    touchActivity();
    showAndFocusMainWindow();
  });

  ipcMain.handle('app:toggleQuickPopup', () => {
    touchActivity();
    toggleQuickPopup();
  });

  ipcMain.handle('app:hideQuickPopup', () => {
    hideQuickPopupWindow();
  });

  ipcMain.on('bubble:moveBy', (_event, dx: number, dy: number) => {
    if (!bubbleWindow || bubbleWindow.isDestroyed()) return;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const [x, y] = bubbleWindow.getPosition();
    const clamped = clampAndSnapBubblePosition(x + dx, y + dy, false);
    bubbleWindow.setBounds({
      x: clamped.x,
      y: clamped.y,
      width: BUBBLE_SIZE,
      height: BUBBLE_SIZE,
    });
  });

  ipcMain.handle('bubble:dragEnd', async () => {
    if (!bubbleWindow || bubbleWindow.isDestroyed()) return;
    const [x, y] = bubbleWindow.getPosition();
    const snapped = clampAndSnapBubblePosition(x, y, true);
    bubbleWindow.setBounds({
      x: snapped.x,
      y: snapped.y,
      width: BUBBLE_SIZE,
      height: BUBBLE_SIZE,
    });
    cachedBehavior.bubblePosition = snapped;

    if (vaultService && !vaultService.getStatus().locked) {
      await vaultService.updateSettings({ bubblePosition: snapped });
    }
  });

  ipcMain.on('bubble:setHover', () => {
    // Opacity hover transition is handled purely in CSS inside FloatingBubbleView
    // to avoid Win32 SetLayeredWindowAttributes redraws on transparent Windows HWNDs.
  });

  ipcMain.on('bubble:showContextMenu', () => {
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open Token Dex',
        click: () => showAndFocusMainWindow(),
      },
      {
        label: 'Hide Floating Bubble',
        click: async () => {
          if (vaultService && !vaultService.getStatus().locked) {
            const updated = await vaultService.updateSettings({
              floatingBubbleEnabled: false,
            });
            syncFromSettings(updated);
            broadcastVaultUpdated();
          } else {
            cachedBehavior.floatingBubbleEnabled = false;
            destroyBubbleWindow();
            syncTray();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Token Dex',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    menu.popup();
  });

  ipcMain.handle('vault:getStatus', () => {
    return getVaultService().getStatus();
  });

  ipcMain.handle('vault:unlock', async (_event, password: string) => {
    touchActivity();
    const service = getVaultService();
    const status = await service.unlock(password);
    syncFromSettings(service.getSettings());
    broadcastVaultUpdated();
    return status;
  });

  ipcMain.handle('vault:lock', () => {
    const status = getVaultService().lock();
    broadcastVaultLocked();
    return status;
  });

  ipcMain.handle('vault:listEntries', () => {
    touchActivity();
    return getVaultService().listEntries();
  });

  ipcMain.handle('vault:createEntry', async (_event, input: ApiKeyEntryInput) => {
    touchActivity();
    const created = await getVaultService().createEntry(input);
    broadcastVaultUpdated();
    return created;
  });

  ipcMain.handle(
    'vault:updateEntry',
    async (_event, id: string, input: ApiKeyEntryInput) => {
      touchActivity();
      const updated = await getVaultService().updateEntry(id, input);
      broadcastVaultUpdated();
      return updated;
    }
  );

  ipcMain.handle('vault:deleteEntry', async (_event, id: string) => {
    touchActivity();
    await getVaultService().deleteEntry(id);
    broadcastVaultUpdated();
  });

  ipcMain.handle('vault:getSettings', () => {
    touchActivity();
    return getVaultService().getSettings();
  });

  ipcMain.handle(
    'vault:updateSettings',
    async (_event, partial: UpdatableVaultSettings) => {
      touchActivity();
      const updated = await getVaultService().updateSettings(partial);
      syncFromSettings(updated);
      broadcastVaultUpdated();
      return updated;
    }
  );

  ipcMain.handle('vault:enablePassword', async (_event, newPassword: string) => {
    touchActivity();
    const status = await getVaultService().enablePasswordProtection(newPassword);
    broadcastVaultUpdated();
    return status;
  });

  ipcMain.handle(
    'vault:disablePassword',
    async (_event, currentPassword: string) => {
      touchActivity();
      const status =
        await getVaultService().disablePasswordProtection(currentPassword);
      broadcastVaultUpdated();
      return status;
    }
  );

  ipcMain.handle(
    'vault:changePassword',
    async (_event, currentPassword: string, newPassword: string) => {
      touchActivity();
      return getVaultService().changePassword(currentPassword, newPassword);
    }
  );

  ipcMain.handle(
    'vault:exportBackupDialog',
    async (_event, backupPassword: string) => {
      touchActivity();
      const service = getVaultService();
      const payload = await service.exportBackup(backupPassword);
      const dateStr = new Date().toISOString().slice(0, 10);

      const saveOptions: Electron.SaveDialogOptions = {
        title: 'Export Encrypted Token Dex Backup',
        defaultPath: `token-dex-backup-${dateStr}.tdexbackup`,
        filters: [
          { name: 'Token Dex Encrypted Backup', extensions: ['tdexbackup'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      };
      const result = mainWindow
        ? await dialog.showSaveDialog(mainWindow, saveOptions)
        : await dialog.showSaveDialog(saveOptions);

      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }

      await fs.writeFile(result.filePath, payload, 'utf8');
      return {
        canceled: false,
        filePath: result.filePath,
        entryCount: service.getStatus().entryCount,
      };
    }
  );

  ipcMain.handle('vault:openBackupFileDialog', async () => {
    touchActivity();
    const openOptions: Electron.OpenDialogOptions = {
      title: 'Select Encrypted Token Dex Backup',
      properties: ['openFile'],
      filters: [
        { name: 'Token Dex Encrypted Backup', extensions: ['tdexbackup'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, openOptions)
      : await dialog.showOpenDialog(openOptions);

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    return {
      canceled: false,
      filePath: result.filePaths[0],
    };
  });

  ipcMain.handle(
    'vault:previewBackupFile',
    async (_event, filePath: string, backupPassword: string) => {
      touchActivity();
      const content = await fs.readFile(filePath, 'utf8');
      return getVaultService().previewBackup(content, backupPassword);
    }
  );

  ipcMain.handle(
    'vault:importBackupFile',
    async (
      _event,
      filePath: string,
      backupPassword: string,
      mode: BackupImportMode
    ) => {
      touchActivity();
      const content = await fs.readFile(filePath, 'utf8');
      const res = await getVaultService().importBackup(
        content,
        backupPassword,
        mode
      );
      broadcastVaultUpdated();
      return res;
    }
  );
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.tokendex.app');
  }

  app.on('second-instance', () => {
    showAndFocusMainWindow();
  });

  app.whenReady().then(async () => {
    enforceOfflineNetworkPolicy();

    const userDataDir = app.getPath('userData');
    const vaultPath = path.join(userDataDir, 'vault.tdex');
    const protector = new ElectronSecretProtector(userDataDir);

    vaultService = new VaultService({ vaultPath, protector });
    const initialStatus = await vaultService.initialize();
    if (!initialStatus.locked) {
      syncFromSettings(vaultService.getSettings());
    }

    registerIpcHandlers();
    startAutoLockWatcher();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      } else {
        showAndFocusMainWindow();
      }
    });
  });
}

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  clearQuickPopupDisposeTimer();
  if (autoLockTimer) {
    clearInterval(autoLockTimer);
    autoLockTimer = null;
  }
  destroyBubbleWindow();
  destroyQuickPopupWindow();
  destroyHiddenOwnerWindow();
  if (tray) {
    tray.destroy();
    tray = null;
  }
});

app.on('window-all-closed', () => {
  if (!cachedBehavior.runInBackground && process.platform !== 'darwin') {
    app.quit();
  }
});
