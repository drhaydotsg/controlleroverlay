const { app, BrowserWindow, globalShortcut, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

let server = null;
let mainWindow = null;

function startStaticServer(distDir) {
  const resolvedRoot = path.resolve(distDir);
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      let filePath = path.resolve(resolvedRoot, relative);

      if (!filePath.startsWith(resolvedRoot + path.sep) && filePath !== resolvedRoot) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(resolvedRoot, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      resolve({ server: srv, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function createWindow() {
  const localDist = path.join(__dirname, 'dist');
  const parentDist = path.join(__dirname, '..', 'dist');
  const distDir = fs.existsSync(path.join(localDist, 'index.html')) ? localDist : parentDist;

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Geen dist/ map gevonden. Bouw eerst de web-app met "npm run build".');
  }

  const started = await startStaticServer(distDir);
  server = started.server;

  const iconCandidate = path.join(__dirname, '..', 'public', 'pwa-512x512.png');

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 720,
    minHeight: 500,
    backgroundColor: '#0a0a0e',
    title: 'DualSense Overlay Studio',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconCandidate) ? iconCandidate : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  Menu.setApplicationMenu(null);
  await mainWindow.loadURL(started.url);

  // Handige sneltoets om de app altijd boven Rocket League te houden
  globalShortcut.register('F9', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setAlwaysOnTop(!mainWindow.isAlwaysOnTop(), 'screen-saver');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow).catch((err) => {
  console.error(err);
  app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (server) {
    server.close();
    server = null;
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
