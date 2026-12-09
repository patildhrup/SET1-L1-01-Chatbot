import { AlertCircle, X } from 'lucide-react'

export default function Toast({ message, onDismiss }) {
  if (!message) return null

  return (
    <div className="fixed right-4 top-4 z-50 flex max-w-md items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-lg">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      <p className="flex-1 leading-snug">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700"
        aria-label="Dismiss error"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
