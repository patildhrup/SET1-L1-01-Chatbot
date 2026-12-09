/**
 * Message - Individual message bubble with markdown rendering and copy functionality.
 * Polished design with user/assistant styling, timestamps, and copy actions.
 */

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

const codeTheme = oneDark;

const CodeBlock = ({ node, ...props }) => {
  const { children, className, ...rest } = props;
  const language = className?.replace('language-', '') || 'text';
  const codeString = typeof children === 'string' ? children : String(children);

  return (
    <div className="relative group my-3 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-900 dark:bg-gray-950">
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        <CopyCodeButton code={codeString} />
      </div>
      <SyntaxHighlighter
        language={language}
        style={codeTheme}
        customStyle={{
          padding: '1rem',
          margin: 0,
          overflowX: 'auto',
          fontSize: '0.85rem',
          lineHeight: '1.6',
        }}
        showLineNumbers={false}
        {...rest}
      >
        {codeString}
      </SyntaxHighlighter>
    </div>
  );
};

function CopyCodeButton({ code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="p-1.5 rounded text-gray-400 hover:text-white transition-colors"
      aria-label={copied ? 'Copied!' : 'Copy code'}
    >
      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

const elements = {
  code: ({ node, ...props }) => {
    const isInline = !node.className && !props.className;
    if (isInline) {
      return (
        <code className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-sm font-mono text-blue-600 dark:text-blue-400" {...props} />
      );
    }
    return <CodeBlock {...props} />;
  },
  pre: ({ children, ...props }) => <div {...props}>{children}</div>,
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-600 dark:text-blue-400 hover:underline"
      {...props}
    >
      {children}
    </a>
  ),
  blockquote: ({ children, ...props }) => (
    <blockquote className="border-l-4 border-blue-500 pl-4 italic text-gray-600 dark:text-gray-400 my-3" {...props}>
      {children}
    </blockquote>
  ),
  table: ({ children, ...props }) => (
    <div className="overflow-x-auto my-4">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700" {...props}>
        {children}
      </table>
    </div>
  ),
  th: ({ children, ...props }) => (
    <th className="px-4 py-2 bg-gray-50 dark:bg-gray-800 text-left text-sm font-semibold text-gray-900 dark:text-white" {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td className="px-4 py-2 border-t border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-300" {...props}>
      {children}
    </td>
  ),
  ul: ({ children, ...props }) => <ul className="list-disc list-inside space-y-1 my-2" {...props}>{children}</ul>,
  ol: ({ children, ...props }) => <ol className="list-decimal list-inside space-y-1 my-2" {...props}>{children}</ol>,
  hr: () => <hr className="my-4 border-gray-200 dark:border-gray-700" />,
};

export default function Message({ message, onCopy }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      if (onCopy) onCopy(message.id);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const formatTime = (dateString) => {
    try {
      return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const isAssistant = message.role === 'assistant';

  return (
    <div
      className={`flex gap-3 w-full ${isAssistant ? 'flex-row' : 'flex-row-reverse'}`}
      data-message-id={message.id}
    >
      {/* Avatar */}
      <div
        className={`flex-shrink-0 w-9 h-9 rounded-2xl flex items-center justify-center ${
          isAssistant
            ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 shadow-sm'
            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 shadow-sm'
        }`}
        aria-hidden="true"
      >
        {isAssistant ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        )}
      </div>

      {/* Message Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-end gap-2 mb-1">
          <span className={`text-sm font-medium ${isAssistant ? 'text-blue-700 dark:text-blue-300' : 'text-gray-700 dark:text-gray-300'}`}>
            {isAssistant ? 'Assistant' : 'You'}
          </span>
          <span className="text-xs text-gray-400 dark:text-gray-500">{formatTime(message.created_at)}</span>
          {isAssistant && (
            <button
              onClick={handleCopy}
              className="ml-auto p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors opacity-0 group-hover:opacity-100"
              aria-label={copied ? 'Copied!' : 'Copy message'}
            >
              {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-gray-400" />}
            </button>
          )}
        </div>

        <div className={`prose prose-sm max-w-none dark:prose-invert ${isAssistant ? '' : 'prose-invert'}`}>
          <ReactMarkdown components={elements} remarkPlugins={[remarkGfm]}>
            {message.content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
