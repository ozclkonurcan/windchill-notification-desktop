// src/components/SplashScreen.tsx - Sıralama problemi çözülmüş versiyon
import React, { useState, useEffect, useCallback } from "react";
import ApiConfig from "../config/apiConfig";

interface SplashScreenProps {
  onComplete: () => void;
  onSetupRequired: () => void;
}

interface ConnectionStatus {
  step: string;
  status: "pending" | "success" | "error" | "retrying" | "installing";
  message: string;
  progress: number;
  retryCount?: number;
  isCritical?: boolean;
}

interface SetupStepResult {
  stepName: string;
  success: boolean;
  message: string;
  timestamp: string;
}

const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  onSetupRequired,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [connectionStatuses, setConnectionStatuses] = useState<
    ConnectionStatus[]
  >([
    {
      step: "Config",
      status: "pending",
      message: "Konfigürasyon yükleniyor...",
      progress: 0,
      retryCount: 0,
      isCritical: true,
    },
    {
      step: "API",
      status: "pending",
      message: "API bağlantısı test ediliyor...",
      progress: 16,
      retryCount: 0,
      isCritical: true,
    },
    {
      step: "SQL",
      status: "pending",
      message: "Veritabanı bağlantısı test ediliyor...",
      progress: 33,
      retryCount: 0,
      isCritical: true,
    },
    {
      step: "LDAP",
      status: "pending",
      message: "LDAP bağlantısı test ediliyor...",
      progress: 50,
      retryCount: 0,
      isCritical: false,
    },
    {
      step: "Setup",
      status: "pending",
      message: "Sistem kurulumu kontrol ediliyor...",
      progress: 75,
      retryCount: 0,
      isCritical: true,
    },
    {
      step: "Complete",
      status: "pending",
      message: "Sistem hazır!",
      progress: 100,
      retryCount: 0,
      isCritical: false,
    },
  ]);

  const [overallProgress, setOverallProgress] = useState(0);
  const [currentMessage, setCurrentMessage] = useState(
    "Sistem başlatılıyor..."
  );
  const [hasError, setHasError] = useState(false);
  const [setupInProgress, setSetupInProgress] = useState(false);
  const [setupSteps, setSetupSteps] = useState<SetupStepResult[]>([]);

  // Helper functions
  const delay = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  const updateStatus = useCallback(
    (
      stepIndex: number,
      status: "success" | "error" | "retrying" | "installing",
      message: string
    ) => {
      setConnectionStatuses((prev) => {
        const updated = [...prev];
        const currentRetryCount = updated[stepIndex].retryCount || 0;
        updated[stepIndex] = {
          ...updated[stepIndex],
          status,
          message,
          retryCount:
            status === "retrying" ? currentRetryCount + 1 : currentRetryCount,
        };

        // Progress'i güncelle
        setOverallProgress(updated[stepIndex].progress);

        // Critical error kontrolü
        if (status === "error" && updated[stepIndex].isCritical) {
          setHasError(true);
        }

        return updated;
      });

      setCurrentMessage(message);
    },
    []
  );

  const testConnection = async (
    testName: string,
    testFn: () => Promise<{ success: boolean; message: string }>,
    maxRetries: number = 2,
    retryDelay: number = 1000
  ): Promise<{ success: boolean; message: string }> => {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await testFn();
        if (result.success) {
          return result;
        }

        if (attempt === maxRetries) {
          return result;
        }

        await delay(retryDelay);
      } catch (error) {
        console.error(`${testName} attempt ${attempt + 1} failed:`, error);

        if (attempt === maxRetries) {
          return {
            success: false,
            message: error instanceof Error ? error.message : "Network hatası",
          };
        }

        await delay(retryDelay);
      }
    }

    return { success: false, message: "Tüm denemeler başarısız" };
  };

  // Config dosyası varlığını kontrol eder
  const checkConfigExists = async (): Promise<{
    exists: boolean;
    hasValidData: boolean;
  }> => {
    try {
      updateStatus(1, "retrying", "🔄 Config dosyası kontrol ediliyor...");

      const response = await fetch(
        ApiConfig.getApiUrl("api/Connection/get-config"),
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(8000),
        }
      );

      if (response.ok) {
        const result = await response.json();
        if (result.success && result.config) {
          // Config'in temel alanlarının dolu olup olmadığını kontrol et
          const hasValidSql =
            result.config.sql &&
            result.config.sql.host &&
            result.config.sql.database &&
            result.config.sql.username;

          const hasValidApi = result.config.api && result.config.api.url;

          const hasValidLdap =
            result.config.ldap &&
            result.config.ldap.server &&
            result.config.ldap.baseDN;

          if (hasValidSql && hasValidApi && hasValidLdap) {
            return { exists: true, hasValidData: true };
          } else {
            return { exists: true, hasValidData: false };
          }
        } else {
          return { exists: false, hasValidData: false };
        }
      } else {
        return { exists: false, hasValidData: false };
      }
    } catch (error) {
      console.error("Config check failed:", error);
      return { exists: false, hasValidData: false };
    }
  };

  // Kurulum durumunu kontrol eder
  const checkSetupStatus = async (): Promise<{
    isConfigured: boolean;
    needsSetup: boolean;
  }> => {
    try {
      updateStatus(4, "retrying", "🔄 Kurulum durumu kontrol ediliyor...");

      const response = await fetch(
        ApiConfig.getApiUrl("api/Setup/check-status"),
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (response.ok) {
        const result = await response.json();

        if (result.success) {
          if (result.isConfigured) {
            updateStatus(4, "success", "✅ Sistem kurulumu tamamlanmış");
            return { isConfigured: true, needsSetup: false };
          } else {
            updateStatus(4, "installing", "⚙️ Sistem kurulumu gerekli");
            return { isConfigured: false, needsSetup: true };
          }
        } else {
          updateStatus(4, "error", `❌ Kurulum kontrolü: ${result.message}`);
          return { isConfigured: false, needsSetup: true };
        }
      } else {
        updateStatus(
          4,
          "error",
          `❌ HTTP ${response.status}: ${response.statusText}`
        );
        return { isConfigured: false, needsSetup: true };
      }
    } catch (error) {
      console.error("Setup status check failed:", error);
      updateStatus(
        4,
        "error",
        `❌ Kurulum kontrolü: ${
          error instanceof Error ? error.message : "Timeout"
        }`
      );
      return { isConfigured: false, needsSetup: true };
    }
  };

  // Otomatik kurulum işlemi
  const performAutomaticSetup = async (): Promise<boolean> => {
    try {
      setSetupInProgress(true);
      updateStatus(4, "installing", "🔧 Sistem kurulumu başlatılıyor...");

      const response = await fetch(ApiConfig.getApiUrl("api/Setup/install"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(300000), // 5 dakika timeout
      });

      if (response.ok) {
        const result = await response.json();
        setSetupSteps(result.steps || []);

        if (result.success) {
          updateStatus(4, "success", "✅ Sistem kurulumu tamamlandı");
          setSetupInProgress(false);
          return true;
        } else {
          const failedSteps =
            result.steps?.filter((step: SetupStepResult) => !step.success) ||
            [];
          const errorMessage =
            failedSteps.length > 0
              ? `Kurulum hataları: ${failedSteps
                  .map((s: SetupStepResult) => s.stepName)
                  .join(", ")}`
              : "Kurulum başarısız";

          updateStatus(4, "error", `❌ ${errorMessage}`);
          setSetupInProgress(false);
          return false;
        }
      } else {
        updateStatus(
          4,
          "error",
          `❌ Kurulum isteği başarısız: HTTP ${response.status}`
        );
        setSetupInProgress(false);
        return false;
      }
    } catch (error) {
      console.error("Automatic setup failed:", error);
      updateStatus(
        4,
        "error",
        `❌ Kurulum hatası: ${
          error instanceof Error ? error.message : "Timeout"
        }`
      );
      setSetupInProgress(false);
      return false;
    }
  };

  const runConnectionTests = async () => {
    try {
      setHasError(false);
      setOverallProgress(0);

      // 1. Config Test
      setCurrentStep(0);
      updateStatus(0, "retrying", "🔄 Konfigürasyon yükleniyor...");

      await delay(500);
      await ApiConfig.ensureConfigLoaded();
      const baseUrl = ApiConfig.getBaseUrl();

      if (baseUrl && baseUrl !== "") {
        updateStatus(0, "success", "✅ Konfigürasyon yüklendi");
        await delay(500);
      } else {
        updateStatus(0, "error", "❌ Konfigürasyon bulunamadı");
        await delay(1500);
        setCurrentMessage("⚙️ Ayar yapılandırması gerekli...");
        await delay(1000);
        onSetupRequired();
        return;
      }

      // 2. Config Dosyası Varlık Kontrolü - API testinden ÖNCE
      setCurrentStep(1);
      setCurrentMessage("Config dosyası kontrol ediliyor...");

      const configCheck = await checkConfigExists();
      await delay(500);

      if (!configCheck.exists || !configCheck.hasValidData) {
        updateStatus(1, "error", "❌ Config dosyası eksik veya boş");
        await delay(1500);
        setCurrentMessage("⚙️ İlk kurulum gerekli...");
        await delay(1000);
        onSetupRequired();
        return;
      }

      // 3. API Connection Test - Config'in varlığından emin olduktan sonra
      setCurrentMessage("API bağlantısı test ediliyor...");

      const apiResult = await testConnection(
        "API",
        async () => {
          updateStatus(1, "retrying", "🔄 API bağlantısı test ediliyor...");

          const response = await fetch(
            ApiConfig.getApiUrl("api/Connection/test-api"),
            {
              method: "GET",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(8000),
            }
          );

          if (response.ok) {
            const result = await response.json();
            if (result.success) {
              return {
                success: true,
                message: `✅ API bağlantısı başarılı (${
                  result.authType || "N/A"
                })`,
              };
            } else {
              return {
                success: false,
                message: `API hatası: ${result.message}`,
              };
            }
          } else {
            return {
              success: false,
              message: `HTTP ${response.status}: ${response.statusText}`,
            };
          }
        },
        2,
        2000
      );

      if (apiResult.success) {
        updateStatus(1, "success", apiResult.message);
      } else {
        updateStatus(1, "error", `❌ ${apiResult.message}`);
        await delay(1500);
        setCurrentMessage(
          "⚙️ API bağlantısı başarısız - yapılandırma gerekli..."
        );
        await delay(1000);
        onSetupRequired();
        return;
      }
      await delay(500);

      // 4. SQL Connection Test
      setCurrentStep(2);
      setCurrentMessage("Veritabanı bağlantısı test ediliyor...");

      const sqlResult = await testConnection(
        "SQL",
        async () => {
          updateStatus(2, "retrying", "🔄 SQL bağlantısı test ediliyor...");

          const response = await fetch(
            ApiConfig.getApiUrl("api/Connection/test-sql"),
            {
              method: "GET",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(10000),
            }
          );

          if (response.ok) {
            const result = await response.json();
            if (result.success) {
              return {
                success: true,
                message: `✅ SQL bağlantısı başarılı (${
                  result.database || "N/A"
                })`,
              };
            } else {
              return {
                success: false,
                message: `SQL hatası: ${result.message}`,
              };
            }
          } else {
            return { success: false, message: `HTTP ${response.status}` };
          }
        },
        1,
        3000
      );

      if (sqlResult.success) {
        updateStatus(2, "success", sqlResult.message);
      } else {
        updateStatus(2, "error", `❌ ${sqlResult.message}`);
        await delay(1500);
        setCurrentMessage(
          "⚙️ SQL bağlantısı başarısız - yapılandırma gerekli..."
        );
        await delay(1000);
        onSetupRequired();
        return;
      }
      await delay(500);

      // 5. LDAP Connection Test
      setCurrentStep(3);
      setCurrentMessage("LDAP bağlantısı test ediliyor...");

      const ldapResult = await testConnection(
        "LDAP",
        async () => {
          updateStatus(3, "retrying", "🔄 LDAP bağlantısı test ediliyor...");

          const response = await fetch(
            ApiConfig.getApiUrl("api/Connection/test-ldap"),
            {
              method: "GET",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(8000),
            }
          );

          if (response.ok) {
            const result = await response.json();
            if (result.success) {
              return {
                success: true,
                message: `✅ LDAP bağlantısı başarılı (${
                  result.server || "N/A"
                })`,
              };
            } else {
              return {
                success: false,
                message: `LDAP hatası: ${result.message}`,
              };
            }
          } else {
            return { success: false, message: `HTTP ${response.status}` };
          }
        },
        1,
        2000
      );

      if (ldapResult.success) {
        updateStatus(3, "success", ldapResult.message);
      } else {
        updateStatus(3, "error", `⚠️ ${ldapResult.message} (İsteğe bağlı)`);
      }
      await delay(500);

      // 6. Setup Status Check & Installation
      setCurrentStep(4);
      setCurrentMessage("Sistem kurulumu kontrol ediliyor...");

      if (apiResult.success && sqlResult.success) {
        const setupStatus = await checkSetupStatus();
        await delay(500);

        if (setupStatus.needsSetup) {
          setCurrentMessage("Otomatik kurulum başlatılıyor...");
          const setupSuccess = await performAutomaticSetup();

          if (!setupSuccess) {
            updateStatus(4, "error", "❌ Kurulum başarısız");
            await delay(1500);
            setCurrentMessage("⚙️ Manuel kurulum gerekli...");
            await delay(1000);
            onSetupRequired();
            return;
          }
          await delay(500);
        }
      } else {
        updateStatus(
          4,
          "error",
          "❌ Kritik bağlantılar başarısız - kurulum atlandı"
        );
        await delay(1500);
        setCurrentMessage(
          "⚙️ Bağlantı sorunları nedeniyle yapılandırma gerekli..."
        );
        await delay(1000);
        onSetupRequired();
        return;
      }

      // 7. Final Decision
      setCurrentStep(5);
      setCurrentMessage("Sistem hazırlanıyor...");

      if (hasError) {
        setOverallProgress(100);
        updateStatus(5, "error", "🔧 Ayar yapılandırması gerekli");
        await delay(1500);
        onSetupRequired();
      } else {
        setOverallProgress(100);
        updateStatus(5, "success", "🎉 Sistem başarıyla hazırlandı");
        setCurrentMessage("Sistem hazır! Giriş yapılıyor...");
        await delay(1500);
        onComplete();
      }
    } catch (error) {
      console.error("Connection test error:", error);
      setCurrentMessage("❌ Beklenmeyen sistem hatası oluştu");
      updateStatus(5, "error", "❌ Sistem hatası - tekrar deneyin");
      await delay(2000);
      onSetupRequired();
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      runConnectionTests();
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  const getGridColumns = () => {
    const totalSteps = connectionStatuses.length;
    if (totalSteps <= 3) return "grid-cols-3";
    if (totalSteps <= 4) return "grid-cols-2";
    return "grid-cols-3";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900">
      <div className="text-center text-white splash-fade-in max-w-lg w-full px-8">
        <div className="w-32 h-32 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-2xl splash-pulse">
          <img
            src="./contentLogoBeyaz.png"
            alt="PTC Windchill Logo"
            className="w-20 h-20 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        </div>

        <h1 className="text-4xl md:text-5xl font-bold mb-4 text-white tracking-tight">
          PTC Windchill
        </h1>
        <h2 className="text-xl md:text-2xl text-blue-400 mb-10 font-medium tracking-wide">
          Notification System
        </h2>

        <div className="space-y-6 mb-10">
          <div className="min-h-[28px] flex items-center justify-center">
            <p className="text-base md:text-lg text-gray-300 transition-all duration-300 font-medium">
              {currentMessage}
            </p>
          </div>

          <div className="w-full max-w-md mx-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-gray-400">
                İlerleme
              </span>
              <span className="text-lg font-bold text-blue-400">
                {Math.round(overallProgress)}%
              </span>
            </div>

            <div className="w-full bg-gray-700 rounded-full h-3 md:h-4 overflow-hidden shadow-inner">
              <div
                className="bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 rounded-full h-full transition-all duration-700 ease-out shadow-lg relative"
                style={{ width: `${overallProgress}%` }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse"></div>
              </div>
            </div>
          </div>

          <div className={`grid ${getGridColumns()} gap-2 max-w-md mx-auto`}>
            {connectionStatuses.map((status, index) => (
              <div
                key={index}
                className={`flex items-center justify-center space-x-2 p-2 md:p-3 rounded-lg transition-all duration-300 text-xs md:text-sm min-h-[40px] ${
                  status.status === "success"
                    ? "bg-green-600/20 border border-green-600/30"
                    : status.status === "error"
                    ? "bg-red-600/20 border border-red-600/30"
                    : status.status === "retrying"
                    ? "bg-yellow-600/20 border border-yellow-600/30"
                    : status.status === "installing"
                    ? "bg-purple-600/20 border border-purple-600/30"
                    : currentStep === index
                    ? "bg-blue-600/20 border border-blue-600/30"
                    : "bg-gray-700/50 border border-gray-600/50"
                }`}
              >
                <div
                  className={`w-2 h-2 md:w-3 md:h-3 rounded-full transition-all duration-300 flex-shrink-0 ${
                    status.status === "success"
                      ? "bg-green-500 animate-pulse"
                      : status.status === "error"
                      ? "bg-red-500"
                      : status.status === "retrying"
                      ? "bg-yellow-500 animate-spin border border-yellow-400"
                      : status.status === "installing"
                      ? "bg-purple-500 animate-bounce"
                      : currentStep === index
                      ? "bg-blue-500 animate-pulse"
                      : "bg-gray-500"
                  }`}
                />
                <span
                  className={`font-medium transition-all duration-300 text-center flex-1 ${
                    status.status === "success"
                      ? "text-green-400"
                      : status.status === "error"
                      ? "text-red-400"
                      : status.status === "retrying"
                      ? "text-yellow-400"
                      : status.status === "installing"
                      ? "text-purple-400"
                      : currentStep === index
                      ? "text-blue-400"
                      : "text-gray-400"
                  }`}
                >
                  {status.step}
                  {status.status === "retrying" &&
                    status.retryCount &&
                    status.retryCount > 0 && (
                      <span className="ml-1 text-xs opacity-75">
                        ({status.retryCount})
                      </span>
                    )}
                </span>
              </div>
            ))}
          </div>

          {setupInProgress && setupSteps.length > 0 && (
            <div className="bg-gray-800/50 backdrop-blur-sm rounded-lg p-4 max-w-md mx-auto">
              <h3 className="text-sm font-medium text-gray-300 mb-3">
                Kurulum Aşamaları:
              </h3>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {setupSteps.map((step, index) => (
                  <div
                    key={index}
                    className="flex items-center space-x-2 text-xs"
                  >
                    <div
                      className={`w-2 h-2 rounded-full ${
                        step.success ? "bg-green-500" : "bg-red-500"
                      }`}
                    />
                    <span
                      className={`${
                        step.success ? "text-green-400" : "text-red-400"
                      } text-xs`}
                    >
                      {step.stepName}: {step.success ? "✓" : "✗"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2 text-gray-400">
          <p className="text-sm">Designtech PLM Solution</p>
          <p className="text-xs opacity-70">
            {setupInProgress
              ? "Sistem kurulumu yapılıyor..."
              : "Bağlantılar kontrol ediliyor..."}
          </p>
        </div>
      </div>

      <div className="absolute bottom-4 md:bottom-8 left-1/2 transform -translate-x-1/2">
        <div className="bg-gray-800/50 backdrop-blur-sm rounded-full px-4 py-2 border border-gray-700/50">
          <p className="text-xs text-gray-400">
            Versiyon 0.1.0 - © 2025 Designtech
          </p>
        </div>
      </div>

      <style>
        {`
          @keyframes splash-fade-in {
            from { 
              opacity: 0; 
              transform: scale(0.9) translateY(20px); 
            }
            to { 
              opacity: 1; 
              transform: scale(1) translateY(0); 
            }
          }

          @keyframes splash-pulse {
            0%, 100% { 
              transform: scale(1);
              box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3), 0 0 0 0 rgba(59, 130, 246, 0.4);
            }
            50% { 
              transform: scale(1.05);
              box-shadow: 0 30px 60px rgba(0, 0, 0, 0.4), 0 0 0 10px rgba(59, 130, 246, 0.2);
            }
          }

          .splash-fade-in {
            animation: splash-fade-in 1s ease-out;
          }

          .splash-pulse {
            animation: splash-pulse 3s ease-in-out infinite;
          }

          @media (max-width: 640px) {
            .splash-fade-in {
              padding: 0.5rem;
            }
          }
        `}
      </style>
    </div>
  );
};

export default SplashScreen;

//Eski versiyonlar:

// // src/components/SplashScreen.tsx - Tüm sorunlar düzeltilmiş gelişmiş versiyon
// import React, { useState, useEffect, useCallback } from "react";
// import ApiConfig from "../config/apiConfig";

// interface SplashScreenProps {
//   onComplete: () => void;
//   onSetupRequired: () => void;
// }

// interface ConnectionStatus {
//   step: string;
//   status: "pending" | "success" | "error" | "retrying" | "installing";
//   message: string;
//   progress: number;
//   retryCount?: number;
//   isCritical?: boolean;
// }

// interface SetupStepResult {
//   stepName: string;
//   success: boolean;
//   message: string;
//   timestamp: string;
// }

// const SplashScreen: React.FC<SplashScreenProps> = ({
//   onComplete,
//   onSetupRequired,
// }) => {
//   const [currentStep, setCurrentStep] = useState(0);
//   const [connectionStatuses, setConnectionStatuses] = useState<
//     ConnectionStatus[]
//   >([
//     {
//       step: "Config",
//       status: "pending",
//       message: "Konfigürasyon yükleniyor...",
//       progress: 0,
//       retryCount: 0,
//       isCritical: true,
//     },
//     {
//       step: "API",
//       status: "pending",
//       message: "API bağlantısı test ediliyor...",
//       progress: 16,
//       retryCount: 0,
//       isCritical: true,
//     },
//     {
//       step: "SQL",
//       status: "pending",
//       message: "Veritabanı bağlantısı test ediliyor...",
//       progress: 33,
//       retryCount: 0,
//       isCritical: true,
//     },
//     {
//       step: "LDAP",
//       status: "pending",
//       message: "LDAP bağlantısı test ediliyor...",
//       progress: 50,
//       retryCount: 0,
//       isCritical: false,
//     },
//     {
//       step: "Setup",
//       status: "pending",
//       message: "Sistem kurulumu kontrol ediliyor...",
//       progress: 75,
//       retryCount: 0,
//       isCritical: true,
//     },
//     {
//       step: "Complete",
//       status: "pending",
//       message: "Sistem hazır!",
//       progress: 100,
//       retryCount: 0,
//       isCritical: false,
//     },
//   ]);

//   const [overallProgress, setOverallProgress] = useState(0);
//   const [currentMessage, setCurrentMessage] = useState(
//     "Sistem başlatılıyor..."
//   );
//   const [hasError, setHasError] = useState(false);
//   const [setupInProgress, setSetupInProgress] = useState(false);
//   const [setupSteps, setSetupSteps] = useState<SetupStepResult[]>([]);

//   // Helper functions
//   const delay = (ms: number) =>
//     new Promise((resolve) => setTimeout(resolve, ms));

//   const updateStatus = useCallback(
//     (
//       stepIndex: number,
//       status: "success" | "error" | "retrying" | "installing",
//       message: string
//     ) => {
//       setConnectionStatuses((prev) => {
//         const updated = [...prev];
//         const currentRetryCount = updated[stepIndex].retryCount || 0;
//         updated[stepIndex] = {
//           ...updated[stepIndex],
//           status,
//           message,
//           retryCount:
//             status === "retrying" ? currentRetryCount + 1 : currentRetryCount,
//         };

//         // Progress'i güncelle
//         setOverallProgress(updated[stepIndex].progress);

//         // Critical error kontrolü
//         if (status === "error" && updated[stepIndex].isCritical) {
//           setHasError(true);
//         }

//         return updated;
//       });

//       setCurrentMessage(message);
//     },
//     []
//   );

//   const testConnection = async (
//     testName: string,
//     testFn: () => Promise<{ success: boolean; message: string }>,
//     maxRetries: number = 2,
//     retryDelay: number = 1000
//   ): Promise<{ success: boolean; message: string }> => {
//     for (let attempt = 0; attempt <= maxRetries; attempt++) {
//       try {
//         const result = await testFn();
//         if (result.success) {
//           return result;
//         }

//         if (attempt === maxRetries) {
//           return result;
//         }

//         // Retry animasyonu için kısa bekleme
//         await delay(retryDelay);
//       } catch (error) {
//         console.error(`${testName} attempt ${attempt + 1} failed:`, error);

//         if (attempt === maxRetries) {
//           return {
//             success: false,
//             message: error instanceof Error ? error.message : "Network hatası",
//           };
//         }

//         await delay(retryDelay);
//       }
//     }

//     return { success: false, message: "Tüm denemeler başarısız" };
//   };

//   // Kurulum durumunu kontrol eder
//   const checkSetupStatus = async (): Promise<{
//     isConfigured: boolean;
//     needsSetup: boolean;
//   }> => {
//     try {
//       updateStatus(4, "retrying", "🔄 Kurulum durumu kontrol ediliyor...");

//       const response = await fetch(
//         ApiConfig.getApiUrl("api/Setup/check-status"),
//         {
//           method: "GET",
//           headers: { "Content-Type": "application/json" },
//           signal: AbortSignal.timeout(15000),
//         }
//       );

//       if (response.ok) {
//         const result = await response.json();

//         if (result.success) {
//           if (result.isConfigured) {
//             updateStatus(4, "success", "✅ Sistem kurulumu tamamlanmış");
//             return { isConfigured: true, needsSetup: false };
//           } else {
//             updateStatus(4, "installing", "⚙️ Sistem kurulumu gerekli");
//             return { isConfigured: false, needsSetup: true };
//           }
//         } else {
//           updateStatus(4, "error", `❌ Kurulum kontrolü: ${result.message}`);
//           return { isConfigured: false, needsSetup: true };
//         }
//       } else {
//         updateStatus(
//           4,
//           "error",
//           `❌ HTTP ${response.status}: ${response.statusText}`
//         );
//         return { isConfigured: false, needsSetup: true };
//       }
//     } catch (error) {
//       console.error("Setup status check failed:", error);
//       updateStatus(
//         4,
//         "error",
//         `❌ Kurulum kontrolü: ${
//           error instanceof Error ? error.message : "Timeout"
//         }`
//       );
//       return { isConfigured: false, needsSetup: true };
//     }
//   };

//   // Otomatik kurulum işlemi
//   const performAutomaticSetup = async (): Promise<boolean> => {
//     try {
//       setSetupInProgress(true);
//       updateStatus(4, "installing", "🔧 Sistem kurulumu başlatılıyor...");

//       const response = await fetch(ApiConfig.getApiUrl("api/Setup/install"), {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         signal: AbortSignal.timeout(300000), // 5 dakika timeout
//       });

//       if (response.ok) {
//         const result = await response.json();
//         setSetupSteps(result.steps || []);

//         if (result.success) {
//           updateStatus(4, "success", "✅ Sistem kurulumu tamamlandı");
//           setSetupInProgress(false);
//           return true;
//         } else {
//           const failedSteps =
//             result.steps?.filter((step: SetupStepResult) => !step.success) ||
//             [];
//           const errorMessage =
//             failedSteps.length > 0
//               ? `Kurulum hataları: ${failedSteps
//                   .map((s: SetupStepResult) => s.stepName)
//                   .join(", ")}`
//               : "Kurulum başarısız";

//           updateStatus(4, "error", `❌ ${errorMessage}`);
//           setSetupInProgress(false);
//           return false;
//         }
//       } else {
//         updateStatus(
//           4,
//           "error",
//           `❌ Kurulum isteği başarısız: HTTP ${response.status}`
//         );
//         setSetupInProgress(false);
//         return false;
//       }
//     } catch (error) {
//       console.error("Automatic setup failed:", error);
//       updateStatus(
//         4,
//         "error",
//         `❌ Kurulum hatası: ${
//           error instanceof Error ? error.message : "Timeout"
//         }`
//       );
//       setSetupInProgress(false);
//       return false;
//     }
//   };

//   const runConnectionTests = async () => {
//     try {
//       setHasError(false);
//       setOverallProgress(0);

//       // 1. Config Test
//       setCurrentStep(0);
//       updateStatus(0, "retrying", "🔄 Konfigürasyon yükleniyor...");

//       await delay(500); // UI için kısa bekleme
//       await ApiConfig.ensureConfigLoaded();
//       const baseUrl = ApiConfig.getBaseUrl();

//       if (baseUrl && baseUrl !== "") {
//         updateStatus(0, "success", "✅ Konfigürasyon yüklendi");
//         await delay(500);
//       } else {
//         updateStatus(0, "error", "❌ Konfigürasyon bulunamadı");
//         await delay(1500);
//         setCurrentMessage("⚙️ Ayar yapılandırması gerekli...");
//         await delay(1000);
//         onSetupRequired();
//         return;
//       }

//       // 2. API Connection Test
//       setCurrentStep(1);
//       setCurrentMessage("API bağlantısı test ediliyor...");

//       const apiResult = await testConnection(
//         "API",
//         async () => {
//           updateStatus(1, "retrying", "🔄 API bağlantısı test ediliyor...");

//           const response = await fetch(
//             ApiConfig.getApiUrl("api/Connection/test-api"),
//             {
//               method: "GET",
//               headers: { "Content-Type": "application/json" },
//               signal: AbortSignal.timeout(8000),
//             }
//           );

//           if (response.ok) {
//             const result = await response.json();
//             if (result.success) {
//               return {
//                 success: true,
//                 message: `✅ API bağlantısı başarılı (${
//                   result.authType || "N/A"
//                 })`,
//               };
//             } else {
//               return {
//                 success: false,
//                 message: `API hatası: ${result.message}`,
//               };
//             }
//           } else {
//             return {
//               success: false,
//               message: `HTTP ${response.status}: ${response.statusText}`,
//             };
//           }
//         },
//         2,
//         2000
//       );

//       if (apiResult.success) {
//         updateStatus(1, "success", apiResult.message);
//       } else {
//         updateStatus(1, "error", `❌ ${apiResult.message}`);
//         await delay(1500);
//         setCurrentMessage(
//           "⚙️ API bağlantısı başarısız - yapılandırma gerekli..."
//         );
//         await delay(1000);
//         onSetupRequired();
//         return;
//       }
//       await delay(500);

//       // 3. SQL Connection Test
//       setCurrentStep(2);
//       setCurrentMessage("Veritabanı bağlantısı test ediliyor...");

//       const sqlResult = await testConnection(
//         "SQL",
//         async () => {
//           updateStatus(2, "retrying", "🔄 SQL bağlantısı test ediliyor...");

//           const response = await fetch(
//             ApiConfig.getApiUrl("api/Connection/test-sql"),
//             {
//               method: "GET",
//               headers: { "Content-Type": "application/json" },
//               signal: AbortSignal.timeout(10000),
//             }
//           );

//           if (response.ok) {
//             const result = await response.json();
//             if (result.success) {
//               return {
//                 success: true,
//                 message: `✅ SQL bağlantısı başarılı (${
//                   result.database || "N/A"
//                 })`,
//               };
//             } else {
//               return {
//                 success: false,
//                 message: `SQL hatası: ${result.message}`,
//               };
//             }
//           } else {
//             return { success: false, message: `HTTP ${response.status}` };
//           }
//         },
//         1,
//         3000
//       );

//       if (sqlResult.success) {
//         updateStatus(2, "success", sqlResult.message);
//       } else {
//         updateStatus(2, "error", `❌ ${sqlResult.message}`);
//         await delay(1500);
//         setCurrentMessage(
//           "⚙️ SQL bağlantısı başarısız - yapılandırma gerekli..."
//         );
//         await delay(1000);
//         onSetupRequired();
//         return;
//       }
//       await delay(500);

//       // 4. LDAP Connection Test
//       setCurrentStep(3);
//       setCurrentMessage("LDAP bağlantısı test ediliyor...");

//       const ldapResult = await testConnection(
//         "LDAP",
//         async () => {
//           updateStatus(3, "retrying", "🔄 LDAP bağlantısı test ediliyor...");

//           const response = await fetch(
//             ApiConfig.getApiUrl("api/Connection/test-ldap"),
//             {
//               method: "GET",
//               headers: { "Content-Type": "application/json" },
//               signal: AbortSignal.timeout(8000),
//             }
//           );

//           if (response.ok) {
//             const result = await response.json();
//             if (result.success) {
//               return {
//                 success: true,
//                 message: `✅ LDAP bağlantısı başarılı (${
//                   result.server || "N/A"
//                 })`,
//               };
//             } else {
//               return {
//                 success: false,
//                 message: `LDAP hatası: ${result.message}`,
//               };
//             }
//           } else {
//             return { success: false, message: `HTTP ${response.status}` };
//           }
//         },
//         1,
//         2000
//       );

//       if (ldapResult.success) {
//         updateStatus(3, "success", ldapResult.message);
//       } else {
//         // LDAP kritik değil, uyarı olarak işaretle
//         updateStatus(3, "error", `⚠️ ${ldapResult.message} (İsteğe bağlı)`);
//       }
//       await delay(500);

//       // 5. Setup Status Check & Installation
//       setCurrentStep(4);
//       setCurrentMessage("Sistem kurulumu kontrol ediliyor...");

//       // Tüm kritik bağlantılar çalışıyorsa setup kontrol et
//       if (apiResult.success && sqlResult.success) {
//         const setupStatus = await checkSetupStatus();
//         await delay(500);

//         // Kurulum gerekirse otomatik kur
//         if (setupStatus.needsSetup) {
//           setCurrentMessage("Otomatik kurulum başlatılıyor...");
//           const setupSuccess = await performAutomaticSetup();

//           if (!setupSuccess) {
//             updateStatus(4, "error", "❌ Kurulum başarısız");
//             await delay(1500);
//             setCurrentMessage("⚙️ Manuel kurulum gerekli...");
//             await delay(1000);
//             onSetupRequired();
//             return;
//           }
//           await delay(500);
//         }
//       } else {
//         // Kritik bağlantılar başarısız ise setup yapmaya çalışma
//         updateStatus(
//           4,
//           "error",
//           "❌ Kritik bağlantılar başarısız - kurulum atlandı"
//         );
//         await delay(1500);
//         setCurrentMessage(
//           "⚙️ Bağlantı sorunları nedeniyle yapılandırma gerekli..."
//         );
//         await delay(1000);
//         onSetupRequired();
//         return;
//       }

//       // 6. Final Decision
//       setCurrentStep(5);
//       setCurrentMessage("Sistem hazırlanıyor...");

//       // Kritik hatalar varsa setup'a git
//       if (hasError) {
//         setOverallProgress(100);
//         updateStatus(5, "error", "🔧 Ayar yapılandırması gerekli");
//         await delay(1500);
//         onSetupRequired();
//       } else {
//         // Başarılı tamamlama
//         setOverallProgress(100);
//         updateStatus(5, "success", "🎉 Sistem başarıyla hazırlandı");
//         setCurrentMessage("Sistem hazır! Giriş yapılıyor...");
//         await delay(1500);
//         onComplete();
//       }
//     } catch (error) {
//       console.error("Connection test error:", error);
//       setCurrentMessage("❌ Beklenmeyen sistem hatası oluştu");
//       updateStatus(5, "error", "❌ Sistem hatası - tekrar deneyin");
//       await delay(2000);
//       onSetupRequired();
//     }
//   };

//   useEffect(() => {
//     const timer = setTimeout(() => {
//       runConnectionTests();
//     }, 1000);

//     return () => clearTimeout(timer);
//   }, []);

//   // Responsive grid columns hesaplama
//   const getGridColumns = () => {
//     const totalSteps = connectionStatuses.length;
//     if (totalSteps <= 3) return "grid-cols-3";
//     if (totalSteps <= 4) return "grid-cols-2";
//     return "grid-cols-3"; // 6 item için 3x2 grid
//   };

//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900">
//       <div className="text-center text-white splash-fade-in max-w-lg w-full px-8">
//         {/* Logo Container */}
//         <div className="w-32 h-32 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-2xl splash-pulse">
//           <img
//             src="./contentLogoBeyaz.png"
//             alt="PTC Windchill Logo"
//             className="w-20 h-20 object-contain"
//             onError={(e) => {
//               // Fallback icon if logo fails to load
//               e.currentTarget.style.display = "none";
//             }}
//           />
//         </div>

//         {/* App Name */}
//         <h1 className="text-4xl md:text-5xl font-bold mb-4 text-white tracking-tight">
//           PTC Windchill
//         </h1>
//         <h2 className="text-xl md:text-2xl text-blue-400 mb-10 font-medium tracking-wide">
//           Notification System
//         </h2>

//         {/* Connection Status */}
//         <div className="space-y-6 mb-10">
//           {/* Current Message */}
//           <div className="min-h-[28px] flex items-center justify-center">
//             <p className="text-base md:text-lg text-gray-300 transition-all duration-300 font-medium">
//               {currentMessage}
//             </p>
//           </div>

//           {/* Progress Bar */}
//           <div className="w-full max-w-md mx-auto">
//             <div className="flex items-center justify-between mb-3">
//               <span className="text-sm font-medium text-gray-400">
//                 İlerleme
//               </span>
//               <span className="text-lg font-bold text-blue-400">
//                 {Math.round(overallProgress)}%
//               </span>
//             </div>

//             <div className="w-full bg-gray-700 rounded-full h-3 md:h-4 overflow-hidden shadow-inner">
//               <div
//                 className="bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 rounded-full h-full transition-all duration-700 ease-out shadow-lg relative"
//                 style={{ width: `${overallProgress}%` }}
//               >
//                 <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse"></div>
//               </div>
//             </div>
//           </div>

//           {/* Connection Status Grid */}
//           <div className={`grid ${getGridColumns()} gap-2 max-w-md mx-auto`}>
//             {connectionStatuses.map((status, index) => (
//               <div
//                 key={index}
//                 className={`flex items-center justify-center space-x-2 p-2 md:p-3 rounded-lg transition-all duration-300 text-xs md:text-sm min-h-[40px] ${
//                   status.status === "success"
//                     ? "bg-green-600/20 border border-green-600/30"
//                     : status.status === "error"
//                     ? "bg-red-600/20 border border-red-600/30"
//                     : status.status === "retrying"
//                     ? "bg-yellow-600/20 border border-yellow-600/30"
//                     : status.status === "installing"
//                     ? "bg-purple-600/20 border border-purple-600/30"
//                     : currentStep === index
//                     ? "bg-blue-600/20 border border-blue-600/30"
//                     : "bg-gray-700/50 border border-gray-600/50"
//                 }`}
//               >
//                 <div
//                   className={`w-2 h-2 md:w-3 md:h-3 rounded-full transition-all duration-300 flex-shrink-0 ${
//                     status.status === "success"
//                       ? "bg-green-500 animate-pulse"
//                       : status.status === "error"
//                       ? "bg-red-500"
//                       : status.status === "retrying"
//                       ? "bg-yellow-500 animate-spin border border-yellow-400"
//                       : status.status === "installing"
//                       ? "bg-purple-500 animate-bounce"
//                       : currentStep === index
//                       ? "bg-blue-500 animate-pulse"
//                       : "bg-gray-500"
//                   }`}
//                 />
//                 <span
//                   className={`font-medium transition-all duration-300 text-center flex-1 ${
//                     status.status === "success"
//                       ? "text-green-400"
//                       : status.status === "error"
//                       ? "text-red-400"
//                       : status.status === "retrying"
//                       ? "text-yellow-400"
//                       : status.status === "installing"
//                       ? "text-purple-400"
//                       : currentStep === index
//                       ? "text-blue-400"
//                       : "text-gray-400"
//                   }`}
//                 >
//                   {status.step}
//                   {status.status === "retrying" &&
//                     status.retryCount &&
//                     status.retryCount > 0 && (
//                       <span className="ml-1 text-xs opacity-75">
//                         ({status.retryCount})
//                       </span>
//                     )}
//                 </span>
//               </div>
//             ))}
//           </div>

//           {/* Setup Progress Details */}
//           {setupInProgress && setupSteps.length > 0 && (
//             <div className="bg-gray-800/50 backdrop-blur-sm rounded-lg p-4 max-w-md mx-auto">
//               <h3 className="text-sm font-medium text-gray-300 mb-3">
//                 Kurulum Aşamaları:
//               </h3>
//               <div className="space-y-1 max-h-32 overflow-y-auto">
//                 {setupSteps.map((step, index) => (
//                   <div
//                     key={index}
//                     className="flex items-center space-x-2 text-xs"
//                   >
//                     <div
//                       className={`w-2 h-2 rounded-full ${
//                         step.success ? "bg-green-500" : "bg-red-500"
//                       }`}
//                     />
//                     <span
//                       className={`${
//                         step.success ? "text-green-400" : "text-red-400"
//                       } text-xs`}
//                     >
//                       {step.stepName}: {step.success ? "✓" : "✗"}
//                     </span>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           )}
//         </div>

//         {/* Additional Info */}
//         <div className="space-y-2 text-gray-400">
//           <p className="text-sm">Designtech PLM Solution</p>
//           <p className="text-xs opacity-70">
//             {setupInProgress
//               ? "Sistem kurulumu yapılıyor..."
//               : "Bağlantılar kontrol ediliyor..."}
//           </p>
//         </div>
//       </div>

//       {/* Version */}
//       <div className="absolute bottom-4 md:bottom-8 left-1/2 transform -translate-x-1/2">
//         <div className="bg-gray-800/50 backdrop-blur-sm rounded-full px-4 py-2 border border-gray-700/50">
//           <p className="text-xs text-gray-400">
//             Versiyon 0.1.0 - © 2025 Designtech
//           </p>
//         </div>
//       </div>

//       {/* Animasyonlar */}
//       <style>
//         {`
//           @keyframes splash-fade-in {
//             from {
//               opacity: 0;
//               transform: scale(0.9) translateY(20px);
//             }
//             to {
//               opacity: 1;
//               transform: scale(1) translateY(0);
//             }
//           }

//           @keyframes splash-pulse {
//             0%, 100% {
//               transform: scale(1);
//               box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3), 0 0 0 0 rgba(59, 130, 246, 0.4);
//             }
//             50% {
//               transform: scale(1.05);
//               box-shadow: 0 30px 60px rgba(0, 0, 0, 0.4), 0 0 0 10px rgba(59, 130, 246, 0.2);
//             }
//           }

//           .splash-fade-in {
//             animation: splash-fade-in 1s ease-out;
//           }

//           .splash-pulse {
//             animation: splash-pulse 3s ease-in-out infinite;
//           }

//           @media (max-width: 640px) {
//             .splash-fade-in {
//               padding: 0.5rem;
//             }
//           }
//         `}
//       </style>
//     </div>
//   );
// };

// export default SplashScreen;

//Daha Eski Versiyonlar
// // src/components/SplashScreen.tsx - Temiz retry logic'li versiyon
// import React, { useState, useEffect } from "react";
// import ApiConfig from "../config/apiConfig";

// interface SplashScreenProps {
//   onComplete: () => void;
//   onSetupRequired: () => void;
// }

// interface ConnectionStatus {
//   step: string;
//   status: "pending" | "success" | "error" | "retrying";
//   message: string;
//   progress: number;
//   retryCount?: number;
// }

// const SplashScreen: React.FC<SplashScreenProps> = ({
//   onComplete,
//   onSetupRequired,
// }) => {
//   const [currentStep, setCurrentStep] = useState(0);
//   const [connectionStatuses, setConnectionStatuses] = useState<
//     ConnectionStatus[]
//   >([
//     {
//       step: "Config",
//       status: "pending",
//       message: "Konfigürasyon yükleniyor...",
//       progress: 0,
//       retryCount: 0,
//     },
//     {
//       step: "API",
//       status: "pending",
//       message: "API bağlantısı test ediliyor...",
//       progress: 25,
//       retryCount: 0,
//     },
//     {
//       step: "SQL",
//       status: "pending",
//       message: "Veritabanı bağlantısı test ediliyor...",
//       progress: 50,
//       retryCount: 0,
//     },
//     {
//       step: "LDAP",
//       status: "pending",
//       message: "LDAP bağlantısı test ediliyor...",
//       progress: 75,
//       retryCount: 0,
//     },
//     {
//       step: "Complete",
//       status: "pending",
//       message: "Sistem hazır!",
//       progress: 100,
//       retryCount: 0,
//     },
//   ]);

//   const [overallProgress, setOverallProgress] = useState(0);
//   const [currentMessage, setCurrentMessage] = useState(
//     "Sistem başlatılıyor..."
//   );
//   const [criticalErrors, setCriticalErrors] = useState<string[]>([]);

//   // Helper functions
//   const delay = (ms: number) =>
//     new Promise((resolve) => setTimeout(resolve, ms));

//   const updateStatus = (
//     stepIndex: number,
//     status: "success" | "error" | "retrying",
//     message: string,
//     isCritical = false
//   ) => {
//     setConnectionStatuses((prev) => {
//       const updated = [...prev];
//       const currentRetryCount = updated[stepIndex].retryCount || 0;
//       updated[stepIndex] = {
//         ...updated[stepIndex],
//         status,
//         message,
//         retryCount:
//           status === "retrying" ? currentRetryCount + 1 : currentRetryCount,
//       };
//       return updated;
//     });

//     setOverallProgress(connectionStatuses[stepIndex].progress);
//     setCurrentMessage(message);

//     if (status === "error" && isCritical) {
//       setCriticalErrors((prev) => [
//         ...prev,
//         connectionStatuses[stepIndex].step,
//       ]);
//     }
//   };

//   const testConnection = async (
//     testName: string,
//     testFn: () => Promise<{ success: boolean; message: string }>,
//     maxRetries: number = 2,
//     retryDelay: number = 1000
//   ): Promise<{ success: boolean; message: string }> => {
//     for (let attempt = 0; attempt <= maxRetries; attempt++) {
//       try {
//         const result = await testFn();
//         if (result.success) {
//           return result;
//         }

//         if (attempt === maxRetries) {
//           return result;
//         }

//         await delay(retryDelay);
//       } catch (error) {
//         console.error(`${testName} attempt ${attempt + 1} failed:`, error);

//         if (attempt === maxRetries) {
//           return {
//             success: false,
//             message: error instanceof Error ? error.message : "Bilinmeyen hata",
//           };
//         }

//         await delay(retryDelay);
//       }
//     }

//     return { success: false, message: "Tüm denemeler başarısız" };
//   };

//   const runConnectionTests = async () => {
//     try {
//       // 1. Config Test
//       setCurrentStep(0);
//       setCurrentMessage("Konfigürasyon yükleniyor...");

//       await ApiConfig.ensureConfigLoaded();
//       const baseUrl = ApiConfig.getBaseUrl();

//       if (baseUrl && baseUrl !== "") {
//         updateStatus(0, "success", "✅ Konfigürasyon yüklendi");
//         await delay(500);
//       } else {
//         updateStatus(0, "error", "❌ Konfigürasyon bulunamadı", true);
//         await delay(1000);
//         setCurrentMessage("⚙️ Ayar yapılandırması gerekli...");
//         await delay(1500);
//         onSetupRequired();
//         return;
//       }

//       // 2. API Connection Test
//       setCurrentStep(1);
//       setCurrentMessage("API bağlantısı test ediliyor...");

//       const apiResult = await testConnection(
//         "API",
//         async () => {
//           updateStatus(1, "retrying", "🔄 API bağlantısı test ediliyor...");

//           const response = await fetch(
//             ApiConfig.getApiUrl("api/Connection/test-api"),
//             {
//               method: "GET",
//               headers: { "Content-Type": "application/json" },
//               signal: AbortSignal.timeout(5000),
//             }
//           );

//           if (response.ok) {
//             const result = await response.json();
//             if (result.success) {
//               return {
//                 success: true,
//                 message: `✅ API bağlantısı başarılı (${result.authType})`,
//               };
//             } else {
//               return {
//                 success: false,
//                 message: `API hatası: ${result.message}`,
//               };
//             }
//           } else {
//             return {
//               success: false,
//               message: `HTTP ${response.status}: ${response.statusText}`,
//             };
//           }
//         },
//         2,
//         1500
//       );

//       if (apiResult.success) {
//         updateStatus(1, "success", apiResult.message);
//       } else {
//         updateStatus(1, "error", `❌ ${apiResult.message}`, true);
//       }
//       await delay(500);

//       // 3. SQL Connection Test
//       setCurrentStep(2);
//       setCurrentMessage("Veritabanı bağlantısı test ediliyor...");

//       const sqlResult = await testConnection(
//         "SQL",
//         async () => {
//           updateStatus(2, "retrying", "🔄 SQL bağlantısı test ediliyor...");

//           const response = await fetch(
//             ApiConfig.getApiUrl("api/Connection/test-sql"),
//             {
//               method: "GET",
//               headers: { "Content-Type": "application/json" },
//               signal: AbortSignal.timeout(8000),
//             }
//           );

//           if (response.ok) {
//             const result = await response.json();
//             if (result.success) {
//               return {
//                 success: true,
//                 message: `✅ SQL bağlantısı başarılı (${result.database})`,
//               };
//             } else {
//               return {
//                 success: false,
//                 message: `SQL hatası: ${result.message}`,
//               };
//             }
//           } else {
//             return { success: false, message: `HTTP ${response.status}` };
//           }
//         },
//         1,
//         2000
//       );

//       if (sqlResult.success) {
//         updateStatus(2, "success", sqlResult.message);
//       } else {
//         updateStatus(2, "error", `⚠️ ${sqlResult.message}`);
//       }
//       await delay(500);

//       // 4. LDAP Connection Test
//       setCurrentStep(3);
//       setCurrentMessage("LDAP bağlantısı test ediliyor...");

//       const ldapResult = await testConnection(
//         "LDAP",
//         async () => {
//           updateStatus(3, "retrying", "🔄 LDAP bağlantısı test ediliyor...");

//           const response = await fetch(
//             ApiConfig.getApiUrl("api/Connection/test-ldap"),
//             {
//               method: "GET",
//               headers: { "Content-Type": "application/json" },
//               signal: AbortSignal.timeout(6000),
//             }
//           );

//           if (response.ok) {
//             const result = await response.json();
//             if (result.success) {
//               return {
//                 success: true,
//                 message: `✅ LDAP bağlantısı başarılı (${result.server})`,
//               };
//             } else {
//               return {
//                 success: false,
//                 message: `LDAP hatası: ${result.message}`,
//               };
//             }
//           } else {
//             return { success: false, message: `HTTP ${response.status}` };
//           }
//         },
//         1,
//         1500
//       );

//       if (ldapResult.success) {
//         updateStatus(3, "success", ldapResult.message);
//       } else {
//         updateStatus(3, "error", `⚠️ ${ldapResult.message}`);
//       }
//       await delay(500);

//       // 5. Final Decision
//       setCurrentStep(4);

//       if (criticalErrors.length > 0) {
//         setCurrentMessage(
//           "⚙️ Kritik bağlantı hataları var - sistem yapılandırması gerekli"
//         );
//         setOverallProgress(100);
//         updateStatus(4, "error", "🔧 Ayar yapılandırması gerekli");
//         await delay(1500);
//         onSetupRequired();
//       } else {
//         setCurrentMessage("Sistem hazır!");
//         setOverallProgress(100);
//         updateStatus(4, "success", "🎉 Sistem bağlantıları başarılı");
//         await delay(800);
//         onComplete();
//       }
//     } catch (error) {
//       console.error("Connection test error:", error);
//       setCurrentMessage("❌ Beklenmeyen bir hata oluştu");
//       await delay(2000);
//       onComplete();
//     }
//   };

//   useEffect(() => {
//     runConnectionTests();
//   }, []);

//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900">
//       <div className="text-center text-white splash-fade-in max-w-lg w-full px-8">
//         {/* Logo Container */}
//         <div className="w-32 h-32 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-2xl splash-pulse">
//           <img
//             src="./contentLogoBeyaz.png"
//             alt="PTC Windchill Logo"
//             className="w-20 h-20 object-contain"
//           />
//         </div>

//         {/* App Name */}
//         <h1 className="text-5xl md:text-6xl font-bold mb-4 text-white tracking-tight">
//           PTC Windchill
//         </h1>
//         <h2 className="text-2xl md:text-3xl text-blue-400 mb-12 font-medium tracking-wide">
//           Notification System
//         </h2>

//         {/* Connection Status */}
//         <div className="space-y-6 mb-12">
//           {/* Current Message */}
//           <p className="text-lg text-gray-300 h-7 transition-all duration-300 font-medium">
//             {currentMessage}
//           </p>

//           {/* Progress Bar */}
//           <div className="w-full max-w-md mx-auto">
//             <div className="flex items-center justify-between mb-3">
//               <span className="text-sm font-medium text-gray-400">
//                 İlerleme
//               </span>
//               <span className="text-lg font-bold text-blue-400">
//                 {overallProgress}%
//               </span>
//             </div>

//             <div className="w-full bg-gray-700 rounded-full h-4 overflow-hidden shadow-inner">
//               <div
//                 className="bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 rounded-full h-4 transition-all duration-500 ease-out shadow-lg relative"
//                 style={{ width: `${overallProgress}%` }}
//               >
//                 <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse"></div>
//               </div>
//             </div>
//           </div>

//           {/* Connection Status Grid */}
//           <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
//             {connectionStatuses.slice(0, 4).map((status, index) => (
//               <div
//                 key={index}
//                 className={`flex items-center space-x-2 p-3 rounded-lg transition-all duration-300 ${
//                   status.status === "success"
//                     ? "bg-green-600/20 border border-green-600/30"
//                     : status.status === "error"
//                     ? "bg-red-600/20 border border-red-600/30"
//                     : status.status === "retrying"
//                     ? "bg-yellow-600/20 border border-yellow-600/30"
//                     : currentStep === index
//                     ? "bg-blue-600/20 border border-blue-600/30"
//                     : "bg-gray-700/50 border border-gray-600/50"
//                 }`}
//               >
//                 <div
//                   className={`w-3 h-3 rounded-full transition-all duration-300 ${
//                     status.status === "success"
//                       ? "bg-green-500 animate-pulse"
//                       : status.status === "error"
//                       ? "bg-red-500"
//                       : status.status === "retrying"
//                       ? "bg-yellow-500 animate-spin border border-yellow-400"
//                       : currentStep === index
//                       ? "bg-blue-500 animate-spin"
//                       : "bg-gray-500"
//                   }`}
//                 />
//                 <span
//                   className={`text-xs font-medium transition-all duration-300 ${
//                     status.status === "success"
//                       ? "text-green-400"
//                       : status.status === "error"
//                       ? "text-red-400"
//                       : status.status === "retrying"
//                       ? "text-yellow-400"
//                       : currentStep === index
//                       ? "text-blue-400"
//                       : "text-gray-400"
//                   }`}
//                 >
//                   {status.step}
//                   {status.status === "retrying" && status.retryCount && (
//                     <span className="ml-1 text-xs">({status.retryCount})</span>
//                   )}
//                 </span>
//               </div>
//             ))}
//           </div>
//         </div>

//         {/* Additional Info */}
//         <div className="space-y-2 text-gray-400">
//           <p className="text-sm">Designtech PLM Solution</p>
//           <p className="text-xs opacity-70">Bağlantılar test ediliyor...</p>
//         </div>
//       </div>

//       {/* Version */}
//       <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2">
//         <div className="bg-gray-800/50 backdrop-blur-sm rounded-full px-4 py-2 border border-gray-700/50">
//           <p className="text-xs text-gray-400">
//             Versiyon 0.0.3 - © 2025 Designtech
//           </p>
//         </div>
//       </div>

//       {/* Animasyonlar */}
//       <style>
//         {`
//           @keyframes splash-fade-in {
//             from {
//               opacity: 0;
//               transform: scale(0.9) translateY(20px);
//             }
//             to {
//               opacity: 1;
//               transform: scale(1) translateY(0);
//             }
//           }

//           @keyframes splash-pulse {
//             0%, 100% {
//               transform: scale(1);
//               box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3), 0 0 0 0 rgba(59, 130, 246, 0.4);
//             }
//             50% {
//               transform: scale(1.05);
//               box-shadow: 0 30px 60px rgba(0, 0, 0, 0.4), 0 0 0 10px rgba(59, 130, 246, 0.2);
//             }
//           }

//           .splash-fade-in {
//             animation: splash-fade-in 1s ease-out;
//           }

//           .splash-pulse {
//             animation: splash-pulse 3s ease-in-out infinite;
//           }

//           @media (max-width: 640px) {
//             .splash-fade-in {
//               padding: 1rem;
//             }
//           }
//         `}
//       </style>
//     </div>
//   );
// };

// export default SplashScreen;
