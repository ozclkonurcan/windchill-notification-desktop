//02.09.2025
// src/components/steps/SQLConfigStep.tsx
import React, { useState } from "react";
import { SqlConfig } from "../../types/global";

interface SQLConfigStepProps {
  config: SqlConfig;
  updateConfig: (field: string, value: string | number | boolean) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
}

const SQLConfigStep: React.FC<SQLConfigStepProps> = ({
  config,
  updateConfig,
  showSuccess,
  showError,
  showWarning,
}) => {
  const [isTestingConnection, setIsTestingConnection] =
    useState<boolean>(false);
  const [testPassed, setTestPassed] = useState<boolean>(false);

  const handleTestConnection = async () => {
    if (
      !config.host ||
      !config.database ||
      !config.username ||
      !config.password
    ) {
      showWarning("Eksik Bilgi", "Lütfen zorunlu alanları doldurun.");
      setTestPassed(false);
      return;
    }

    setIsTestingConnection(true);

    try {
      let result: { success: boolean; message?: string; error?: string };

      // ElectronAPI kontrolü
      if (window.electronAPI && window.electronAPI.testSqlConnection) {
        result = await window.electronAPI.testSqlConnection({
          host: config.host,
          port: Number(config.port),
          database: config.database,
          schema: config.schema,
          username: config.username,
          password: config.password,
          dbType: config.type || "server",
        });
      } else {
        console.warn("ElectronAPI yok, mock test yapılıyor");
        await new Promise((resolve) => setTimeout(resolve, 1000));

        if (
          config.host.includes("localhost") ||
          config.host.includes("127.0.0.1")
        ) {
          result = { success: true, message: "Mock test başarılı (localhost)" };
        } else {
          result = {
            success: false,
            error: "Mock test - Sadece localhost test edilebilir",
          };
        }
      }

      if (result.success) {
        showSuccess(
          "Bağlantı Başarılı",
          result.message || "SQL Server bağlantısı başarılı!"
        );
        setTestPassed(true);
      } else {
        showError(
          "Bağlantı Başarısız",
          result.error || "SQL Server bağlantısı kurulamadı."
        );
        setTestPassed(false);
      }
    } catch (error: unknown) {
      const err = error as Error;
      showError(
        "Bağlantı Hatası",
        `Bağlantı testi başarısız: ${err.message || err}`
      );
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
        <h2 className="text-lg font-semibold text-white mb-2">
          SQL Server Yapılandırması
        </h2>
        <p className="text-xs text-gray-400 mb-3">
          SQL Server bağlantı ayarlarınızı yapılandırın
        </p>
      </div>

      <div className="space-y-3">
        {/* Connection Type */}
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Bağlantı Türü
          </label>
          <select
            value={config.type || "server"}
            onChange={(e) => handleUpdateConfig("type", e.target.value)}
            className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="server">SQL Server</option>
            <option value="azure">Azure SQL</option>
          </select>
        </div>

        {/* Server Host and Port */}
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Sunucu Host <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={config.host}
              onChange={(e) => handleUpdateConfig("host", e.target.value)}
              placeholder="localhost"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Port
            </label>
            <input
              type="number"
              value={config.port}
              onChange={(e) => handleUpdateConfig("port", e.target.value)}
              placeholder="1433"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Database and Schema */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Veritabanı Adı <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={config.database}
              onChange={(e) => handleUpdateConfig("database", e.target.value)}
              placeholder="MyDatabase"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Şema
            </label>
            <input
              type="text"
              value={config.schema}
              onChange={(e) => handleUpdateConfig("schema", e.target.value)}
              placeholder="dbo"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Username and Password */}
        <div className="space-y-2">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Kullanıcı Adı <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={config.username}
              onChange={(e) => handleUpdateConfig("username", e.target.value)}
              placeholder="SQL kullanıcı adı"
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
              placeholder="SQL şifre"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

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
                Bağlantı testi başarılı!
              </span>
            </div>
          </div>
        )}

        {/* Test Button */}
        <div className="pt-2">
          <button
            onClick={handleTestConnection}
            disabled={isTestingConnection}
            className="w-full px-3 py-2 text-sm bg-green-600 text-white rounded font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTestingConnection ? "Test Ediliyor..." : "Bağlantıyı Test Et"}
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

export default SQLConfigStep;
// // src/components/steps/SQLConfigStep.tsx
// import React, { useState } from "react";
// import { SqlConfig } from "../../types/global";

// // src/components/steps/SQLConfigStep.tsx (başında)

// interface SQLConfigStepProps {
//   config: SqlConfig;
//   updateConfig: (field: string, value: string | number | boolean) => void;
//   showSuccess: (title: string, message: string) => void;
//   showError: (title: string, message: string) => void;
//   showWarning: (title: string, message: string) => void;
// }
// // Global declare'ı kaldır, sadece component'i kullan

// const SQLConfigStep: React.FC<SQLConfigStepProps> = ({
//   config,
//   updateConfig,
//   showSuccess,
//   showError,
//   showWarning,
// }) => {
//   const [isTestingConnection, setIsTestingConnection] =
//     useState<boolean>(false);
//   const [testPassed, setTestPassed] = useState<boolean>(false);

//   const handleTestConnection = async () => {
//     if (
//       !config.host ||
//       !config.database ||
//       !config.username ||
//       !config.password
//     ) {
//       showWarning("Eksik Bilgi", "Lütfen zorunlu alanları doldurun.");
//       setTestPassed(false);
//       return;
//     }

//     setIsTestingConnection(true);

//     try {
//       let result: { success: boolean; message?: string; error?: string };

//       // ElectronAPI kontrolü
//       if (window.electronAPI && window.electronAPI.testSqlConnection) {
//         // Gerçek test
//         result = await window.electronAPI.testSqlConnection({
//           host: config.host,
//           port: Number(config.port),
//           database: config.database,
//           schema: config.schema,
//           username: config.username,
//           password: config.password,
//           dbType: config.type || "server",
//         });
//       } else {
//         // Mock test (geçici - development için)
//         console.warn("ElectronAPI yok, mock test yapılıyor");
//         await new Promise((resolve) => setTimeout(resolve, 1000)); // 1 sn simülasyon

//         // Basit host kontrolü
//         if (
//           config.host.includes("localhost") ||
//           config.host.includes("127.0.0.1")
//         ) {
//           result = { success: true, message: "Mock test başarılı (localhost)" };
//         } else {
//           result = {
//             success: false,
//             error: "Mock test - Sadece localhost test edilebilir",
//           };
//         }
//       }

//       if (result.success) {
//         showSuccess(
//           "Bağlantı Başarılı",
//           result.message || "SQL Server bağlantısı başarılı!"
//         );
//         setTestPassed(true);
//       } else {
//         showError(
//           "Bağlantı Başarısız",
//           result.error || "SQL Server bağlantısı kurulamadı."
//         );
//         setTestPassed(false);
//       }
//     } catch (error: unknown) {
//       const err = error as Error;
//       showError(
//         "Bağlantı Hatası",
//         `Bağlantı testi başarısız: ${err.message || err}`
//       );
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
//     <div className="space-y-6">
//       <div>
//         <h2 className="text-xl font-semibold text-white mb-4">
//           SQL Server Configuration
//         </h2>
//         <p className="text-gray-400 mb-6">
//           Configure your SQL Server connection settings
//         </p>
//       </div>

//       <div className="grid grid-cols-2 gap-4">
//         <div className="col-span-2">
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Connection Type
//           </label>
//           <select
//             value={config.type || "server"}
//             onChange={(e) => handleUpdateConfig("type", e.target.value)}
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
//           >
//             <option value="server">SQL Server</option>
//             <option value="azure">Azure SQL</option>
//           </select>
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Server Host <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="text"
//             value={config.host}
//             onChange={(e) => handleUpdateConfig("host", e.target.value)}
//             placeholder="e.g., localhost or server.domain.com"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Port
//           </label>
//           <input
//             type="number"
//             value={config.port}
//             onChange={(e) => handleUpdateConfig("port", e.target.value)}
//             placeholder="1433"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Database Name <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="text"
//             value={config.database}
//             onChange={(e) => handleUpdateConfig("database", e.target.value)}
//             placeholder="e.g., MyDatabase"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Schema
//           </label>
//           <input
//             type="text"
//             value={config.schema}
//             onChange={(e) => handleUpdateConfig("schema", e.target.value)}
//             placeholder="dbo"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Username <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="text"
//             value={config.username}
//             onChange={(e) => handleUpdateConfig("username", e.target.value)}
//             placeholder="SQL username"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Password <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="password"
//             value={config.password}
//             onChange={(e) => handleUpdateConfig("password", e.target.value)}
//             placeholder="SQL password"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>
//       </div>

//       {/* Test Durumu Göstergesi */}
//       {testPassed && (
//         <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
//           <div className="flex items-center gap-3">
//             <svg
//               className="w-5 h-5 text-green-500"
//               fill="currentColor"
//               viewBox="0 0 24 24"
//             >
//               <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//             </svg>
//             <span className="text-green-400 font-medium">
//               Bağlantı testi başarılı!
//             </span>
//           </div>
//         </div>
//       )}

//       <div className="flex justify-between items-center pt-4">
//         <div className="text-sm text-gray-400">
//           {window.electronAPI
//             ? "ElectronAPI yüklendi ✅"
//             : "⚠️ ElectronAPI yüklenmedi - Test çalışmayabilir"}
//         </div>

//         <button
//           onClick={handleTestConnection}
//           disabled={isTestingConnection}
//           className="px-4 py-2 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
//         >
//           {isTestingConnection ? "Testing..." : "Test Connection"}
//         </button>
//       </div>
//     </div>
//   );
// };

// export default SQLConfigStep;

//ÇOK ESKI VERSIYON
// // src/components/steps/SQLConfigStep.jsx
// import React, { useState } from 'react';

// const SQLConfigStep = ({ config, updateConfig, showSuccess, showError, showWarning, onTestPassed }) => {
//   const [isTestingConnection, setIsTestingConnection] = useState(false);

//   const handleTestConnection = async () => {
//     if (!config.host || !config.database || !config.username || !config.password) {
//       showWarning('Eksik Bilgi', 'Lütfen zorunlu alanları doldurun.');
//       onTestPassed(false);
//       return;
//     }

//     setIsTestingConnection(true);

//     try {
//       // Electron preload ile ana sürece bağlanıyoruz
//       const result = await window.electronAPI.testSqlConnection({
//         host: config.host,
//         port: Number(config.port),
//         database: config.database,
//         schema: config.schema,
//         username: config.username,
//         password: config.password,
//         dbType: config.type,
//       });

//       if (result.success) {
//         showSuccess('Bağlantı Başarılı', result.message || 'SQL Server bağlantısı başarılı!');
//         onTestPassed(true);
//       } else {
//         showError('Bağlantı Başarısız', result.error || 'SQL Server bağlantısı kurulamadı.');
//         onTestPassed(false);
//       }
//     } catch (error) {
//       showError('Bağlantı Hatası', `Bağlantı testi başarısız: ${error.message || error}`);
//       onTestPassed(false);
//     } finally {
//       setIsTestingConnection(false);
//     }
//   };
//   return (
//     <div className="space-y-6">
//       <div>
//         <h2 className="text-xl font-semibold text-white mb-4">SQL Server Configuration</h2>
//         <p className="text-gray-400 mb-6">Configure your SQL Server connection settings</p>
//       </div>

//       <div className="grid grid-cols-2 gap-4">
//         <div className="col-span-2">
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Connection Type
//           </label>
//           <select
//             value={config.type}
//             onChange={(e) => updateConfig('type', e.target.value)}
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
//           >
//             <option value="server">SQL Server</option>
//             <option value="azure">Azure SQL</option>
//           </select>
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Server Host <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="text"
//             value={config.host}
//             onChange={(e) => updateConfig('host', e.target.value)}
//             placeholder="e.g., localhost or server.domain.com"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Port
//           </label>
//           <input
//             type="number"
//             value={config.port}
//             onChange={(e) => updateConfig('port', e.target.value)}
//             placeholder="1433"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Database Name <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="text"
//             value={config.database}
//             onChange={(e) => updateConfig('database', e.target.value)}
//             placeholder="e.g., MyDatabase"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Schema
//           </label>
//           <input
//             type="text"
//             value={config.schema}
//             onChange={(e) => updateConfig('schema', e.target.value)}
//             placeholder="dbo"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Username <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="text"
//             value={config.username}
//             onChange={(e) => updateConfig('username', e.target.value)}
//             placeholder="SQL username"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>

//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-2">
//             Password <span className="text-red-400">*</span>
//           </label>
//           <input
//             type="password"
//             value={config.password}
//             onChange={(e) => updateConfig('password', e.target.value)}
//             placeholder="SQL password"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
//           />
//         </div>
//       </div>

//       <div className="flex justify-end pt-4">
//         <button
//           onClick={handleTestConnection}
//           disabled={isTestingConnection}
//           className="px-4 py-2 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
//         >
//           {isTestingConnection ? 'Testing...' : 'Test Connection'}
//         </button>
//       </div>

//     </div>
//   );
// };

// export default SQLConfigStep;
