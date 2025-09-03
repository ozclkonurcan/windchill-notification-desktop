// src/App.tsx - SplashScreen entegreli
import React, { useState, useEffect } from "react";
import SetupWizard from "./components/SetupWizard";
import LoginScreen from "./components/LoginScreen";
import Dashboard from "./components/Dashboard";
import SplashScreen from "./components/SplashScreen"; // ✅ SplashScreen import
import { UserData } from "./types/global";
import { UserProvider, useUser } from "./components/Context/UserContext";
import ApiConfig from "./config/apiConfig";
import "./App.css";

type AppState = "splash" | "loading" | "setup" | "login" | "dashboard"; // ✅ splash state eklendi

// Ana App component'i - sadece UserProvider wrapper'ı
const App: React.FC = () => {
  return (
    <UserProvider>
      <AppContent />
    </UserProvider>
  );
};

// Asıl uygulama logic'i burada
const AppContent: React.FC = () => {
  const [appState, setAppState] = useState<AppState>("splash"); // ✅ splash ile başla
  const { user, setUser, logout } = useUser(); // Context'ten gelecek

  useEffect(() => {
    // ✅ Splash bittiğinde initialization başlatılacak
    // checkInitialState(); // Bu artık splash'tan sonra çağrılacak
  }, []);

  // ✅ Splash screen completion handler
  const handleSplashComplete = () => {
    console.log("🎬 Splash screen completed, starting initialization...");
    setAppState("loading"); // Splash sonrası loading'e geç
    // Initialization'ı başlat
    setTimeout(() => {
      checkInitialState();
    }, 100); // Kısa delay ile UI'nin güncellenmesini sağla
  };

  //#region CheckInitialState
  const checkInitialState = async () => {
    try {
      console.log("🚀 App initialization started...");

      // İlk önce config'i yükle
      await ApiConfig.loadFromConfig();
      console.log("✅ API Config loaded, Base URL:", ApiConfig.getBaseUrl());

      // Önce Electron session kontrol et
      if (window.electronAPI && window.electronAPI.getSession) {
        const sessionResult = await window.electronAPI.getSession();
        if (sessionResult.success && sessionResult.data) {
          console.log("📦 Electron session bulundu:", sessionResult.data);

          // Electron session varsa, API'ye login isteği gönder
          try {
            const loginResponse = await fetch(
              ApiConfig.getApiUrl("api/auth/login"),
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({
                  username: sessionResult.data.username,
                  // Şifre Electron'da saklanmıyor, sadece username ile session restore
                }),
              }
            );

            if (loginResponse.ok) {
              const loginResult = await loginResponse.json();
              if (loginResult.success) {
                console.log("✅ Session restored successfully");
                setUser(sessionResult.data);
                setAppState("dashboard");
                return;
              }
            }
          } catch (apiError) {
            console.warn("⚠️ API login hatası:", apiError);
          }
        }
      }

      // Session yoksa config kontrol et
      if (window.electronAPI && window.electronAPI.loadConfig) {
        const result = await window.electronAPI.loadConfig();
        if (result.success && result.config) {
          console.log("✅ Config found, proceeding to login");
          setAppState("login");
        } else {
          console.log("⚙️ Config not found, setup required");
          setAppState("setup");
        }
      } else {
        // Mock fallback
        const mockSession = localStorage.getItem("mockSession");
        if (mockSession) {
          const userData = JSON.parse(mockSession);
          console.log("📱 Mock session found");
          setUser(userData);
          setAppState("dashboard");
          return;
        }

        const mockConfig = localStorage.getItem("mockConfig");
        if (mockConfig) {
          console.log("📱 Mock config found");
          setAppState("login");
        } else {
          console.log("📱 No mock config, setup required");
          setAppState("setup");
        }
      }
    } catch (error) {
      console.error("❌ Session kontrol hatası:", error);
      setAppState("login");
    }
  };
  //#endregion

  const handleSetupComplete = () => {
    console.log("✅ Setup tamamlandı");

    if (!window.electronAPI) {
      localStorage.setItem(
        "mockConfig",
        JSON.stringify({ setupCompleted: true })
      );
    }

    setAppState("login");
  };

  const handleSetupCancel = () => {
    console.log("❌ Setup iptal edildi");
    setAppState("setup");
  };

  const handleLogin = async (userData: UserData) => {
    console.log("👤 Login başarılı:", userData);

    // Session kaydet
    if (window.electronAPI && window.electronAPI.saveSession) {
      await window.electronAPI.saveSession(userData);
    } else {
      localStorage.setItem("mockSession", JSON.stringify(userData));
    }

    setUser(userData); // Context'e set et
    setAppState("dashboard");
  };

  const handleLogout = async () => {
    console.log("👋 Logout yapıldı");
    await logout(); // Context'teki logout fonksiyonunu kullan
    setAppState("login");
  };

  const handleShowSetup = () => {
    console.log("⚙️ Setup ekranına geçiliyor");
    setAppState("setup");
  };

  // ✅ Setup required handler (from splash)
  const handleSplashSetupRequired = () => {
    console.log("⚙️ Splash detected setup required - redirecting to setup");
    setAppState("setup"); // Kritik hatalar varsa setup
  };

  // ✅ Splash state - En başta göster
  if (appState === "splash") {
    return (
      <SplashScreen
        onComplete={handleSplashComplete}
        onSetupRequired={handleSplashSetupRequired} // ✅ Setup callback
      />
    );
  }

  // Loading state - Splash sonrası initialization
  if (appState === "loading") {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white text-lg">
            PTC Notification System Başlatılıyor...
          </p>
          <p className="text-gray-400 text-sm mt-2">
            {window.electronAPI
              ? "ElectronAPI yüklendi ✅"
              : "⚠️ ElectronAPI yüklenmedi - Mock mode"}
          </p>
          <p className="text-gray-500 text-xs mt-1">
            API Config: {ApiConfig.getBaseUrl() || "Yükleniyor..."}
          </p>
        </div>
      </div>
    );
  }

  // Setup state
  if (appState === "setup") {
    return (
      <SetupWizard
        onComplete={handleSetupComplete}
        onCancel={handleSetupCancel}
      />
    );
  }

  // Login state
  if (appState === "login") {
    return <LoginScreen onLogin={handleLogin} onShowSetup={handleShowSetup} />;
  }

  // Dashboard state
  if (appState === "dashboard" && user) {
    return <Dashboard onLogout={handleLogout} />; // user prop'u kaldırdık, context'ten alacak
  }

  // Fallback
  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="text-center">
        <p className="text-red-400 text-lg">Beklenmeyen uygulama durumu</p>
        <p className="text-gray-400 text-sm mt-2">State: {appState}</p>
        <button
          onClick={() => setAppState("setup")}
          className="mt-4 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
        >
          Setup'a Git
        </button>
      </div>

      {/* Debug bilgisi (sadece development'da) */}
      {process.env.NODE_ENV === "development" && (
        <div className="fixed bottom-4 right-4 bg-black/80 text-white p-2 rounded text-xs font-mono">
          <div>
            <strong>Debug Info:</strong>
          </div>
          <div>State: {appState}</div>
          <div>User: {user ? "✅" : "❌"}</div>
          <div>ElectronAPI: {window.electronAPI ? "✅" : "❌"}</div>
          <div>API Base: {ApiConfig.getBaseUrl()}</div>
        </div>
      )}
    </div>
  );
};

export default App;

// // src/App.tsx
// import React, { useState, useEffect } from "react";
// import SetupWizard from "./components/SetupWizard";
// import LoginScreen from "./components/LoginScreen";
// import Dashboard from "./components/Dashboard";
// import { UserData } from "./types/global";
// import { UserProvider, useUser } from "./components/Context/UserContext";
// import ApiConfig from "./config/apiConfig";
// import "./App.css";

// type AppState = "loading" | "setup" | "login" | "dashboard";

// // Ana App component'i - sadece UserProvider wrapper'ı
// const App: React.FC = () => {
//   return (
//     <UserProvider>
//       <AppContent />
//     </UserProvider>
//   );
// };

// // Asıl uygulama logic'i burada
// const AppContent: React.FC = () => {
//   const [appState, setAppState] = useState<AppState>("loading");
//   const { user, setUser, logout } = useUser(); // Context'ten gelecek

//   useEffect(() => {
//     checkInitialState();
//   }, []);

//   //#region CheckInitialState
//   const checkInitialState = async () => {
//     try {
//       // İlk önce config'i yükle
//       await ApiConfig.loadFromConfig();

//       console.log("API Base URL:", ApiConfig.getBaseUrl()); // Debug

//       // Önce Electron session kontrol et
//       if (window.electronAPI && window.electronAPI.getSession) {
//         const sessionResult = await window.electronAPI.getSession();
//         if (sessionResult.success && sessionResult.data) {
//           console.log("Electron session bulundu:", sessionResult.data);

//           // Electron session varsa, API'ye login isteği gönder
//           try {
//             const loginResponse = await fetch(
//               ApiConfig.getApiUrl("api/auth/login"),
//               {
//                 method: "POST",
//                 headers: {
//                   "Content-Type": "application/json",
//                 },
//                 credentials: "include",
//                 body: JSON.stringify({
//                   username: sessionResult.data.username,
//                   // Şifre Electron'da saklanmıyor, sadece username ile session restore
//                 }),
//               }
//             );

//             if (loginResponse.ok) {
//               const loginResult = await loginResponse.json();
//               if (loginResult.success) {
//                 setUser(sessionResult.data);
//                 setAppState("dashboard");
//                 return;
//               }
//             }
//           } catch (apiError) {
//             console.warn("API login hatası:", apiError);
//           }
//         }
//       }

//       // Session yoksa config kontrol et
//       if (window.electronAPI && window.electronAPI.loadConfig) {
//         const result = await window.electronAPI.loadConfig();
//         if (result.success && result.config) {
//           setAppState("login");
//         } else {
//           setAppState("setup");
//         }
//       } else {
//         // Mock fallback
//         const mockSession = localStorage.getItem("mockSession");
//         if (mockSession) {
//           const userData = JSON.parse(mockSession);
//           setUser(userData);
//           setAppState("dashboard");
//           return;
//         }

//         const mockConfig = localStorage.getItem("mockConfig");
//         if (mockConfig) {
//           setAppState("login");
//         } else {
//           setAppState("setup");
//         }
//       }
//     } catch (error) {
//       console.error("Session kontrol hatası:", error);
//       setAppState("login");
//     }
//   };
//   // const checkInitialState = async () => {
//   //   try {
//   //     // Önce session kontrol et
//   //     if (window.electronAPI && window.electronAPI.getSession) {
//   //       const sessionResult = await window.electronAPI.getSession();
//   //       if (sessionResult.success && sessionResult.data) {
//   //         // console.log("Aktif session bulundu:", sessionResult.data);
//   //         setUser(sessionResult.data); // Context'e set et
//   //         setAppState("dashboard");
//   //         return;
//   //       }
//   //     }

//   //     // Session yoksa config kontrol et
//   //     if (window.electronAPI && window.electronAPI.loadConfig) {
//   //       const result = await window.electronAPI.loadConfig();
//   //       if (result.success && result.config) {
//   //         console.log("Config yüklendi:", result.config);
//   //         setAppState("login");
//   //       } else {
//   //         console.log("Config bulunamadı, setup gerekli");
//   //         setAppState("setup");
//   //       }
//   //     } else {
//   //       // Mock kontrol
//   //       const mockSession = localStorage.getItem("mockSession");
//   //       if (mockSession) {
//   //         const userData = JSON.parse(mockSession);
//   //         setUser(userData); // Context'e set et
//   //         setAppState("dashboard");
//   //         return;
//   //       }

//   //       const mockConfig = localStorage.getItem("mockConfig");
//   //       if (mockConfig) {
//   //         setAppState("login");
//   //       } else {
//   //         setAppState("setup");
//   //       }
//   //     }
//   //   } catch (error: unknown) {
//   //     const err = error as Error;
//   //     console.error("Config kontrol hatası:", err);
//   //     setAppState("setup");
//   //   }
//   // };
//   //#region

//   const handleSetupComplete = () => {
//     console.log("Setup tamamlandı");

//     if (!window.electronAPI) {
//       localStorage.setItem(
//         "mockConfig",
//         JSON.stringify({ setupCompleted: true })
//       );
//     }

//     setAppState("login");
//   };

//   const handleSetupCancel = () => {
//     console.log("Setup iptal edildi");
//     setAppState("setup");
//   };

//   const handleLogin = async (userData: UserData) => {
//     console.log("Login başarılı:", userData);

//     // Session kaydet
//     if (window.electronAPI && window.electronAPI.saveSession) {
//       await window.electronAPI.saveSession(userData);
//     } else {
//       localStorage.setItem("mockSession", JSON.stringify(userData));
//     }

//     setUser(userData); // Context'e set et
//     setAppState("dashboard");
//   };

//   const handleLogout = async () => {
//     console.log("Logout yapıldı");
//     await logout(); // Context'teki logout fonksiyonunu kullan
//     setAppState("login");
//   };

//   const handleShowSetup = () => {
//     console.log("Setup ekranına geçiliyor");
//     setAppState("setup");
//   };

//   // Loading state
//   if (appState === "loading") {
//     return (
//       <div className="min-h-screen bg-gray-900 flex items-center justify-center">
//         <div className="text-center">
//           <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
//           <p className="text-white text-lg">
//             Loading PTC Notification System...
//           </p>
//           <p className="text-gray-400 text-sm mt-2">
//             {window.electronAPI
//               ? "ElectronAPI yüklendi ✅"
//               : "⚠️ ElectronAPI yüklenmedi - Mock mode"}
//           </p>
//         </div>
//       </div>
//     );
//   }

//   // Setup state
//   if (appState === "setup") {
//     return (
//       <SetupWizard
//         onComplete={handleSetupComplete}
//         onCancel={handleSetupCancel}
//       />
//     );
//   }

//   // Login state
//   if (appState === "login") {
//     return <LoginScreen onLogin={handleLogin} onShowSetup={handleShowSetup} />;
//   }

//   // Dashboard state
//   if (appState === "dashboard" && user) {
//     return <Dashboard onLogout={handleLogout} />; // user prop'u kaldırdık, context'ten alacak
//   }

//   // Fallback
//   return (
//     <div className="min-h-screen bg-gray-900 flex items-center justify-center">
//       <div className="text-center">
//         <p className="text-red-400 text-lg">Unexpected application state</p>
//         <button
//           onClick={() => setAppState("setup")}
//           className="mt-4 bg-blue-600 text-white px-4 py-2 rounded"
//         >
//           Go to Setup
//         </button>
//       </div>
//     </div>
//   );
// };

// export default App;
