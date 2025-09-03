

class ApiConfig {
  private static baseUrl: string = ''; // Boş başlat
private static isConfigLoaded: boolean = false;
  // ApiConfig.ts'ye bu metodları ekle:
static async ensureConfigLoaded(): Promise<void> {
  if (!this.isConfigLoaded) {
    await this.loadFromConfig();
  }
}



  static async loadFromConfig(): Promise<void> {
    try {
      if (window.electronAPI?.loadConfig) {
        const result = await window.electronAPI.loadConfig();
        if (result.success && result.config) {
          const config = result.config as any;
          if (config.notificationApiService?.baseUrl) {
            // JSON'dan oku ve set et
            this.baseUrl = config.notificationApiService.baseUrl;
            localStorage.setItem('apiBaseUrl', this.baseUrl);
          }
        }
      }
    } catch (error) {
      console.warn('Config yüklenemedi');
      // Fallback olarak localStorage'dan oku
      this.baseUrl = localStorage.getItem('apiBaseUrl') || '';
    }
  }

  static getBaseUrl(): string {
    return this.baseUrl; // Fallback yok
  }
  static getHubUrl(path:string): string {
    const baseHubUrl = this.baseUrl; 
    return `${baseHubUrl}/${path}`;
  }

  static getApiUrl(endpoint: string): string {
    return `${this.baseUrl}/${endpoint}`;
  }
  
}


export default ApiConfig;