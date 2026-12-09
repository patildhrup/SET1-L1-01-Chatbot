/**
 * ChatView - Main chat interface combining sidebar, message list, and input.
 * Modern, user-friendly design with welcome state, suggested prompts,
 * polished message bubbles, and a responsive layout.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { conversationApi, chatApi } from '../api';
import ConversationSidebar from './ConversationSidebar';
import Message from './Message';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';
import WelcomeScreen from './WelcomeScreen';
import ErrorToast from './ErrorToast';
import MobileSidebarToggle from './MobileSidebarToggle';
import { ChevronLeft, Wifi, WifiOff } from 'lucide-react';

export default function ChatView() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [error, setError] = useState(null);
  const [initialLoad, setInitialLoad] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Scroll to bottom helper
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Auto-scroll when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Load conversations on mount
  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const data = await conversationApi.list();
      setConversations(data);
      if (data.length > 0 && !activeConversationId) {
        await selectConversation(data[0].id);
      }
    } catch (err) {
      showError('Failed to load conversations');
    } finally {
      setInitialLoad(false);
    }
  };

  const selectConversation = async (conversationId) => {
    if (activeConversationId === conversationId) return;

    setIsLoading(true);
    setActiveConversationId(conversationId);
    setIsSidebarOpen(false);

    try {
      const data = await conversationApi.getWithMessages(conversationId);
      setMessages(data.messages || []);
    } catch (err) {
      showError('Failed to load conversation');
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewConversation = async () => {
    setIsLoading(true);
    try {
      const newConv = await conversationApi.create();
      setConversations((prev) => [newConv, ...prev]);
      await selectConversation(newConv.id);
    } catch (err) {
      showError('Failed to create conversation');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteConversation = async (conversationId) => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;

    try {
      await conversationApi.delete(conversationId);
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        const remaining = conversations.filter((c) => c.id !== conversationId);
        if (remaining.length > 0) {
          await selectConversation(remaining[0].id);
        } else {
          setActiveConversationId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      showError('Failed to delete conversation');
    }
  };

  const handleRenameConversation = async (conversationId, title) => {
    try {
      const updated = await conversationApi.update(conversationId, title);
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? updated : c)));
    } catch (err) {
      showError('Failed to rename conversation');
      throw err;
    }
  };

  const handleSendMessage = async (text) => {
    if (!text.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);

    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      conversation_id: activeConversationId,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const response = await chatApi.sendMessage(text, activeConversationId);

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === response.conversation_id);
        if (exists) {
          return prev.map((c) =>
            c.id === response.conversation_id
              ? {
                  ...c,
                  title: response.assistant_message.content.slice(0, 50) + '...',
                  updated_at: response.assistant_message.created_at,
                }
              : c
          );
        }
        return [
          {
            id: response.conversation_id,
            title: response.assistant_message.content.slice(0, 50) + '...',
            created_at: response.user_message.created_at,
            updated_at: response.assistant_message.created_at,
          },
          ...prev,
        ];
      });

      setMessages((prev) =>
        prev
          .filter((m) => m.id !== tempUserMsg.id)
          .concat([response.user_message, response.assistant_message])
      );

      if (!activeConversationId) {
        setActiveConversationId(response.conversation_id);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      showError(err.message || 'Failed to send message');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectPrompt = (prompt) => {
    // Select first conversation or create a new one, then send the prompt
    if (conversations.length > 0 && activeConversationId) {
      handleSendMessage(prompt);
    } else if (conversations.length > 0) {
      selectConversation(conversations[0].id);
      // After a short delay so the conversation loads, send the message
      setTimeout(() => handleSendMessage(prompt), 300);
    } else {
      handleNewConversation();
      setTimeout(() => handleSendMessage(prompt), 500);
    }
  };

  const showError = (message) => {
    setError(message);
  };

  const clearError = () => {
    setError(null);
  };

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  // Render welcome screen when no conversation is active
  if (!activeConversationId) {
    return (
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
        {/* Sidebar */}
        <ConversationSidebar
          conversations={conversations}
          activeConversationId={null}
          onSelect={selectConversation}
          onNew={handleNewConversation}
          onDelete={handleDeleteConversation}
          onRename={handleRenameConversation}
          className="w-72 flex-shrink-0 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
        />

        {/* Main area */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-white/50 dark:bg-gray-950/50 backdrop-blur">
            <div className="flex items-center gap-3">
              <MobileSidebarToggle isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
              <h1 className="text-lg font-semibold text-gray-900 dark:text-white">New Conversation</h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium">
                <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`} />
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
          </header>

          <WelcomeScreen
            onNewConversation={handleNewConversation}
            onSelectPrompt={handleSelectPrompt}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <ConversationSidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelect={selectConversation}
        onNew={handleNewConversation}
        onDelete={handleDeleteConversation}
        onRename={handleRenameConversation}
        className={`w-72 flex-shrink-0 z-50 transition-transform duration-300 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:relative lg:translate-x-0 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900`}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:min-w-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shrink-0">
          <div className="flex items-center gap-3">
            <MobileSidebarToggle isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
            <div className="flex flex-col min-w-0">
              <h1 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                {activeConversation?.title || 'New Conversation'}
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {messages.length} message{messages.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-medium">
              <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`} />
              {isOnline ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </header>

        {/* Messages Area */}
        <main className="flex-1 overflow-y-auto p-6 space-y-8 pb-20 role-log" role="log" aria-live="polite" aria-label="Chat messages">
          {isLoading && messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-gray-500 dark:text-gray-400">Loading conversation…</p>
            </div>
          ) : (
            <>
              {messages.map((message) => (
                <Message key={message.id} message={message} />
              ))}
              {isLoading && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </>
          )}
        </main>

        {/* Error Toast */}
        {error && <ErrorToast message={error} onClose={clearError} />}

        {/* Message Input */}
        {activeConversationId && (
          <MessageInput onSend={handleSendMessage} disabled={isLoading} />
        )}
      </div>
    </div>
  );
}
