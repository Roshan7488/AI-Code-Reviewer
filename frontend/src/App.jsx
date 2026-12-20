import { useState, useEffect, useMemo, useRef } from 'react'
import axios from 'axios'


const KEYWORDS =
  'const|let|var|function|return|if|else|for|while|import|from|export|default|class|new|async|await|try|catch|finally|throw|def|in|of|true|false|null|undefined|this|typeof|switch|case|break|continue|extends|static'
const TOKEN_RE = new RegExp(
  `(\\/\\/.*$)|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`)|\\b(\\d+\\.?\\d*)\\b|\\b(${KEYWORDS})\\b`,
  'gm'
)

function highlight(code) {
  const out = []
  let last = 0
  let n = 0
  for (const m of code.matchAll(TOKEN_RE)) {
    if (m.index > last) out.push(code.slice(last, m.index))
    const cls = m[1]
      ? 'text-[#5c6370] italic'
      : m[2]
      ? 'text-[#9ece6a]'
      : m[3]
      ? 'text-[#ff9e64]'
      : 'text-[#bb9af7]'
    out.push(
      <span key={n++} className={cls}>
        {m[0]}
      </span>
    )
    last = m.index + m[0].length
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

function renderInline(text) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded-md border border-white/10 bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-[#7dcfff]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return part
  })
}

const isBlockStart = (l) =>
  /^\s*```/.test(l) ||
  /^#{1,6}\s+/.test(l) ||
  /^\s*[-*•]\s+/.test(l) ||
  /^\s*\d+[.)]\s+/.test(l) ||
  /^>\s?/.test(l) ||
  /^\s*([-*_])\1{2,}\s*$/.test(l)

function parseBlocks(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const fence = line.match(/^\s*```(\w*)/)
    if (fence) {
      const buf = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++])
      i++
      blocks.push({ type: 'code', lang: fence[1], content: buf.join('\n') })
    } else if (/^\s*$/.test(line)) {
      i++
    } else if (/^#{1,6}\s+/.test(line)) {
      const m = line.match(/^(#{1,6})\s+(.*)/)
      blocks.push({ type: 'heading', level: m[1].length, text: m[2] })
      i++
    } else if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' })
      i++
    } else if (/^>\s?/.test(line)) {
      const buf = []
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push({ type: 'quote', text: buf.join(' ') })
    } else if (/^\s*[-*•]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i]))
        items.push(lines[i++].replace(/^\s*[-*•]\s+/, ''))
      blocks.push({ type: 'ul', items })
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]))
        items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))
      blocks.push({ type: 'ol', items })
    } else {
      const buf = []
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !isBlockStart(lines[i]))
        buf.push(lines[i++])
      blocks.push({ type: 'p', text: buf.join(' ') })
    }
  }
  return blocks
}

/* Colour-code headings by what they talk about (bugs, security, perf, ...) */
function headingTone(text) {
  const t = text.toLowerCase()
  if (/(bug|error|critical|issue|problem|broken|fail)/.test(t))
    return { dot: 'bg-[#f7768e]', text: 'text-[#f7768e]' }
  if (/(security|vulnerab|unsafe|injection)/.test(t))
    return { dot: 'bg-[#ff9e64]', text: 'text-[#ff9e64]' }
  if (/(perform|optimi|efficien|speed)/.test(t))
    return { dot: 'bg-[#e0af68]', text: 'text-[#e0af68]' }
  if (/(good|improv|fix|solution|suggest|recommend|better|refactor)/.test(t))
    return { dot: 'bg-[#9ece6a]', text: 'text-[#9ece6a]' }
  return { dot: 'bg-[#7aa2f7]', text: 'text-[#7aa2f7]' }
}

function useCopy() {
  const [copied, setCopied] = useState(false)
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }
  return [copied, copy]
}

const CopyIcon = ({ done }) =>
  done ? (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ) : (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )

const CodeBlock = ({ lang, content }) => {
  const [copied, copy] = useCopy()
  return (
    <div className="my-4 overflow-hidden rounded-xl border border-white/10 bg-[#0f1017]">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-3.5 py-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#8b90a8]">
          {lang || 'code'}
        </span>
        <button
          onClick={() => copy(content)}
          className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[#8b90a8] transition hover:bg-white/10 hover:text-white"
        >
          <CopyIcon done={copied} />
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-[#c0caf5]">
        <code>{highlight(content)}</code>
      </pre>
    </div>
  )
}

const ReviewContent = ({ text }) => {
  const blocks = useMemo(() => parseBlocks(text), [text])
  return (
    <div className="text-[14.5px] leading-7 text-[#c8cce0]">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'code':
            return <CodeBlock key={i} lang={b.lang} content={b.content} />
          case 'heading': {
            const tone = headingTone(b.text)
            const size =
              b.level <= 1 ? 'text-xl' : b.level === 2 ? 'text-[17px]' : 'text-[15px]'
            return (
              <h3
                key={i}
                className={`mb-2 mt-6 flex items-center gap-2.5 font-semibold first:mt-0 ${size} ${tone.text}`}
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
                {renderInline(b.text)}
              </h3>
            )
          }
          case 'ul':
            return (
              <ul key={i} className="my-3 space-y-2">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#7aa2f7]" />
                    <span>{renderInline(it)}</span>
                  </li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol key={i} className="my-3 space-y-2">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#7aa2f7]/15 text-[11px] font-semibold text-[#7aa2f7]">
                      {j + 1}
                    </span>
                    <span>{renderInline(it)}</span>
                  </li>
                ))}
              </ol>
            )
          case 'quote':
            return (
              <blockquote
                key={i}
                className="my-4 rounded-r-lg border-l-2 border-[#7aa2f7] bg-[#7aa2f7]/[0.07] px-4 py-2.5 text-[#aab0cf]"
              >
                {renderInline(b.text)}
              </blockquote>
            )
          case 'hr':
            return <hr key={i} className="my-5 border-white/10" />
          default:
            return (
              <p key={i} className="my-3">
                {renderInline(b.text)}
              </p>
            )
        }
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  UI pieces                                                                  */
/* -------------------------------------------------------------------------- */

const STEPS = [
  'Parsing syntax',
  'Checking logic & edge cases',
  'Scanning for security risks',
  'Drafting suggestions',
]

const LoadingState = () => {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="mx-auto flex h-full max-w-sm flex-col justify-center">
      <div className="mb-6 flex items-center gap-3">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#7aa2f7]/25 border-t-[#7aa2f7]" />
        <span className="font-medium text-white">Analyzing your code…</span>
      </div>
      <ul className="space-y-3">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-3 text-sm transition-all duration-500 ${
              i <= step ? 'opacity-100' : 'opacity-30'
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                i < step
                  ? 'bg-[#9ece6a]/20 text-[#9ece6a]'
                  : i === step
                  ? 'bg-[#7aa2f7]/20 text-[#7aa2f7]'
                  : 'bg-white/5 text-[#666]'
              }`}
            >
              {i < step ? '✓' : i === step ? '●' : ''}
            </span>
            <span className={i === step ? 'text-white' : 'text-[#9aa0b8]'}>{s}</span>
          </li>
        ))}
      </ul>
      <div className="mt-8 space-y-2.5">
        {[92, 78, 85, 60].map((w, i) => (
          <div
            key={i}
            className="shimmer h-3 rounded-full"
            style={{ width: `${w}%`, animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  )
}

const EmptyState = () => (
  <div className="flex h-full flex-col items-center justify-center text-center">
    <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-[#7aa2f7]/20 to-[#bb9af7]/20">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#a9b8ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m18 16 4-4-4-4" />
        <path d="m6 8-4 4 4 4" />
        <path d="m14.5 4-5 16" />
      </svg>
    </div>
    <h3 className="mb-1.5 text-base font-semibold text-white">Ready when you are</h3>
    <p className="max-w-[280px] text-sm leading-relaxed text-[#8b90a8]">
      Paste your code on the left and hit <span className="text-white">Review</span> to get bugs,
      security flags and improvement tips.
    </p>
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      {['Bugs', 'Security', 'Performance', 'Best practices'].map((t) => (
        <span
          key={t}
          className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[#9aa0b8]"
        >
          {t}
        </span>
      ))}
    </div>
  </div>
)

const ErrorState = ({ message, onRetry }) => (
  <div className="flex h-full flex-col items-center justify-center text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f7768e]/30 bg-[#f7768e]/10 text-[#f7768e]">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
    </div>
    <h3 className="mb-1 font-semibold text-white">{message}</h3>
    <p className="mb-5 max-w-[280px] text-sm text-[#8b90a8]">
      Make sure your backend is running on port 3000, then try again.
    </p>
    <button
      onClick={onRetry}
      className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
    >
      Try again
    </button>
  </div>
)

/* -------------------------------------------------------------------------- */
/*  App                                                                        */
/* -------------------------------------------------------------------------- */

const App = () => {
  const [code, setCode] = useState(`function sum() { return a+b;
      }`)

  const [loading, setLoading] = useState(false)
  const [review, setReview] = useState('')

  const [codeCopied, copyCode] = useCopy()
  const [reviewCopied, copyReview] = useCopy()
  const gutterRef = useRef(null)

  async function reviewCode() {
    try {
      setLoading(true)
      const response = await axios.post('http://localhost:3000/api/code-review', { code })
      setReview(response.data.review)
    } catch (error) {
      setReview('Failed to fetch review')
    } finally {
      setLoading(false)
    }
  }

  /* ---- UI-only helpers ---- */
  const lineCount = code.split('\n').length
  const isError = review === 'Failed to fetch review'

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      if (!loading && code.trim()) reviewCode()
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      const { selectionStart: s, selectionEnd: en } = e.target
      const next = code.slice(0, s) + '  ' + code.slice(en)
      setCode(next)
      requestAnimationFrame(() => {
        e.target.selectionStart = e.target.selectionEnd = s + 2
      })
    }
  }

  return (
    <div className="flex h-screen w-full flex-col bg-[#0d0e14] text-[#e6e8f5] antialiased">
      <style>{`
        @keyframes shimmer { 0% { background-position: -400px 0 } 100% { background-position: 400px 0 } }
        .shimmer { background: linear-gradient(90deg, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.12) 50%, rgba(255,255,255,0.05) 75%); background-size: 800px 100%; animation: shimmer 1.6s infinite linear; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        .fade-up { animation: fadeUp .4s ease both; }
        .thin-scroll::-webkit-scrollbar { width: 10px; height: 10px }
        .thin-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 8px; border: 2px solid transparent; background-clip: content-box }
        .thin-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.22); background-clip: content-box; border: 2px solid transparent }
        .thin-scroll::-webkit-scrollbar-corner { background: transparent }
      `}</style>

      {/* ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#7aa2f7]/10 blur-3xl" />
        <div className="absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-[#bb9af7]/10 blur-3xl" />
      </div>

      {/* ------------------------------ Header ------------------------------ */}
      <header className="relative z-10 flex items-center justify-between border-b border-white/10 bg-[#0d0e14]/80 px-6 py-3.5 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#7aa2f7] to-[#bb9af7] shadow-lg shadow-[#7aa2f7]/20">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0d0e14" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="m18 16 4-4-4-4" />
              <path d="m6 8-4 4 4 4" />
            </svg>
          </div>
          <div>
            <h1 className="text-[15px] font-semibold leading-tight text-white">CodeReview AI</h1>
            <p className="text-xs text-[#8b90a8]">Instant, intelligent code feedback</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-[#9aa0b8]">
          <span className="relative flex h-2 w-2">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-60 ${
                loading ? 'animate-ping bg-[#e0af68]' : 'bg-[#9ece6a]'
              }`}
            />
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                loading ? 'bg-[#e0af68]' : 'bg-[#9ece6a]'
              }`}
            />
          </span>
          {loading ? 'Reviewing' : 'Ready'}
        </div>
      </header>

      {/* ------------------------------- Main ------------------------------- */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-5 p-5 lg:flex-row">
        {/* ---------------------------- Left: editor ---------------------------- */}
        <section className="flex min-h-[320px] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#161722] shadow-[0_8px_40px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
            <div className="flex items-center gap-4">
              <div className="flex gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
                <span className="h-3 w-3 rounded-full bg-[#28c840]" />
              </div>
              <span className="font-mono text-xs text-[#9aa0b8]">input.js</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => copyCode(code)}
                className="flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[#9aa0b8] transition hover:bg-white/10 hover:text-white"
              >
                <CopyIcon done={codeCopied} />
                {codeCopied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => setCode('')}
                disabled={!code}
                className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs text-[#9aa0b8] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>

          {/* editor with line numbers */}
          <div className="relative flex min-h-0 flex-1 bg-[#12131c]">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="select-none overflow-hidden border-r border-white/5 py-4 pl-4 pr-3 text-right font-mono text-[13px] leading-6 text-[#4a4e69]"
            >
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={handleKeyDown}
              onScroll={(e) => {
                if (gutterRef.current) gutterRef.current.scrollTop = e.target.scrollTop
              }}
              spellCheck={false}
              wrap="off"
              placeholder="// Paste your code here..."
              className="thin-scroll min-w-0 flex-1 resize-none bg-transparent py-4 pl-4 pr-4 font-mono text-[13px] leading-6 text-[#d5d9f0] caret-[#7aa2f7] outline-none placeholder:text-[#4a4e69]"
            />
          </div>

          <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.03] px-4 py-3">
            <div className="flex items-center gap-3 text-xs text-[#8b90a8]">
              <span>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
              <span className="h-3 w-px bg-white/10" />
              <span>{code.length} chars</span>
              <span className="hidden h-3 w-px bg-white/10 sm:block" />
              <span className="hidden items-center gap-1 sm:flex">
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px]">Ctrl</kbd>
                +
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd>
              </span>
            </div>
            <button
              onClick={reviewCode}
              disabled={loading || !code.trim()}
              className="flex cursor-pointer items-center gap-2 rounded-lg bg-gradient-to-br from-[#7c5cff] to-[#2d8cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#7c5cff]/25 transition duration-200 hover:scale-[1.03] hover:shadow-[#7c5cff]/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Reviewing…
                </>
              ) : (
                <>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
                  </svg>
                  Review code
                </>
              )}
            </button>
          </div>
        </section>

        {/* ---------------------------- Right: review --------------------------- */}
        <section className="flex min-h-[320px] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#161722] shadow-[0_8px_40px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#7aa2f7]/15 text-[#7aa2f7]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
                </svg>
              </span>
              <h2 className="text-sm font-semibold text-white">AI Code Review</h2>
              {review && !loading && !isError && (
                <span className="rounded-full bg-[#9ece6a]/15 px-2 py-0.5 text-[11px] font-medium text-[#9ece6a]">
                  Complete
                </span>
              )}
            </div>
            {review && !loading && !isError && (
              <button
                onClick={() => copyReview(review)}
                className="flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[#9aa0b8] transition hover:bg-white/10 hover:text-white"
              >
                <CopyIcon done={reviewCopied} />
                {reviewCopied ? 'Copied' : 'Copy review'}
              </button>
            )}
          </div>

          <div className="thin-scroll min-h-0 flex-1 overflow-auto p-6">
            {loading ? (
              <LoadingState />
            ) : isError ? (
              <ErrorState message={review} onRetry={reviewCode} />
            ) : review ? (
              <div className="fade-up">
                <ReviewContent text={review} />
              </div>
            ) : (
              <EmptyState />
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App