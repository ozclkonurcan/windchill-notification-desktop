//02.09.2025
// src/components/steps/APIConfigStep.tsx
import React, { useState } from "react";
import { ApiConfig } from "../../types/global";

interface APIConfigStepProps {
  config: ApiConfig;
  updateConfig: (field: string, value: string | number | boolean) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
}

const APIConfigStep: React.FC<APIConfigStepProps> = ({
  config,
  updateConfig,
  showSuccess,
  showError,
  showWarning,
}) => {
  const [isTestingConnection, setIsTestingConnection] =
    useState<boolean>(false);
  const [testPassed, setTestPassed] = useState<boolean>(false);

  const testAPIConnection = async () => {
    if (!config.url.trim()) {
      showWarning("Eksik Bilgi", "API URL'si gereklidir");
      setTestPassed(false);
      return;
    }

    // Auth type kontrolü
    if (
      config.authType === "basic" &&
      (!config.username.trim() || !config.password.trim())
    ) {
      showWarning(
        "Eksik Bilgi",
        "Temel kimlik doğrulama için kullanıcı adı ve şifre gereklidir"
      );
      setTestPassed(false);
      return;
    }

    if (config.authType === "bearer" && !config.token.trim()) {
      showWarning(
        "Eksik Bilgi",
        "Bearer kimlik doğrulama için token gereklidir"
      );
      setTestPassed(false);
      return;
    }

    setIsTestingConnection(true);

    try {
      let result: { success: boolean; message?: string; error?: string };

      // ElectronAPI kontrolü
      if (window.electronAPI && window.electronAPI.testApiConnection) {
        // ✅ Gerçek test
        result = await window.electronAPI.testApiConnection({
          url: config.url,
          authType: config.authType,
          username: config.username,
          password: config.password,
          token: config.token,
        });
      } else {
        // Mock test (fallback)
        console.warn("ElectronAPI yok, mock test yapılıyor");
        await new Promise((resolve) => setTimeout(resolve, 1000));

        // Basit URL kontrolü
        try {
          new URL(config.url);
          result = {
            success: true,
            message: "Mock API bağlantısı başarılı!",
          };
        } catch {
          result = { success: false, error: "Geçersiz URL formatı" };
        }
      }

      if (result.success) {
        showSuccess(
          "API Bağlantısı Başarılı!",
          result.message || "API bağlantısı başarılı!"
        );
        setTestPassed(true);
      } else {
        showError(
          "API Bağlantısı Başarısız",
          result.error || "API bağlantısı kurulamadı."
        );
        setTestPassed(false);
      }
    } catch (error: unknown) {
      const err = error as Error;
      showError("Bağlantı Hatası", `API test başarısız: ${err.message || err}`);
      setTestPassed(false);
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleUpdateConfig = (field: string, value: string) => {
    if (updateConfig) {
      updateConfig(field, value);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-bold text-white mb-2">
          API Yapılandırması
        </h2>
        <p className="text-xs text-gray-400">
          API endpoint ve kimlik doğrulama ayarlarını yapılandırın
        </p>
      </div>

      <div className="space-y-3">
        {/* API URL */}
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            API URL <span className="text-red-400">*</span>
          </label>
          <input
            type="url"
            value={config.url}
            onChange={(e) => handleUpdateConfig("url", e.target.value)}
            placeholder="https://api.example.com/v1"
            className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Authentication Type */}
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Kimlik Doğrulama Türü
          </label>
          <select
            value={config.authType}
            onChange={(e) => handleUpdateConfig("authType", e.target.value)}
            className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="none">Kimlik Doğrulama Yok</option>
            <option value="basic">Temel Kimlik Doğrulama</option>
            <option value="bearer">Bearer Token</option>
          </select>
        </div>

        {/* Basic Authentication Fields */}
        {config.authType === "basic" && (
          <div className="space-y-2">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">
                Kullanıcı Adı <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={config.username}
                onChange={(e) => handleUpdateConfig("username", e.target.value)}
                placeholder="API kullanıcı adı"
                className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">
                Şifre <span className="text-red-400">*</span>
              </label>
              <input
                type="password"
                value={config.password}
                onChange={(e) => handleUpdateConfig("password", e.target.value)}
                placeholder="API şifre"
                className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* Bearer Token Field */}
        {config.authType === "bearer" && (
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Bearer Token <span className="text-red-400">*</span>
            </label>
            <textarea
              value={config.token}
              onChange={(e) => handleUpdateConfig("token", e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              rows={2}
              className="w-full px-2 py-1.5 text-xs bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          </div>
        )}

        {/* Test Success Indicator */}
        {testPassed && (
          <div className="bg-green-900/20 border border-green-700 rounded p-2">
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-green-500 flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="text-green-400 text-xs font-medium">
                API bağlantı testi başarılı!
              </span>
            </div>
          </div>
        )}

        {/* API Info */}
        <div className="bg-blue-900/20 border border-blue-700 rounded p-2">
          <h3 className="text-blue-400 font-medium text-xs mb-1">
            API Bilgileri
          </h3>
          <ul className="text-xs text-blue-200 space-y-1">
            <li>• Bu API dış entegrasyonlar için kullanılacak</li>
            <li>
              • API endpoint'inin ağınızdan erişilebilir olduğundan emin olun
            </li>
            <li>• Bir sonraki adıma geçmeden önce bağlantıyı test edin</li>
          </ul>
        </div>

        {/* Test Button */}
        <div className="pt-2">
          <button
            onClick={testAPIConnection}
            disabled={isTestingConnection}
            className="w-full px-3 py-2 text-sm bg-green-600 hover:bg-green-700 text-white font-medium rounded focus:outline-none focus:ring-1 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTestingConnection
              ? "API Test Ediliyor..."
              : "API Bağlantısını Test Et"}
          </button>
        </div>

        {/* API Status */}
        <div className="text-xs text-center text-gray-400">
          {window.electronAPI
            ? "ElectronAPI yüklendi ✅"
            : "⚠️ ElectronAPI yüklenmedi"}
        </div>
      </div>
    </div>
  );
};

export default APIConfigStep;
// // src/components/steps/APIConfigStep.tsx
// import React, { useState } from "react";
// import { ApiConfig } from "../../types/global";

// interface APIConfigStepProps {
//   config: ApiConfig;
//   updateConfig: (field: string, value: string | number | boolean) => void;
//   showSuccess: (title: string, message: string) => void;
//   showError: (title: string, message: string) => void;
//   showWarning: (title: string, message: string) => void;
// }

// const APIConfigStep: React.FC<APIConfigStepProps> = ({
//   config,
//   updateConfig,
//   showSuccess,
//   showError,
//   showWarning,
// }) => {
//   const [isTestingConnection, setIsTestingConnection] =
//     useState<boolean>(false);
//   const [testPassed, setTestPassed] = useState<boolean>(false);

//   const testAPIConnection = async () => {
//     if (!config.url.trim()) {
//       showWarning("Missing Information", "API URL is required");
//       setTestPassed(false);
//       return;
//     }

//     // Auth type kontrolü
//     if (
//       config.authType === "basic" &&
//       (!config.username.trim() || !config.password.trim())
//     ) {
//       showWarning(
//         "Missing Information",
//         "Username and password are required for basic authentication"
//       );
//       setTestPassed(false);
//       return;
//     }

//     if (config.authType === "bearer" && !config.token.trim()) {
//       showWarning(
//         "Missing Information",
//         "Token is required for bearer authentication"
//       );
//       setTestPassed(false);
//       return;
//     }

//     setIsTestingConnection(true);

//     try {
//       let result: { success: boolean; message?: string; error?: string };

//       // ElectronAPI kontrolü
//       if (window.electronAPI && window.electronAPI.testApiConnection) {
//         // ✅ Gerçek test
//         result = await window.electronAPI.testApiConnection({
//           url: config.url,
//           authType: config.authType,
//           username: config.username,
//           password: config.password,
//           token: config.token,
//         });
//       } else {
//         // Mock test (fallback)
//         console.warn("ElectronAPI yok, mock test yapılıyor");
//         await new Promise((resolve) => setTimeout(resolve, 1000));

//         // Basit URL kontrolü
//         try {
//           new URL(config.url);
//           result = {
//             success: true,
//             message: "Mock API connection successful!",
//           };
//         } catch {
//           result = { success: false, error: "Invalid URL format" };
//         }
//       }

//       if (result.success) {
//         showSuccess(
//           "API Connection Successful!",
//           result.message || "API bağlantısı başarılı!"
//         );
//         setTestPassed(true);
//       } else {
//         showError(
//           "API Connection Failed",
//           result.error || "API bağlantısı kurulamadı."
//         );
//         setTestPassed(false);
//       }
//     } catch (error: unknown) {
//       const err = error as Error;
//       showError("Connection Error", `API test failed: ${err.message || err}`);
//       setTestPassed(false);
//     } finally {
//       setIsTestingConnection(false);
//     }
//   };

//   const handleUpdateConfig = (field: string, value: string) => {
//     if (updateConfig) {
//       updateConfig(field, value);
//     }
//   };

//   return (
//     <div>
//       <div className="mb-6">
//         <h2 className="text-xl font-bold text-white mb-2">API Configuration</h2>
//         <p className="text-gray-400">
//           Configure your API endpoint and authentication
//         </p>
//       </div>

//       <div className="space-y-4">
//         {/* API URL */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">
//             API URL <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="url"
//             value={config.url}
//             onChange={(e) => handleUpdateConfig("url", e.target.value)}
//             placeholder="https://api.example.com/v1"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>

//         {/* Authentication Type */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">
//             Authentication Type
//           </label>
//           <select
//             value={config.authType}
//             onChange={(e) => handleUpdateConfig("authType", e.target.value)}
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           >
//             <option value="none">No Authentication</option>
//             <option value="basic">Basic Authentication</option>
//             <option value="bearer">Bearer Token</option>
//           </select>
//         </div>

//         {/* Basic Authentication Fields */}
//         {config.authType === "basic" && (
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//             <div>
//               <label className="block text-sm font-medium text-gray-300 mb-1">
//                 Username <span className="text-red-400">*</span>
//               </label>
//               <input
//                 type="text"
//                 value={config.username}
//                 onChange={(e) => handleUpdateConfig("username", e.target.value)}
//                 placeholder="API username"
//                 className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//               />
//             </div>

//             <div>
//               <label className="block text-sm font-medium text-gray-300 mb-1">
//                 Password <span className="text-red-400">*</span>
//               </label>
//               <input
//                 type="password"
//                 value={config.password}
//                 onChange={(e) => handleUpdateConfig("password", e.target.value)}
//                 placeholder="API password"
//                 className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//               />
//             </div>
//           </div>
//         )}

//         {/* Bearer Token Field */}
//         {config.authType === "bearer" && (
//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">
//               Bearer Token <span className="text-red-400">*</span>
//             </label>
//             <textarea
//               value={config.token}
//               onChange={(e) => handleUpdateConfig("token", e.target.value)}
//               placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
//               rows={3}
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
//             />
//           </div>
//         )}

//         {/* Test Durumu Göstergesi */}
//         {testPassed && (
//           <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
//             <div className="flex items-center gap-3">
//               <svg
//                 className="w-5 h-5 text-green-500"
//                 fill="currentColor"
//                 viewBox="0 0 24 24"
//               >
//                 <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//               <span className="text-green-400 font-medium">
//                 API bağlantı testi başarılı!
//               </span>
//             </div>
//           </div>
//         )}

//         {/* API Info */}
//         <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
//           <h3 className="text-blue-400 font-medium mb-2">API Information</h3>
//           <ul className="text-sm text-blue-200 space-y-1">
//             <li>• This API will be used for external integrations</li>
//             <li>
//               • Make sure the API endpoint is accessible from your network
//             </li>
//             <li>• Test the connection before proceeding to the next step</li>
//           </ul>
//         </div>

//         {/* Test Button */}
//         <div className="flex justify-between items-center pt-4">
//           <div className="text-sm text-gray-400">
//             {window.electronAPI
//               ? "ElectronAPI yüklendi ✅"
//               : "⚠️ ElectronAPI yüklenmedi - Test çalışmayabilir"}
//           </div>

//           <button
//             onClick={testAPIConnection}
//             disabled={isTestingConnection}
//             className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             {isTestingConnection ? "Testing API..." : "Test API Connection"}
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default APIConfigStep;

//ÇOK ESKI VERSİYON

// import React, { useState } from 'react';

// const APIConfigStep = ({ config, updateConfig, showSuccess, showError }) => {
//   const [isTestingConnection, setIsTestingConnection] = useState(false);

//   const testAPIConnection = async () => {
//     if (!config.url.trim()) {
//       showError('Error', 'API URL cannot be empty');
//       return;
//     }

//     if (config.authType === 'basic' && (!config.username.trim() || !config.password.trim())) {
//       showError('Error', 'Username and password required for basic auth');
//       return;
//     }

//     if (config.authType === 'token' && !config.token.trim()) {
//       showError('Error', 'Token required for token auth');
//       return;
//     }

//     setIsTestingConnection(true);

//     try {
//       // Mock async işlem, gerçek invoke çağrısı yok
//       const result = await new Promise((resolve) =>
//         setTimeout(() => resolve({ success: true, message: 'Mock API connection successful!' }), 1000)
//       );

//       if (result.success) {
//         showSuccess('API Connection Successful!', result.message);
//       } else {
//         showError('API Connection Error', result.error || 'Unknown error');
//       }
//     } catch (error) {
//       showError('Connection Error', `API test failed: ${error}`);
//     } finally {
//       setIsTestingConnection(false);
//     }
//   };

//   return (
//     <div>
//       <div className="mb-6">
//         <h2 className="text-xl font-bold text-white mb-2">API Configuration</h2>
//         <p className="text-gray-400">Configure your API endpoint settings</p>
//       </div>

//       <div className="space-y-4">
//         {/* API URL */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">API URL *</label>
//           <input
//             type="url"
//             value={config.url}
//             onChange={(e) => updateConfig('url', e.target.value)}
//             placeholder="https://api.company.com/v1"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>

//         {/* Auth Type */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">Authentication Type</label>
//           <select
//             value={config.authType}
//             onChange={(e) => updateConfig('authType', e.target.value)}
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           >
//             <option value="none">No Authentication</option>
//             <option value="basic">Basic Auth</option>
//             <option value="token">Bearer Token</option>
//           </select>
//         </div>

//         {/* Basic Auth Fields */}
//         {config.authType === 'basic' && (
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//             <div>
//               <label className="block text-sm font-medium text-gray-300 mb-1">Username *</label>
//               <input
//                 type="text"
//                 value={config.username}
//                 onChange={(e) => updateConfig('username', e.target.value)}
//                 placeholder="api_user"
//                 className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//               />
//             </div>

//             <div>
//               <label className="block text-sm font-medium text-gray-300 mb-1">Password *</label>
//               <input
//                 type="password"
//                 value={config.password}
//                 onChange={(e) => updateConfig('password', e.target.value)}
//                 placeholder="••••••••"
//                 className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//               />
//             </div>
//           </div>
//         )}

//         {/* Token Field */}
//         {config.authType === 'token' && (
//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">Bearer Token *</label>
//             <textarea
//               value={config.token}
//               onChange={(e) => updateConfig('token', e.target.value)}
//               placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
//               rows={3}
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>
//         )}

//         {/* Test Button */}
//         <div className="pt-4">
//           <button
//             onClick={testAPIConnection}
//             disabled={isTestingConnection}
//             className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             {isTestingConnection ? 'Testing API...' : 'Test API Connection'}
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default APIConfigStep;
