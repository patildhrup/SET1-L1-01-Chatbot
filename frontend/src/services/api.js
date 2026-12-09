import axios from 'axios'

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, '')
const API_BASE_URL = /\/api(\/v\d+)?$/i.test(rawBaseUrl)
  ? rawBaseUrl
  : `${rawBaseUrl}/api`

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
})

function extractErrorMessage(error) {
  if (error.response?.data?.message) {
    return error.response.data.message
  }
  if (error.response?.data?.detail) {
    return typeof error.response.data.detail === 'string'
      ? error.response.data.detail
      : 'Request validation failed.'
  }
  if (error.code === 'ECONNABORTED') {
    return 'Request timed out. The AI service took too long to respond.'
  }
  if (!error.response) {
    return 'Unable to reach the backend server. Please verify it is running.'
  }
  return `Request failed with status ${error.response.status}.`
}

export const chatApi = {
  async listConversations() {
    try {
      const { data } = await apiClient.get('/conversations')
      return data
    } catch (error) {
      throw new Error(extractErrorMessage(error), { cause: error })
    }
  },

  async createConversation(title = 'New Conversation') {
    try {
      const { data } = await apiClient.post('/conversations', { title })
      return data
    } catch (error) {
      throw new Error(extractErrorMessage(error), { cause: error })
    }
  },

  async getConversation(conversationId) {
    try {
      const { data } = await apiClient.get(`/conversations/${conversationId}`)
      return data
    } catch (error) {
      throw new Error(extractErrorMessage(error), { cause: error })
    }
  },

  async getMessages(conversationId) {
    try {
      const { data } = await apiClient.get(`/conversations/${conversationId}/messages`)
      return data
    } catch (error) {
      throw new Error(extractErrorMessage(error), { cause: error })
    }
  },

  async deleteConversation(conversationId) {
    try {
      const { data } = await apiClient.delete(`/conversations/${conversationId}`)
      return data
    } catch (error) {
      throw new Error(extractErrorMessage(error), { cause: error })
    }
  },

  async sendMessage({ message, conversationId = null }) {
    try {
      const payload = { message }
      if (conversationId) {
        payload.conversation_id = conversationId
      }
      const { data } = await apiClient.post('/chat', payload)
      return data
    } catch (error) {
      throw new Error(extractErrorMessage(error), { cause: error })
    }
  },
}
