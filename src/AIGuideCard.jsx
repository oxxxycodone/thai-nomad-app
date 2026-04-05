import { useEffect, useId, useRef, useState } from 'react'
import {
  GEMINI_API_KEY,
  buildGeminiSystemInstruction,
  getUserGreetingName,
  profileMonthlyBudgetUsd,
  sendGeminiChatMessage,
} from './gemini.js'

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `m-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function buildWelcomeText(user, profile) {
  const name = getUserGreetingName(user)
  const usd = profileMonthlyBudgetUsd(profile)
  const usdStr = new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 0,
  }).format(usd)

  const visaLabel =
    profile?.visa_type === 'dtv'
      ? 'виза DTV (до 180 дней)'
      : 'туристическая виза (до 60 дней)'

  if (name) {
    return `Здравствуйте, ${name}! Я учитываю ваш профиль: ориентировочно ~${usdStr} USD в месяц по текущим настройкам бюджета и ${visaLabel}. Спросите про регионы, расходы или визы — отвечу с учётом этих данных.`
  }
  return `Здравствуйте! Я учитываю ваш профиль: ориентировочно ~${usdStr} USD в месяц и ${visaLabel}. Спросите про регионы, расходы или визы — отвечу с учётом этих данных.`
}

function formatChatError(err) {
  if (err?.code === 'MISSING_API_KEY' || err?.message === 'MISSING_API_KEY') {
    return 'Ключ API не задан. Добавьте в корень проекта файл .env с строкой VITE_GEMINI_API_KEY=ваш_ключ и перезапустите dev-сервер.'
  }

  const raw =
    typeof err?.message === 'string' ? err.message : String(err?.message ?? '')
  const lower = raw.toLowerCase()

  if (
    lower.includes('404') &&
    (lower.includes('not found') || lower.includes('is not supported'))
  ) {
    return (
      'Указанная модель Gemini недоступна для вашего ключа или устарела. ' +
      'Обновите приложение или в файле gemini.js замените MODEL_ID на актуальное имя ' +
      '(например gemini-2.5-flash, gemini-2.0-flash) и перезапустите dev-сервер. ' +
      'Список моделей: https://ai.google.dev/gemini-api/docs/models'
    )
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key expired') ||
    lower.includes('invalid api key') ||
    (lower.includes('400') &&
      (lower.includes('api key') || lower.includes('renew')))
  ) {
    return (
      'Ключ Google Gemini недействителен или срок его действия истёк. ' +
      'Создайте новый ключ в Google AI Studio (раздел API keys), ' +
      'вставьте его в файл .env как VITE_GEMINI_API_KEY=… и перезапустите npm run dev. ' +
      'Справка: https://aistudio.google.com/apikey'
    )
  }

  if (
    lower.includes('429') ||
    lower.includes('quota exceeded') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('rate limit')
  ) {
    const limitZero =
      lower.includes('limit: 0') || lower.includes('free_tier')
    return (
      'Превышена квота Gemini API (лимиты бесплатного уровня или проекта).' +
      (limitZero
        ? ' У вас для этой модели может быть лимит 0 на free tier — подключите оплату в Google AI Studio / Cloud Billing или используйте проект с доступной квотой.'
        : ' Подождите минуту и попробуйте снова; не отправляйте сообщения слишком часто.') +
      ' Документация по лимитам: https://ai.google.dev/gemini-api/docs/rate-limits · Учёт использования: https://ai.dev/rate-limit'
    )
  }

  const msg = raw.trim() || 'Не удалось получить ответ.'
  return `Ошибка: ${msg}`
}

function ThinkingBubble() {
  return (
    <div
      className="flex max-w-[90%] flex-col gap-2 rounded-2xl rounded-bl-md border border-white/[0.12] bg-white/[0.08] px-4 py-3 backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <p className="text-sm text-slate-300">
        Эксперт по кочевникам размышляет
        <span className="inline-flex gap-1 pl-1 align-middle" aria-hidden>
          <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:0ms]" />
          <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:150ms]" />
          <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:300ms]" />
        </span>
      </p>
    </div>
  )
}

const glassCardClass =
  'group relative overflow-hidden rounded-2xl border border-white/[0.12] bg-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.24)] backdrop-blur-xl transition-shadow duration-300 hover:border-white/[0.18] hover:bg-white/[0.08] hover:shadow-[0_16px_48px_rgba(0,0,0,0.35)]'

export function AIGuideCard({ user, profile, profileLoading }) {
  const formId = useId()
  const formRef = useRef(null)
  const scrollRef = useRef(null)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [geminiHistory, setGeminiHistory] = useState([])
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Загрузка профиля для персональных подсказок…',
    },
  ])

  useEffect(() => {
    if (profileLoading) return
    setMessages((prev) => {
      const text = buildWelcomeText(user, profile)
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [{ ...prev[0], text }]
      }
      return prev
    })
  }, [profileLoading, user, profile])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  async function handleSubmit(e) {
    e.preventDefault()
    const text = input.trim()
    if (!text || loading) return

    const systemInstruction = buildGeminiSystemInstruction({
      budgetUsdMonthly: profileMonthlyBudgetUsd(profile),
      visaKey: profile?.visa_type === 'dtv' ? 'dtv' : 'tourist',
      greetingName: getUserGreetingName(user),
    })

    setInput('')
    setMessages((prev) => [...prev, { id: createId(), role: 'user', text }])
    setLoading(true)

    try {
      const reply = await sendGeminiChatMessage(
        geminiHistory,
        text,
        systemInstruction,
      )
      setGeminiHistory((h) => [
        ...h,
        { role: 'user', parts: [{ text }] },
        { role: 'model', parts: [{ text: reply }] },
      ])
      setMessages((prev) => [
        ...prev,
        { id: createId(), role: 'assistant', text: reply },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { id: createId(), role: 'error', text: formatChatError(err) },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      id="ai-guide"
      className={`${glassCardClass} flex min-h-[480px] flex-col sm:col-span-2 sm:min-h-[520px] xl:col-span-1`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 50%)',
        }}
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col p-5 sm:p-6">
        <h2 className="mb-4 shrink-0 text-lg font-semibold tracking-tight text-white">
          Руководство по ИИ
        </h2>

        {!GEMINI_API_KEY.trim() && (
          <p className="mb-3 shrink-0 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs text-amber-200/90">
            Задайте <span className="font-mono">VITE_GEMINI_API_KEY</span> в{' '}
            <span className="font-mono">.env</span> и перезапустите{' '}
            <span className="font-mono">npm run dev</span>.
          </p>
        )}

        <div
          ref={scrollRef}
          className="mb-4 flex min-h-[220px] flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-1 [-webkit-overflow-scrolling:touch]"
          role="log"
          aria-relevant="additions"
          aria-busy={loading}
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={
                m.role === 'user'
                  ? 'flex justify-end'
                  : 'flex justify-start'
              }
            >
              {m.role === 'user' ? (
                <div className="max-w-[90%] rounded-2xl rounded-br-md bg-gradient-to-br from-indigo-500 to-violet-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-lg shadow-indigo-900/30">
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                </div>
              ) : m.role === 'error' ? (
                <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-red-500/35 bg-red-950/45 px-4 py-2.5 text-sm leading-relaxed text-red-200">
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                </div>
              ) : (
                <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-white/[0.12] bg-white/[0.07] px-4 py-2.5 text-sm leading-relaxed text-slate-200 shadow-inner backdrop-blur-md">
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <ThinkingBubble />
            </div>
          )}
        </div>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="shrink-0 space-y-3 border-t border-white/[0.08] pt-4"
        >
          <label htmlFor={`${formId}-input`} className="sr-only">
            Сообщение эксперту по Таиланду
          </label>
          <textarea
            id={`${formId}-input`}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (!loading && input.trim()) {
                  formRef.current?.requestSubmit()
                }
              }
            }}
            placeholder="Например: сравни Чиангмай и Пхукет по аренде и вайбу…"
            disabled={loading}
            className="w-full resize-none rounded-xl border border-white/[0.12] bg-slate-950/50 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/45 focus:ring-2 focus:ring-indigo-400/20 disabled:opacity-60 [color-scheme:dark]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Отправить
          </button>
        </form>
      </div>
    </div>
  )
}
