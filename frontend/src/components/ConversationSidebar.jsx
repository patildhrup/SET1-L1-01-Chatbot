/**
 * ConversationSidebar - Left sidebar showing conversation history.
 * Allows creating, selecting, renaming, and deleting conversations.
 */

import { useState, useRef } from 'react';
import { Plus, Trash2, Edit2, MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function ConversationSidebar({ conversations, activeConversationId, onSelect, onNew, onDelete, onRename, className = '' }) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const editInputRef = useRef(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const handleStartRename = (conversation) => {
    setEditingId(conversation.id);
    setEditTitle(conversation.title);
  };

  const handleConfirmRename = async (conversation) => {
    if (!editTitle.trim()) return;
    try {
      await onRename(conversation.id, editTitle.trim());
    } catch (error) {
      console.error('Failed to rename conversation:', error);
    } finally {
      setEditingId(null);
      setEditTitle('');
    }
  };

  const handleCancelRename = () => {
    setEditingId(null);
    setEditTitle('');
  };

  const handleKeyDown = (e, conversation) => {
    if (e.key === 'Enter') {
      handleConfirmRename(conversation);
    } else if (e.key === 'Escape') {
      handleCancelRename();
    }
  };

  const formatDate = (dateString) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true });
    } catch {
      return '';
    }
  };

  return (
    <aside className={`w-72 flex-shrink-0 flex flex-col border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Conversations</h2>
        <button
          onClick={onNew}
          className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          aria-label="New conversation"
        >
          <Plus className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto p-2">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 dark:text-gray-400 py-10">
            <MessageSquare className="w-12 h-12 mb-2 opacity-50" />
            <p className="text-sm font-medium text-gray-900 dark:text-gray-200 mb-1">No conversations yet</p>
            <p className="text-xs">Start a new chat to begin</p>
          </div>
        ) : (
          <ul className="space-y-1" role="list" aria-label="Conversation history">
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                {editingId === conversation.id ? (
                  <div className="flex items-center gap-1 px-2 py-1">
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, conversation)}
                      onBlur={() => handleConfirmRename(conversation)}
                      className="flex-1 px-2.5 py-1.5 text-sm border border-blue-500 rounded-lg bg-white dark:bg-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      autoFocus
                    />
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(conversation.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(conversation.id);
                      }
                    }}
                    className={`group w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-all cursor-pointer select-none ${
                      activeConversationId === conversation.id
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 shadow-sm shadow-blue-100/20'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                    }`}
                    aria-current={activeConversationId === conversation.id ? 'true' : 'false'}
                  >
                    <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-xs">
                      <MessageSquare className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="block truncate font-medium text-sm">{conversation.title}</span>
                      <span className="text-xs text-gray-400 dark:text-gray-500">{formatDate(conversation.updated_at)}</span>
                    </div>
                    <div className="flex items-center gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartRename(conversation);
                        }}
                        className="p-1 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                        aria-label="Rename conversation"
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(conversation.id);
                        }}
                        className="p-1 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          {conversations.length} conversation{conversations.length !== 1 ? 's' : ''}
        </p>
      </div>
    </aside>
  );
}
