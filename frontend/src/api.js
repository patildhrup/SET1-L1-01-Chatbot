/**
 * API service layer for communicating with the backend.
 * Uses Axios for HTTP requests with base configuration.
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000, // 60 second timeout for LLM responses
});

// Request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.debug(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.detail || error.message || 'An unexpected error occurred';
    const status = error.response?.status;
    console.error(`[API Error] ${status}: ${message}`);
    return Promise.reject({ message, status, originalError: error });
  }
);

/**
 * Conversation API
 */
export const conversationApi = {
  /**
   * Create a new conversation
   * @param {string} [title] - Optional conversation title
   * @returns {Promise<ConversationOut>}
   */
  create: async (title) => {
    const response = await api.post('/api/conversations', { title });
    return response.data;
  },

  /**
   * List all conversations
   * @param {number} [limit=50] - Maximum number of conversations to return
   * @returns {Promise<ConversationOut[]>}
   */
  list: async (limit = 50) => {
    const response = await api.get('/api/conversations', { params: { limit } });
    return response.data;
  },

  /**
   * Get conversation metadata by ID
   * @param {string} conversationId - Conversation UUID
   * @returns {Promise<ConversationOut>}
   */
  get: async (conversationId) => {
    const response = await api.get(`/api/conversations/${conversationId}`);
    return response.data;
  },

  /**
   * Get conversation with full message history
   * @param {string} conversationId - Conversation UUID
   * @returns {Promise<ConversationWithMessages>}
   */
  getWithMessages: async (conversationId) => {
    const response = await api.get(`/api/conversations/${conversationId}/messages`);
    return response.data;
  },

  /**
   * Update conversation (e.g., rename)
   * @param {string} conversationId - Conversation UUID
   * @param {string} title - New title
   * @returns {Promise<ConversationOut>}
   */
  update: async (conversationId, title) => {
    const response = await api.patch(`/api/conversations/${conversationId}`, { title });
    return response.data;
  },

  /**
   * Delete a conversation
   * @param {string} conversationId - Conversation UUID
   * @returns {Promise<void>}
   */
  delete: async (conversationId) => {
    await api.delete(`/api/conversations/${conversationId}`);
  },
};

/**
 * Chat API
 */
export const chatApi = {
  /**
   * Send a message and get AI response
   * @param {string} message - User message
   * @param {string} [conversationId] - Optional existing conversation ID
   * @returns {Promise<ChatResponse>}
   */
  sendMessage: async (message, conversationId) => {
    const response = await api.post('/api/chat', { message, conversation_id: conversationId });
    return response.data;
  },
};

/**
 * Health check
 */
export const healthApi = {
  check: async () => {
    const response = await api.get('/health');
    return response.data;
  },
};

export default api;