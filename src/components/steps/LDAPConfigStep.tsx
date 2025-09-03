//02.09.2025
// src/components/steps/LDAPConfigStep.tsx
import React, { useState } from "react";
import { LdapConfig } from "../../types/global";

interface LDAPConfigStepProps {
  config: LdapConfig;
  updateConfig: (field: string, value: string | number | boolean) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
}

const LDAPConfigStep: React.FC<LDAPConfigStepProps> = ({
  config,
  updateConfig,
  showSuccess,
  showError,
}) => {
  const [isTestingConnection, setIsTestingConnection] =
    useState<boolean>(false);
  const [testPassed, setTestPassed] = useState<boolean>(false);

  const testLDAPConnection = async () => {
    if (!config.server.trim()) {
      showError("Hata", "LDAP sunucusu boş olamaz");
      setTestPassed(false);
      return;
    }

    if (!config.baseDN.trim()) {
      showError("Hata", "Base DN boş olamaz");
      setTestPassed(false);
      return;
    }

    if (!config.adminDN.trim()) {
      showError("Hata", "Admin DN boş olamaz");
      setTestPassed(false);
      return;
    }

    if (!config.adminPassword.trim()) {
      showError("Hata", "Admin şifresi boş olamaz");
      setTestPassed(false);
      return;
    }

    setIsTestingConnection(true);

    try {
      let result: { success: boolean; message?: string; error?: string };

      // ElectronAPI kontrolü
      if (window.electronAPI && window.electronAPI.testLdapConnection) {
        // ✅ Gerçek test
        result = await window.electronAPI.testLdapConnection({
          server: config.server,
          port: Number(config.port) || 389,
          baseDN: config.baseDN,
          userDN: config.userDN,
          adminDN: config.adminDN,
          adminPassword: config.adminPassword,
        });
      } else {
        // Mock test (fallback)
        console.warn("ElectronAPI yok, mock test yapılıyor");
        await new Promise((resolve) => setTimeout(resolve, 1000));
        result = { success: true, message: "Mock LDAP bağlantısı başarılı!" };
      }

      if (result.success) {
        showSuccess(
          "LDAP Bağlantısı Başarılı!",
          result.message || "LDAP bağlantısı başarılı!"
        );
        setTestPassed(true);
      } else {
        showError(
          "LDAP Bağlantı Hatası",
          result.error || "LDAP bağlantısı kurulamadı."
        );
        setTestPassed(false);
      }
    } catch (error: unknown) {
      const err = error as Error;
      showError(
        "Bağlantı Hatası",
        `LDAP test başarısız: ${err.message || err}`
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
        <h2 className="text-lg font-bold text-white mb-2">
          LDAP Yapılandırması
        </h2>
        <p className="text-xs text-gray-400">
          LDAP/Active Directory ayarlarınızı yapılandırın
        </p>
      </div>

      <div className="space-y-3">
        {/* Server and Port */}
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-gray-300 mb-1">
              LDAP Sunucu <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={config.server}
              onChange={(e) => handleUpdateConfig("server", e.target.value)}
              placeholder="ldap.company.com"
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
              placeholder="389"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Base DN */}
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Base DN <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            value={config.baseDN}
            onChange={(e) => handleUpdateConfig("baseDN", e.target.value)}
            placeholder="DC=company,DC=com"
            className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* User DN */}
        <div>
          <label className="block text-xs font-medium text-gray-300 mb-1">
            Kullanıcı DN
          </label>
          <input
            type="text"
            value={config.userDN}
            onChange={(e) => handleUpdateConfig("userDN", e.target.value)}
            placeholder="OU=Users,DC=company,DC=com"
            className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Admin Credentials */}
        <div className="space-y-2">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Admin DN <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={config.adminDN}
              onChange={(e) => handleUpdateConfig("adminDN", e.target.value)}
              placeholder="CN=admin,DC=company,DC=com"
              className="w-full px-2 py-1.5 text-sm bg-gray-700 border border-gray-600 rounded text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1">
              Admin Şifresi <span className="text-red-400">*</span>
            </label>
            <input
              type="password"
              value={config.adminPassword}
              onChange={(e) =>
                handleUpdateConfig("adminPassword", e.target.value)
              }
              placeholder="••••••••"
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
                LDAP bağlantı testi başarılı!
              </span>
            </div>
          </div>
        )}

        {/* Test Button */}
        <div className="pt-2">
          <button
            onClick={testLDAPConnection}
            disabled={isTestingConnection}
            className="w-full px-3 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium rounded focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTestingConnection
              ? "LDAP Test Ediliyor..."
              : "LDAP Bağlantısını Test Et"}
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

export default LDAPConfigStep;
// // src/components/steps/LDAPConfigStep.tsx
// import React, { useState } from "react";
// import { LdapConfig } from "../../types/global";

// interface LDAPConfigStepProps {
//   config: LdapConfig;
//   updateConfig: (field: string, value: string | number | boolean) => void;
//   showSuccess: (title: string, message: string) => void;
//   showError: (title: string, message: string) => void;
//   showWarning: (title: string, message: string) => void;
// }

// const LDAPConfigStep: React.FC<LDAPConfigStepProps> = ({
//   config,
//   updateConfig,
//   showSuccess,
//   showError,
// }) => {
//   const [isTestingConnection, setIsTestingConnection] =
//     useState<boolean>(false);
//   const [testPassed, setTestPassed] = useState<boolean>(false);

//   const testLDAPConnection = async () => {
//     if (!config.server.trim()) {
//       showError("Error", "LDAP server cannot be empty");
//       setTestPassed(false);
//       return;
//     }

//     if (!config.baseDN.trim()) {
//       showError("Error", "Base DN cannot be empty");
//       setTestPassed(false);
//       return;
//     }

//     if (!config.adminDN.trim()) {
//       showError("Error", "Admin DN cannot be empty");
//       setTestPassed(false);
//       return;
//     }

//     if (!config.adminPassword.trim()) {
//       showError("Error", "Admin password cannot be empty");
//       setTestPassed(false);
//       return;
//     }

//     setIsTestingConnection(true);

//     try {
//       let result: { success: boolean; message?: string; error?: string };

//       // ElectronAPI kontrolü
//       if (window.electronAPI && window.electronAPI.testLdapConnection) {
//         // ✅ Gerçek test
//         result = await window.electronAPI.testLdapConnection({
//           server: config.server,
//           port: Number(config.port) || 389,
//           baseDN: config.baseDN,
//           userDN: config.userDN,
//           adminDN: config.adminDN,
//           adminPassword: config.adminPassword,
//         });
//       } else {
//         // Mock test (fallback)
//         console.warn("ElectronAPI yok, mock test yapılıyor");
//         await new Promise((resolve) => setTimeout(resolve, 1000));
//         result = { success: true, message: "Mock LDAP connection successful!" };
//       }

//       if (result.success) {
//         showSuccess(
//           "LDAP Connection Successful!",
//           result.message || "LDAP bağlantısı başarılı!"
//         );
//         setTestPassed(true);
//       } else {
//         showError(
//           "LDAP Connection Error",
//           result.error || "LDAP bağlantısı kurulamadı."
//         );
//         setTestPassed(false);
//       }
//     } catch (error: unknown) {
//       const err = error as Error;
//       showError("Connection Error", `LDAP test failed: ${err.message || err}`);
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
//         <h2 className="text-xl font-bold text-white mb-2">
//           LDAP Configuration
//         </h2>
//         <p className="text-gray-400">
//           Configure your LDAP/Active Directory settings
//         </p>
//       </div>

//       <div className="space-y-4">
//         {/* Server and Port */}
//         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">
//               LDAP Server *
//             </label>
//             <input
//               type="text"
//               value={config.server}
//               onChange={(e) => handleUpdateConfig("server", e.target.value)}
//               placeholder="ldap.company.com or 192.168.1.100"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">
//               Port
//             </label>
//             <input
//               type="number"
//               value={config.port}
//               onChange={(e) => handleUpdateConfig("port", e.target.value)}
//               placeholder="389 (LDAP) or 636 (LDAPS)"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>
//         </div>

//         {/* Base DN */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">
//             Base DN *
//           </label>
//           <input
//             type="text"
//             value={config.baseDN}
//             onChange={(e) => handleUpdateConfig("baseDN", e.target.value)}
//             placeholder="DC=company,DC=com"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>

//         {/* User DN */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">
//             User DN
//           </label>
//           <input
//             type="text"
//             value={config.userDN}
//             onChange={(e) => handleUpdateConfig("userDN", e.target.value)}
//             placeholder="OU=Users,DC=company,DC=com"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>

//         {/* Admin Credentials */}
//         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">
//               Admin DN *
//             </label>
//             <input
//               type="text"
//               value={config.adminDN}
//               onChange={(e) => handleUpdateConfig("adminDN", e.target.value)}
//               placeholder="CN=admin,DC=company,DC=com"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">
//               Admin Password *
//             </label>
//             <input
//               type="password"
//               value={config.adminPassword}
//               onChange={(e) =>
//                 handleUpdateConfig("adminPassword", e.target.value)
//               }
//               placeholder="••••••••"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>
//         </div>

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
//                 LDAP bağlantı testi başarılı!
//               </span>
//             </div>
//           </div>
//         )}

//         {/* Test Button */}
//         <div className="flex justify-between items-center pt-4">
//           <div className="text-sm text-gray-400">
//             {window.electronAPI
//               ? "ElectronAPI yüklendi ✅"
//               : "⚠️ ElectronAPI yüklenmedi - Test çalışmayabilir"}
//           </div>

//           <button
//             onClick={testLDAPConnection}
//             disabled={isTestingConnection}
//             className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             {isTestingConnection ? "Testing LDAP..." : "Test LDAP Connection"}
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default LDAPConfigStep;

//ÇOK ESKI VERİYON

// import React, { useState } from 'react';

// const LDAPConfigStep = ({ config, updateConfig, showSuccess, showError }) => {
//   const [isTestingConnection, setIsTestingConnection] = useState(false);

//   const testLDAPConnection = async () => {
//     if (!config.server.trim()) {
//       showError('Error', 'LDAP server cannot be empty');
//       return;
//     }

//     if (!config.baseDN.trim()) {
//       showError('Error', 'Base DN cannot be empty');
//       return;
//     }

//     if (!config.adminDN.trim()) {
//       showError('Error', 'Admin DN cannot be empty');
//       return;
//     }

//     if (!config.adminPassword.trim()) {
//       showError('Error', 'Admin password cannot be empty');
//       return;
//     }

//     setIsTestingConnection(true);

//     try {
//       // Mock async işlem, gerçek invoke çağrısı yok
//       const result = await new Promise((resolve) =>
//         setTimeout(() => resolve({ success: true, message: 'Mock LDAP connection successful!' }), 1000)
//       );

//       if (result.success) {
//         showSuccess('LDAP Connection Successful!', result.message);
//       } else {
//         showError('LDAP Connection Error', result.error || 'Unknown error');
//       }
//     } catch (error) {
//       showError('Connection Error', `LDAP test failed: ${error}`);
//     } finally {
//       setIsTestingConnection(false);
//     }
//   };

//   return (
//     <div>
//       <div className="mb-6">
//         <h2 className="text-xl font-bold text-white mb-2">LDAP Configuration</h2>
//         <p className="text-gray-400">Configure your LDAP/Active Directory settings</p>
//       </div>

//       <div className="space-y-4">
//         {/* Server and Port */}
//         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">LDAP Server *</label>
//             <input
//               type="text"
//               value={config.server}
//               onChange={(e) => updateConfig('server', e.target.value)}
//               placeholder="ldap.company.com or 192.168.1.100"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">Port</label>
//             <input
//               type="number"
//               value={config.port}
//               onChange={(e) => updateConfig('port', e.target.value)}
//               placeholder="389 (LDAP) or 636 (LDAPS)"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>
//         </div>

//         {/* Base DN */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">Base DN *</label>
//           <input
//             type="text"
//             value={config.baseDN}
//             onChange={(e) => updateConfig('baseDN', e.target.value)}
//             placeholder="DC=company,DC=com"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>

//         {/* User DN */}
//         <div>
//           <label className="block text-sm font-medium text-gray-300 mb-1">User DN</label>
//           <input
//             type="text"
//             value={config.userDN}
//             onChange={(e) => updateConfig('userDN', e.target.value)}
//             placeholder="OU=Users,DC=company,DC=com"
//             className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//           />
//         </div>

//         {/* Admin Credentials */}
//         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">Admin DN *</label>
//             <input
//               type="text"
//               value={config.adminDN}
//               onChange={(e) => updateConfig('adminDN', e.target.value)}
//               placeholder="CN=admin,DC=company,DC=com"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-300 mb-1">Admin Password *</label>
//             <input
//               type="password"
//               value={config.adminPassword}
//               onChange={(e) => updateConfig('adminPassword', e.target.value)}
//               placeholder="••••••••"
//               className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//             />
//           </div>
//         </div>

//         {/* Test Button */}
//         <div className="pt-4">
//           <button
//             onClick={testLDAPConnection}
//             disabled={isTestingConnection}
//             className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
//           >
//             {isTestingConnection ? 'Testing LDAP...' : 'Test LDAP Connection'}
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default LDAPConfigStep;
