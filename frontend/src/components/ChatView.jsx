/**
 * ChatView - Main chat interface combining sidebar, message list, and input
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { conversationApi, chatApi } from '../api';
import ConversationSidebar from './ConversationSidebar';
import Message from './Message';
import MessageInput from './MessageInput';
import TypingIndicator from './TypingIndicator';
import ErrorToast from './ErrorToast';
import MobileSidebarToggle from './MobileSidebarToggle';
import { ChevronLeft } from 'lucide-react';

export default function ChatView() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [error, setError] = useState(null);
  const [initialLoad, setInitialLoad] = useState(true);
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
      // Auto-select first conversation if none selected
      if (data.length > 0 && !activeConversationId) {
        await selectConversation(data[0].id);
      } else if (data.length === 0) {
        setInitialLoad(false);
      }
    } catch (err) {
      showError('Failed to load conversations');
      setInitialLoad(false);
    }
  };

  const selectConversation = async (conversationId) => {
    if (activeConversationId === conversationId) return;

    setIsLoading(true);
    setActiveConversationId(conversationId);
    setIsSidebarOpen(false); // Close sidebar on mobile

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
    if (!confirm('Delete this conversation? This cannot be undone.')) return;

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
      throw err; // Re-throw to prevent UI from closing edit mode
    }
  };

  const handleSendMessage = async (text) => {
    if (!text.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);

    // Optimistically add user message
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

      // Update conversation list with new/updated conversation
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === response.conversation_id);
        if (exists) {
          return prev.map((c) =>
            c.id === response.conversation_id
              ? { ...c, title: response.assistant_message.content.slice(0, 50) + '...', updated_at: response.assistant_message.created_at }
              : c
          );
        }
        return [
          { id: response.conversation_id, title: response.assistant_message.content.slice(0, 50) + '...', created_at: response.user_message.created_at, updated_at: response.assistant_message.created_at },
          ...prev,
        ];
      });

      // Replace temp message with real ones from server
      setMessages((prev) =>
        prev
          .filter((m) => m.id !== tempUserMsg.id)
          .concat([response.user_message, response.assistant_message])
      );

      // Update active conversation ID if it was a new conversation
      if (!activeConversationId) {
        setActiveConversationId(response.conversation_id);
      }
    } catch (err) {
      // Remove temp message on error
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      showError(err.message || 'Failed to send message');
    } finally {
      setIsLoading(false);
    }
  };

  const showError = (message) => {
    setError(message);
  };

  const clearError = () => {
    setError(null);
  };

  // Render empty state when no conversation selected
  if (!activeConversationId && conversations.length === 0 && !initialLoad) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
        <div className="w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-6">
          <svg className="w-10 h-10 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Welcome to AI Chat</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md">
          Start a new conversation to chat with the AI assistant. Your conversation history will be saved automatically.
        </p>
        <button
          onClick={handleNewConversation}
          disabled={isLoading}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          New Conversation
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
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
        className={`fixed lg:relative z-50 h-full transition-transform duration-300 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:min-w-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <MobileSidebarToggle isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
              {conversations.find((c) => c.id === activeConversationId)?.title || 'New Conversation'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {/* Connection status indicator */}
            <span className="w-2 h-2 rounded-full bg-green-500" aria-label="Connected" />
          </div>
        </header>

        {/* Messages Area */}
        <main className="flex-1 overflow-y-auto p-4 space-y-6" role="log" aria-live="polite" aria-label="Chat messages">
          {isLoading && messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-500 dark:text-gray-400">
                <p className="text-lg">Loading conversation...</p>
              </div>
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