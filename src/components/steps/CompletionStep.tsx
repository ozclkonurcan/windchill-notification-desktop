//02.09.2025
// src/components/steps/CompletionStep.tsx
import React from "react";
import { Config } from "../../types/global";

interface CompletionStepProps {
  config: Config;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
}

const CompletionStep: React.FC<CompletionStepProps> = ({ config }) => {
  return (
    <div className="space-y-3">
      <div className="text-center mb-3">
        <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-2">
          <svg
            className="w-6 h-6 text-white"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-white mb-1">
          Kurulum Tamamlandı!
        </h2>
        <p className="text-xs text-gray-400">
          Yapılandırmanızı gözden geçirin ve kurulumu tamamlayın
        </p>
      </div>

      <div className="space-y-3">
        {/* SQL Configuration Summary */}
        <div className="bg-gray-700 rounded p-3">
          <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
            <svg
              className="w-4 h-4 text-blue-500"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" />
            </svg>
            Veritabanı Yapılandırması
          </h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Host:</span>
              <span className="text-white">
                {config.sql.host || "Ayarlanmadı"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Port:</span>
              <span className="text-white">{config.sql.port}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Veritabanı:</span>
              <span className="text-white">
                {config.sql.database || "Ayarlanmadı"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Şema:</span>
              <span className="text-white">{config.sql.schema}</span>
            </div>
          </div>
        </div>

        {/* API Configuration Summary */}
        <div className="bg-gray-700 rounded p-3">
          <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
            <svg
              className="w-4 h-4 text-green-500"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z" />
            </svg>
            API Yapılandırması
          </h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">URL:</span>
              <span className="text-white text-right ml-2 break-all">
                {config.api.url || "Ayarlanmadı"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Kimlik Doğrulama:</span>
              <span className="text-white capitalize">
                {config.api.authType === "none"
                  ? "Yok"
                  : config.api.authType === "basic"
                  ? "Temel"
                  : config.api.authType === "bearer"
                  ? "Bearer"
                  : config.api.authType}
              </span>
            </div>
          </div>
        </div>

        {/* LDAP Configuration Summary */}
        <div className="bg-gray-700 rounded p-3">
          <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
            <svg
              className="w-4 h-4 text-purple-500"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M9 12a1 1 0 002 0 1 1 0 00-2 0zm6 2.5a8.5 8.5 0 11-17 0 8.5 8.5 0 0117 0zM10 2C5.58 2 2 5.58 2 10s3.58 8 8 8 8-3.58 8-8-3.58-8-8-8zm0 13a5 5 0 110-10 5 5 0 010 10z" />
            </svg>
            LDAP Yapılandırması
          </h3>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Sunucu:</span>
              <span className="text-white">
                {config.ldap.server || "Ayarlanmadı"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Port:</span>
              <span className="text-white">{config.ldap.port}</span>
            </div>
            <div>
              <span className="text-gray-400">Base DN:</span>
              <span className="text-white ml-2 break-all text-xs">
                {config.ldap.baseDN || "Ayarlanmadı"}
              </span>
            </div>
          </div>
        </div>

        {/* Next Steps */}
        <div className="bg-blue-900/20 border border-blue-700 rounded p-3">
          <h3 className="text-sm font-medium text-white mb-2">
            Sonraki Adımlar
          </h3>
          <ul className="space-y-1 text-xs text-gray-300">
            <li className="flex items-center gap-2">
              <svg
                className="w-3 h-3 text-green-500 flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              Yapılandırma sisteminize kaydedilecek
            </li>
            <li className="flex items-center gap-2">
              <svg
                className="w-3 h-3 text-green-500 flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              Giriş ekranına yönlendirileceksiniz
            </li>
            <li className="flex items-center gap-2">
              <svg
                className="w-3 h-3 text-green-500 flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              LDAP kimlik bilgilerinizle giriş yapın
            </li>
          </ul>
        </div>

        {/* Warning */}
        <div className="bg-yellow-900/20 border border-yellow-700 rounded p-3">
          <div className="flex items-start gap-2">
            <svg
              className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <h4 className="text-yellow-400 font-medium text-xs mb-1">
                Önemli Not
              </h4>
              <p className="text-yellow-200 text-xs">
                Kurulumu tamamlamadan önce tüm bağlantı testlerinizin başarılı
                olduğundan emin olun. Değişiklik yapmanız gerekiyorsa önceki
                adımlara geri dönebilirsiniz.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompletionStep;

// // src/components/steps/CompletionStep.tsx
// import React from "react";
// import { Config } from "../../types/global";

// interface CompletionStepProps {
//   config: Config;
//   showSuccess: (title: string, message: string) => void;
//   showError: (title: string, message: string) => void;
//   showWarning: (title: string, message: string) => void;
// }

// const CompletionStep: React.FC<CompletionStepProps> = ({ config }) => {
//   return (
//     <div>
//       <div className="mb-6 text-center">
//         <div className="w-16 h-16 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
//           <svg
//             className="w-8 h-8 text-white"
//             fill="currentColor"
//             viewBox="0 0 24 24"
//           >
//             <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//           </svg>
//         </div>
//         <h2 className="text-xl font-bold text-white mb-2">Setup Complete!</h2>
//         <p className="text-gray-400">
//           Review your configuration and complete the setup
//         </p>
//       </div>

//       <div className="space-y-6">
//         {/* SQL Configuration Summary */}
//         <div className="bg-gray-700 rounded-lg p-4">
//           <h3 className="text-lg font-medium text-white mb-3 flex items-center gap-2">
//             <svg
//               className="w-5 h-5 text-blue-500"
//               fill="currentColor"
//               viewBox="0 0 24 24"
//             >
//               <path d="M4 7v10c0 2.21 3.79 4 8 4s8-1.79 8-4V7c0-2.21-3.79-4-8-4S4 4.79 4 7z" />
//             </svg>
//             Database Configuration
//           </h3>
//           <div className="grid grid-cols-2 gap-4 text-sm">
//             <div>
//               <span className="text-gray-400">Host:</span>
//               <span className="text-white ml-2">
//                 {config.sql.host || "Not set"}
//               </span>
//             </div>
//             <div>
//               <span className="text-gray-400">Port:</span>
//               <span className="text-white ml-2">{config.sql.port}</span>
//             </div>
//             <div>
//               <span className="text-gray-400">Database:</span>
//               <span className="text-white ml-2">
//                 {config.sql.database || "Not set"}
//               </span>
//             </div>
//             <div>
//               <span className="text-gray-400">Schema:</span>
//               <span className="text-white ml-2">{config.sql.schema}</span>
//             </div>
//           </div>
//         </div>

//         {/* API Configuration Summary */}
//         <div className="bg-gray-700 rounded-lg p-4">
//           <h3 className="text-lg font-medium text-white mb-3 flex items-center gap-2">
//             <svg
//               className="w-5 h-5 text-green-500"
//               fill="currentColor"
//               viewBox="0 0 24 24"
//             >
//               <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
//             </svg>
//             API Configuration
//           </h3>
//           <div className="grid grid-cols-2 gap-4 text-sm">
//             <div>
//               <span className="text-gray-400">URL:</span>
//               <span className="text-white ml-2">
//                 {config.api.url || "Not set"}
//               </span>
//             </div>
//             <div>
//               <span className="text-gray-400">Auth Type:</span>
//               <span className="text-white ml-2 capitalize">
//                 {config.api.authType}
//               </span>
//             </div>
//           </div>
//         </div>

//         {/* LDAP Configuration Summary */}
//         <div className="bg-gray-700 rounded-lg p-4">
//           <h3 className="text-lg font-medium text-white mb-3 flex items-center gap-2">
//             <svg
//               className="w-5 h-5 text-purple-500"
//               fill="currentColor"
//               viewBox="0 0 24 24"
//             >
//               <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
//             </svg>
//             LDAP Configuration
//           </h3>
//           <div className="grid grid-cols-2 gap-4 text-sm">
//             <div>
//               <span className="text-gray-400">Server:</span>
//               <span className="text-white ml-2">
//                 {config.ldap.server || "Not set"}
//               </span>
//             </div>
//             <div>
//               <span className="text-gray-400">Port:</span>
//               <span className="text-white ml-2">{config.ldap.port}</span>
//             </div>
//             <div className="col-span-2">
//               <span className="text-gray-400">Base DN:</span>
//               <span className="text-white ml-2">
//                 {config.ldap.baseDN || "Not set"}
//               </span>
//             </div>
//           </div>
//         </div>

//         {/* Next Steps */}
//         <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
//           <h3 className="text-lg font-medium text-white mb-3">Next Steps</h3>
//           <ul className="space-y-2 text-sm text-gray-300">
//             <li className="flex items-center gap-2">
//               <svg
//                 className="w-4 h-4 text-green-500"
//                 fill="currentColor"
//                 viewBox="0 0 24 24"
//               >
//                 <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//               Configuration will be saved to your system
//             </li>
//             <li className="flex items-center gap-2">
//               <svg
//                 className="w-4 h-4 text-green-500"
//                 fill="currentColor"
//                 viewBox="0 0 24 24"
//               >
//                 <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//               You'll be redirected to the login screen
//             </li>
//             <li className="flex items-center gap-2">
//               <svg
//                 className="w-4 h-4 text-green-500"
//                 fill="currentColor"
//                 viewBox="0 0 24 24"
//               >
//                 <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//               Use your LDAP credentials to sign in
//             </li>
//           </ul>
//         </div>

//         {/* Warning */}
//         <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-4">
//           <div className="flex items-start gap-3">
//             <svg
//               className="w-5 h-5 text-yellow-500 mt-0.5"
//               fill="currentColor"
//               viewBox="0 0 24 24"
//             >
//               <path
//                 fillRule="evenodd"
//                 d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
//                 clipRule="evenodd"
//               />
//             </svg>
//             <div>
//               <h4 className="text-yellow-400 font-medium mb-1">
//                 Important Note
//               </h4>
//               <p className="text-yellow-200 text-sm">
//                 Make sure all your connection tests passed before completing the
//                 setup. You can go back to previous steps if you need to make
//                 changes.
//               </p>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default CompletionStep;
