// src/types/global.d.ts

// Login credentials interface
export interface LoginCredentials {
  username: string;
  password: string;
}

// User data interface
export interface UserData {
  username: string;
  displayName?: string;
  email?: string;
  authenticated: boolean;
  id?: string;
  [key: string]: unknown;
}

// SQL Config interface
export interface SqlConfig {
  host: string;
  port: string;
  database: string;
  schema: string;
  username: string;
  password: string;
  authType: string;
  type?: string;
}

// API Config interface
export interface ApiConfig {
  url: string;
  authType: 'none' | 'basic' | 'bearer';
  username: string;
  password: string;
  token: string;
}

// LDAP Config interface
export interface LdapConfig {
  server: string;
  port: string;
  baseDN: string;
  userDN: string;
  adminDN: string;
  adminPassword: string;
}

export interface NotificationApiConfig {
  baseUrl:string
}

// Main Config interface
export interface Config {
  sql: SqlConfig;
  api: ApiConfig;
  ldap: LdapConfig;
  notificationApiService:NotificationApiConfig;
}

// Test result interface
export interface TestResult {
  success: boolean;
  message?: string;
  error?: string;
}

// ElectronAPI interface - preload.ts'deki ile tam uyumlu
export interface ElectronAPI {


    // External links
  openExternal: (url: string) => Promise<void>;
  //#region  Setup Ayarları db and trigger
   setupDb: () => Promise<{ success: boolean; error?: string }>;
  //#region  Setup Ayarları db and trigger

  //Listener
startSQLListener: (wtUserID: number) => Promise<{success: boolean, message?: string, error?: string}>;
  stopSQLListener: () => Promise<{success: boolean, message?: string, error?: string}>;
  
  // SQL Notifications
  onSqlNotification: (callback: (event: any, data: any) => void) => void;
    removeAllSqlNotifications: () => void;
  removeSqlNotification: (callback: (event: any, data: any) => void) => void;
  //Listener


  //Oturum işlemleri
  saveSession: (userData: UserData) => Promise<{ success: boolean; error?: string }>;
getSession: () => Promise<{ success: boolean; data?: UserData; error?: string }>;
clearSession: () => Promise<{ success: boolean; error?: string }>;
  //Oturum işlemleri
  
  // WorkItem operations
getWTUserByName: (name: string) => Promise<{ success: boolean; data?: WTUser; error?: string }>;
// WorkItem operations

  getWorkItems: (wtUserID: number, filter?: string) => Promise<{ success: boolean; data?: WorkItem[]; error?: string }>;
updateWorkItems: (taskId: number, action: 'read' | 'unread' | 'archive' | 'unarchive') => Promise<{ success: boolean; data?: boolean; error?: string }>;
  //  getWorkItems: () => Promise<{ success: boolean; data?: WorkItem[]; error?: string }>;
  //  updateWorkItems: () => Promise<{ success: boolean; data?: WorkItem[]; error?: string }>;
  // Config operations
  saveConfig: (config: Config) => Promise<TestResult>;
  loadConfig: () => Promise<{ success: boolean; config?: Config; error?: string }>;
  
  // Connection tests
  testSqlConnection: (config: {
    host: string;
    port: number;
    database: string;
    schema: string;
    username: string;
    password: string;
    dbType: string;
  }) => Promise<TestResult>;
  
  testApiConnection: (config: {
    url: string;
    authType: string;
    username?: string;
    password?: string;
    token?: string;
  }) => Promise<TestResult>;

    testNotificationApiConnection: (config: {
    url: string;
  }) => Promise<TestResult>;
  
  testLdapConnection: (config: {
    server: string;
    port: number;
    baseDN: string;
    userDN: string;
    adminDN: string;
    adminPassword: string;
  }) => Promise<TestResult>;
  
  // Authentication
  ldapLogin: (credentials: LoginCredentials, ldapConfig: LdapConfig) => Promise<{
    success: boolean;
    user?: UserData;
    error?: string;
  }>;
  
  // Notification
  showCustomNotification: (notificationData: {
    title: string;
    message: string;
    actionUrl?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  showNotification: (title: string, body: string, icon?: string) => Promise<TestResult>;
  showWindowsNotification: (title: string, body: string, icon?: string) => Promise<{ success: boolean; message?: string; error?: string }>
  
  // IPC methods
  
  on: (...args: Parameters<typeof import('electron').ipcRenderer.on>) => void;
  off: (...args: Parameters<typeof import('electron').ipcRenderer.off>) => void;
  send: (...args: Parameters<typeof import('electron').ipcRenderer.send>) => void;
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
}

// Global window interface
declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}