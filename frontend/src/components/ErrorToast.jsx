/**
 * ErrorToast - Toast notification for errors
 */

import { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { createPortal } from 'react-dom';

export default function ErrorToast({ message, onClose }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      // Call onClose after animation
      setTimeout(() => onClose?.(), 300);
    }, 5000);

    return () => clearTimeout(timer);
  }, [onClose]);

  if (!visible) return null;

  const toast = (
    <div
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl shadow-lg min-w-[300px] max-w-md animate-slide-in"
      role="alert"
      aria-live="assertive"
    >
      <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
      <p className="text-sm text-red-700 dark:text-red-300 flex-1">{message}</p>
      <button
        onClick={() => {
          setVisible(false);
          setTimeout(() => onClose?.(), 300);
        }}
        className="p-1 text-red-500 hover:text-red-700 dark:hover:text-red-200 transition-colors"
        aria-label="Dismiss error"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );

  // Portal to body to avoid z-index issues
  return createPortal(toast, document.body);
}

// Add animation keyframes via injected style
if (typeof document !== 'undefined') {
  const styleId = 'error-toast-styles';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      @keyframes slide-in {
        from {
          opacity: 0;
          transform: translateX(100%) translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateX(0) translateY(0);
        }
      }
      .animate-slide-in {
        animation: slide-in 0.3s ease-out forwards;
      }
    `;
    document.head.appendChild(style);
  }
}