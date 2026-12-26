const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  safeStorage,
} = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { settings } = require("./config.cjs");

const setup = pathToFileURL(path.join(__dirname, "setup.html")).href;
const origin = "http://127.0.0.1:17836";
const profile = path.join(app.getPath("userData"), "connection.bin");
let child,
  windowRef,
  closing = false,
  busy = false;

function stop() {
  if (!child) return;
  const server = child;
  child = null;
  if (server.connected) server.disconnect();
  setTimeout(() => {
    if (server.exitCode === null) server.kill();
  }, 4000).unref();
}
function createWindow(url, preload) {
  const win = new BrowserWindow({
    width: 1220,
    height: 850,
    minWidth: 740,
    minHeight: 620,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      partition: crypto.randomUUID(),
      preload,
    },
  });
  win.webContents.session.setPermissionRequestHandler((_wc, _per, cb) =>
    cb(false),
  );
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const guard = (event, destination) => {
    if (preload ? destination !== url : new URL(destination).origin !== origin)
      event.preventDefault();
  };
  win.webContents.on("will-navigate", guard);
  win.webContents.on("will-redirect", guard);
  return win;
}
function message(text) {
  windowRef?.webContents.send("status", text);
}
async function launch(config, remember) {
  const runtime = app.isPackaged
    ? path.join(process.resourcesPath, "cms")
    : path.join(__dirname, "runtime");
  await fs.access(path.join(runtime, "server.cjs"));
  const token = crypto.randomBytes(32).toString("hex");
  const env = Object.fromEntries(
    [
      "PATH",
      "SystemRoot",
      "SystemDrive",
      "TEMP",
      "TMP",
      "HOME",
      "USERPROFILE",
      "APPDATA",
      "LOCALAPPDATA",
      "LANG",
    ]
      .filter((k) => process.env[k])
      .map((k) => [k, process.env[k]]),
  );
  Object.assign(env, config, {
    HOST: "127.0.0.1",
    PORT: "17836",
    PUBLIC_URL: origin,
    DESKTOP_SESSION: token,
    PORTFOLIO_DESKTOP: "1",
    ELECTRON_RUN_AS_NODE: "1",
    STRAPI_TELEMETRY_DISABLED: "true",
    NODE_ENV: "production",
    DATABASE_CLIENT: "postgres",
    DATABASE_SSL: "true",
    DATABASE_SSL_REJECT_UNAUTHORIZED: "true",
  });
  const server = (child = spawn(
    process.execPath,
    [path.join(runtime, "server.cjs")],
    {
      cwd: runtime,
      windowsHide: true,
      env,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    },
  ));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(reject, 90000);
    const fail = () => {
      clearTimeout(timer);
      reject();
    };
    server.once("error", fail);
    server.once("exit", fail);
    server.once("message", (m) => {
      clearTimeout(timer);
      if (m === "ready") resolve();
      else reject();
    });
  });
  if (child !== server || server.exitCode !== null) throw Error("cms");
  const editor = createWindow(origin);
  server.once("exit", () => {
    if (child === server && !closing) {
      dialog.showErrorBox(
        "Portfolio Editor",
        "管理サーバーが停止しました。再起動してください。",
      );
      app.quit();
    }
  });
  editor.webContents.session.webRequest.onBeforeSendHeaders((details, cb) => {
    if (new URL(details.url).origin === origin)
      details.requestHeaders["X-Portfolio-Session"] = token;
    cb({ requestHeaders: details.requestHeaders });
  });
  try {
    await editor.loadURL(origin + "/admin");
    if (remember)
      await fs.writeFile(
        profile,
        safeStorage.encryptString(JSON.stringify(config)),
        { mode: 0o600 },
      );
  } catch (error) {
    editor.destroy();
    throw error;
  }
  const previous = windowRef;
  windowRef = editor;
  editor.show();
  previous.destroy();
}

async function start(text, remember = false) {
  if (busy) return;
  busy = true;
  try {
    if (
      (remember || !text) &&
      (!safeStorage.isEncryptionAvailable() ||
        (process.platform === "linux" &&
          safeStorage.getSelectedStorageBackend() === "basic_text"))
    ) {
      message(
        "OSの安全な保存機能を有効にするか、保存のチェックを外して接続してください。",
      );
      return;
    }
    message("接続を確認しています…");
    const config = text
      ? settings(text)
      : JSON.parse(safeStorage.decryptString(await fs.readFile(profile)));
    await launch(config, remember);
  } catch {
    stop();
    message(
      "起動できません。設定、証明書、ポート17836、管理サーバーの準備状況を確認してください。",
    );
  } finally {
    busy = false;
  }
}
if (!app.requestSingleInstanceLock()) app.quit();
else
  app.whenReady().then(async () => {
    windowRef = createWindow(setup, path.join(__dirname, "preload.cjs"));
    ipcMain.on("connect", (event, text, remember) => {
      if (
        event.senderFrame?.url !== setup ||
        event.sender !== windowRef.webContents ||
        typeof remember !== "boolean" ||
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 32768
      )
        return;
      void start(text, remember);
    });
    await windowRef.loadURL(setup);
    windowRef.show();
    try {
      await fs.access(profile);
      await start();
    } catch {
      message("初回設定を入力してください。");
    }
  });
app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  closing = true;
  stop();
});
