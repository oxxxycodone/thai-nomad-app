import { useMemo } from 'react'
import { AIGuideCard } from './AIGuideCard.jsx'

const USD_PER_BAHT = 1 / 36
const MS_PER_DAY = 86_400_000

const VISA_TYPES = [
  { value: 'tourist', label: 'Туристическая (60 дней)', days: 60 },
  { value: 'dtv', label: 'DTV (180 дней)', days: 180 },
]

function startOfLocalDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function addCalendarDays(date, days) {
  const d = startOfLocalDay(date)
  d.setDate(d.getDate() + days)
  return d
}

function calendarDiffDays(from, to) {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate())
  return Math.round((b - a) / MS_PER_DAY)
}

function formatDateRu(d) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

const navItems = [
  { label: 'Бюджет', href: '#budget' },
  { label: 'Отслеживание виз', href: '#visas' },
  { label: 'Руководство по искусственному интеллекту', href: '#ai-guide' },
]

const glassCardClass =
  'group relative overflow-hidden rounded-2xl border border-white/[0.12] bg-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.24)] backdrop-blur-xl transition-shadow duration-300 hover:border-white/[0.18] hover:bg-white/[0.08] hover:shadow-[0_16px_48px_rgba(0,0,0,0.35)]'

function formatBaht(value) {
  return `${new Intl.NumberFormat('ru-RU').format(value)}\u00a0฿`
}

function formatUsdFromBaht(totalBaht) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(totalBaht * USD_PER_BAHT)
}

function BudgetCard({
  profile,
  setBudgetField,
  onSaveProfile,
  saving,
  disabled,
}) {
  const { budget_rent: rent, budget_groceries: groceries, budget_transport: transport, budget_entertainment: entertainment } = profile

  const totalBaht = useMemo(
    () => rent + groceries + transport + entertainment,
    [rent, groceries, transport, entertainment],
  )

  const sliders = [
    {
      id: 'budget_rent',
      label: 'Аренда',
      max: 100_000,
      value: rent,
      thumbColor: '#2dd4bf',
    },
    {
      id: 'budget_groceries',
      label: 'Продукты',
      max: 40_000,
      value: groceries,
      thumbColor: '#fbbf24',
    },
    {
      id: 'budget_transport',
      label: 'Транспорт',
      max: 20_000,
      value: transport,
      thumbColor: '#a78bfa',
    },
    {
      id: 'budget_entertainment',
      label: 'Развлечения',
      max: 30_000,
      value: entertainment,
      thumbColor: '#f472b6',
    },
  ]

  return (
    <div id="budget" className={`${glassCardClass} ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 50%)',
        }}
      />
      <div className="relative z-10 flex flex-col gap-8 p-6 sm:p-8">
        <h2 className="text-lg font-semibold tracking-tight text-white">
          Бюджет
        </h2>

        <div className="flex flex-col gap-7">
          {sliders.map((s) => (
            <div key={s.id} className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm font-medium text-slate-300">
                  {s.label}
                </span>
                <span className="tabular-nums text-base font-semibold text-white">
                  {formatBaht(s.value)}
                </span>
              </div>
              <input
                type="range"
                className="budget-slider w-full"
                style={{ '--thumb-color': s.thumbColor }}
                min={0}
                max={s.max}
                step={100}
                value={s.value}
                onChange={(e) =>
                  setBudgetField(s.id, Number(e.target.value))
                }
                aria-valuemin={0}
                aria-valuemax={s.max}
                aria-valuenow={s.value}
                aria-label={`${s.label}, до ${formatBaht(s.max)}`}
              />
              <div className="flex justify-between text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <span>0</span>
                <span>{formatBaht(s.max)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-white/[0.1] bg-slate-950/35 px-5 py-6 sm:px-6 sm:py-7">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Итого в месяц
          </p>
          <p className="mt-2 text-4xl font-bold tabular-nums tracking-tight text-white sm:text-5xl">
            {formatBaht(totalBaht)}
          </p>
          <p className="mt-3 text-lg font-medium tabular-nums text-teal-200/95 sm:text-xl">
            ≈ {formatUsdFromBaht(totalBaht)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Курс: 1 USD = 36 бат
          </p>
        </div>

        <button
          type="button"
          disabled={saving || disabled}
          onClick={() => void onSaveProfile()}
          className="w-full rounded-xl bg-gradient-to-r from-teal-400 to-cyan-500 px-5 py-3.5 text-sm font-semibold text-slate-950 shadow-[0_8px_24px_rgba(45,212,191,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Сохранение…' : 'Сохранить в профиле'}
        </button>
      </div>
    </div>
  )
}

function VisaTrackerCard({
  profile,
  setVisaField,
  onSaveProfile,
  saving,
  disabled,
}) {
  const visaType = profile.visa_type
  const entryRaw = profile.visa_entry_date

  const selectedVisa = VISA_TYPES.find((v) => v.value === visaType) ?? VISA_TYPES[0]
  const duration = selectedVisa.days

  const entryDate = useMemo(() => {
    if (!entryRaw) return null
    const [y, m, d] = entryRaw.split('-').map(Number)
    if (!y || !m || !d) return null
    const parsed = new Date(y, m - 1, d)
    return Number.isNaN(parsed.getTime()) ? null : startOfLocalDay(parsed)
  }, [entryRaw])

  const permitEnd = useMemo(() => {
    if (!entryDate) return null
    return addCalendarDays(entryDate, duration - 1)
  }, [entryDate, duration])

  const now = startOfLocalDay(new Date())

  let elapsedDays = 0
  let progressPercent = 0
  let remainingDays = null

  if (entryDate && permitEnd) {
    if (calendarDiffDays(entryDate, now) < 0) {
      elapsedDays = 0
      progressPercent = 0
      remainingDays = calendarDiffDays(now, permitEnd)
    } else {
      const rawElapsed = calendarDiffDays(entryDate, now) + 1
      elapsedDays = Math.min(duration, Math.max(0, rawElapsed))
      progressPercent =
        duration > 0 ? Math.min(100, (elapsedDays / duration) * 100) : 0
      remainingDays = calendarDiffDays(now, permitEnd)
    }
  }

  const urgency =
    remainingDays === null
      ? 'none'
      : remainingDays < 0
        ? 'overstay'
        : remainingDays < 7
          ? 'critical'
          : remainingDays < 15
            ? 'warn'
            : 'ok'

  const accentBar =
    urgency === 'critical' || urgency === 'overstay'
      ? 'bg-red-500 shadow-[0_0_24px_rgba(239,68,68,0.45)]'
      : urgency === 'warn'
        ? 'bg-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
        : 'bg-teal-400 shadow-[0_0_20px_rgba(45,212,191,0.35)]'

  const accentText =
    urgency === 'critical' || urgency === 'overstay'
      ? 'text-red-400'
      : urgency === 'warn'
        ? 'text-amber-400'
        : 'text-teal-300'

  const fieldClass =
    'w-full rounded-xl border border-white/[0.12] bg-slate-950/45 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-teal-400/50 focus:ring-2 focus:ring-teal-400/20'

  return (
    <div id="visas" className={`${glassCardClass} ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 50%)',
        }}
      />
      <div className="relative z-10 flex flex-col gap-6 p-6 sm:p-8">
        <h2 className="text-lg font-semibold tracking-tight text-white">
          Отслеживание виз
        </h2>

        <div className="flex flex-col gap-2">
          <label htmlFor="visa-type" className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Тип визы
          </label>
          <select
            id="visa-type"
            value={visaType}
            onChange={(e) => setVisaField('visa_type', e.target.value)}
            className={`${fieldClass} cursor-pointer appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-10`}
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2394a3b8'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
            }}
          >
            {VISA_TYPES.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="entry-date" className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Дата въезда
          </label>
          <input
            id="entry-date"
            type="date"
            value={entryRaw}
            onChange={(e) => setVisaField('visa_entry_date', e.target.value)}
            className={`${fieldClass} [color-scheme:dark]`}
          />
        </div>

        {entryDate && permitEnd ? (
          <>
            <dl className="grid gap-4 rounded-2xl border border-white/[0.08] bg-slate-950/30 p-4 sm:p-5">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Дата окончания срока действия
                </dt>
                <dd className="mt-1 text-base font-semibold text-white sm:text-lg">
                  {formatDateRu(permitEnd)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Оставшиеся дни
                </dt>
                <dd
                  className={`mt-1 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl ${accentText}`}
                >
                  {remainingDays !== null && remainingDays < 0
                    ? `Просрочка: ${Math.abs(remainingDays)} дн.`
                    : remainingDays === 0
                      ? '0'
                      : String(remainingDays)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Пребывание в Таиланде
                </span>
                <span className={`text-sm font-semibold tabular-nums ${accentText}`}>
                  {elapsedDays} / {duration} дн.
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-800/80 ring-1 ring-inset ring-white/[0.06]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${accentBar}`}
                  style={{ width: `${progressPercent}%` }}
                  role="progressbar"
                  aria-valuenow={Math.round(progressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Доля использованного срока пребывания"
                />
              </div>
            </div>

            {urgency === 'critical' && (
              <p
                className="rounded-xl border border-red-500/35 bg-red-950/40 px-4 py-3 text-center text-sm font-semibold leading-snug text-red-300"
                role="alert"
              >
                СРОЧНО: планируйте поездку в США!
              </p>
            )}

            {urgency === 'overstay' && (
              <p
                className="rounded-xl border border-red-500/35 bg-red-950/40 px-4 py-3 text-center text-sm font-semibold leading-snug text-red-300"
                role="alert"
              >
                Срок пребывания истёк. Срочно уточните статус в иммиграционной
                службе.
              </p>
            )}

            {urgency === 'warn' && (
              <p className="text-center text-xs font-medium text-amber-200/90">
                Осталось меньше 15 дней — проверьте даты вылета.
              </p>
            )}
          </>
        ) : (
          <p className="rounded-xl border border-dashed border-white/[0.12] bg-slate-950/20 px-4 py-6 text-center text-sm text-slate-500">
            Укажите дату въезда, чтобы увидеть срок, остаток дней и прогресс.
          </p>
        )}

        <button
          type="button"
          disabled={saving || disabled}
          onClick={() => void onSaveProfile()}
          className="w-full rounded-xl border border-white/[0.14] bg-white/[0.08] px-4 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Сохранение…' : 'Сохранить в профиле'}
        </button>
      </div>
    </div>
  )
}

export default function Dashboard({
  user,
  profile,
  setProfile,
  onSaveProfile,
  saving,
  profileLoading,
  onLogout,
}) {
  function setBudgetField(key, value) {
    setProfile((p) => ({ ...p, [key]: value }))
  }

  function setVisaField(key, value) {
    setProfile((p) => ({ ...p, [key]: value }))
  }

  return (
    <div className="flex min-h-svh font-sans antialiased text-slate-100 transition-opacity duration-500 ease-out">
      <aside className="flex w-[280px] shrink-0 flex-col border-r border-white/[0.08] bg-slate-950/40 backdrop-blur-xl">
        <div className="border-b border-white/[0.06] px-6 py-8">
          <div className="flex items-start justify-between gap-2">
            <a
              href="/"
              className="group flex min-w-0 flex-1 items-center gap-2.5 text-lg font-semibold tracking-tight text-white transition-colors hover:text-teal-200"
            >
              <span className="text-2xl leading-none" aria-hidden>
                🌴
              </span>
              <span>ThaiNomad</span>
            </a>
          </div>
          <p
            className="mt-3 truncate text-xs text-slate-500"
            title={user.email ?? ''}
          >
            {user.email ?? 'Пользователь'}
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4" aria-label="Основная навигация">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-xl px-3.5 py-3 text-sm font-medium text-slate-400 transition-all duration-200 hover:bg-white/[0.06] hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="border-t border-white/[0.06] p-4">
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.1] hover:text-white"
          >
            Выйти
          </button>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-auto px-8 py-10 lg:px-12 lg:py-12">
          <header className="mb-10 max-w-4xl">
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Добро пожаловать, будущий кочевник 🌴
            </h1>
            {profileLoading ? (
              <p className="mt-2 text-sm text-slate-500">Загрузка профиля…</p>
            ) : null}
          </header>

          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            <BudgetCard
              profile={profile}
              setBudgetField={setBudgetField}
              onSaveProfile={onSaveProfile}
              saving={saving}
              disabled={profileLoading}
            />

            <VisaTrackerCard
              profile={profile}
              setVisaField={setVisaField}
              onSaveProfile={onSaveProfile}
              saving={saving}
              disabled={profileLoading}
            />

            <AIGuideCard
              user={user}
              profile={profile}
              profileLoading={profileLoading}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
