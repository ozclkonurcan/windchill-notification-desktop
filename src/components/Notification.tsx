// src/components/Notification.tsx
import React, { useState, useEffect } from "react";

interface NotificationProps {
  type: "success" | "error" | "warning" | "info";
  title: string;
  message: string;
  onClose: () => void;
  duration?: number;
}

const Notification: React.FC<NotificationProps> = ({
  type,
  title,
  message,
  onClose,
  duration = 5000,
}) => {
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration]);

  const handleClose = () => {
    setIsLeaving(true);
    setTimeout(() => {
      setIsVisible(false);
      onClose();
    }, 300);
  };

  if (!isVisible) return null;

  const getTypeStyles = () => {
    switch (type) {
      case "success":
        return {
          bg: "bg-gradient-to-r from-green-500 to-emerald-600",
          icon: "✅",
          border: "border-green-200",
        };
      case "error":
        return {
          bg: "bg-gradient-to-r from-red-500 to-rose-600",
          icon: "❌",
          border: "border-red-200",
        };
      case "warning":
        return {
          bg: "bg-gradient-to-r from-yellow-500 to-orange-600",
          icon: "⚠️",
          border: "border-yellow-200",
        };
      case "info":
        return {
          bg: "bg-gradient-to-r from-blue-500 to-indigo-600",
          icon: "ℹ️",
          border: "border-blue-200",
        };
      default:
        return {
          bg: "bg-gradient-to-r from-gray-500 to-gray-600",
          icon: "📢",
          border: "border-gray-200",
        };
    }
  };

  const styles = getTypeStyles();

  return (
    <div
      className={`fixed top-4 right-4 z-50 transform transition-all duration-300 ${
        isLeaving ? "translate-x-full opacity-0" : "translate-x-0 opacity-100"
      }`}
    >
      <div
        className={`${styles.bg} text-white rounded-2xl shadow-2xl p-6 max-w-md border-2 ${styles.border}`}
      >
        <div className="flex items-start gap-4">
          <div className="text-3xl">{styles.icon}</div>
          <div className="flex-1">
            <h4 className="font-bold text-lg mb-2">{title}</h4>
            <p className="text-white/90">{message}</p>
          </div>
          <button
            onClick={handleClose}
            className="text-white/80 hover:text-white text-xl font-bold transition-colors"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
};

export default Notification;
