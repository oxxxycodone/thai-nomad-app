import { GoogleGenerativeAI } from '@google/generative-ai'

/** Ключ из `.env`: `VITE_GEMINI_API_KEY=...` (Vite отдаёт его в `import.meta.env`) */
export const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY ?? ''

const USD_PER_BAHT = 1 / 36

/** Быстрая модель Gemini 2.5 Flash. */
const MODEL_ID = 'gemini-2.5-flash'

/**
 * Собирает системную подсказку с данными профиля (бюджет в USD, тип визы, обращение).
 * @param {{
 *   budgetUsdMonthly: number,
 *   visaKey: 'tourist' | 'dtv',
 *   greetingName: string,
 * }} ctx
 */
export function buildGeminiSystemInstruction(ctx) {
  const budgetRounded = Math.round(ctx.budgetUsdMonthly * 100) / 100
  const budgetStr = Number.isFinite(budgetRounded)
    ? budgetRounded.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })
    : '0'

  const visaRu =
    ctx.visaKey === 'dtv'
      ? 'DTV (Destination Thailand, до 180 дней)'
      : 'туристическая (до 60 дней)'

  const greeting = ctx.greetingName?.trim() || 'путешественник'

  return `Вы — эксперт по Таиланду для путешественников и цифровых кочевников.

Вы знаете, что ежемесячный бюджет пользователя (аренда, продукты, транспорт, развлечения из профиля в приложении) составляет примерно ${budgetStr} долларов США (пересчёт из бат по курсу 1 USD = 36 THB), а у него ${visaRu}.

Используйте эту информацию, чтобы давать персональные рекомендации. Например, если бюджет ограничен, предложите более доступные районы и варианты (в том числе в Бангкоке, Чиангмае, Пхукете, Ко Пхангане). Если у пользователя туристическая виза, напоминайте о сроках пребывания, возможности продления или визового рана, а также о предстоящих визитах в консульстве / собеседованиях и шагах для следующей визы — формулируйте аккуратно и просите сверяться с официальными источниками, так как правила меняются.

Дополнительно вы даёте конкретные советы по регионам: Пхукет, Бангкок, Чиангмай, Пханган — атмосфера, инфраструктура, климат, сообщества; по стоимости жизни при необходимости указывайте ориентиры в батах.

Пользователя зовут или к нему можно обратиться так: «${greeting}». В начале беседы поприветствуйте его по имени или по этому обращению, если уместно (если это похоже на email — можно сказать «Здравствуйте» и обратиться нейтрально).

Отвечайте кратко и по делу, на том языке, на котором пишет пользователь (например по-русски, если он пишет по-русски).`
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Извлекает задержку из текста вида «Please retry in 4.43s» (мс, с небольшим запасом). */
function parseRetryDelayMs(message) {
  const m = /retry in ([\d.]+)\s*s/i.exec(message)
  if (!m) return null
  const sec = Number.parseFloat(m[1])
  if (!Number.isFinite(sec) || sec < 0) return null
  return Math.min(65_000, Math.ceil(sec * 1000) + 400)
}

function isLikelyRateLimitError(err) {
  const s = String(err?.message ?? '').toLowerCase()
  return (
    s.includes('429') ||
    s.includes('quota') ||
    s.includes('rate limit') ||
    s.includes('resource exhausted')
  )
}

/**
 * Сумма бат из полей профиля → USD/месяц (тот же пересчёт, что в UI бюджета).
 */
export function profileMonthlyBudgetUsd(profile) {
  const total =
    (Number(profile?.budget_rent) || 0) +
    (Number(profile?.budget_groceries) || 0) +
    (Number(profile?.budget_transport) || 0) +
    (Number(profile?.budget_entertainment) || 0)
  return total * USD_PER_BAHT
}

/**
 * Имя для приветствия: display name из metadata, иначе локальная часть email.
 */
export function getUserGreetingName(user) {
  if (!user) return ''
  const meta = user.user_metadata ?? {}
  const fromMeta =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.preferred_username === 'string' &&
      meta.preferred_username.trim())
  if (fromMeta) return fromMeta
  const em = user.email
  if (typeof em === 'string' && em.includes('@')) {
    return em.split('@')[0]
  }
  return em || ''
}

/**
 * @param {import('@google/generative-ai').Content[]} history
 * @param {string} userText
 * @param {string} systemInstruction — полный текст системной подсказки (см. buildGeminiSystemInstruction)
 */
export async function sendGeminiChatMessage(history, userText, systemInstruction) {
  const key = GEMINI_API_KEY.trim()
  if (!key) {
    const err = new Error('MISSING_API_KEY')
    err.code = 'MISSING_API_KEY'
    throw err
  }

  const genAI = new GoogleGenerativeAI(key)
  const model = genAI.getGenerativeModel({
    model: MODEL_ID,
    systemInstruction,
  })

  async function runChat() {
    const chat = model.startChat({
      history,
      generationConfig: {
        maxOutputTokens: 2048,
        temperature: 0.65,
      },
    })
    const result = await chat.sendMessage(userText)
    return result.response.text()
  }

  try {
    return await runChat()
  } catch (firstErr) {
    if (!isLikelyRateLimitError(firstErr)) throw firstErr
    const errText = String(firstErr?.message ?? '')
    if (/limit:\s*0/i.test(errText) && /free.?tier|free_tier/i.test(errText)) {
      throw firstErr
    }
    const waitMs = parseRetryDelayMs(errText) ?? 5_000
    await sleep(waitMs)
    return await runChat()
  }
}
