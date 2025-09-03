// src/components/NotificationWindow.tsx
import React, { useEffect, useState } from "react";

interface NotificationWindowProps {
  title: string;
  message: string;
  actionUrl?: string;
  onClose: () => void;
  onAction: (url: string) => void;
}

const NotificationWindow: React.FC<NotificationWindowProps> = ({
  title,
  message,
  actionUrl,
  onClose,
  onAction,
}) => {
  const [progress, setProgress] = useState(100);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Giriş animasyonu
    setTimeout(() => setIsVisible(true), 100);

    // Progress bar countdown
    const duration = 8000; // 8 saniye
    const interval = 50; // Her 50ms'de güncelle
    const decrement = (interval / duration) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        const newProgress = prev - decrement;
        if (newProgress <= 0) {
          clearInterval(timer);
          handleClose();
          return 0;
        }
        return newProgress;
      });
    }, interval);

    return () => clearInterval(timer);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => {
      onClose();
    }, 300);
  };

  const handleAction = () => {
    if (actionUrl) {
      onAction(actionUrl);
    }
    handleClose();
  };

  return (
    <div className="fixed inset-0 pointer-events-none">
      <div className="absolute top-5 right-5 pointer-events-auto">
        <div
          className={`
            w-96 bg-gray-800 border border-gray-600 rounded-xl shadow-2xl overflow-hidden
            transform transition-all duration-300 ease-out
            ${
              isVisible
                ? "translate-x-0 opacity-100 scale-100"
                : "translate-x-full opacity-0 scale-95"
            }
          `}
        >
          {/* Header */}
          <div className="bg-blue-600 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-5 h-5 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                <span className="text-xs">🔔</span>
              </div>
              <h3 className="text-white font-semibold text-sm truncate">
                {title}
              </h3>
            </div>
            <button
              onClick={handleClose}
              className="text-white hover:bg-white hover:bg-opacity-20 rounded-md p-1 transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="p-4">
            <p className="text-gray-300 text-sm leading-relaxed mb-4">
              {message}
            </p>

            {/* Actions */}
            <div className="flex items-center justify-end space-x-2">
              <button
                onClick={handleClose}
                className="px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-gray-200 transition-colors"
              >
                Kapat
              </button>
              {actionUrl && (
                <button
                  onClick={handleAction}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-md transition-colors flex items-center space-x-1"
                >
                  <svg
                    className="w-3 h-3"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                    />
                  </svg>
                  <span>Görevi Aç</span>
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-1 bg-gray-700">
            <div
              className="h-full bg-blue-500 transition-all duration-75 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationWindow;
