// src/components/LoginScreen.tsx - ApiConfig + Türkçe
import React, { useState, useEffect } from "react";
import Notification from "./Notification";
import { useNotification } from "../hooks/useNotification";
import { LoginCredentials, UserData } from "../types/global";
import ApiConfig from "../config/apiConfig"; // ✅ ApiConfig import

interface LoginScreenProps {
  onLogin: (userData: UserData) => void;
  onShowSetup: () => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, onShowSetup }) => {
  const [credentials, setCredentials] = useState<LoginCredentials>({
    username: "",
    password: "",
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isApiConfigLoaded, setIsApiConfigLoaded] = useState<boolean>(false);
  const { notifications, removeNotification, showError } = useNotification();

  // ✅ ApiConfig'i başlangıçta yükle
  useEffect(() => {
    const initializeApiConfig = async () => {
      try {
        console.log("🔧 LoginScreen: API Config yükleniyor...");
        await ApiConfig.loadFromConfig();
        console.log(
          "✅ LoginScreen: API Config yüklendi, base URL:",
          ApiConfig.getBaseUrl()
        );
        setIsApiConfigLoaded(true);
      } catch (error) {
        console.error("❌ LoginScreen: API Config yüklenemedi:", error);
        // Config yüklenemese bile devam et
        setIsApiConfigLoaded(true);
      }
    };

    initializeApiConfig();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!credentials.username.trim() || !credentials.password.trim()) {
      showError("Hata", "Lütfen kullanıcı adı ve şifrenizi girin");
      return;
    }

    // ✅ API Config yüklenene kadar bekle
    if (!isApiConfigLoaded) {
      showError("Hata", "Sistem yapılandırması yükleniyor, lütfen bekleyin...");
      return;
    }

    setIsLoading(true);

    try {
      // ✅ ApiConfig kullanarak URL oluştur
      await ApiConfig.ensureConfigLoaded();
      const loginUrl = ApiConfig.getApiUrl("api/auth/login");

      console.log("🔗 Login URL:", loginUrl);

      const response = await fetch(loginUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include", // Session için gerekli
        body: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      console.log("API Yanıtı:", result);

      if (result.success && result.user) {
        // Login başarılı - token'ı localStorage'a kaydet
        if (result.token) {
          localStorage.setItem("authToken", result.token);
        }

        // UserData formatını API response'una göre ayarla
        const userData: UserData = {
          idA2A2: result.user.idA2A2,
          username: result.user.name,
          displayName: result.user.fullName || result.user.name,
          email: result.user.eMail || "",
          authenticated: true,
          loginTime: result.user.loginTime,
        };

        console.log("Giriş başarılı:", userData);
        onLogin(userData);
      } else {
        showError(
          "Giriş Başarısız",
          result.message || "Geçersiz kullanıcı adı veya şifre"
        );
      }
    } catch (error: unknown) {
      const err = error as Error;
      console.error("Giriş hatası:", err);

      let errorMessage = "Ağ bağlantı hatası";
      if (err.message.includes("fetch")) {
        errorMessage =
          "Sunucuya bağlanılamıyor. Lütfen ağ bağlantınızı kontrol edin.";
      } else if (err.message.includes("401")) {
        errorMessage = "Geçersiz kullanıcı adı veya şifre";
      } else if (err.message.includes("500")) {
        errorMessage = "Sunucu hatası. Lütfen daha sonra tekrar deneyin.";
      } else {
        errorMessage = `Giriş hatası: ${err.message}`;
      }

      showError("Bağlantı Hatası", errorMessage);
    } finally {
      setIsLoading(false);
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

      <div className="min-h-screen bg-gray-900 flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4 shadow-lg">
              <img
                src="./contentLogoBeyaz.png"
                alt="PTC Windchill Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Hesabınıza Giriş Yapın
            </h1>
            <p className="text-gray-400 text-sm">
              {window.electronAPI
                ? isApiConfigLoaded
                  ? `✅ LDAP Kimlik Doğrulama (${ApiConfig.getBaseUrl()})`
                  : "⏳ Sistem yapılandırması yükleniyor..."
                : "⚠️ Test Kimlik Doğrulama (ElectronAPI yüklenmedi)"}
            </p>
          </div>

          <div className="bg-gray-800 rounded-lg p-8 shadow-xl border border-gray-700">
            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Kullanıcı Adı
                </label>
                <input
                  type="text"
                  value={credentials.username}
                  onChange={(e) =>
                    setCredentials({ ...credentials, username: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="LDAP kullanıcı adınızı girin"
                  disabled={isLoading || !isApiConfigLoaded}
                  autoComplete="username"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Şifre
                </label>
                <input
                  type="password"
                  value={credentials.password}
                  onChange={(e) =>
                    setCredentials({ ...credentials, password: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="LDAP şifrenizi girin"
                  disabled={isLoading || !isApiConfigLoaded}
                  autoComplete="current-password"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || !isApiConfigLoaded}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center">
                    <svg
                      className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Giriş yapılıyor...
                  </span>
                ) : !isApiConfigLoaded ? (
                  "Sistem yükleniyor..."
                ) : (
                  "Giriş Yap"
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <button
                onClick={onShowSetup}
                className="text-blue-400 hover:text-blue-300 text-sm transition-colors duration-200"
              >
                Ayarları yapılandırmanız mı gerekiyor?
              </button>
            </div>

            {/* Debug bilgisi (sadece development'da) */}
            {process.env.NODE_ENV === "development" && (
              <div className="mt-4 p-3 bg-gray-700 rounded-md text-xs text-gray-400">
                <div>
                  <strong>Debug:</strong>
                </div>
                <div>
                  API Config Yüklendi: {isApiConfigLoaded ? "✅" : "❌"}
                </div>
                <div>Base URL: {ApiConfig.getBaseUrl() || "Yüklenmedi"}</div>
                <div>ElectronAPI: {window.electronAPI ? "✅" : "❌"}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default LoginScreen;

// // src/components/LoginScreen.tsx
// import React, { useState } from "react";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { LoginCredentials, UserData } from "../types/global";

// interface LoginScreenProps {
//   onLogin: (userData: UserData) => void;
//   onShowSetup: () => void;
// }

// const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, onShowSetup }) => {
//   const [credentials, setCredentials] = useState<LoginCredentials>({
//     username: "",
//     password: "",
//   });
//   const [isLoading, setIsLoading] = useState<boolean>(false);
//   const { notifications, removeNotification, showError } = useNotification();

//   const handleLogin = async (e: React.FormEvent) => {
//     e.preventDefault();

//     if (!credentials.username.trim() || !credentials.password.trim()) {
//       showError("Error", "Please enter both username and password");
//       return;
//     }

//     setIsLoading(true);

//     try {
//       // 🚀 Web API ile login
//       const response = await fetch("https://localhost:7233/api/auth/login", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         credentials: "include", // Session için gerekli
//         body: JSON.stringify({
//           username: credentials.username,
//           password: credentials.password,
//         }),
//       });

//       const result = await response.json();
//       console.log("API Response:", result);
//       if (result.success && result.user) {
//         // Login başarılı - token'ı localStorage'a kaydet (opsiyonel)
//         if (result.token) {
//           localStorage.setItem("authToken", result.token);
//         }

//         // UserData formatını API response'una göre ayarla
//         const userData: UserData = {
//           idA2A2: result.user.idA2A2,
//           username: result.user.name,
//           displayName: result.user.fullName || result.user.name,
//           email: result.user.eMail || "",
//           authenticated: true,
//           loginTime: result.user.loginTime,
//         };

//         console.log("API login successful:", userData);
//         onLogin(userData);
//       } else {
//         showError(
//           "Login Failed",
//           result.message || "Invalid username or password"
//         );
//       }
//     } catch (error: unknown) {
//       const err = error as Error;
//       console.error("Login error:", err);
//       showError(
//         "Connection Error",
//         `Login failed: ${err.message || "Network error"}`
//       );
//     } finally {
//       setIsLoading(false);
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
//         <div className="w-full max-w-md">
//           <div className="text-center mb-8">
//             <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <svg
//                 className="w-8 h-8 text-white"
//                 fill="currentColor"
//                 viewBox="0 0 24 24"
//               >
//                 <path d="M12 2L2 7v10c0 5.55 3.84 9.74 9 11 5.16-1.26 9-5.45 9-11V7l-10-5z" />
//               </svg>
//             </div>
//             <h1 className="text-3xl font-bold text-white mb-2">
//               Sign in to your account
//             </h1>
//             <p className="text-gray-400 text-sm">
//               {window.electronAPI
//                 ? "LDAP Authentication ✅"
//                 : "⚠️ Mock Authentication (ElectronAPI not loaded)"}
//             </p>
//           </div>

//           <div className="bg-gray-800 rounded-lg p-8">
//             <form onSubmit={handleLogin} className="space-y-6">
//               <div>
//                 <label className="block text-sm font-medium text-gray-300 mb-2">
//                   Username
//                 </label>
//                 <input
//                   type="text"
//                   value={credentials.username}
//                   onChange={(e) =>
//                     setCredentials({ ...credentials, username: e.target.value })
//                   }
//                   className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="Enter your LDAP username"
//                   disabled={isLoading}
//                 />
//               </div>

//               <div>
//                 <label className="block text-sm font-medium text-gray-300 mb-2">
//                   Password
//                 </label>
//                 <input
//                   type="password"
//                   value={credentials.password}
//                   onChange={(e) =>
//                     setCredentials({ ...credentials, password: e.target.value })
//                   }
//                   className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="Enter your LDAP password"
//                   disabled={isLoading}
//                 />
//               </div>

//               <button
//                 type="submit"
//                 disabled={isLoading}
//                 className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//               >
//                 {isLoading ? "Signing in..." : "Sign in"}
//               </button>
//             </form>

//             <div className="mt-6 text-center">
//               <button
//                 onClick={onShowSetup}
//                 className="text-blue-400 hover:text-blue-300 text-sm"
//               >
//                 Need to configure settings?
//               </button>
//             </div>
//           </div>
//         </div>
//       </div>
//     </>
//   );
// };

// export default LoginScreen; // // src/components/LoginScreen.tsx

// import React, { useState } from "react";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { LoginCredentials, UserData, LdapConfig } from "../types/global";

// interface LoginScreenProps {
//   onLogin: (userData: UserData) => void;
//   onShowSetup: () => void;
// }

// const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin, onShowSetup }) => {
//   const [credentials, setCredentials] = useState<LoginCredentials>({
//     username: "",
//     password: "",
//   });
//   const [isLoading, setIsLoading] = useState<boolean>(false);
//   const { notifications, removeNotification, showError } = useNotification();

//   const handleLogin = async (e: React.FormEvent) => {
//     e.preventDefault();

//     if (!credentials.username.trim() || !credentials.password.trim()) {
//       showError("Error", "Please enter both username and password");
//       return;
//     }

//     setIsLoading(true);

//     try {
//       let result: { success: boolean; user?: UserData; error?: string };
//       const setupControlResult = await window.electronAPI.setupDb();
//       // ElectronAPI kontrolü
//       if (
//         window.electronAPI &&
//         window.electronAPI.ldapLogin &&
//         window.electronAPI.loadConfig
//       ) {
//         // ✅ Gerçek LDAP login

//         // Önce LDAP config'i yükle
//         const configResult = await window.electronAPI.loadConfig();
//         if (!configResult.success || !configResult.config) {
//           showError(
//             "Configuration Error",
//             "LDAP configuration not found. Please configure settings first."
//           );
//           setIsLoading(false);
//           return;
//         }

//         const config = configResult.config;
//         if (!config.ldap) {
//           showError(
//             "Configuration Error",
//             "LDAP configuration not found. Please configure settings first."
//           );
//           setIsLoading(false);
//           return;
//         }

//         const ldapConfig: LdapConfig = config.ldap;

//         // LDAP login yap
//         result = await window.electronAPI.ldapLogin(credentials, ldapConfig);

//         console.log("LDAP login result:", result);
//       }

//       if (result.success && result.user && setupControlResult.success) {
//         onLogin(result.user);
//       } else {
//         showError(
//           "Login Failed",
//           (result.error || "Invalid username or password") &&
//             (setupControlResult.error != null
//               ? setupControlResult.error
//               : "DB setup başarısız:")
//         );
//       }
//     } catch (error: unknown) {
//       const err = error as Error;
//       showError("Connection Error", `Login failed: ${err.message || err}`);
//     } finally {
//       setIsLoading(false);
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
//         <div className="w-full max-w-md">
//           <div className="text-center mb-8">
//             <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <svg
//                 className="w-8 h-8 text-white"
//                 fill="currentColor"
//                 viewBox="0 0 24 24"
//               >
//                 <path d="M12 2L2 7v10c0 5.55 3.84 9.74 9 11 5.16-1.26 9-5.45 9-11V7l-10-5z" />
//               </svg>
//             </div>
//             <h1 className="text-3xl font-bold text-white mb-2">
//               Sign in to your account
//             </h1>
//             <p className="text-gray-400 text-sm">
//               {window.electronAPI
//                 ? "LDAP Authentication ✅"
//                 : "⚠️ Mock Authentication (ElectronAPI not loaded)"}
//             </p>
//           </div>

//           <div className="bg-gray-800 rounded-lg p-8">
//             <form onSubmit={handleLogin} className="space-y-6">
//               <div>
//                 <label className="block text-sm font-medium text-gray-300 mb-2">
//                   Username
//                 </label>
//                 <input
//                   type="text"
//                   value={credentials.username}
//                   onChange={(e) =>
//                     setCredentials({ ...credentials, username: e.target.value })
//                   }
//                   className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="Enter your LDAP username"
//                   disabled={isLoading}
//                 />
//               </div>

//               <div>
//                 <label className="block text-sm font-medium text-gray-300 mb-2">
//                   Password
//                 </label>
//                 <input
//                   type="password"
//                   value={credentials.password}
//                   onChange={(e) =>
//                     setCredentials({ ...credentials, password: e.target.value })
//                   }
//                   className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="Enter your LDAP password"
//                   disabled={isLoading}
//                 />
//               </div>

//               <button
//                 type="submit"
//                 disabled={isLoading}
//                 className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//               >
//                 {isLoading ? "Signing in..." : "Sign in"}
//               </button>
//             </form>

//             <div className="mt-6 text-center">
//               <button
//                 onClick={onShowSetup}
//                 className="text-blue-400 hover:text-blue-300 text-sm"
//               >
//                 Need to configure settings?
//               </button>
//             </div>
//           </div>
//         </div>
//       </div>
//     </>
//   );
// };

// export default LoginScreen;

// import React, { useState } from 'react';
// import Notification from './Notification';
// import { useNotification } from '../hooks/useNotification';

// const LoginScreen = ({ onLogin, onShowSetup }) => {
//   const [credentials, setCredentials] = useState({ username: '', password: '' });
//   const [isLoading, setIsLoading] = useState(false);
//   const { notifications, removeNotification, showError } = useNotification();

//   const handleLogin = async (e) => {
//     e.preventDefault();

//     if (!credentials.username.trim() || !credentials.password.trim()) {
//       showError('Error', 'Please enter both username and password');
//       return;
//     }

//     setIsLoading(true);

//     try {
//       // MOCK: Gerçek LDAP yerine sahte doğrulama
//       await new Promise((res) => setTimeout(res, 1000)); // 1 sn bekleme simülasyonu

//       if (
//         credentials.username === 'admin' &&
//         credentials.password === '1234'
//       ) {
//         onLogin({
//           username: credentials.username,
//           displayName: 'Admin User',
//           authenticated: true,
//         });
//       } else {
//         showError('Login Failed', 'Invalid username or password');
//       }
//     } catch (error) {
//       showError('Connection Error', `Login failed: ${error}`);
//     } finally {
//       setIsLoading(false);
//     }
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
//         <div className="w-full max-w-md">
//           <div className="text-center mb-8">
//             <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
//               <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
//                 <path d="M12 2L2 7v10c0 5.55 3.84 9.74 9 11 5.16-1.26 9-5.45 9-11V7l-10-5z" />
//               </svg>
//             </div>
//             <h1 className="text-3xl font-bold text-white mb-2">Sign in to your account</h1>
//           </div>

//           <div className="bg-gray-800 rounded-lg p-8">
//             <form onSubmit={handleLogin} className="space-y-6">
//               <div>
//                 <label className="block text-sm font-medium text-gray-300 mb-2">Username</label>
//                 <input
//                   type="text"
//                   value={credentials.username}
//                   onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
//                   className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="Enter your username"
//                   disabled={isLoading}
//                 />
//               </div>

//               <div>
//                 <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
//                 <input
//                   type="password"
//                   value={credentials.password}
//                   onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
//                   className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   placeholder="Enter your password"
//                   disabled={isLoading}
//                 />
//               </div>

//               <button
//                 type="submit"
//                 disabled={isLoading}
//                 className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//               >
//                 {isLoading ? 'Signing in...' : 'Sign in'}
//               </button>
//             </form>

//             <div className="mt-6 text-center">
//               <button
//                 onClick={onShowSetup}
//                 className="text-blue-400 hover:text-blue-300 text-sm"
//               >
//                 Need to configure settings?
//               </button>
//             </div>
//           </div>
//         </div>
//       </div>
//     </>
//   );
// };

// export default LoginScreen;
