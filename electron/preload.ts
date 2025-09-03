  import { ipcRenderer, contextBridge } from 'electron'

  // Debug için console log ekle
  console.log('Preload script yükleniyor...')

  // Global types'dan import et
  import type { 
    LdapConfig, 
    LoginCredentials, 
    TestResult, 
    UserData, 
    Config 
  } from '../src/types/global'


  import {  WorkItem} from '../src/backend/Models/WorkItem';
  import {  WTUser} from '../src/backend/Models/WTUsersModel';

  // Response types - preload'a özel
  interface LoginResult {
    success: boolean;
    user?: UserData;
    error?: string;
  }

  interface ConfigResult {
    success: boolean;
    config?: Config;
    message?: string;
    error?: string;
    path?: string;
  }

  // preload.ts'e ekleyin
  ipcRenderer.on('main-console-log', (_, message) => {
    console.log('[MAIN]:', message)
  })

  ipcRenderer.on('main-console-error', (_, message) => {
    console.error('[MAIN ERROR]:', message)
  })

  // ElectronAPI objesini oluştur
  const electronAPI = {
    
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  //#region  Setup Ayarları db and trigger
  setupDb: () => ipcRenderer.invoke('setup-db'),
  //#region  Setup Ayarları db and trigger

    //Listening
  startSQLListener: (wtUserID: number) => ipcRenderer.invoke('start-sql-listener',wtUserID),
    stopSQLListener: () => ipcRenderer.invoke('stop-sql-listener'),
    
    // SQL Notification handlers
    onSqlNotification: (callback: (event: any, data: any) => void) => {
      ipcRenderer.on('show-custom-notification', callback);
    },
    
    removeAllSqlNotifications: () => ipcRenderer.removeAllListeners('show-custom-notification'),
    removeSqlNotification: (callback: (event: any, data: any) => void) => {
      ipcRenderer.removeListener('show-custom-notification', callback);
    },
    //Listening

    //Oturum işlemleri
    saveSession: async (userData: UserData): Promise<{ success: boolean; error?: string }> => {
    return ipcRenderer.invoke('save-session', userData);
  },
  getSession: async (): Promise<{ success: boolean; data?: UserData; error?: string }> => {
    return ipcRenderer.invoke('get-session');
  },
  clearSession: async (): Promise<{ success: boolean; error?: string }> => {
    return ipcRenderer.invoke('clear-session');
  },
    //Oturum işlemleri


    // WTUser sorgulama
    getWTUserByName: async (name: string): Promise<{ success: boolean; data?: WTUser; error?: string }> => {
    // console.log('preload: getWTUserByName çağrıldı', { name })
    return ipcRenderer.invoke('get-wt-user-by-name', name)
  },

    // WorkItems sorgulama ve güncelleme

  getWorkItems: async (wtUserID: number, filter?: string): Promise<{ success: boolean; data?: WorkItem[]; error?: string }> => {
    return ipcRenderer.invoke('get-work-items', wtUserID, filter)
  },
  updateWorkItems: async (taskId: number, action: 'read' | 'unread' | 'archive' | 'unarchive'): Promise<{ success: boolean; data?: boolean; error?: string }> => {
    // console.log('preload: updateWorkItems çağrıldı', { taskId, action })
    return ipcRenderer.invoke('update-work-items', taskId, action)
  },

    // getWorkItems:async():Promise<{ success: boolean; data?: WorkItem[]; error?: string }> => {
    //   return ipcRenderer.invoke('get-work-items')
    // },
    //   updateWorkItems:async():Promise<{ success: boolean; data?: WorkItem[]; error?: string }> => {
    //   return ipcRenderer.invoke('update-work-items')
    // },

  showWindowsNotification: (title: string, body: string, icon?: string) => 
      ipcRenderer.invoke('show-windows-notification', title, body, icon),

    // SQL bağlantı testi
    testSqlConnection: async (config: {
      host: string;
      port: number;
      database: string;
      schema: string;
      username: string;
      password: string;
      dbType: string;
    }): Promise<TestResult> => {
      console.log('preload: testSqlConnection çağrıldı', config)
      try {
        const result = await ipcRenderer.invoke('test-sql-connection', config) as TestResult
        // console.log('preload: testSqlConnection sonucu', result)
        return result
      } catch (error) {
        console.error('preload: testSqlConnection hatası', error)
        throw error
      }
    },

    // API bağlantı testi
  testNotificationApiConnection: async (config: {
      url: string;
    }): Promise<TestResult> => {
      // console.log('preload: testApiConnection çağrıldı', config)
      try {
        const result = await ipcRenderer.invoke('test-notificatin-api-connection', config) as TestResult
        // console.log('preload: testApiConnection sonucu', result)
        return result
      } catch (error) {
        console.error('preload: testApiConnection hatası', error)
        throw error
      }
    },

    testApiConnection: async (config: {
      url: string;
      authType: string;
      username?: string;
      password?: string;
      token?: string;
    }): Promise<TestResult> => {
      // console.log('preload: testApiConnection çağrıldı', config)
      try {
        const result = await ipcRenderer.invoke('test-api-connection', config) as TestResult
        // console.log('preload: testApiConnection sonucu', result)
        return result
      } catch (error) {
        console.error('preload: testApiConnection hatası', error)
        throw error
      }
    },

    // LDAP bağlantı testi
    testLdapConnection: async (config: {
      server: string;
      port: number;
      baseDN: string;
      userDN: string;
      adminDN: string;
      adminPassword: string;
    }): Promise<TestResult> => {
      // console.log('preload: testLdapConnection çağrıldı', config)
      try {
        const result = await ipcRenderer.invoke('test-ldap-connection', config) as TestResult
        // console.log('preload: testLdapConnection sonucu', result)
        return result
      } catch (error) {
        console.error('preload: testLdapConnection hatası', error)
        throw error
      }
    },

    // LDAP ile login
    ldapLogin: async (credentials: LoginCredentials, ldapConfig: LdapConfig): Promise<LoginResult> => {
      // console.log('preload: ldapLogin çağrıldı', { username: credentials.username })
      try {
        const result = await ipcRenderer.invoke('ldap-login', credentials, ldapConfig) as LoginResult
        // console.log('preload: ldapLogin sonucu', result)
        return result
      } catch (error) {
        console.error('preload: ldapLogin hatası', error)
        throw error
      }
    },

    // Konfigürasyon kaydetme/okuma
    saveConfig: async (config: Config): Promise<TestResult> => {
      // console.log('preload: saveConfig çağrıldı')
      try {
        const result = await ipcRenderer.invoke('save-config', config) as TestResult
        // console.log('preload: saveConfig sonucu', result)
        return result
      } catch (error) {
        console.error('preload: saveConfig hatası', error)
        throw error
      }
    },

    loadConfig: async (): Promise<{ success: boolean; config?: Config; error?: string }> => {
      // console.log('preload: loadConfig çağrıldı')
      try {
        const result = await ipcRenderer.invoke('load-config') as ConfigResult
        // console.log('preload: loadConfig sonucu', result)
        return {
          success: result.success,
          config: result.config,
          error: result.error
        }
      } catch (error) {
        console.error('preload: loadConfig hatası', error)
        throw error
      }
    },

    // ✅ Windows bildirimi göster
    showCustomNotification: async (notificationData: {
      title: string;
      message: string;
      actionUrl?: string;
    }) => {
      return ipcRenderer.invoke('show-custom-notification', notificationData);
    },

    showNotification: async (title: string, body: string, icon?: string): Promise<TestResult> => {
      // console.log('preload: showNotification çağrıldı', { title, body })
      try {
        const result = await ipcRenderer.invoke('show-notification', title, body, icon) as TestResult
        // console.log('preload: showNotification sonucu', result)
        return result
      } catch (error) {
        console.error('preload: showNotification hatası', error)
        throw error
      }
    },

    // Diğer genel IPC metodları
    on: (...args: Parameters<typeof ipcRenderer.on>) => {
      const [channel, listener] = args
      return ipcRenderer.on(channel, (event, ...eventArgs) => listener(event, ...eventArgs))
    },

    off: (...args: Parameters<typeof ipcRenderer.off>) => {
      const [channel, ...omit] = args
      return ipcRenderer.off(channel, ...omit)
    },

    send: (...args: Parameters<typeof ipcRenderer.send>) => {
      const [channel, ...omit] = args
      return ipcRenderer.send(channel, ...omit)
    },

    invoke: (...args: Parameters<typeof ipcRenderer.invoke>): Promise<unknown> => {
      const [channel, ...omit] = args
      return ipcRenderer.invoke(channel, ...omit)
    },
  }

  // Context bridge ile expose et
  try {
    contextBridge.exposeInMainWorld('electronAPI', electronAPI)
    // console.log('ElectronAPI başarıyla expose edildi')
    // console.log('Mevcut metodlar:', Object.keys(electronAPI))
  } catch (error) {
    console.error('ElectronAPI expose edilirken hata:', error)
  }

  // Window yüklendiğinde kontrol et
  window.addEventListener('DOMContentLoaded', () => {
    // ✅ Daha temiz type check
    if ('electronAPI' in window && window.electronAPI) {
      console.log('ElectronAPI metodları:', Object.keys(window.electronAPI));
    }
  });
