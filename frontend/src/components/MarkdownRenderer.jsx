import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

const KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'def', 'default', 'delete', 'do', 'elif', 'else', 'enum', 'export', 'extends',
  'false', 'finally', 'for', 'from', 'function', 'if', 'import', 'in', 'interface',
  'let', 'new', 'none', 'null', 'or', 'and', 'not', 'pass', 'raise', 'return',
  'select', 'from', 'where', 'insert', 'into', 'values', 'update', 'set', 'create',
  'table', 'switch', 'throw', 'true', 'try', 'type', 'typeof', 'var', 'void',
  'while', 'with', 'yield', 'self', 'True', 'False', 'None',
])

function highlightCodeLine(line) {
  // Tokenize strings, comments, numbers, keywords, and plain text safely
  const tokenRegex =
    /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm

  const parts = []
  let lastIndex = 0
  let match

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index))
    }
    const token = match[0]
    let className = 'text-slate-100'

    if (token.startsWith('//') || token.startsWith('#')) {
      className = 'text-slate-400 italic'
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`')
    ) {
      className = 'text-emerald-300'
    } else if (/^\d/.test(token)) {
      className = 'text-amber-300'
    } else if (KEYWORDS.has(token)) {
      className = 'text-violet-300 font-medium'
    }

    parts.push(
      <span key={`${match.index}-${token}`} className={className}>
        {token}
      </span>
    )
    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex))
  }

  return parts.length > 0 ? parts : ' '
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failure
    }
  }

  const lines = code.split('\n')

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 text-slate-100 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-xs text-slate-300">
        <span className="font-mono uppercase tracking-wider text-slate-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-6 font-mono">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="table-row">
              <span className="table-cell select-none pr-4 text-right text-slate-600">
                {idx + 1}
              </span>
              <span className="table-cell whitespace-pre">
                {highlightCodeLine(line)}
              </span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  )
}

function renderInlineMarkdown(text) {
  const inlineRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
  const elements = []
  let lastIndex = 0
  let match

  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      elements.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    const key = `${match.index}-${token.slice(0, 12)}`

    if (token.startsWith('`')) {
      elements.push(
        <code
          key={key}
          className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[0.88em] text-slate-900"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith('**')) {
      elements.push(
        <strong key={key} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith('*')) {
      elements.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      )
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (linkMatch) {
        const [, label, href] = linkMatch
        const safeHref = /^https?:\/\//i.test(href) ? href : '#'
        elements.push(
          <a
            key={key}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-800"
          >
            {label}
          </a>
        )
      } else {
        elements.push(token)
      }
    }

    lastIndex = inlineRegex.lastIndex
  }

  if (lastIndex < text.length) {
    elements.push(text.slice(lastIndex))
  }

  return elements
}

function renderTextSegment(segment, baseKey) {
  const lines = segment.split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const content = renderInlineMarkdown(headingMatch[2])
      const styles = {
        1: 'mt-4 mb-2 text-lg font-bold text-slate-900',
        2: 'mt-3.5 mb-1.5 text-base font-bold text-slate-900',
        3: 'mt-3 mb-1 text-sm font-semibold text-slate-900',
        4: 'mt-2.5 mb-1 text-sm font-semibold text-slate-800',
      }
      blocks.push(
        <div key={`${baseKey}-h-${i}`} className={styles[level]}>
          {content}
        </div>
      )
      i += 1
      continue
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines = []
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2))
        i += 1
      }
      blocks.push(
        <blockquote
          key={`${baseKey}-q-${i}`}
          className="my-2 border-l-4 border-indigo-300 bg-indigo-50/50 py-1.5 pl-3 text-slate-700"
        >
          {renderInlineMarkdown(quoteLines.join(' '))}
        </blockquote>
      )
      continue
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''))
        i += 1
      }
      blocks.push(
        <ul key={`${baseKey}-ul-${i}`} className="my-2 list-disc space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>
      )
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i += 1
      }
      blocks.push(
        <ol key={`${baseKey}-ol-${i}`} className="my-2 list-decimal space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      )
      continue
    }

    // Paragraph
    const paraLines = []
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s+|[-*+]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i])
      i += 1
    }
    blocks.push(
      <p key={`${baseKey}-p-${i}`} className="my-1.5 leading-relaxed">
        {renderInlineMarkdown(paraLines.join('\n'))}
      </p>
    )
  }

  return blocks
}

export default function MarkdownRenderer({ content }) {
  if (!content) return null

  // Split by fenced code blocks ```lang ... ```
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g
  const parts = []
  let lastIndex = 0
  let match
  let idx = 0

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = content.slice(lastIndex, match.index)
      parts.push(...renderTextSegment(textChunk, `seg-${idx++}`))
    }
    const language = match[1] || 'text'
    const code = match[2].replace(/\n$/, '')
    parts.push(<CodeBlock key={`code-${idx++}`} language={language} code={code} />)
    lastIndex = codeBlockRegex.lastIndex
  }

  if (lastIndex < content.length) {
    parts.push(...renderTextSegment(content.slice(lastIndex), `seg-${idx}`))
  }

  return <div className="space-y-1 text-sm text-slate-800">{parts}</div>
}
