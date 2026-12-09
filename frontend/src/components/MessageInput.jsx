/**
 * MessageInput - Text input area for sending messages.
 * Supports Enter to send, Shift+Enter for new line, auto-resize, and character count.
 */

import { useRef, useEffect, useState } from 'react';
import { Send } from 'lucide-react';

export default function MessageInput({ onSend, disabled, placeholder = 'Type a message...' }) {
  const textareaRef = useRef(null);
  const [value, setValue] = useState('');

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [value]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue('');
  };

  const handleChange = (e) => {
    setValue(e.target.value);
  };

  const hasText = value.trim().length > 0;
  const charCount = value.length;

  return (
    <form onSubmit={(e) => e.preventDefault()} className="w-full">
      <div className="flex items-end gap-3 p-5 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            rows={1}
            className="w-full px-4 py-3 pr-14 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl text-base resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ minHeight: '48px', maxHeight: '160px' }}
            aria-label="Message input"
            maxLength={4000}
          />
          <div className="absolute right-3 bottom-2.5 text-xs text-gray-400 dark:text-gray-500">
            {charCount}/4000
          </div>
        </div>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={disabled || !hasText}
          className="p-3.5 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-blue-600 transition-all active:scale-95 shadow-lg shadow-blue-600/25 flex items-center justify-center"
          aria-label="Send message"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </form>
  );
}
