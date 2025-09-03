// src/hooks/useNotification.ts
import { useState } from "react";

interface NotificationItem {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export const useNotification = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const addNotification = (type: NotificationItem['type'], title: string, message: string) => {
    const id = Date.now();
    setNotifications((prev) => [...prev, { id, type, title, message }]);
  };

  const removeNotification = (id: number) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  // ✅ Windows native notification gönder
  const sendWindowsNotification = async (title: string, message: string) => {
    if (window.electronAPI?.showNotification) {
      try {
        const result = await window.electronAPI.showNotification(title, message);
        if (result.success) {
          // console.log('Windows bildirimi gönderildi:', title);
          return true;
        } else {
          console.error('Windows bildirimi gönderilemedi:', result.error);
          return false;
        }
      } catch (error) {
        console.error('Windows bildirim hatası:', error);
        return false;
      }
    }
    return false;
  };

//   const sendCustomNotification = async (title: string, message: string, actionUrl?: string) => {
//   if (window.electronAPI?.showCustomNotification) {
//     try {
//       const result = await window.electronAPI.showCustomNotification({
//         title,
//         message,
//         actionUrl
//       });
//       return result.success;
//     } catch (error) {
//       console.error('Custom notification error:', error);
//       return false;
//     }
//   }
//   return false;
// };

  // ✅ Hybrid fonksiyonlar - hem Windows hem uygulama içi
  const showSuccess = async (title: string, message: string, windowsOnly = false) => {
    // Windows native gönder
    await sendWindowsNotification(title, message);
    
    // Uygulama içi de göster (windowsOnly false ise)
    if (!windowsOnly) {
      addNotification("success", title, message);
    }
  };

  const showError = async (title: string, message: string, windowsOnly = false) => {
    await sendWindowsNotification(title, message);
    if (!windowsOnly) {
      addNotification("error", title, message);
    }
  };

  const showWarning = async (title: string, message: string, windowsOnly = false) => {
    await sendWindowsNotification(title, message);
    if (!windowsOnly) {
      addNotification("warning", title, message);
    }
  };

  const showInfo = async (title: string, message: string, windowsOnly = false) => {
    await sendWindowsNotification(title, message);
    //  await sendCustomNotification(title, message, undefined);
    if (!windowsOnly) {
      addNotification("info", title, message);
    }
  };

  return {
    notifications,
    removeNotification,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    sendWindowsNotification, // Manuel kullanım için
  };
}; 


// // src/hooks/useNotification.ts
// import { useState } from "react";

// interface NotificationItem {
//   id: number;
//   type: 'success' | 'error' | 'warning' | 'info';
//   title: string;
//   message: string;
// }

// export const useNotification = () => {
//   const [notifications, setNotifications] = useState<NotificationItem[]>([]);

//   const addNotification = (type: NotificationItem['type'], title: string, message: string) => {
//     const id = Date.now();
//     setNotifications((prev) => [...prev, { id, type, title, message }]);
//   };

//   const removeNotification = (id: number) => {
//     setNotifications((prev) => prev.filter((n) => n.id !== id));
//   };

//   const showSuccess = (title: string, message: string) =>
//     addNotification("success", title, message);
//   const showError = (title: string, message: string) =>
//     addNotification("error", title, message);
//   const showWarning = (title: string, message: string) =>
//     addNotification("warning", title, message);
//   const showInfo = (title: string, message: string) => 
//     addNotification("info", title, message);

//   return {
//     notifications,
//     removeNotification,
//     showSuccess,
//     showError,
//     showWarning,
//     showInfo,
//   };
// };