import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Menu, Sparkles } from 'lucide-react'
import ChatInput from '../components/ChatInput'
import ChatMessage from '../components/ChatMessage'
import Sidebar from '../components/Sidebar'
import Toast from '../components/Toast'
import TypingIndicator from '../components/TypingIndicator'
import { chatApi } from '../services/api'

const STORAGE_KEY = 'active_conversation_id'

export default function ChatPage() {
  const { conversationId: routeConversationId } = useParams()
  const navigate = useNavigate()
  const activeConversationId = routeConversationId || null

  const [conversations, setConversations] = useState([])
  const [messages, setMessages] = useState([])
  const [isLoadingConversations, setIsLoadingConversations] = useState(true)
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const messagesEndRef = useRef(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, isSending, scrollToBottom])

  // Load conversations on initial mount
  useEffect(() => {
    let cancelled = false

    async function loadConversations() {
      setIsLoadingConversations(true)
      try {
        const list = await chatApi.listConversations()
        if (cancelled) return
        setConversations(list)

        const targetId =
          routeConversationId || localStorage.getItem(STORAGE_KEY)
        if (targetId && list.some((c) => c.id === targetId)) {
          if (!routeConversationId) {
            navigate(`/chat/${targetId}`, { replace: true })
          }
        } else if (routeConversationId) {
          // Route ID no longer exists
          localStorage.removeItem(STORAGE_KEY)
          navigate('/chat', { replace: true })
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setIsLoadingConversations(false)
        }
      }
    }

    loadConversations()
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Load messages when activeConversationId changes
  useEffect(() => {
    let cancelled = false

    if (!activeConversationId) {
      localStorage.removeItem(STORAGE_KEY)
      return
    }

    localStorage.setItem(STORAGE_KEY, activeConversationId)

    async function loadMessages() {
      setIsLoadingMessages(true)
      try {
        const data = await chatApi.getMessages(activeConversationId)
        if (!cancelled) {
          setMessages(data)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
          setMessages([])
        }
      } finally {
        if (!cancelled) {
          setIsLoadingMessages(false)
        }
      }
    }

    loadMessages()
    return () => {
      cancelled = true
    }
  }, [activeConversationId])

  const handleSelectConversation = (id) => {
    setError(null)
    navigate(`/chat/${id}`)
  }

  const handleNewConversation = () => {
    setError(null)
    setMessages([])
    localStorage.removeItem(STORAGE_KEY)
    navigate('/chat')
  }

  const handleDeleteConversation = async (id) => {
    setError(null)
    try {
      await chatApi.deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeConversationId === id) {
        setMessages([])
        localStorage.removeItem(STORAGE_KEY)
        navigate('/chat', { replace: true })
      }
    } catch (err) {
      setError(err.message)
    }
  }

  const handleSendMessage = async (text) => {
    setError(null)
    const optimisticId = `temp-${Date.now()}`
    const optimisticUserMessage = {
      id: optimisticId,
      conversation_id: activeConversationId || 'pending',
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, optimisticUserMessage])
    setIsSending(true)

    try {
      const response = await chatApi.sendMessage({
        message: text,
        conversationId: activeConversationId,
      })

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        response.user_message,
        response.assistant_message,
      ])

      const newCid = response.conversation_id
      if (activeConversationId !== newCid) {
        localStorage.setItem(STORAGE_KEY, newCid)
        navigate(`/chat/${newCid}`, { replace: true })
      }

      // Refresh conversation list to keep order and title up to date
      const updatedList = await chatApi.listConversations()
      setConversations(updatedList)
    } catch (err) {
      // Remove optimistic message on failure so state remains consistent
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId))
      setError(err.message)
    } finally {
      setIsSending(false)
    }
  }

  const activeTitle =
    conversations.find((c) => c.id === activeConversationId)?.title ||
    'New Conversation'

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 text-slate-900">
      <Toast message={error} onDismiss={() => setError(null)} />

      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isLoading={isLoadingConversations}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="truncate text-sm font-semibold text-slate-800">
              {activeTitle}
            </h2>
          </div>

          <span className="hidden rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 sm:inline-flex">
            AI · LangChain
          </span>
        </header>

        {/* Messages area */}
        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
            {isLoadingMessages ? (
              <div className="space-y-4 py-8">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`h-16 animate-pulse rounded-2xl bg-slate-200/70 ${
                      i % 2 === 0 ? 'ml-auto w-2/3' : 'w-3/4'
                    }`}
                  />
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                  <Sparkles className="h-7 w-7" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Start a Conversation
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-500">
                  Ask a question, paste code for review, or brainstorm ideas. Your
                  conversation history is saved automatically.
                </p>
              </div>
            ) : (
              messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)
            )}

            {isSending && <TypingIndicator />}
            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Input area */}
        <footer className="shrink-0 border-t border-slate-200 bg-slate-50/90 px-4 py-3.5">
          <ChatInput onSend={handleSendMessage} disabled={isSending} />
        </footer>
      </div>
    </div>
  )
}
