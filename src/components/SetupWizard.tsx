//02.09.2025
// src/components/SetupWizard.tsx
import React, { useState } from "react";
import SQLConfigStep from "./steps/SQLConfigStep";
import NotificationAPIConfigStep from "./steps/NotificationAPIConfigStep";
import APIConfigStep from "./steps/APIConfigStep";
import LDAPConfigStep from "./steps/LDAPConfigStep";
import CompletionStep from "./steps/CompletionStep";
import Notification from "./Notification";
import { useNotification } from "../hooks/useNotification";
import { Config } from "../types/global";

interface SetupWizardProps {
  onComplete: () => void;
  onCancel: () => void;
  onBack?: (() => void) | null;
  showBackButton?: boolean;
}

const SetupWizard: React.FC<SetupWizardProps> = ({ onComplete, onCancel }) => {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isCompleting, setIsCompleting] = useState<boolean>(false);
  const {
    notifications,
    removeNotification,
    showSuccess,
    showError,
    showWarning,
  } = useNotification();

  const [config, setConfig] = useState<Config>({
    sql: {
      host: "",
      port: "1433",
      database: "",
      schema: "dbo",
      username: "",
      password: "",
      authType: "sql",
      type: "server",
    },
    api: {
      url: "",
      authType: "none",
      username: "",
      password: "",
      token: "",
    },
    ldap: {
      server: "",
      port: "389",
      baseDN: "",
      userDN: "",
      adminDN: "",
      adminPassword: "",
    },
    notificationApiService: {
      baseUrl: "",
    },
  });

  const steps = [
    { title: "Veritabanı" },
    { title: "Bildirim API" },
    { title: "API" },
    { title: "LDAP" },
    { title: "Tamamla" },
  ];

  const updateConfig = (
    section: keyof Config,
    field: string,
    value: string | number | boolean
  ) => {
    setConfig((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const completeSetup = async () => {
    setIsCompleting(true);

    try {
      // 1. Save to Electron first
      showSuccess("API Kaydı", "Ayarlar API'ye kaydediliyor...");

      const apiConfig = {
        sql: config.sql,
        api: config.api,
        ldap: config.ldap,
      };

      // Get server URL and ensure proper formatting
      let serverUrl = config.notificationApiService.baseUrl;

      if (!serverUrl) {
        throw new Error("API server adresi boş");
      }

      // Remove trailing slash if exists
      serverUrl = serverUrl.replace(/\/+$/, "");

      // Ensure proper protocol
      if (
        !serverUrl.startsWith("http://") &&
        !serverUrl.startsWith("https://")
      ) {
        serverUrl = `https://${serverUrl}`;
      }

      const apiUrl = `${serverUrl}/api/Connection/save-config`;

      console.log("API URL:", apiUrl);
      console.log("Request payload:", JSON.stringify(apiConfig, null, 2));

      // Enhanced fetch configuration for IIS compatibility
      const apiResponse = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Accept: "application/json",
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
          "User-Agent": "DesignTech-PTC-NotificationApp/1.0.0",
        },
        body: JSON.stringify(apiConfig),
        mode: "cors",
        cache: "no-cache",
        credentials: "omit",
        signal: AbortSignal.timeout(30000),
      });

      console.log("Response status:", apiResponse.status);
      console.log(
        "Response headers:",
        Object.fromEntries(apiResponse.headers.entries())
      );

      const responseText = await apiResponse.text();
      console.log("Response body:", responseText);

      if (!apiResponse.ok) {
        let errorMessage = `HTTP ${apiResponse.status}: ${apiResponse.statusText}`;
        try {
          const errorData = JSON.parse(responseText);
          if (errorData.message) {
            errorMessage = errorData.message;
          } else if (errorData.title) {
            errorMessage = errorData.title;
          }
        } catch (parseError) {
          errorMessage += ` - Response: ${responseText.substring(0, 200)}`;
        }
        throw new Error(errorMessage);
      }

      let apiResult;
      try {
        apiResult = JSON.parse(responseText);
      } catch (parseError) {
        console.warn(
          "Could not parse successful response as JSON:",
          responseText
        );
        apiResult = {
          success: true,
          message: "Konfigürasyon başarıyla kaydedildi",
        };
      }

      if (apiResult.success === false) {
        throw new Error(apiResult.message || "API kayıt başarısız");
      }

      showSuccess("API Başarılı", "Ayarlar API'ye kaydedildi");

      // 2. Save notification API address to Electron
      if (window.electronAPI && window.electronAPI.saveConfig) {
        showSuccess("Dosya Kaydı", "API adresi dosyaya kaydediliyor...");

        const electronConfig = {
          notificationApiService: config.notificationApiService,
        };

        const electronResult = await window.electronAPI.saveConfig(
          electronConfig as Config
        );

        if (!electronResult.success) {
          console.warn("Electron kayıt hatası:", electronResult.error);
        } else {
          showSuccess("Dosya Başarılı", "API adresi dosyaya kaydedildi");
        }
      }

      showSuccess("Tamamlandı!", "Kurulum başarılı");
      setTimeout(() => onComplete(), 2000);
    } catch (error) {
      console.error("Setup hatası:", error);

      let errorMessage = "Bilinmeyen hata oluştu";
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === "string") {
        errorMessage = error;
      }

      showError("Hata", errorMessage);
    } finally {
      setIsCompleting(false);
    }
  };

  // Render step content
  const renderStepContent = () => {
    const commonProps = {
      showSuccess,
      showError,
      showWarning,
    };

    switch (currentStep) {
      case 0:
        return (
          <SQLConfigStep
            config={config.sql}
            updateConfig={(field: string, value: string | number | boolean) =>
              updateConfig("sql", field, value)
            }
            {...commonProps}
          />
        );
      case 1:
        return (
          <NotificationAPIConfigStep
            config={config.notificationApiService}
            updateConfig={(field: string, value: string | number | boolean) =>
              updateConfig("notificationApiService", field, value)
            }
            {...commonProps}
          />
        );
      case 2:
        return (
          <APIConfigStep
            config={config.api}
            updateConfig={(field: string, value: string | number | boolean) =>
              updateConfig("api", field, value)
            }
            {...commonProps}
          />
        );
      case 3:
        return (
          <LDAPConfigStep
            config={config.ldap}
            updateConfig={(field: string, value: string | number | boolean) =>
              updateConfig("ldap", field, value)
            }
            {...commonProps}
          />
        );
      case 4:
        return <CompletionStep config={config} {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <>
      {notifications.map((notification) => (
        <Notification
          key={notification.id}
          type={notification.type}
          title={notification.title}
          message={notification.message}
          onClose={() => removeNotification(notification.id)}
        />
      ))}

      <div className="min-h-screen bg-gray-900 flex flex-col py-3 px-2">
        <div className="w-full max-w-sm mx-auto flex-1">
          {/* Header */}
          <div className="text-center mb-4">
            <h1 className="text-lg font-bold text-white mb-1">
              Kurulum Sihirbazı
            </h1>
            <p className="text-xs text-gray-400">
              PTC Bildirim Sistemini Yapılandırın
            </p>
          </div>

          {/* Progress Bar - Compact */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              {steps.map((step, index) => (
                <div key={index} className="flex flex-col items-center">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                      index <= currentStep
                        ? "bg-blue-600 text-white"
                        : "bg-gray-700 text-gray-400"
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span
                    className={`mt-1 text-xs text-center max-w-[60px] leading-tight ${
                      index <= currentStep ? "text-white" : "text-gray-400"
                    }`}
                  >
                    {step.title}
                  </span>
                  {index < steps.length - 1 && (
                    <div
                      className={`absolute top-3 w-8 h-0.5 -ml-4 ${
                        index < currentStep ? "bg-blue-600" : "bg-gray-700"
                      }`}
                      style={{ left: `${20 + index * 20}%` }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Step Content */}
          <div className="bg-gray-800 rounded-lg p-3 mb-4 flex-1 overflow-auto">
            {renderStepContent()}
          </div>

          {/* Navigation - Compact */}
          <div className="flex justify-between items-center gap-2">
            <div>
              {currentStep > 0 && (
                <button
                  onClick={prevStep}
                  disabled={isCompleting}
                  className="bg-gray-600 hover:bg-gray-700 text-white text-sm font-medium py-2 px-3 rounded focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50"
                >
                  Geri
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={onCancel}
                disabled={isCompleting}
                className="bg-gray-600 hover:bg-gray-700 text-white text-sm font-medium py-2 px-3 rounded focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50"
              >
                İptal
              </button>

              {currentStep < steps.length - 1 ? (
                <button
                  onClick={nextStep}
                  disabled={isCompleting}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-3 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  İleri
                </button>
              ) : (
                <button
                  onClick={completeSetup}
                  disabled={isCompleting}
                  className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 px-3 rounded focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isCompleting ? "Kaydediliyor..." : "Kurulumu Tamamla"}
                </button>
              )}
            </div>
          </div>

          {/* Debug Info */}
          <div className="mt-3 text-center text-xs text-gray-400">
            {window.electronAPI
              ? "✅ ElectronAPI yüklendi - Konfigürasyon kaydedilecek"
              : "⚠️ ElectronAPI yüklenmedi - Konfigürasyon kaydedilemez"}
          </div>
        </div>
      </div>
    </>
  );
};

export default SetupWizard;

// // src/components/SetupWizard.tsx
// import React, { useState } from "react";
// import SQLConfigStep from "./steps/SQLConfigStep";
// import NotificationAPIConfigStep from "./steps/NotificationAPIConfigStep";
// import APIConfigStep from "./steps/APIConfigStep";
// import LDAPConfigStep from "./steps/LDAPConfigStep";
// import CompletionStep from "./steps/CompletionStep";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { Config } from "../types/global";

// interface SetupWizardProps {
//   onComplete: () => void;
//   onCancel: () => void;
//   onBack?: (() => void) | null;
//   showBackButton?: boolean;
// }

// const SetupWizard: React.FC<SetupWizardProps> = ({ onComplete, onCancel }) => {
//   const [currentStep, setCurrentStep] = useState<number>(0);
//   const [isCompleting, setIsCompleting] = useState<boolean>(false);
//   const {
//     notifications,
//     removeNotification,
//     showSuccess,
//     showError,
//     showWarning,
//   } = useNotification();

//   const [config, setConfig] = useState<Config>({
//     sql: {
//       host: "",
//       port: "1433",
//       database: "",
//       schema: "dbo",
//       username: "",
//       password: "",
//       authType: "sql",
//       type: "server",
//     },
//     api: {
//       url: "",
//       authType: "none",
//       username: "",
//       password: "",
//       token: "",
//     },
//     ldap: {
//       server: "",
//       port: "389",
//       baseDN: "",
//       userDN: "",
//       adminDN: "",
//       adminPassword: "",
//     },
//     notificationApiService: {
//       baseUrl: "",
//     },
//   });

//   const steps = [
//     { title: "Database" },
//     { title: "Notification API" },
//     { title: "API" },
//     { title: "LDAP" },
//     { title: "Complete" },
//   ];

//   const updateConfig = (
//     section: keyof Config,
//     field: string,
//     value: string | number | boolean
//   ) => {
//     setConfig((prev) => ({
//       ...prev,
//       [section]: {
//         ...prev[section],
//         [field]: value,
//       },
//     }));
//   };

//   const nextStep = () => {
//     if (currentStep < steps.length - 1) {
//       setCurrentStep(currentStep + 1);
//     }
//   };

//   const prevStep = () => {
//     if (currentStep > 0) {
//       setCurrentStep(currentStep - 1);
//     }
//   };

//   //Test amaçlı tamamla fonksiyonu, sadece localStorage'a kaydediyor
//   const completeSetup = async () => {
//     setIsCompleting(true);

//     try {
//       // 1. Save to Electron first
//       showSuccess("API Kaydı", "Ayarlar API'ye kaydediliyor...");

//       const apiConfig = {
//         sql: config.sql,
//         api: config.api,
//         ldap: config.ldap,
//       };

//       // Get server URL and ensure proper formatting
//       let serverUrl = config.notificationApiService.baseUrl;

//       if (!serverUrl) {
//         throw new Error("API server adresi boş");
//       }

//       // Remove trailing slash if exists
//       serverUrl = serverUrl.replace(/\/+$/, "");

//       // Ensure proper protocol
//       if (
//         !serverUrl.startsWith("http://") &&
//         !serverUrl.startsWith("https://")
//       ) {
//         serverUrl = `https://${serverUrl}`;
//       }

//       const apiUrl = `${serverUrl}/api/Connection/save-config`;

//       console.log("API URL:", apiUrl);
//       console.log("Request payload:", JSON.stringify(apiConfig, null, 2));

//       // Enhanced fetch configuration for IIS compatibility
//       const apiResponse = await fetch(apiUrl, {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json; charset=utf-8",
//           Accept: "application/json",
//           "Cache-Control": "no-cache",
//           Pragma: "no-cache",
//           // Add user agent for better IIS compatibility
//           "User-Agent": "DesignTech-PTC-NotificationApp/1.0.0",
//         },
//         body: JSON.stringify(apiConfig),
//         mode: "cors",
//         cache: "no-cache",
//         credentials: "omit",
//         // Add timeout
//         signal: AbortSignal.timeout(30000), // 30 second timeout
//       });

//       console.log("Response status:", apiResponse.status);
//       console.log(
//         "Response headers:",
//         Object.fromEntries(apiResponse.headers.entries())
//       );

//       // Get response text first for debugging
//       const responseText = await apiResponse.text();
//       console.log("Response body:", responseText);

//       if (!apiResponse.ok) {
//         // Try to parse JSON error message
//         let errorMessage = `HTTP ${apiResponse.status}: ${apiResponse.statusText}`;
//         try {
//           const errorData = JSON.parse(responseText);
//           if (errorData.message) {
//             errorMessage = errorData.message;
//           } else if (errorData.title) {
//             errorMessage = errorData.title;
//           }
//         } catch (parseError) {
//           // If response is not JSON, include raw response for debugging
//           errorMessage += ` - Response: ${responseText.substring(0, 200)}`;
//         }
//         throw new Error(errorMessage);
//       }

//       // Parse successful response
//       let apiResult;
//       try {
//         apiResult = JSON.parse(responseText);
//       } catch (parseError) {
//         console.warn(
//           "Could not parse successful response as JSON:",
//           responseText
//         );
//         // Assume success if status is ok but response is not JSON
//         apiResult = {
//           success: true,
//           message: "Configuration saved successfully",
//         };
//       }

//       if (apiResult.success === false) {
//         throw new Error(apiResult.message || "API kayıt başarısız");
//       }

//       showSuccess("API Başarılı", "Ayarlar API'ye kaydedildi");

//       // 2. Save notification API address to Electron
//       if (window.electronAPI && window.electronAPI.saveConfig) {
//         showSuccess("Dosya Kaydı", "API adresi dosyaya kaydediliyor...");

//         const electronConfig = {
//           notificationApiService: config.notificationApiService,
//         };

//         const electronResult = await window.electronAPI.saveConfig(
//           electronConfig as Config
//         );

//         if (!electronResult.success) {
//           console.warn("Electron kayıt hatası:", electronResult.error);
//           // This error is not critical, API save was successful
//         } else {
//           showSuccess("Dosya Başarılı", "API adresi dosyaya kaydedildi");
//         }
//       }

//       showSuccess("Tamamlandı!", "Kurulum başarılı");
//       setTimeout(() => onComplete(), 2000);
//     } catch (error) {
//       console.error("Setup hatası:", error);

//       // Enhanced error handling
//       let errorMessage = "Bilinmeyen hata oluştu";
//       if (error instanceof Error) {
//         errorMessage = error.message;
//       } else if (typeof error === "string") {
//         errorMessage = error;
//       }

//       showError("Hata", errorMessage);
//     } finally {
//       setIsCompleting(false);
//     }
//   };
//   // const completeSetup = async () => {
//   //   setIsCompleting(true);

//   //   try {
//   //     // 1. ÖNCELİKLE: API'ye config kaydet
//   //     showSuccess("API Kaydı", "Ayarlar API'ye kaydediliyor...");

//   //     const apiConfig = {
//   //       sql: config.sql,
//   //       api: config.api,
//   //       ldap: config.ldap,
//   //     };

//   //     // Form'dan alınan server adresini direkt kullan
//   //     const serverUrl = config.notificationApiService.baseUrl;

//   //     if (!serverUrl) {
//   //       throw new Error("API server adresi boş");
//   //     }

//   //     const apiResponse = await fetch(
//   //       `${serverUrl}/api/Connection/save-config`,
//   //       {
//   //         method: "POST",
//   //         headers: {
//   //           "Content-Type": "application/json; charset=utf-8",
//   //         },
//   //         body: JSON.stringify(apiConfig),
//   //       }
//   //     );
//   //     //Eski
//   //     // const apiResponse = await fetch(
//   //     //   `${serverUrl}/api/Connection/save-config`,
//   //     //   {
//   //     //     method: "POST",
//   //     //     headers: { "Content-Type": "application/json" },
//   //     //     body: JSON.stringify(apiConfig),
//   //     //   }
//   //     // );

//   //     if (!apiResponse.ok) {
//   //       throw new Error(`API Hatası: HTTP ${apiResponse.status}`);
//   //     }

//   //     const apiResult = await apiResponse.json();
//   //     if (!apiResult.success) {
//   //       throw new Error(apiResult.message || "API kayıt başarısız");
//   //     }

//   //     showSuccess("API Başarılı", "Ayarlar API'ye kaydedildi");

//   //     // 2. SONRA: Electron'a notification API adresini kaydet
//   //     if (window.electronAPI && window.electronAPI.saveConfig) {
//   //       showSuccess("Dosya Kaydı", "API adresi dosyaya kaydediliyor...");

//   //       const electronConfig = {
//   //         notificationApiService: config.notificationApiService,
//   //       };

//   //       const electronResult = await window.electronAPI.saveConfig(
//   //         electronConfig as Config
//   //       );

//   //       if (!electronResult.success) {
//   //         console.warn("Electron kayıt hatası:", electronResult.error);
//   //         // Bu hata kritik değil, API kayıt başarılı oldu
//   //       } else {
//   //         showSuccess("Dosya Başarılı", "API adresi dosyaya kaydedildi");
//   //       }
//   //     }

//   //     showSuccess("Tamamlandı!", "Kurulum başarılı");
//   //     setTimeout(() => onComplete(), 2000);
//   //   } catch (error) {
//   //     console.error("Setup hatası:", error);
//   //     showError("Hata", error.message);
//   //   } finally {
//   //     setIsCompleting(false);
//   //   }
//   // };
//   //Orjinal tamamla fonksiyonu, API'ye config gönderme kısmı kapatıldı
//   // const completeSetup = async () => {
//   //   setIsCompleting(true);

//   //   try {
//   //     // 1. ÖNCELİKLE: Notification API Service bilgilerini Electron'a kaydet
//   //     // Çünkü bu bizim API server adresimiz ve diğer işlemler için gerekli
//   //     const electronConfig = {
//   //       notificationApiService: config.notificationApiService,
//   //     } as Partial<Config>;

//   //     if (window.electronAPI && window.electronAPI.saveConfig) {
//   //       showSuccess(
//   //         "Kayıt İşlemi",
//   //         "API server adresi dosyaya kaydediliyor..."
//   //       );

//   //       // DOSYA YAZMA İŞLEMİNİN TAMAMLANMASINI BEKLİYORUZ
//   //       const electronResult = await window.electronAPI.saveConfig(
//   //         electronConfig as Config
//   //       );

//   //       if (!electronResult.success) {
//   //         throw new Error(
//   //           electronResult.error ||
//   //             "Notification API server adresi kaydedilemedi"
//   //         );
//   //       }

//   //       showSuccess(
//   //         "Sunucu Adresi Kaydedildi",
//   //         "API server adresi başarıyla dosyaya kaydedildi."
//   //       );

//   //       // Kısa bir bekleme süresi ekle (dosya yazma işleminin kesin tamamlanması için)
//   //       await new Promise((resolve) => setTimeout(resolve, 2000));
//   //     } else {
//   //       console.warn(
//   //         "ElectronAPI yok, notification config kaydedilemiyor:",
//   //         electronConfig
//   //       );
//   //       throw new Error("ElectronAPI bulunamadı, kurulum tamamlanamaz");
//   //     }

//   //     // 2. DOSYA KAYDEDILDIKTEN SONRA: API'ye diğer config'leri gönder
//   //     showSuccess(
//   //       "API Bağlantısı",
//   //       "SQL, API ve LDAP ayarları sunucuya gönderiliyor..."
//   //     );

//   //     const apiConfig = {
//   //       sql: config.sql,
//   //       api: config.api,
//   //       ldap: config.ldap,
//   //     };

//   //     // Dosyaya kaydedilen server adresini kullan
//   //     const serverUrl = config.notificationApiService.baseUrl;

//   //     if (!serverUrl) {
//   //       throw new Error("API server adresi bulunamadı");
//   //     }

//   //     const apiResponse = await fetch(
//   //       `${serverUrl}/api/Connection/save-config`,
//   //       {
//   //         method: "POST",
//   //         headers: {
//   //           "Content-Type": "application/json",
//   //         },
//   //         body: JSON.stringify(apiConfig),
//   //       }
//   //     );

//   //     if (!apiResponse.ok) {
//   //       const errorData = await apiResponse.json().catch(() => ({
//   //         success: false,
//   //         message: `HTTP ${apiResponse.status}: ${apiResponse.statusText}`,
//   //       }));
//   //       throw new Error(
//   //         errorData.message || `API Hatası: ${apiResponse.status}`
//   //       );
//   //     }

//   //     const apiResult = await apiResponse.json();

//   //     if (!apiResult.success) {
//   //       throw new Error(
//   //         apiResult.message ||
//   //           "SQL, API ve LDAP konfigürasyonları API'ye kaydedilemedi"
//   //       );
//   //     }

//   //     // API'den başarılı yanıt geldi
//   //     showSuccess(
//   //       "API Kaydı Tamamlandı",
//   //       apiResult.message ||
//   //         "SQL, API ve LDAP ayarları başarıyla sunucuya kaydedildi."
//   //     );

//   //     // Son başarı mesajı
//   //     showSuccess(
//   //       "Setup Complete!",
//   //       "Tüm konfigürasyonlar başarıyla kaydedildi. Giriş ekranına yönlendiriliyorsunuz."
//   //     );

//   //     setTimeout(() => {
//   //       onComplete();
//   //     }, 3000);
//   //   } catch (error: unknown) {
//   //     const err = error as Error;
//   //     console.error("Setup completion error:", err);
//   //     showError(
//   //       "Kayıt Hatası",
//   //       `Konfigürasyon kaydedilemedi: ${err.message || err}`
//   //     );
//   //   } finally {
//   //     setIsCompleting(false);
//   //   }
//   // };
//   // Render step content
//   const renderStepContent = () => {
//     const commonProps = {
//       showSuccess,
//       showError,
//       showWarning,
//     };

//     switch (currentStep) {
//       case 0:
//         return (
//           <SQLConfigStep
//             config={config.sql}
//             updateConfig={(field: string, value: string | number | boolean) =>
//               updateConfig("sql", field, value)
//             }
//             {...commonProps}
//           />
//         );
//       case 1:
//         return (
//           <NotificationAPIConfigStep
//             config={config.notificationApiService}
//             updateConfig={(field: string, value: string | number | boolean) =>
//               updateConfig("notificationApiService", field, value)
//             }
//             {...commonProps}
//           />
//         );
//       case 2:
//         return (
//           <APIConfigStep
//             config={config.api}
//             updateConfig={(field: string, value: string | number | boolean) =>
//               updateConfig("api", field, value)
//             }
//             {...commonProps}
//           />
//         );
//       case 3:
//         return (
//           <LDAPConfigStep
//             config={config.ldap}
//             updateConfig={(field: string, value: string | number | boolean) =>
//               updateConfig("ldap", field, value)
//             }
//             {...commonProps}
//           />
//         );
//       case 4:
//         return <CompletionStep config={config} {...commonProps} />;
//       default:
//         return null;
//     }
//   };

//   return (
//     <>
//       {notifications.map((notification) => (
//         <Notification
//           key={notification.id}
//           type={notification.type}
//           title={notification.title}
//           message={notification.message}
//           onClose={() => removeNotification(notification.id)}
//         />
//       ))}

//       <div className="min-h-screen bg-gray-900 flex items-center justify-center py-12 px-4">
//         <div className="w-full max-w-4xl">
//           {/* Header */}
//           <div className="text-center mb-8">
//             <h1 className="text-3xl font-bold text-white mb-2">Setup Wizard</h1>
//             <p className="text-gray-400">
//               Configure your PTC Notification System
//             </p>
//           </div>

//           {/* Progress Bar */}
//           <div className="mb-8">
//             <div className="flex justify-between items-center mb-2">
//               {steps.map((step, index) => (
//                 <div key={index} className="flex items-center">
//                   <div
//                     className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
//                       index <= currentStep
//                         ? "bg-blue-600 text-white"
//                         : "bg-gray-700 text-gray-400"
//                     }`}
//                   >
//                     {index + 1}
//                   </div>
//                   <span
//                     className={`ml-2 text-sm ${
//                       index <= currentStep ? "text-white" : "text-gray-400"
//                     }`}
//                   >
//                     {step.title}
//                   </span>
//                   {index < steps.length - 1 && (
//                     <div
//                       className={`w-16 h-0.5 mx-4 ${
//                         index < currentStep ? "bg-blue-600" : "bg-gray-700"
//                       }`}
//                     />
//                   )}
//                 </div>
//               ))}
//             </div>
//           </div>

//           {/* Step Content */}
//           <div className="bg-gray-800 rounded-lg p-8 mb-8">
//             {renderStepContent()}
//           </div>

//           {/* Navigation */}
//           <div className="flex justify-between">
//             <div>
//               {currentStep > 0 && (
//                 <button
//                   onClick={prevStep}
//                   disabled={isCompleting}
//                   className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-6 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50"
//                 >
//                   Previous
//                 </button>
//               )}
//             </div>

//             <div className="flex gap-3">
//               <button
//                 onClick={onCancel}
//                 disabled={isCompleting}
//                 className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-6 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50"
//               >
//                 Cancel
//               </button>

//               {currentStep < steps.length - 1 ? (
//                 <button
//                   onClick={nextStep}
//                   disabled={isCompleting}
//                   className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50"
//                 >
//                   Next
//                 </button>
//               ) : (
//                 <button
//                   onClick={completeSetup}
//                   disabled={isCompleting}
//                   className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-6 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
//                 >
//                   {isCompleting ? "Saving Configuration..." : "Complete Setup"}
//                 </button>
//               )}
//             </div>
//           </div>

//           {/* Debug Info */}
//           <div className="mt-6 text-center text-sm text-gray-400">
//             {window.electronAPI
//               ? "✅ ElectronAPI loaded - Configuration will be saved"
//               : "⚠️ ElectronAPI not loaded - Configuration cannot be saved"}
//           </div>
//         </div>
//       </div>
//     </>
//   );
// };

// export default SetupWizard;

//ÇOK ESKI  VERSIYON
// import React, { useState } from 'react';
// import SQLConfigStep from './steps/SQLConfigStep';
// import APIConfigStep from './steps/APIConfigStep';
// import LDAPConfigStep from './steps/LDAPConfigStep';
// import CompletionStep from './steps/CompletionStep';
// import Notification from './Notification';
// import { useNotification } from '../hooks/useNotification';

// const SetupWizard = ({ onComplete, onBack, showBackButton }) => {
//   const [currentStep, setCurrentStep] = useState(1);
//   const { notifications, removeNotification, showSuccess, showError, showWarning } = useNotification();

//   const [config, setConfig] = useState({
//     sql: {
//       type: 'server',
//       host: '',
//       port: '1433',
//       database: '',
//       username: '',
//       password: '',
//       schema: 'dbo'
//     },
//     api: {
//       url: '',
//       username: '',
//       password: '',
//       token: '',
//       authType: 'none'
//     },
//     ldap: {
//       server: '',
//       port: '389',
//       baseDN: '',
//       userDN: '',
//       adminDN: '',
//       adminPassword: ''
//     }
//   });

//   const steps = [
//     { id: 1, title: 'Database', description: 'SQL Server connection' },
//     { id: 2, title: 'API', description: 'API endpoint' },
//     { id: 3, title: 'LDAP', description: 'User authentication' },
//     { id: 4, title: 'Complete', description: 'Finish setup' }
//   ];

//   const handleNext = () => {
//     if (currentStep < 4) {
//       setCurrentStep(currentStep + 1);
//     }
//   };

//   const handlePrev = () => {
//     if (currentStep > 1) {
//       setCurrentStep(currentStep - 1);
//     }
//   };

//   // Mock backend save function
// const mockSave = () => new Promise((resolve) => setTimeout(() => resolve(true), 500));

//   const handleSaveConfig = async () => {
//     try {
//       await mockSave('sql');
//       await mockSave('api');
//       await mockSave('ldap');

//       localStorage.setItem('ptc_config', JSON.stringify(config));

//       showSuccess('Setup Complete!', 'Settings saved successfully');

//       setTimeout(() => {
//         onComplete();
//       }, 1500);
//     } catch (error) {
//       showError('Save Error', `Failed to save settings: ${error}`);
//     }
//   };

//   const updateConfig = (section, field, value) => {
//     setConfig(prev => ({
//       ...prev,
//       [section]: {
//         ...prev[section],
//         [field]: value
//       }
//     }));
//   };

//   return (
//     <>
//       {notifications.map(notification => (
//         <Notification
//           key={notification.id}
//           type={notification.type}
//           title={notification.title}
//           message={notification.message}
//           onClose={() => removeNotification(notification.id)}
//         />
//       ))}

//       <div className="min-h-screen bg-gray-900 flex items-center justify-center py-12 px-4">
//         <div className="w-full max-w-4xl">
//           {/* Header */}
//           <div className="text-center mb-8 relative">
//             {showBackButton && (
//               <button
//                 onClick={onBack}
//                 className="absolute top-6 left-6 flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-gray-300 transition-colors"
//               >
//                 ← Back to Login
//               </button>
//             )}

//             <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
//                 <path d="M12 2L2 7v10c0 5.55 3.84 9.74 9 11 5.16-1.26 9-5.45 9-11V7l-10-5z" />
//               </svg>
//             </div>
//             <h1 className="text-3xl font-bold text-white mb-2">Setup Configuration</h1>
//             <p className="text-gray-400">Configure your application settings</p>
//           </div>

//           {/* Step Indicator */}
//           <div className="flex items-center justify-between mb-8 max-w-2xl mx-auto">
//             {steps.map((step, index) => (
//               <div key={step.id} className="flex items-center">
//                 <div
//                   className={`flex flex-col items-center ${
//                     currentStep >= step.id ? 'text-white' : 'text-gray-500'
//                   }`}
//                 >
//                   <div
//                     className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium border-2 ${
//                       currentStep >= step.id
//                         ? 'bg-blue-600 border-blue-600 text-white'
//                         : 'border-gray-600 text-gray-500'
//                     }`}
//                   >
//                     {currentStep > step.id ? '✓' : step.id}
//                   </div>
//                   <div className="mt-2 text-center">
//                     <div className="text-xs font-medium">{step.title}</div>
//                     <div className="text-xs opacity-75">{step.description}</div>
//                   </div>
//                 </div>
//                 {index < steps.length - 1 && (
//                   <div
//                     className={`flex-1 h-0.5 mx-4 ${
//                       currentStep > step.id ? 'bg-blue-600' : 'bg-gray-600'
//                     }`}
//                   />
//                 )}
//               </div>
//             ))}
//           </div>

//           {/* Content */}
//           <div className="bg-gray-800 rounded-lg p-8 mb-8">
//             {currentStep === 1 && (
//               <SQLConfigStep
//                 config={config.sql}
//                 updateConfig={(field, value) => updateConfig('sql', field, value)}
//                 showSuccess={showSuccess}
//                 showError={showError}
//                 showWarning={showWarning}
//               />
//             )}

//             {currentStep === 2 && (
//               <APIConfigStep
//                 config={config.api}
//                 updateConfig={(field, value) => updateConfig('api', field, value)}
//                 showSuccess={showSuccess}
//                 showError={showError}
//                 showWarning={showWarning}
//               />
//             )}

//             {currentStep === 3 && (
//               <LDAPConfigStep
//                 config={config.ldap}
//                 updateConfig={(field, value) => updateConfig('ldap', field, value)}
//                 showSuccess={showSuccess}
//                 showError={showError}
//                 showWarning={showWarning}
//               />
//             )}

//             {currentStep === 4 && <CompletionStep config={config} onSave={handleSaveConfig} />}
//           </div>

//           {/* Navigation */}
//           <div className="flex justify-between items-center">
//             <button
//               onClick={handlePrev}
//               disabled={currentStep === 1}
//               className="px-6 py-2 bg-gray-700 text-white rounded-md font-medium hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               Previous
//             </button>

//             <div className="text-gray-400 text-sm">
//               Step {currentStep} of {steps.length}
//             </div>

//             {currentStep < 4 ? (
//               <button
//                 onClick={handleNext}
//                 className="px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700"
//               >
//                 Next
//               </button>
//             ) : (
//               <button
//                 onClick={handleSaveConfig}
//                 className="px-6 py-2 bg-green-600 text-white rounded-md font-medium hover:bg-green-700"
//               >
//                 Complete Setup
//               </button>
//             )}
//           </div>
//         </div>
//       </div>
//     </>
//   );
// };

// export default SetupWizard;
