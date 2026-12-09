import { MessageSquare, Plus, Trash2, X } from 'lucide-react'

export default function Sidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  isOpen,
  onClose,
  isLoading,
}) {
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              AI
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white">Assistant</h1>
              <p className="text-[11px] text-slate-400">Groq · LangChain</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onNewConversation()
              onClose()
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            <span>New Conversation</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 pb-4">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            History
          </div>

          {isLoading ? (
            <div className="space-y-2 px-2">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-10 animate-pulse rounded-lg bg-slate-900"
                />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500">
              No conversations yet. Start chatting to create one.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId
                return (
                  <li key={conv.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id)
                        onClose()
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 pr-9 text-left text-sm transition ${
                        isActive
                          ? 'bg-slate-800 text-white font-medium'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <MessageSquare className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="truncate">{conv.title || 'New Conversation'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteConversation(conv.id)
                      }}
                      title="Delete conversation"
                      aria-label={`Delete ${conv.title || 'conversation'}`}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 opacity-0 transition hover:bg-red-500/15 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  )
}
