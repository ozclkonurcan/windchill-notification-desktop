// src/components/ModernNotification.tsx
import React, { useState, useEffect } from "react";

interface ModernNotificationProps {
  type?: "success" | "error" | "warning" | "info";
  title: string;
  message: string;
  onClose?: () => void;
  onUndo?: () => void;
  onDismiss?: () => void;
  duration?: number;
  showActions?: boolean;
}

const ModernNotification: React.FC<ModernNotificationProps> = ({
  type = "info",
  title,
  message,
  onClose,
  onUndo,
  onDismiss,
  duration = 5000,
  showActions = false,
}) => {
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        handleClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration]);

  const handleClose = () => {
    setIsLeaving(true);
    setTimeout(() => {
      setIsVisible(false);
      onClose?.();
    }, 300);
  };

  const handleUndo = () => {
    onUndo?.();
    handleClose();
  };

  const handleDismiss = () => {
    onDismiss?.();
    handleClose();
  };

  if (!isVisible) return null;

  const getTypeConfig = () => {
    switch (type) {
      case "success":
        return {
          icon: (
            <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
              <svg
                className="w-4 h-4 text-green-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          ),
          bgColor: "bg-white",
          borderColor: "border-green-200",
        };
      case "error":
        return {
          icon: (
            <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center">
              <svg
                className="w-4 h-4 text-red-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          ),
          bgColor: "bg-white",
          borderColor: "border-red-200",
        };
      case "warning":
        return {
          icon: (
            <div className="w-6 h-6 bg-yellow-100 rounded-full flex items-center justify-center">
              <svg
                className="w-4 h-4 text-yellow-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          ),
          bgColor: "bg-white",
          borderColor: "border-yellow-200",
        };
      default:
        return {
          icon: (
            <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
              <svg
                className="w-4 h-4 text-blue-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          ),
          bgColor: "bg-white",
          borderColor: "border-gray-200",
        };
    }
  };

  const config = getTypeConfig();

  return (
    <div
      className={`fixed top-4 right-4 z-50 transform transition-all duration-300 ease-out ${
        isLeaving
          ? "translate-x-full opacity-0 scale-95"
          : "translate-x-0 opacity-100 scale-100"
      }`}
    >
      <div
        className={`${config.bgColor} ${config.borderColor} border rounded-xl shadow-lg max-w-sm w-full overflow-hidden`}
      >
        <div className="p-4">
          <div className="flex items-start gap-3">
            {config.icon}
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-medium text-gray-900 mb-1">
                {title}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
            </div>
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          {showActions && (
            <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
              {onUndo && (
                <button
                  onClick={handleUndo}
                  className="text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors"
                >
                  Undo
                </button>
              )}
              {onDismiss && (
                <button
                  onClick={handleDismiss}
                  className="text-sm font-medium text-gray-600 hover:text-gray-700 transition-colors ml-auto"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ModernNotification;
