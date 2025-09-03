import { app, BrowserWindow, ipcMain, Notification,Tray, Menu, nativeImage ,globalShortcut,shell,screen,session   } from 'electron'
// import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'fs/promises'
import sql from 'mssql'
import ldap from 'ldapjs'
import fetch from 'node-fetch'

import { getConfigPath,__dirname } from '../src/lib/getConfigPath'


//Models
//Models

//Backend Exportlar

// import {  readData, updateTask,startSQLListener as backendStartSQLListener,stopSQLListener as backendStopSQLListener, getWTUserByName  } from '../src/backend';
//Backend Exportlar

//Oturum İşlemleri  
import Store from 'electron-store';
// import { DbConfig } from '../src/backend/Sql/DNA_SubscribeMessageNotification'


process.env.APP_ROOT = path.join(__dirname, '..')

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

process.env.LANG = 'tr_TR.UTF-8';
process.env.LC_ALL = 'tr_TR.UTF-8';

   // SSL certificate verification'ı tamamen kapat
   process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';


// let sqlListenerActive = false;
let win: BrowserWindow | null
// process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Icon dosya yollarını tanımla
const getIconPath = (iconName: string) => {
  // Development modunda src/assets klasöründen al
  if (VITE_DEV_SERVER_URL) {
    return path.join(process.env.APP_ROOT || '', 'src', 'assets', iconName);
  }
  // Production modunda dist klasöründen al
  return path.join(process.env.VITE_PUBLIC || '', iconName);
};
// path.join(process.env.VITE_PUBLIC, 'electron-vite.svg')

// Ana uygulama ikonu
const APP_ICON = getIconPath('contentLogo.ico'); // Veya .ico
// Sistem tepsisi ikonu (küçük, 16x16 veya 32x32)
const TRAY_ICON = getIconPath('contentLogo.ico'); // Veya .ico
// Bildirim ikonu
const NOTIFICATION_ICON = getIconPath('contentLogo.ico'); // Veya .ico

// SQL listener durumu


// function createWindow() {
//   win = new BrowserWindow({
//     width: 1200,
//     height: 800,
//     show: false,
//     icon:APP_ICON,
//     autoHideMenuBar: true,
//     webPreferences: {
//       preload: path.join(__dirname, 'preload.cjs'),
//       contextIsolation: true,
//       nodeIntegration: false,
//       sandbox: false,
//       webSecurity: true,
//       allowRunningInsecureContent: false,
//       experimentalFeatures: false
//     },
//   })


function createWindow() {
    const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

    win = new BrowserWindow({
    width: 400,                    // Sabit genişlik
    height: screenHeight,          // Tam ekran yüksekliği
    x: screenWidth - 400,          // Sağ tarafa yapıştır
    y: 0,                          // Üstten başla
    show: false,
    icon: APP_ICON,
    autoHideMenuBar: false,
    
    // Pencere özellikleri
    resizable: false,              // Boyutlandırmayı kapat
    minimizable: true,             // Minimize edilebilir
    maximizable: false,            // Maximize edilemesin
    closable: true,                // Kapatılabilir
    
    // Minimum boyutlar
    minWidth: 400,
    minHeight: 400,
    maxWidth: 400,                 // Max genişlik de 300
    
    // Başlangıç pozisyonu
    center: false,                 // Ortada değil, sağda
    
    // Pencere çerçevesi
    frame: true,                   // Çerçeve var ama sadece başlık çubuğu
    titleBarStyle: 'default',
    alwaysOnTop: false,            // Her zaman üstte değil
    
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
      allowRunningInsecureContent: true,
      experimentalFeatures: false,
      v8CacheOptions: 'code',
    },

    
  })

    // Pozisyonu sabitlemek için ek güvenlik
  win.on('move', () => {
    win?.setBounds({
      x: screenWidth - 400,
      y: 0,
      width: 400,
      height: screenHeight
    });
  });

   win.webContents.setBackgroundThrottling(false);


    win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Navigation'ları kontrol et
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win?.webContents.getURL()) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

   // Minimize tuşuna basıldığında sistem tepsisine gizle
  win.on('minimize', (event) => {
    event.preventDefault();
    win?.hide();
    
    // İlk minimize'da kullanıcıyı bilgilendir
    if (!hasShownMinimizeNotification) {
      showWindowsNotification(
        'PTC Windchill',
        'Uygulama sistem tepsisinde çalışmaya devam ediyor. Çıkmak için sağ tıklayıp "Çıkış" seçebilirsiniz.',
       NOTIFICATION_ICON
      );
      hasShownMinimizeNotification = true;
    }
  });

  // Pencere kapatılmak istendiğinde sistem tepsisine gizle
  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win?.hide();
      
      // İlk kapatma'da kullanıcıyı bilgilendir
      if (!hasShownCloseNotification) {
        showWindowsNotification(
          'PTC Windchill',
          'Uygulama kapatılmadı, sistem tepsisinde çalışmaya devam ediyor.',
         NOTIFICATION_ICON
        );
        hasShownCloseNotification = true;
      }
    }
  });

  // Content Security Policy
// win.webContents.session.webRequest.onHeadersReceived((details, callback) => {
//   callback({
//     responseHeaders: {
//       ...details.responseHeaders,
//       'Content-Security-Policy': ['default-src \'self\' \'unsafe-inline\' data: https: ws: wss:;']
//     }
//   });
// });



//#region Custom Notification
// Notification window'u için değişken
let notificationWindow: BrowserWindow | null = null;

// Custom notification window oluştur
function createNotificationWindow(notificationData: any) {

  // Eski notification window varsa kapat
  if (notificationWindow && !notificationWindow.isDestroyed()) {
    notificationWindow.close();
  }

  notificationWindow = new BrowserWindow({
    width: 400,
    height: 120,
    x: screenWidth - 420, // Sağdan 20px içeride
    y: 20, // Üstten 20px
    show: false,
    frame: false, // Çerçevesiz
    alwaysOnTop: true, // Her zaman üstte
    skipTaskbar: true, // Taskbar'da görünmesin
    resizable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    movable: false,
    transparent: true, // Şeffaf arka plan
    webPreferences: {
      nodeIntegration: false, 
      contextIsolation: true,
      webSecurity: false,
    },
  });

  // HTML içeriği oluştur
  const notificationHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: transparent;
          overflow: hidden;
        }
        
        .notification {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 12px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
          padding: 16px;
          margin: 8px;
          color: white;
          position: relative;
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
          animation: slideIn 0.3s ease-out;
        }
        
        @keyframes slideIn {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        
        .notification-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
        }
        
        .notification-icon {
          width: 24px;
          height: 24px;
          background: rgba(255, 255, 255, 0.2);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 12px;
        }
        
        .notification-title {
          font-size: 14px;
          font-weight: 600;
          flex: 1;
        }
        
        .notification-close {
          background: none;
          border: none;
          color: rgba(255, 255, 255, 0.8);
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          transition: background 0.2s;
        }
        
        .notification-close:hover {
          background: rgba(255, 255, 255, 0.1);
        }
        
        .notification-message {
          font-size: 13px;
          line-height: 1.4;
          opacity: 0.9;
          margin-bottom: 12px;
        }
        
        .notification-actions {
          display: flex;
          gap: 8px;
          justify-content: flex-end;
        }
        
        .notification-button {
          background: rgba(255, 255, 255, 0.2);
          border: 1px solid rgba(255, 255, 255, 0.3);
          color: white;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .notification-button:hover {
          background: rgba(255, 255, 255, 0.3);
          transform: translateY(-1px);
        }
        
        .notification-button.primary {
          background: rgba(255, 255, 255, 0.9);
          color: #333;
        }
        
        .notification-button.primary:hover {
          background: white;
        }
      </style>
    </head>
    <body>
      <div class="notification">
        <div class="notification-header">
          <div style="display: flex; align-items: center;">
            <div class="notification-icon">🔔</div>
            <div class="notification-title">${notificationData.title}</div>
          </div>
          <button class="notification-close" onclick="closeNotification()">✕</button>
        </div>
        <div class="notification-message">${notificationData.message}</div>
        <div class="notification-actions">
          <button class="notification-button" onclick="closeNotification()">Kapat</button>
          ${notificationData.actionUrl ? `<button class="notification-button primary" onclick="openLink()">Görevi Aç</button>` : ''}
        </div>
      </div>
      
      <script>
        function closeNotification() {
          require('electron').ipcRenderer.send('close-notification');
        }
        
        function openLink() {
          require('electron').ipcRenderer.send('notification-action', '${notificationData.actionUrl || ''}');
        }
        
        // Auto close after 8 seconds
        setTimeout(() => {
          closeNotification();
        }, 8000);
      </script>
    </body>
    </html>
  `;

  notificationWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(notificationHtml)}`);

  notificationWindow.once('ready-to-show', () => {
    notificationWindow?.show();
  });

  // Close notification
  ipcMain.on('close-notification', () => {
    if (notificationWindow && !notificationWindow.isDestroyed()) {
      notificationWindow.close();
      notificationWindow = null;
    }
  });

  // Handle notification action
  ipcMain.on('notification-action', (_, url) => {
    if (url) {
      shell.openExternal(url);
    }
    if (notificationWindow && !notificationWindow.isDestroyed()) {
      notificationWindow.close();
      notificationWindow = null;
    }
  });

  return notificationWindow;
}


// IPC handler ekle
ipcMain.handle('show-custom-notification', async (_, notificationData) => {
  try {
    createNotificationWindow(notificationData);
    return { success: true };
  } catch (error) {
    console.error('Custom notification error:', error);
    return { success: false, error: error.message };
  }
});
//#region Custom Notification



// // IPC handlers - Düzeltilmiş versiyon


// SQL notification handler'ı ekle
// ipcMain.on('sql-notification', (event, data) => {
//   // Frontend'e bildirim gönder
//   if (win && !win.isDestroyed()) {
//     win.webContents.send('show-custom-notification', data);
//   }
// });


// Session store'u oluştur



// const __dirname = path.dirname(fileURLToPath(import.meta.url))




// Console log'ları renderer'a gönder
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

console.log = (...args) => {
  const message = args.map(arg => 
    typeof arg === 'string' ? 
    Buffer.from(arg, 'utf8').toString('utf8') : 
    arg
  ).join(' ');
  
  originalConsoleLog(message);
  if (win && !win.isDestroyed()) {
    win.webContents.send('main-console-log', message);
  }
};

console.error = (...args) => {
  const message = args.map(arg => 
    typeof arg === 'string' ? 
    Buffer.from(arg, 'utf8').toString('utf8') : 
    arg
  ).join(' ');
  
  originalConsoleError(message);
  if (win && !win.isDestroyed()) {
    win.webContents.send('main-console-error', message);
  }
};


  // Debug: Preload dosyasının varlığını kontrol et
  // const preloadPath = path.join(__dirname, 'preload.cjs')
  // console.log('Preload path:', preloadPath)

  // DevTools'u otomatik aç (development için)
  // if (VITE_DEV_SERVER_URL) {
  //   win.webContents.openDevTools()
  // }

  win.webContents.on('did-finish-load', () => {

    //React yüklendikten SONRA pencereyi göster
    win?.show()
    win?.focus()

    win?.webContents.send('main-process-message', (new Date()).toLocaleString())
    
    // ElectronAPI'nin yüklendiğini kontrol et
    win?.webContents.executeJavaScript(`
      // console.log('ElectronAPI loaded:', !!window.electronAPI);
      if (window.electronAPI) {
        // console.log('Available methods:', Object.keys(window.electronAPI));
      }
    `)
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// Konfigürasyon dosya yolu
// Konfigürasyon dosya yolu - src/lib klasörü içinde


// app.setAppUserModelId('Designtech PTC Notification System')

// Windows bildirim fonksiyonu
function showWindowsNotification(title: string, body: string, icon?: string, url?: string) {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: title,
      body: body,
      icon: icon || path.join(process.env.VITE_PUBLIC, 'contentLogo.ico'),
      silent: false,
    })

    notification.show()

    notification.on('click', () => {
      // Eğer URL varsa önce onu aç
      if (url) {
        shell.openExternal(url);
      }
      
      // Sonra uygulamayı öne getir
      if (win) {
        if (win.isMinimized()) win.restore()
        win.focus()
      }
    })

    return notification
  } else {
    console.log('Notifications not supported on this system')
    return null
  }
}
//Eski
// function showWindowsNotification(title: string, body: string, icon?: string) {
//   if (Notification.isSupported()) {
//     const notification = new Notification({

//       title: title,
//       body: body,
//       icon: icon || path.join(process.env.VITE_PUBLIC, 'contentLogo.ico'),
//       silent: false,
//     })

//     notification.show()

//     notification.on('click', () => {
//       // Bildirime tıklandığında uygulamayı öne getir
//       if (win) {
//         if (win.isMinimized()) win.restore()
//         win.focus()
//       }
//     })

//     return notification
//   } else {
//     console.log('Notifications not supported on this system')
//     return null
//   }
// }



// LDAP attribute interface
interface LdapAttribute {
  type: string;
  values: string[];
}

const sessionStore = new Store({
  name: 'user-session',
  defaults: {
    user: null
  }
});


ipcMain.handle('open-external', async (event, url) => {
  await shell.openExternal(url);
});

ipcMain.removeAllListeners('show-custom-notification');


// Session yönetimi
ipcMain.handle('save-session', async (_, userData) => {
  try {
    console.log('Session kaydediliyor:', userData);
    sessionStore.set('user', userData);
    return { success: true };
  } catch (err) {
    console.error('Session kaydetme hatası:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
  }
});

ipcMain.handle('get-session', async () => {
  try {
    const userData = sessionStore.get('user');
    // console.log('Session alınıyor:', userData);
    
    if (userData) {
      return { success: true, data: userData };
    } else {
      return { success: false, error: 'Session bulunamadı' };
    }
  } catch (err) {
    console.error('Session alma hatası:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
  }
});

ipcMain.handle('clear-session', async () => {
  try {
    console.log('Session temizleniyor');
    sessionStore.delete('user');
    return { success: true };
  } catch (err) {
    console.error('Session temizleme hatası:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
  }
});
//Oturum İşlemleri  


ipcMain.handle('get-config-path', async () => {
  return getConfigPath()
})

// Windows bildirimi göster
ipcMain.handle('show-notification', async (_, title, body, icon) => {
  // console.log('Windows native bildirimi gösteriliyor:', { title, body })
  try {
    const notification = showWindowsNotification(title, body, icon)
    if (notification) {
      // console.log('Windows bildirimi başarıyla gösterildi')
      return { success: true, message: 'Windows notification shown' }
    } else {
      return { success: false, error: 'Notifications not supported' }
    }
  } catch (error: unknown) {
    console.error('Windows bildirim hatası:', error)
    let errorMessage = 'Bilinmeyen hata'
    if (error instanceof Error) {
      errorMessage = error.message
    }
    return { success: false, error: errorMessage }
  }
})





ipcMain.handle('test-sql-connection', async (_, config) => {
  // console.log('SQL bağlantı testi başladı:', { host: config.host, database: config.database })
  
  const { host, port, database, username, password, schema } = config

  if (!host || !database || !username || !password) {
    return { success: false, error: 'Zorunlu alanlar eksik: host, database, username, password' }
  }

  const configMssql = {
    user: username,
    password: password,
    server: host,
    port: port || 1433,
    database: database,
    options: {
      encrypt: false,
      trustServerCertificate: true,
    },
  }

  try {
    // console.log('SQL Server\'a bağlanılıyor...')
    const pool = await sql.connect(configMssql)
    
    // Basit bir test sorgusu çalıştır
    const result = await pool.request().query('SELECT 1 as test')
     console.log('Test sorgusu başarılı:', result.recordset)
    
    await pool.close()
    // console.log('SQL bağlantısı kapatıldı')
    
    return { 
      success: true, 
      message: `SQL Server bağlantısı başarılı. Database: ${database}${schema ? `, Schema: ${schema}` : ''}` 
    }
  } catch (error: unknown) {
    console.error('SQL bağlantı hatası:', error)
    let errorMessage = 'Bilinmeyen hata'
    if (error instanceof Error) {
      errorMessage = error.message
    } else if (typeof error === 'string') {
      errorMessage = error
    }
    return { success: false, error: `SQL bağlantı hatası: ${errorMessage}` }
  }
})

ipcMain.handle('test-notificatin-api-connection', async (_, config) => {
  // process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

  const { url } = config;

  if (!url) {
    return { success: false, error: 'API URL boş olamaz' };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Test için swagger endpointini otomatik ekliyoruz
    // const testUrl = url.endsWith('/') ? `${url}swagger/index.html` : `${url}/swagger/index.html`;
const testUrl = url.endsWith('/') ? `${url}api/Connection/health` : `${url}/api/Connection/health`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(testUrl, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      return { 
        success: true, 
        message: `API bağlantısı başarılı. Status: ${response.status}` 
      };
    } else {
      return { 
        success: false, 
        error: `API bağlantı hatası: ${response.status} - ${response.statusText}` 
      };
    }
  } catch (error: unknown) {
    console.error('API test hatası:', error);
    let errorMessage = 'Bilinmeyen hata';
    if (error instanceof Error) {
      errorMessage = error.message;
    }
    return { success: false, error: `API test hatası: ${errorMessage}` };
  }
});


// API bağlantı testi
ipcMain.handle('test-api-connection', async (_, config) => {
  // console.log('API bağlantı testi başladı:', { url: config.url, authType: config.authType })
  
  const { url, authType, username, password, token } = config

  if (!url) {
    return { success: false, error: 'API URL boş olamaz' }
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    // Authentication ekle
    if (authType === 'basic' && username && password) {
      const auth = Buffer.from(`${username}:${password}`).toString('base64')
      headers['Authorization'] = `Basic ${auth}`
    } else if (authType === 'token' && token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    // AbortController ile timeout kontrolü
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000)

    // console.log('API çağrısı yapılıyor...')
    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    })

    clearTimeout(timeoutId)
    // console.log('API yanıtı alındı:', response.status)

    if (response.ok) {
      return { 
        success: true, 
        message: `API bağlantısı başarılı. Status: ${response.status}` 
      }
    } else {
      return { 
        success: false, 
        error: `API bağlantı hatası: ${response.status} - ${response.statusText}` 
      }
    }
  } catch (error: unknown) {
    console.error('API test hatası:', error)
    let errorMessage = 'Bilinmeyen hata'
    if (error instanceof Error) {
      errorMessage = error.message
    }
    return { success: false, error: `API test hatası: ${errorMessage}` }
  }
})

// LDAP bağlantı testi
ipcMain.handle('test-ldap-connection', async (_, config) => {
  // console.log('LDAP bağlantı testi başladı:', { server: config.server, port: config.port })
  
  const { server, port, baseDN, adminDN, adminPassword } = config

  if (!server || !baseDN || !adminDN || !adminPassword) {
    return { success: false, error: 'Zorunlu alanlar eksik: server, baseDN, adminDN, adminPassword' }
  }

  return new Promise((resolve) => {
    const client = ldap.createClient({
      url: `ldap://${server}:${port || 389}`,
      timeout: 10000,
      connectTimeout: 10000,
    })

    client.bind(adminDN, adminPassword, (err) => {
      if (err) {
        console.error('LDAP bind hatası:', err)
        client.destroy()
        resolve({ 
          success: false, 
          error: `LDAP bağlantı hatası: ${err.message}` 
        })
      } else {
        // console.log('LDAP bağlantısı başarılı')
        client.unbind(() => {
          resolve({ 
            success: true, 
            message: `LDAP bağlantısı başarılı. Server: ${server}` 
          })
        })
      }
    })

    // Timeout protection
    setTimeout(() => {
      client.destroy()
      resolve({ success: false, error: 'LDAP bağlantı zaman aşımı' })
    }, 15000)
  })
})

// LDAP ile login
// LDAP ile login - DN string conversion fix

// LDAP ile login - Debug eklenmiş versiyon
ipcMain.handle('ldap-login', async (_, credentials, ldapConfig) => {
 
  // })
  
  const { username, password } = credentials
  const { server, port, baseDN, userDN, adminDN, adminPassword } = ldapConfig

  if (!username || !password) {
    return { success: false, error: 'Kullanıcı adı ve şifre gerekli' }
  }

  return new Promise((resolve) => {
    const client = ldap.createClient({
      url: `ldap://${server}:${port || 389}`,
      timeout: 15000,
      connectTimeout: 15000,
    })

    // console.log('Admin ile LDAP bağlantısı kuruluyor:', adminDN)
    
    // ✅ 1. Admin bind
    client.bind(adminDN, adminPassword, (bindErr: Error | null) => {
      if (bindErr) {
        console.error('Admin bind hatası:', bindErr.message)
        client.destroy()
        resolve({ success: false, error: `Admin bind failed: ${bindErr.message}` })
        return
      }

      // console.log('Admin bind başarılı')

      // ✅ 2. Kullanıcıyı ara - Birden fazla filter dene
      const searchFilters = [
        `(sAMAccountName=${username})`,
        `(userPrincipalName=${username})`,
        `(cn=${username})`,
        `(uid=${username})`
      ]
      
      const searchBase = userDN && userDN.trim() !== '' ? userDN : baseDN
      
      // console.log('Search yapılacak yer:', searchBase)
      // console.log('Denenecek filter\'lar:', searchFilters)

      let currentFilterIndex = 0
      
      const tryNextFilter = () => {
        if (currentFilterIndex >= searchFilters.length) {
          // console.log('Tüm filter\'lar denendi, kullanıcı bulunamadı')
          client.destroy()
          resolve({ success: false, error: 'User not found with any filter' })
          return
        }

        const currentFilter = searchFilters[currentFilterIndex]
        // console.log(`Filter ${currentFilterIndex + 1}/${searchFilters.length} deneniyor:`, currentFilter)

        const searchOptions = {
          filter: currentFilter,
          scope: 'sub' as const,
          attributes: ['dn', 'displayName', 'mail', 'sAMAccountName', 'userPrincipalName', 'cn']
        }

        client.search(searchBase, searchOptions, (searchErr: Error | null, searchRes: unknown) => {
          if (searchErr) {
            console.error(`Filter ${currentFilterIndex + 1} search hatası:`, searchErr.message)
            currentFilterIndex++
            tryNextFilter()
            return
          }

          let foundUserDN: string | null = null
          let userDisplayName = username
          let userEmail = ''
          let userFound = false

          const res = searchRes as { 
            on: (event: string, callback: (data: unknown) => void) => void 
          }
          
          res.on('searchEntry', (entry: unknown) => {
            userFound = true
            const entryData = entry as { 
              dn: string | { toString(): string }; 
              pojo: { attributes: LdapAttribute[] } 
            }
            
            // ✅ DN'i string'e çevir
            foundUserDN = typeof entryData.dn === 'string' 
              ? entryData.dn 
              : entryData.dn.toString()
            
            // console.log(`✅ Kullanıcı bulundu! Filter: ${currentFilter}`)
            // console.log('User DN:', foundUserDN)
            
            const attrs: LdapAttribute[] = entryData.pojo.attributes
            // console.log('User attributes:', attrs.map(a => ({ type: a.type, values: a.values })))
            
            // Display name al
            const displayNameAttr = attrs.find((a: LdapAttribute) => a.type === 'displayName')
            if (displayNameAttr && displayNameAttr.values.length > 0) {
              userDisplayName = displayNameAttr.values[0]
            }
            
            // Email al
            const emailAttr = attrs.find((a: LdapAttribute) => a.type === 'mail')
            if (emailAttr && emailAttr.values.length > 0) {
              userEmail = emailAttr.values[0]
            }
          })

          res.on('end', () => {
            if (!userFound || !foundUserDN) {
              // console.log(`Filter ${currentFilterIndex + 1} ile kullanıcı bulunamadı`)
              currentFilterIndex++
              tryNextFilter()
              return
            }

            // console.log('User DN (final):', foundUserDN, 'Type:', typeof foundUserDN)

            // ✅ 3. User bind - String kontrolü ekle
            if (typeof foundUserDN !== 'string') {
              // console.error('User DN is not a string:', foundUserDN)
              client.destroy()
              resolve({ success: false, error: 'Invalid user DN format' })
              return
            }

            // Yeni client ile user bind
            const userClient = ldap.createClient({
              url: `ldap://${server}:${port || 389}`,
              timeout: 10000,
              connectTimeout: 10000,
            })

            // console.log('Kullanıcı şifresi test ediliyor, DN:', foundUserDN)
            
            userClient.bind(foundUserDN, password, (userBindErr: Error | null) => {
              // Admin client'ı kapat
              client.destroy()
              
              if (userBindErr) {
                // console.error('User bind hatası:', userBindErr.message)
                userClient.destroy()
                resolve({ success: false, error: 'Invalid password' })
              } else {
                // console.log('✅ User bind başarılı!')
                
                // User client'ı kapat
                userClient.unbind(() => {
                  resolve({ 
                    success: true, 
                    user: {
                      username: username,
                      displayName: userDisplayName,
                      email: userEmail,
                      authenticated: true
                    }
                  })
                })
              }
            })
          })

          res.on('error', (error: unknown) => {
            const err = error as Error
            console.error(`Filter ${currentFilterIndex + 1} error event:`, err.message)
            currentFilterIndex++
            tryNextFilter()
          })
        })
      }

      // İlk filter'ı dene
      tryNextFilter()
    })

    // Timeout protection
    setTimeout(() => {
      try {
        client.destroy()
      } catch (e) {
        console.log('Client already destroyed')
      }
      resolve({ success: false, error: 'Login timeout' })
    }, 30000)
  })
})


// Konfigürasyon kaydetme
ipcMain.handle('save-config', async (_, config) => {
  console.log('Konfigürasyon kaydediliyor...'+config)
  try {
    const configPath = getConfigPath()
    const configDir = path.dirname(configPath)
    
    // Klasör yoksa oluştur
    try {
      await fs.access(configDir)
    } catch {
      await fs.mkdir(configDir, { recursive: true })
    }
    
    await fs.writeFile(configPath, JSON.stringify(config, null, 2))
    // console.log('Konfigürasyon kaydedildi:', configPath)
    return { success: true, message: 'Konfigürasyon kaydedildi', path: configPath }
  } catch (error: unknown) {
    console.error('Kaydetme hatası:', error)
    let errorMessage = 'Bilinmeyen hata'
    if (error instanceof Error) {
      errorMessage = error.message
    }
    return { success: false, error: `Kaydetme hatası: ${errorMessage}` }
  }
})

// Konfigürasyon okuma
ipcMain.handle('load-config', async () => {
  const configPath = getConfigPath()
  // console.log('Konfigürasyon okunuyor:', configPath)
  
  try {
    const data = await fs.readFile(configPath, 'utf-8')
    const config = JSON.parse(data)
    // console.log('Konfigürasyon başarıyla okundu')
    return { success: true, config }
  } catch (error: unknown) {
    // console.log('Konfigürasyon dosyası bulunamadı:', configPath)
    let errorMessage = 'Konfigürasyon dosyası bulunamadı'
    if (error instanceof Error) {
      errorMessage = error.message
    }
    return { success: false, error: errorMessage }
  }
})

let tray : Tray;

// Uygulama hazır olduğunda
// Global değişkenler (dosyanın başına ekleyin)
let isQuitting = false;
let hasShownMinimizeNotification = false;
let hasShownCloseNotification = false;

// Uygulama hazır olduğunda (mevcut kodu güncelleyin)
app.whenReady().then(() => {

  //#region SLL sertifikası hatalarını yoksay
 app.commandLine.appendSwitch('--disable-features', 'VizDisplayCompositor');
  app.commandLine.appendSwitch('--disable-http2');
  app.commandLine.appendSwitch('--disable-web-security');
  app.commandLine.appendSwitch('--allow-running-insecure-content');
  app.commandLine.appendSwitch('--ignore-certificate-errors');
  app.commandLine.appendSwitch('--ignore-ssl-errors');
  app.commandLine.appendSwitch('--ignore-certificate-errors-spki-list');
  app.commandLine.appendSwitch('--allow-insecure-localhost');
  
  // Session certificate handling
  session.defaultSession.setCertificateVerifyProc((request, callback) => {
    // Accept all certificates
    callback(0);
  });

  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders['User-Agent'] = 'DesNotificationApp/1.0.0';
    callback({ requestHeaders: details.requestHeaders });
  });

  // Permission handling
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(true);
  });

  // CORS handling for session
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Access-Control-Allow-Origin': ['*'],
        'Access-Control-Allow-Methods': ['GET, POST, PUT, DELETE, OPTIONS'],
        'Access-Control-Allow-Headers': ['Content-Type, Authorization, Accept'],
        'Access-Control-Allow-Credentials': ['true']
      }
    });
  });


  
  //#endregion

  app.setLoginItemSettings({
    openAtLogin: true,
    path: process.execPath,
  })
  createWindow()
  
  const icon = nativeImage.createFromPath(TRAY_ICON)
  tray = new Tray(icon)
  tray.setToolTip('PTC Notification App')

  // Sağ tık menüsü oluştur (güncellenmiş)
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Göster',
      click: () => {
        win?.show();
        win?.focus();
      }
    },
    {
      label: 'Gizle',
      click: () => {
        win?.hide();
      }
    },
    { type: 'separator' },
    {
      label: 'Çıkış',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ])
  tray.setContextMenu(contextMenu)

  // İkona tıklanınca pencereyi göster/gizle (güncellenmiş)
  tray.on('click', () => {
    if (win?.isVisible()) {
      win.hide();
    } else {
      win?.show();
      win?.focus();
    }
  });

  // Çift tıklama ile pencereyi göster
  tray.on('double-click', () => {
    win?.show();
    win?.focus();
  });
});

// App event handler'larını güncelleyin
app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  // Windows/Linux'ta bile uygulamayı kapatma, sadece gizle
  // Gerçek çıkış sadece tray menüsünden olacak
  if (process.platform !== 'darwin') {
    // app.quit(); // Bu satırı kaldırın veya yoruma alın
  }
});

app.on('activate', () => {
  // MacOS'ta dock'tan tıklandığında
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  } else {
    win?.show();
    win?.focus();
  }
});

// Ek: Klavye kısayolu eklemek isterseniz
app.whenReady().then(() => {
  // Ctrl+Shift+H ile pencereyi göster/gizle
  globalShortcut.register('CommandOrControl+Shift+H', () => {
    if (win?.isVisible()) {
      win.hide();
    } else {
      win?.show();
      win?.focus();
    }
  });
});

//Eski
// import { app, BrowserWindow, ipcMain, Notification,Tray, Menu, nativeImage ,globalShortcut,shell,screen   } from 'electron'
// // import { fileURLToPath } from 'node:url'
// import path from 'node:path'
// import fs from 'fs/promises'
// import sql from 'mssql'
// import ldap from 'ldapjs'
// import fetch from 'node-fetch'

// import { getConfigPath,__dirname } from '../src/lib/getConfigPath'


// //Models
// //Models

// //Backend Exportlar

// // import {  readData, updateTask,startSQLListener as backendStartSQLListener,stopSQLListener as backendStopSQLListener, getWTUserByName  } from '../src/backend';
// //Backend Exportlar

// //Oturum İşlemleri  
// import Store from 'electron-store';
// // import { DbConfig } from '../src/backend/Sql/DNA_SubscribeMessageNotification'


// process.env.APP_ROOT = path.join(__dirname, '..')

// export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
// export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
// export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

// process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

// process.env.LANG = 'tr_TR.UTF-8';
// process.env.LC_ALL = 'tr_TR.UTF-8';



// // let sqlListenerActive = false;
// let win: BrowserWindow | null
// process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// // Icon dosya yollarını tanımla
// const getIconPath = (iconName: string) => {
//   // Development modunda src/assets klasöründen al
//   if (VITE_DEV_SERVER_URL) {
//     return path.join(process.env.APP_ROOT || '', 'src', 'assets', iconName);
//   }
//   // Production modunda dist klasöründen al
//   return path.join(process.env.VITE_PUBLIC || '', iconName);
// };
// // path.join(process.env.VITE_PUBLIC, 'electron-vite.svg')

// // Ana uygulama ikonu
// const APP_ICON = getIconPath('contentLogo.ico'); // Veya .ico
// // Sistem tepsisi ikonu (küçük, 16x16 veya 32x32)
// const TRAY_ICON = getIconPath('contentLogo.ico'); // Veya .ico
// // Bildirim ikonu
// const NOTIFICATION_ICON = getIconPath('contentLogo.ico'); // Veya .ico

// // SQL listener durumu


// // function createWindow() {
// //   win = new BrowserWindow({
// //     width: 1200,
// //     height: 800,
// //     show: false,
// //     icon:APP_ICON,
// //     autoHideMenuBar: true,
// //     webPreferences: {
// //       preload: path.join(__dirname, 'preload.cjs'),
// //       contextIsolation: true,
// //       nodeIntegration: false,
// //       sandbox: false,
// //       webSecurity: true,
// //       allowRunningInsecureContent: false,
// //       experimentalFeatures: false
// //     },
// //   })


// function createWindow() {
//     const primaryDisplay = screen.getPrimaryDisplay();
//   const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

//     win = new BrowserWindow({
//     width: 800,                    // Sabit genişlik
//     height: screenHeight,          // Tam ekran yüksekliği
//     x: screenWidth - 800,          // Sağ tarafa yapıştır
//     y: 0,                          // Üstten başla
//     show: false,
//     icon: APP_ICON,
//     autoHideMenuBar: false,
    
//     // Pencere özellikleri
//     resizable: false,              // Boyutlandırmayı kapat
//     minimizable: true,             // Minimize edilebilir
//     maximizable: false,            // Maximize edilemesin
//     closable: true,                // Kapatılabilir
    
//     // Minimum boyutlar
//     minWidth: 800,
//     minHeight: 800,
//     maxWidth: 800,                 // Max genişlik de 300
    
//     // Başlangıç pozisyonu
//     center: false,                 // Ortada değil, sağda
    
//     // Pencere çerçevesi
//     frame: true,                   // Çerçeve var ama sadece başlık çubuğu
//     titleBarStyle: 'default',
//     alwaysOnTop: false,            // Her zaman üstte değil
    
//     webPreferences: {
//       preload: path.join(__dirname, 'preload.cjs'),
//       contextIsolation: true,
//       nodeIntegration: false,
//       sandbox: false,
//       webSecurity: false,
//       allowRunningInsecureContent: true,
//       experimentalFeatures: false,
//       v8CacheOptions: 'code',
//     },

    
//   })

//     // Pozisyonu sabitlemek için ek güvenlik
//   win.on('move', () => {
//     win?.setBounds({
//       x: screenWidth - 800,
//       y: 0,
//       width: 800,
//       height: screenHeight
//     });
//   });

//    win.webContents.setBackgroundThrottling(false);


//     win.webContents.setWindowOpenHandler(({ url }) => {
//     shell.openExternal(url);
//     return { action: 'deny' };
//   });

//   // Navigation'ları kontrol et
//   win.webContents.on('will-navigate', (event, url) => {
//     if (url !== win?.webContents.getURL()) {
//       event.preventDefault();
//       shell.openExternal(url);
//     }
//   });

//    // Minimize tuşuna basıldığında sistem tepsisine gizle
//   win.on('minimize', (event) => {
//     event.preventDefault();
//     win?.hide();
    
//     // İlk minimize'da kullanıcıyı bilgilendir
//     if (!hasShownMinimizeNotification) {
//       showWindowsNotification(
//         'PTC Windchill',
//         'Uygulama sistem tepsisinde çalışmaya devam ediyor. Çıkmak için sağ tıklayıp "Çıkış" seçebilirsiniz.',
//        NOTIFICATION_ICON
//       );
//       hasShownMinimizeNotification = true;
//     }
//   });

//   // Pencere kapatılmak istendiğinde sistem tepsisine gizle
//   win.on('close', (event) => {
//     if (!isQuitting) {
//       event.preventDefault();
//       win?.hide();
      
//       // İlk kapatma'da kullanıcıyı bilgilendir
//       if (!hasShownCloseNotification) {
//         showWindowsNotification(
//           'PTC Windchill',
//           'Uygulama kapatılmadı, sistem tepsisinde çalışmaya devam ediyor.',
//          NOTIFICATION_ICON
//         );
//         hasShownCloseNotification = true;
//       }
//     }
//   });

//   // Content Security Policy
// // win.webContents.session.webRequest.onHeadersReceived((details, callback) => {
// //   callback({
// //     responseHeaders: {
// //       ...details.responseHeaders,
// //       'Content-Security-Policy': ['default-src \'self\' \'unsafe-inline\' data: https: ws: wss:;']
// //     }
// //   });
// // });



// //#region Custom Notification
// // Notification window'u için değişken
// let notificationWindow: BrowserWindow | null = null;

// // Custom notification window oluştur
// function createNotificationWindow(notificationData: any) {

//   // Eski notification window varsa kapat
//   if (notificationWindow && !notificationWindow.isDestroyed()) {
//     notificationWindow.close();
//   }

//   notificationWindow = new BrowserWindow({
//     width: 800,
//     height: 120,
//     x: screenWidth - 420, // Sağdan 20px içeride
//     y: 20, // Üstten 20px
//     show: false,
//     frame: false, // Çerçevesiz
//     alwaysOnTop: true, // Her zaman üstte
//     skipTaskbar: true, // Taskbar'da görünmesin
//     resizable: false,
//     minimizable: false,
//     maximizable: false,
//     closable: true,
//     movable: false,
//     transparent: true, // Şeffaf arka plan
//     webPreferences: {
//       nodeIntegration: false, 
//       contextIsolation: true,
//       webSecurity: false,
//     },
//   });

//   // HTML içeriği oluştur
//   const notificationHtml = `
//     <!DOCTYPE html>
//     <html>
//     <head>
//       <meta charset="UTF-8">
//       <style>
//         * {
//           margin: 0;
//           padding: 0;
//           box-sizing: border-box;
//         }
        
//         body {
//           font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
//           background: transparent;
//           overflow: hidden;
//         }
        
//         .notification {
//           background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
//           border-radius: 12px;
//           box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
//           padding: 16px;
//           margin: 8px;
//           color: white;
//           position: relative;
//           backdrop-filter: blur(10px);
//           border: 1px solid rgba(255, 255, 255, 0.2);
//           animation: slideIn 0.3s ease-out;
//         }
        
//         @keyframes slideIn {
//           from {
//             transform: translateX(100%);
//             opacity: 0;
//           }
//           to {
//             transform: translateX(0);
//             opacity: 1;
//           }
//         }
        
//         .notification-header {
//           display: flex;
//           align-items: center;
//           justify-content: space-between;
//           margin-bottom: 8px;
//         }
        
//         .notification-icon {
//           width: 24px;
//           height: 24px;
//           background: rgba(255, 255, 255, 0.2);
//           border-radius: 50%;
//           display: flex;
//           align-items: center;
//           justify-content: center;
//           margin-right: 12px;
//         }
        
//         .notification-title {
//           font-size: 14px;
//           font-weight: 600;
//           flex: 1;
//         }
        
//         .notification-close {
//           background: none;
//           border: none;
//           color: rgba(255, 255, 255, 0.8);
//           cursor: pointer;
//           padding: 4px;
//           border-radius: 4px;
//           transition: background 0.2s;
//         }
        
//         .notification-close:hover {
//           background: rgba(255, 255, 255, 0.1);
//         }
        
//         .notification-message {
//           font-size: 13px;
//           line-height: 1.4;
//           opacity: 0.9;
//           margin-bottom: 12px;
//         }
        
//         .notification-actions {
//           display: flex;
//           gap: 8px;
//           justify-content: flex-end;
//         }
        
//         .notification-button {
//           background: rgba(255, 255, 255, 0.2);
//           border: 1px solid rgba(255, 255, 255, 0.3);
//           color: white;
//           padding: 6px 12px;
//           border-radius: 6px;
//           font-size: 12px;
//           cursor: pointer;
//           transition: all 0.2s;
//         }
        
//         .notification-button:hover {
//           background: rgba(255, 255, 255, 0.3);
//           transform: translateY(-1px);
//         }
        
//         .notification-button.primary {
//           background: rgba(255, 255, 255, 0.9);
//           color: #333;
//         }
        
//         .notification-button.primary:hover {
//           background: white;
//         }
//       </style>
//     </head>
//     <body>
//       <div class="notification">
//         <div class="notification-header">
//           <div style="display: flex; align-items: center;">
//             <div class="notification-icon">🔔</div>
//             <div class="notification-title">${notificationData.title}</div>
//           </div>
//           <button class="notification-close" onclick="closeNotification()">✕</button>
//         </div>
//         <div class="notification-message">${notificationData.message}</div>
//         <div class="notification-actions">
//           <button class="notification-button" onclick="closeNotification()">Kapat</button>
//           ${notificationData.actionUrl ? `<button class="notification-button primary" onclick="openLink()">Görevi Aç</button>` : ''}
//         </div>
//       </div>
      
//       <script>
//         function closeNotification() {
//           require('electron').ipcRenderer.send('close-notification');
//         }
        
//         function openLink() {
//           require('electron').ipcRenderer.send('notification-action', '${notificationData.actionUrl || ''}');
//         }
        
//         // Auto close after 8 seconds
//         setTimeout(() => {
//           closeNotification();
//         }, 8000);
//       </script>
//     </body>
//     </html>
//   `;

//   notificationWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(notificationHtml)}`);

//   notificationWindow.once('ready-to-show', () => {
//     notificationWindow?.show();
//   });

//   // Close notification
//   ipcMain.on('close-notification', () => {
//     if (notificationWindow && !notificationWindow.isDestroyed()) {
//       notificationWindow.close();
//       notificationWindow = null;
//     }
//   });

//   // Handle notification action
//   ipcMain.on('notification-action', (_, url) => {
//     if (url) {
//       shell.openExternal(url);
//     }
//     if (notificationWindow && !notificationWindow.isDestroyed()) {
//       notificationWindow.close();
//       notificationWindow = null;
//     }
//   });

//   return notificationWindow;
// }

// // IPC handler ekle
// ipcMain.handle('show-custom-notification', async (_, notificationData) => {
//   try {
//     createNotificationWindow(notificationData);
//     return { success: true };
//   } catch (error) {
//     console.error('Custom notification error:', error);
//     return { success: false, error: error.message };
//   }
// });
// //#region Custom Notification



// // // IPC handlers - Düzeltilmiş versiyon


// // SQL notification handler'ı ekle
// // ipcMain.on('sql-notification', (event, data) => {
// //   // Frontend'e bildirim gönder
// //   if (win && !win.isDestroyed()) {
// //     win.webContents.send('show-custom-notification', data);
// //   }
// // });


// // Session store'u oluştur



// // const __dirname = path.dirname(fileURLToPath(import.meta.url))




// // Console log'ları renderer'a gönder
// const originalConsoleLog = console.log;
// const originalConsoleError = console.error;

// console.log = (...args) => {
//   const message = args.map(arg => 
//     typeof arg === 'string' ? 
//     Buffer.from(arg, 'utf8').toString('utf8') : 
//     arg
//   ).join(' ');
  
//   originalConsoleLog(message);
//   if (win && !win.isDestroyed()) {
//     win.webContents.send('main-console-log', message);
//   }
// };

// console.error = (...args) => {
//   const message = args.map(arg => 
//     typeof arg === 'string' ? 
//     Buffer.from(arg, 'utf8').toString('utf8') : 
//     arg
//   ).join(' ');
  
//   originalConsoleError(message);
//   if (win && !win.isDestroyed()) {
//     win.webContents.send('main-console-error', message);
//   }
// };


//   // Debug: Preload dosyasının varlığını kontrol et
//   // const preloadPath = path.join(__dirname, 'preload.cjs')
//   // console.log('Preload path:', preloadPath)

//   // DevTools'u otomatik aç (development için)
//   // if (VITE_DEV_SERVER_URL) {
//   //   win.webContents.openDevTools()
//   // }

//   win.webContents.on('did-finish-load', () => {

//     //React yüklendikten SONRA pencereyi göster
//     win?.show()
//     win?.focus()

//     win?.webContents.send('main-process-message', (new Date()).toLocaleString())
    
//     // ElectronAPI'nin yüklendiğini kontrol et
//     win?.webContents.executeJavaScript(`
//       // console.log('ElectronAPI loaded:', !!window.electronAPI);
//       if (window.electronAPI) {
//         // console.log('Available methods:', Object.keys(window.electronAPI));
//       }
//     `)
//   })

//   if (VITE_DEV_SERVER_URL) {
//     win.loadURL(VITE_DEV_SERVER_URL)
//   } else {
//     win.loadFile(path.join(RENDERER_DIST, 'index.html'))
//   }
// }

// // Konfigürasyon dosya yolu
// // Konfigürasyon dosya yolu - src/lib klasörü içinde


// // app.setAppUserModelId('Designtech PTC Notification System')

// // Windows bildirim fonksiyonu
// function showWindowsNotification(title: string, body: string, icon?: string, url?: string) {
//   if (Notification.isSupported()) {
//     const notification = new Notification({
//       title: title,
//       body: body,
//       icon: icon || path.join(process.env.VITE_PUBLIC, 'contentLogo.ico'),
//       silent: false,
//     })

//     notification.show()

//     notification.on('click', () => {
//       // Eğer URL varsa önce onu aç
//       if (url) {
//         shell.openExternal(url);
//       }
      
//       // Sonra uygulamayı öne getir
//       if (win) {
//         if (win.isMinimized()) win.restore()
//         win.focus()
//       }
//     })

//     return notification
//   } else {
//     console.log('Notifications not supported on this system')
//     return null
//   }
// }
// //Eski
// // function showWindowsNotification(title: string, body: string, icon?: string) {
// //   if (Notification.isSupported()) {
// //     const notification = new Notification({

// //       title: title,
// //       body: body,
// //       icon: icon || path.join(process.env.VITE_PUBLIC, 'contentLogo.ico'),
// //       silent: false,
// //     })

// //     notification.show()

// //     notification.on('click', () => {
// //       // Bildirime tıklandığında uygulamayı öne getir
// //       if (win) {
// //         if (win.isMinimized()) win.restore()
// //         win.focus()
// //       }
// //     })

// //     return notification
// //   } else {
// //     console.log('Notifications not supported on this system')
// //     return null
// //   }
// // }



// // LDAP attribute interface
// interface LdapAttribute {
//   type: string;
//   values: string[];
// }

// const sessionStore = new Store({
//   name: 'user-session',
//   defaults: {
//     user: null
//   }
// });

// //#region Setup Ayarları db and trigger
// // async function getPoolForDb(dbName: string) {
// //   const baseConfig = await DbConfig(null);
// //   const newConfig = { ...baseConfig, database: dbName };
// //   return await sql.connect(newConfig);
// // }

// // ipcMain.handle('setup-db', async () => {
// //   try {
// //     const configPath = getConfigPath();
// //     const config = JSON.parse(fss.readFileSync(configPath, 'utf8'));
// //     const mainDatabaseName = config.sql.database;
// //     const mainSchema = config.sql.schema || 'dbo';

// //     // 1) Ana bağlantı (master DB)
// //     const pool = await sql.connect(await DbConfig(null));

// //     // 2) DesignTech_Notification DB oluştur (yoksa)
// //     await pool.request().query(`
// //       IF DB_ID('DesignTech_Notification') IS NULL
// //       BEGIN
// //         CREATE DATABASE DesignTech_Notification;
// //       END
// //     `);

// //     // 3) DesignTech_Notification DB için pool aç
// //     const dtNotifPool = await getPoolForDb('DesignTech_Notification');

// //     // 4) Des_WorkItems tablosu oluştur (varsa atlama)
// //     await dtNotifPool.request().query(`
// //       IF OBJECT_ID('dbo.Des_WorkItems', 'U') IS NULL
// //       BEGIN
// //         CREATE TABLE dbo.Des_WorkItems(
// //           ID bigint IDENTITY(1,1) NOT NULL PRIMARY KEY CLUSTERED,
// //           idA3A2ownership bigint NULL,
// //           idA3C4 bigint NULL,
// //           idA3A4 bigint NULL,
// //           idA2A2 bigint NOT NULL,
// //           CreatedAt datetime NULL DEFAULT GETDATE(),
// //           IsRead bit NULL DEFAULT 0,
// //           IsHidden bit NULL DEFAULT 0,
// //           IsPushed bit NULL DEFAULT 0,
// //           IsArchived bit NULL DEFAULT 0
// //         );
// //       END
// //     `);

// // // 5) Service Broker nesneleri oluştur (varsa atla)

// //   await dtNotifPool.request().query(`
// //     IF NOT EXISTS (SELECT * FROM sys.service_message_types WHERE name = 'TaskMessage')
// //       CREATE MESSAGE TYPE [TaskMessage] VALIDATION = NONE;
// //   `);

// //   await dtNotifPool.request().query(`
// //     IF NOT EXISTS (SELECT * FROM sys.service_contracts WHERE name = 'TaskContract')
// //       CREATE CONTRACT [TaskContract] ([TaskMessage] SENT BY INITIATOR);
// //   `);


// //   await dtNotifPool.request().query(`
// //     IF NOT EXISTS (SELECT * FROM sys.service_queues WHERE name = 'TaskQueue')
// //       CREATE QUEUE [dbo].[TaskQueue];
// //   `);

// //   await dtNotifPool.request().query(`
// //     IF NOT EXISTS (SELECT * FROM sys.services WHERE name = 'TaskService')
// //       CREATE SERVICE [TaskService] ON QUEUE [dbo].[TaskQueue] ([TaskContract]);
// //   `);

// //     // 6) Service Broker'ı aktif et
// //     await dtNotifPool.request().batch(`
// //       ALTER DATABASE DesignTech_Notification SET ENABLE_BROKER WITH ROLLBACK IMMEDIATE;
// //     `);

// //     // 7) DesignTech_Notification trigger'ı varsa sil
// //     await dtNotifPool.request().query(`
// //       IF OBJECT_ID('dbo.trg_Task_Insert', 'TR') IS NOT NULL
// //         DROP TRIGGER dbo.trg_Task_Insert;
// //     `);

// //  // 8) DesignTech_Notification trigger'ı oluştur (.batch ile)
// //     try {
// //       await dtNotifPool.request().batch(`
// // CREATE TRIGGER dbo.trg_Task_Insert
// // ON dbo.Des_WorkItems
// // AFTER INSERT
// // AS
// // BEGIN
// //     DECLARE @MessageBody NVARCHAR(MAX);
// //     DECLARE @handle UNIQUEIDENTIFIER;

// //     SELECT @MessageBody = (SELECT * FROM inserted FOR JSON AUTO);

// //     ;BEGIN DIALOG CONVERSATION @handle
// //         FROM SERVICE [TaskService]
// //         TO SERVICE 'TaskService'
// //         ON CONTRACT [TaskContract]
// //         WITH ENCRYPTION = OFF;

// //     SEND ON CONVERSATION @handle
// //         MESSAGE TYPE [TaskMessage]
// //         (@MessageBody);

// //     END CONVERSATION @handle;
// // END;
// //       `);
// //       console.log('✅ DesignTech_Notification TRIGGER oluşturuldu');
// //     } catch (error) {
// //       console.error('❌ DesignTech_Notification TRIGGER hatası:', error.message);
// //     }
// //     // 9) Ana veritabanı için pool aç
// //     const mainDbPool = await getPoolForDb(mainDatabaseName);

// //     // 10) Ana DB trigger'ı varsa sil
// //     await mainDbPool.request().query(`
// //       IF OBJECT_ID('[${mainSchema}].[trg_Insert_Des2_WorkItems]', 'TR') IS NOT NULL
// //         DROP TRIGGER [${mainSchema}].[trg_Insert_Des2_WorkItems];
// //     `);

// //     // 11) Ana DB trigger'ı oluştur (schema ve tablo doğru)
// //     await mainDbPool.request().batch(`
// // CREATE TRIGGER [${mainSchema}].[trg_Insert_Des2_WorkItems]
// // ON [${mainSchema}].[WorkItem]
// // AFTER UPDATE
// // AS
// // BEGIN
// //     SET NOCOUNT ON;
// //     INSERT INTO DesignTech_Notification.dbo.Des_WorkItems (idA3A2ownership, idA3C4, idA3A4, idA2A2)
// //     SELECT i.idA3A2ownership, i.idA3C4, i.idA3A4, i.idA2A2 FROM inserted i;
// // END;
// //     `);

// //     // Bağlantıları kapat
// //     await pool.close();
// //     await dtNotifPool.close();
// //     await mainDbPool.close();

// //     return { success: true };
// //   } catch (error) {
// //     console.error('setup-db hatası:', error);
// //     return { success: false, error: error.message || error.toString() };
// //   }
// // });
// //#endregion




// // ipcMain.handle('start-sql-listener', async (_, wtUserID: number) => {
// //   if (sqlListenerActive) {
// //     console.log('SQL listener zaten aktif');
// //     return { success: true, message: 'Listener zaten aktif' };
// //   }
// //   if (!win) {
// //     return { success: false, error: 'mainWindow bulunamadı' };
// //   }
  
// //   try {
// //     const result = await backendStartSQLListener(win,wtUserID);
// //     if (result.success) {
// //       sqlListenerActive = true;
// //       console.log('SQL listener başarıyla başlatıldı');
// //     }
// //     return result;
// //   } catch (error) {
// //     console.error('SQL listener başlatma hatası:', error);
// //     return { success: false, error: `Listener başlatılamadı: ${error}` };
// //   }
// // });

// // ipcMain.handle('stop-sql-listener', async () => {
// //   if (!sqlListenerActive) {
// //     return { success: false, message: 'Listener zaten pasif' };
// //   }
// //   const result = await backendStopSQLListener();
// //   if (result.success) {
// //     sqlListenerActive = false;
// //   }
// //   return result;
// // });


// ipcMain.handle('open-external', async (event, url) => {
//   await shell.openExternal(url);
// });

// ipcMain.removeAllListeners('show-custom-notification');


// // Session yönetimi
// ipcMain.handle('save-session', async (_, userData) => {
//   try {
//     console.log('Session kaydediliyor:', userData);
//     sessionStore.set('user', userData);
//     return { success: true };
//   } catch (err) {
//     console.error('Session kaydetme hatası:', err);
//     return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
//   }
// });

// ipcMain.handle('get-session', async () => {
//   try {
//     const userData = sessionStore.get('user');
//     // console.log('Session alınıyor:', userData);
    
//     if (userData) {
//       return { success: true, data: userData };
//     } else {
//       return { success: false, error: 'Session bulunamadı' };
//     }
//   } catch (err) {
//     console.error('Session alma hatası:', err);
//     return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
//   }
// });

// ipcMain.handle('clear-session', async () => {
//   try {
//     console.log('Session temizleniyor');
//     sessionStore.delete('user');
//     return { success: true };
//   } catch (err) {
//     console.error('Session temizleme hatası:', err);
//     return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
//   }
// });
// //Oturum İşlemleri  


// ipcMain.handle('get-config-path', async () => {
//   return getConfigPath()
// })

// // Windows bildirimi göster
// ipcMain.handle('show-notification', async (_, title, body, icon) => {
//   // console.log('Windows native bildirimi gösteriliyor:', { title, body })
//   try {
//     const notification = showWindowsNotification(title, body, icon)
//     if (notification) {
//       // console.log('Windows bildirimi başarıyla gösterildi')
//       return { success: true, message: 'Windows notification shown' }
//     } else {
//       return { success: false, error: 'Notifications not supported' }
//     }
//   } catch (error: unknown) {
//     console.error('Windows bildirim hatası:', error)
//     let errorMessage = 'Bilinmeyen hata'
//     if (error instanceof Error) {
//       errorMessage = error.message
//     }
//     return { success: false, error: errorMessage }
//   }
// })




// //WTUser SQL Data List
// // ipcMain.handle('get-wt-user-by-name', async (_, name: string) => {
// //   // console.log('WTUser SQL Data List - getWTUserByName handler çağrıldı:', name)
// //   try {
// //     const user = await getWTUserByName(name) // tek user
// //     return { success: true, data: user }
// //   } catch (err) {
// //     console.error('WTUser SQL Data List - getWTUserByName hatası:', err)
// //     return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' }
// //   }
// // })
// //WTUser SQL Data List


// // Des.WorkItems SQL Data List


// // Görev listeleme için (mevcut getWorkItems'ı güncelle)
// // ipcMain.handle('get-work-items', async (_, wtUserID: number, filter?: string) => {
// //   // console.log('WorkItems SQL Data List - getWorkItems handler çağrıldı:', { wtUserID, filter });
// //   try {
// //     // Filter tipini kontrol et
// //     const validFilter = filter as "read" | "unread" | "archived" | "unarchived" | undefined;
// //     const workItems = await readData(wtUserID, validFilter);
// //     return { success: true, data: workItems };
// //   } catch (err) {
// //     console.error('WorkItems SQL Data List - getWorkItems hatası:', err);
// //     return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
// //   }
// // });

// // Görev güncelleme için
// // ipcMain.handle('update-work-items', async (_, taskId: number, action: 'read' | 'unread' | 'archive' | 'unarchive') => {
// //   // console.log('WorkItems SQL Data List - updateWorkItems handler çağrıldı:', { taskId, action });
// //   try {
// //     const result = await updateTask(taskId, action);
// //     return { success: true, data: result };
// //   } catch (err) {
// //     console.error('WorkItems SQL Data List - updateWorkItems hatası:', err);
// //     return { success: false, error: err instanceof Error ? err.message : 'Bilinmeyen hata' };
// //   }
// // });
// // Des.WorkItems SQL Data List


// // SQL bağlantı testi
// ipcMain.handle('test-sql-connection', async (_, config) => {
//   // console.log('SQL bağlantı testi başladı:', { host: config.host, database: config.database })
  
//   const { host, port, database, username, password, schema } = config

//   if (!host || !database || !username || !password) {
//     return { success: false, error: 'Zorunlu alanlar eksik: host, database, username, password' }
//   }

//   const configMssql = {
//     user: username,
//     password: password,
//     server: host,
//     port: port || 1433,
//     database: database,
//     options: {
//       encrypt: false,
//       trustServerCertificate: true,
//     },
//   }

//   try {
//     // console.log('SQL Server\'a bağlanılıyor...')
//     const pool = await sql.connect(configMssql)
    
//     // Basit bir test sorgusu çalıştır
//     const result = await pool.request().query('SELECT 1 as test')
//      console.log('Test sorgusu başarılı:', result.recordset)
    
//     await pool.close()
//     // console.log('SQL bağlantısı kapatıldı')
    
//     return { 
//       success: true, 
//       message: `SQL Server bağlantısı başarılı. Database: ${database}${schema ? `, Schema: ${schema}` : ''}` 
//     }
//   } catch (error: unknown) {
//     console.error('SQL bağlantı hatası:', error)
//     let errorMessage = 'Bilinmeyen hata'
//     if (error instanceof Error) {
//       errorMessage = error.message
//     } else if (typeof error === 'string') {
//       errorMessage = error
//     }
//     return { success: false, error: `SQL bağlantı hatası: ${errorMessage}` }
//   }
// })

// ipcMain.handle('test-notificatin-api-connection', async (_, config) => {
//   process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

//   const { url } = config;

//   if (!url) {
//     return { success: false, error: 'API URL boş olamaz' };
//   }

//   try {
//     const headers: Record<string, string> = {
//       'Content-Type': 'application/json',
//     };

//     // Test için swagger endpointini otomatik ekliyoruz
//     // const testUrl = url.endsWith('/') ? `${url}swagger/index.html` : `${url}/swagger/index.html`;
// const testUrl = url.endsWith('/') ? `${url}api/Connection/health` : `${url}/api/Connection/health`;
//     const controller = new AbortController();
//     const timeoutId = setTimeout(() => controller.abort(), 10000);

//     const response = await fetch(testUrl, {
//       method: 'GET',
//       headers,
//       signal: controller.signal,
//     });

//     clearTimeout(timeoutId);

//     if (response.ok) {
//       return { 
//         success: true, 
//         message: `API bağlantısı başarılı. Status: ${response.status}` 
//       };
//     } else {
//       return { 
//         success: false, 
//         error: `API bağlantı hatası: ${response.status} - ${response.statusText}` 
//       };
//     }
//   } catch (error: unknown) {
//     console.error('API test hatası:', error);
//     let errorMessage = 'Bilinmeyen hata';
//     if (error instanceof Error) {
//       errorMessage = error.message;
//     }
//     return { success: false, error: `API test hatası: ${errorMessage}` };
//   }
// });


// // API bağlantı testi
// ipcMain.handle('test-api-connection', async (_, config) => {
//   // console.log('API bağlantı testi başladı:', { url: config.url, authType: config.authType })
  
//   const { url, authType, username, password, token } = config

//   if (!url) {
//     return { success: false, error: 'API URL boş olamaz' }
//   }

//   try {
//     const headers: Record<string, string> = {
//       'Content-Type': 'application/json',
//     }

//     // Authentication ekle
//     if (authType === 'basic' && username && password) {
//       const auth = Buffer.from(`${username}:${password}`).toString('base64')
//       headers['Authorization'] = `Basic ${auth}`
//     } else if (authType === 'token' && token) {
//       headers['Authorization'] = `Bearer ${token}`
//     }

//     // AbortController ile timeout kontrolü
//     const controller = new AbortController()
//     const timeoutId = setTimeout(() => controller.abort(), 10000)

//     // console.log('API çağrısı yapılıyor...')
//     const response = await fetch(url, {
//       method: 'GET',
//       headers,
//       signal: controller.signal,
//     })

//     clearTimeout(timeoutId)
//     // console.log('API yanıtı alındı:', response.status)

//     if (response.ok) {
//       return { 
//         success: true, 
//         message: `API bağlantısı başarılı. Status: ${response.status}` 
//       }
//     } else {
//       return { 
//         success: false, 
//         error: `API bağlantı hatası: ${response.status} - ${response.statusText}` 
//       }
//     }
//   } catch (error: unknown) {
//     console.error('API test hatası:', error)
//     let errorMessage = 'Bilinmeyen hata'
//     if (error instanceof Error) {
//       errorMessage = error.message
//     }
//     return { success: false, error: `API test hatası: ${errorMessage}` }
//   }
// })

// // LDAP bağlantı testi
// ipcMain.handle('test-ldap-connection', async (_, config) => {
//   // console.log('LDAP bağlantı testi başladı:', { server: config.server, port: config.port })
  
//   const { server, port, baseDN, adminDN, adminPassword } = config

//   if (!server || !baseDN || !adminDN || !adminPassword) {
//     return { success: false, error: 'Zorunlu alanlar eksik: server, baseDN, adminDN, adminPassword' }
//   }

//   return new Promise((resolve) => {
//     const client = ldap.createClient({
//       url: `ldap://${server}:${port || 389}`,
//       timeout: 10000,
//       connectTimeout: 10000,
//     })

//     client.bind(adminDN, adminPassword, (err) => {
//       if (err) {
//         console.error('LDAP bind hatası:', err)
//         client.destroy()
//         resolve({ 
//           success: false, 
//           error: `LDAP bağlantı hatası: ${err.message}` 
//         })
//       } else {
//         // console.log('LDAP bağlantısı başarılı')
//         client.unbind(() => {
//           resolve({ 
//             success: true, 
//             message: `LDAP bağlantısı başarılı. Server: ${server}` 
//           })
//         })
//       }
//     })

//     // Timeout protection
//     setTimeout(() => {
//       client.destroy()
//       resolve({ success: false, error: 'LDAP bağlantı zaman aşımı' })
//     }, 15000)
//   })
// })

// // LDAP ile login
// // LDAP ile login - DN string conversion fix

// // LDAP ile login - Debug eklenmiş versiyon
// ipcMain.handle('ldap-login', async (_, credentials, ldapConfig) => {
 
//   // })
  
//   const { username, password } = credentials
//   const { server, port, baseDN, userDN, adminDN, adminPassword } = ldapConfig

//   if (!username || !password) {
//     return { success: false, error: 'Kullanıcı adı ve şifre gerekli' }
//   }

//   return new Promise((resolve) => {
//     const client = ldap.createClient({
//       url: `ldap://${server}:${port || 389}`,
//       timeout: 15000,
//       connectTimeout: 15000,
//     })

//     // console.log('Admin ile LDAP bağlantısı kuruluyor:', adminDN)
    
//     // ✅ 1. Admin bind
//     client.bind(adminDN, adminPassword, (bindErr: Error | null) => {
//       if (bindErr) {
//         console.error('Admin bind hatası:', bindErr.message)
//         client.destroy()
//         resolve({ success: false, error: `Admin bind failed: ${bindErr.message}` })
//         return
//       }

//       // console.log('Admin bind başarılı')

//       // ✅ 2. Kullanıcıyı ara - Birden fazla filter dene
//       const searchFilters = [
//         `(sAMAccountName=${username})`,
//         `(userPrincipalName=${username})`,
//         `(cn=${username})`,
//         `(uid=${username})`
//       ]
      
//       const searchBase = userDN && userDN.trim() !== '' ? userDN : baseDN
      
//       // console.log('Search yapılacak yer:', searchBase)
//       // console.log('Denenecek filter\'lar:', searchFilters)

//       let currentFilterIndex = 0
      
//       const tryNextFilter = () => {
//         if (currentFilterIndex >= searchFilters.length) {
//           // console.log('Tüm filter\'lar denendi, kullanıcı bulunamadı')
//           client.destroy()
//           resolve({ success: false, error: 'User not found with any filter' })
//           return
//         }

//         const currentFilter = searchFilters[currentFilterIndex]
//         // console.log(`Filter ${currentFilterIndex + 1}/${searchFilters.length} deneniyor:`, currentFilter)

//         const searchOptions = {
//           filter: currentFilter,
//           scope: 'sub' as const,
//           attributes: ['dn', 'displayName', 'mail', 'sAMAccountName', 'userPrincipalName', 'cn']
//         }

//         client.search(searchBase, searchOptions, (searchErr: Error | null, searchRes: unknown) => {
//           if (searchErr) {
//             console.error(`Filter ${currentFilterIndex + 1} search hatası:`, searchErr.message)
//             currentFilterIndex++
//             tryNextFilter()
//             return
//           }

//           let foundUserDN: string | null = null
//           let userDisplayName = username
//           let userEmail = ''
//           let userFound = false

//           const res = searchRes as { 
//             on: (event: string, callback: (data: unknown) => void) => void 
//           }
          
//           res.on('searchEntry', (entry: unknown) => {
//             userFound = true
//             const entryData = entry as { 
//               dn: string | { toString(): string }; 
//               pojo: { attributes: LdapAttribute[] } 
//             }
            
//             // ✅ DN'i string'e çevir
//             foundUserDN = typeof entryData.dn === 'string' 
//               ? entryData.dn 
//               : entryData.dn.toString()
            
//             // console.log(`✅ Kullanıcı bulundu! Filter: ${currentFilter}`)
//             // console.log('User DN:', foundUserDN)
            
//             const attrs: LdapAttribute[] = entryData.pojo.attributes
//             // console.log('User attributes:', attrs.map(a => ({ type: a.type, values: a.values })))
            
//             // Display name al
//             const displayNameAttr = attrs.find((a: LdapAttribute) => a.type === 'displayName')
//             if (displayNameAttr && displayNameAttr.values.length > 0) {
//               userDisplayName = displayNameAttr.values[0]
//             }
            
//             // Email al
//             const emailAttr = attrs.find((a: LdapAttribute) => a.type === 'mail')
//             if (emailAttr && emailAttr.values.length > 0) {
//               userEmail = emailAttr.values[0]
//             }
//           })

//           res.on('end', () => {
//             if (!userFound || !foundUserDN) {
//               // console.log(`Filter ${currentFilterIndex + 1} ile kullanıcı bulunamadı`)
//               currentFilterIndex++
//               tryNextFilter()
//               return
//             }

//             // console.log('User DN (final):', foundUserDN, 'Type:', typeof foundUserDN)

//             // ✅ 3. User bind - String kontrolü ekle
//             if (typeof foundUserDN !== 'string') {
//               // console.error('User DN is not a string:', foundUserDN)
//               client.destroy()
//               resolve({ success: false, error: 'Invalid user DN format' })
//               return
//             }

//             // Yeni client ile user bind
//             const userClient = ldap.createClient({
//               url: `ldap://${server}:${port || 389}`,
//               timeout: 10000,
//               connectTimeout: 10000,
//             })

//             // console.log('Kullanıcı şifresi test ediliyor, DN:', foundUserDN)
            
//             userClient.bind(foundUserDN, password, (userBindErr: Error | null) => {
//               // Admin client'ı kapat
//               client.destroy()
              
//               if (userBindErr) {
//                 // console.error('User bind hatası:', userBindErr.message)
//                 userClient.destroy()
//                 resolve({ success: false, error: 'Invalid password' })
//               } else {
//                 // console.log('✅ User bind başarılı!')
                
//                 // User client'ı kapat
//                 userClient.unbind(() => {
//                   resolve({ 
//                     success: true, 
//                     user: {
//                       username: username,
//                       displayName: userDisplayName,
//                       email: userEmail,
//                       authenticated: true
//                     }
//                   })
//                 })
//               }
//             })
//           })

//           res.on('error', (error: unknown) => {
//             const err = error as Error
//             console.error(`Filter ${currentFilterIndex + 1} error event:`, err.message)
//             currentFilterIndex++
//             tryNextFilter()
//           })
//         })
//       }

//       // İlk filter'ı dene
//       tryNextFilter()
//     })

//     // Timeout protection
//     setTimeout(() => {
//       try {
//         client.destroy()
//       } catch (e) {
//         console.log('Client already destroyed')
//       }
//       resolve({ success: false, error: 'Login timeout' })
//     }, 30000)
//   })
// })


// // Konfigürasyon kaydetme
// ipcMain.handle('save-config', async (_, config) => {
//   console.log('Konfigürasyon kaydediliyor...'+config)
//   try {
//     const configPath = getConfigPath()
//     const configDir = path.dirname(configPath)
    
//     // Klasör yoksa oluştur
//     try {
//       await fs.access(configDir)
//     } catch {
//       await fs.mkdir(configDir, { recursive: true })
//     }
    
//     await fs.writeFile(configPath, JSON.stringify(config, null, 2))
//     // console.log('Konfigürasyon kaydedildi:', configPath)
//     return { success: true, message: 'Konfigürasyon kaydedildi', path: configPath }
//   } catch (error: unknown) {
//     console.error('Kaydetme hatası:', error)
//     let errorMessage = 'Bilinmeyen hata'
//     if (error instanceof Error) {
//       errorMessage = error.message
//     }
//     return { success: false, error: `Kaydetme hatası: ${errorMessage}` }
//   }
// })

// // Konfigürasyon okuma
// ipcMain.handle('load-config', async () => {
//   const configPath = getConfigPath()
//   // console.log('Konfigürasyon okunuyor:', configPath)
  
//   try {
//     const data = await fs.readFile(configPath, 'utf-8')
//     const config = JSON.parse(data)
//     // console.log('Konfigürasyon başarıyla okundu')
//     return { success: true, config }
//   } catch (error: unknown) {
//     // console.log('Konfigürasyon dosyası bulunamadı:', configPath)
//     let errorMessage = 'Konfigürasyon dosyası bulunamadı'
//     if (error instanceof Error) {
//       errorMessage = error.message
//     }
//     return { success: false, error: errorMessage }
//   }
// })

// let tray : Tray;

// // Uygulama hazır olduğunda
// // Global değişkenler (dosyanın başına ekleyin)
// let isQuitting = false;
// let hasShownMinimizeNotification = false;
// let hasShownCloseNotification = false;

// // Uygulama hazır olduğunda (mevcut kodu güncelleyin)
// app.whenReady().then(() => {
//   app.setLoginItemSettings({
//     openAtLogin: true,
//     path: process.execPath,
//   })
//   createWindow()
  
//   const icon = nativeImage.createFromPath(TRAY_ICON)
//   tray = new Tray(icon)
//   tray.setToolTip('PTC Notification App')

//   // Sağ tık menüsü oluştur (güncellenmiş)
//   const contextMenu = Menu.buildFromTemplate([
//     {
//       label: 'Göster',
//       click: () => {
//         win?.show();
//         win?.focus();
//       }
//     },
//     {
//       label: 'Gizle',
//       click: () => {
//         win?.hide();
//       }
//     },
//     { type: 'separator' },
//     {
//       label: 'Çıkış',
//       click: () => {
//         isQuitting = true;
//         app.quit();
//       }
//     }
//   ])
//   tray.setContextMenu(contextMenu)

//   // İkona tıklanınca pencereyi göster/gizle (güncellenmiş)
//   tray.on('click', () => {
//     if (win?.isVisible()) {
//       win.hide();
//     } else {
//       win?.show();
//       win?.focus();
//     }
//   });

//   // Çift tıklama ile pencereyi göster
//   tray.on('double-click', () => {
//     win?.show();
//     win?.focus();
//   });
// });

// // App event handler'larını güncelleyin
// app.on('before-quit', () => {
//   isQuitting = true;
// });

// app.on('window-all-closed', () => {
//   // Windows/Linux'ta bile uygulamayı kapatma, sadece gizle
//   // Gerçek çıkış sadece tray menüsünden olacak
//   if (process.platform !== 'darwin') {
//     // app.quit(); // Bu satırı kaldırın veya yoruma alın
//   }
// });
// // app.on('window-all-closed', () => {
// //   win = null;
// //   sqlListenerActive = false;
// //   if (process.platform !== 'darwin') {
// //     app.quit();
// //   }
// // });

// app.on('activate', () => {
//   // MacOS'ta dock'tan tıklandığında
//   if (BrowserWindow.getAllWindows().length === 0) {
//     createWindow();
//   } else {
//     win?.show();
//     win?.focus();
//   }
// });

// // Ek: Klavye kısayolu eklemek isterseniz
// app.whenReady().then(() => {
//   // Ctrl+Shift+H ile pencereyi göster/gizle
//   globalShortcut.register('CommandOrControl+Shift+H', () => {
//     if (win?.isVisible()) {
//       win.hide();
//     } else {
//       win?.show();
//       win?.focus();
//     }
//   });
// });
