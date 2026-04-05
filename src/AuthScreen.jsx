import { useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabaseClient.js'

const fieldClass =
  'w-full rounded-xl border border-white/[0.12] bg-slate-950/50 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/45 focus:ring-2 focus:ring-indigo-400/15 [color-scheme:dark]'

export default function AuthScreen() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const hasConfig = isSupabaseConfigured

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!hasConfig) {
      setError('Задайте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в файле .env')
      return
    }
    setLoading(true)
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (err) throw err
      } else {
        const { error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })
        if (err) throw err
      }
    } catch (err) {
      setError(err?.message ?? 'Не удалось выполнить запрос')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-4 py-12 font-sans antialiased text-slate-100">
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.12] bg-white/[0.06] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all duration-500 ease-out"
      >
        <div className="mb-8 text-center">
          <p className="text-3xl leading-none" aria-hidden>
            🌴
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
            ThaiNomad
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {mode === 'login'
              ? 'Войдите, чтобы открыть панель'
              : 'Создайте аккаунт кочевника'}
          </p>
        </div>

        {!hasConfig && (
          <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-950/35 px-3 py-2 text-xs text-amber-100">
            Добавьте в <span className="font-mono">.env</span> переменные{' '}
            <span className="font-mono">VITE_SUPABASE_URL</span> и{' '}
            <span className="font-mono">VITE_SUPABASE_ANON_KEY</span>, затем
            перезапустите dev-сервер.
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldClass}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Пароль
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={fieldClass}
              placeholder="••••••••"
            />
          </div>

          {error ? (
            <p
              className="rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-sm text-red-200"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/30 transition hover:brightness-110 disabled:opacity-50"
          >
            {loading
              ? 'Подождите…'
              : mode === 'login'
                ? 'Войти'
                : 'Зарегистрироваться'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          {mode === 'login' ? (
            <>
              Нет аккаунта?{' '}
              <button
                type="button"
                className="font-medium text-teal-300 underline-offset-2 hover:text-teal-200 hover:underline"
                onClick={() => {
                  setMode('register')
                  setError('')
                }}
              >
                Регистрация
              </button>
            </>
          ) : (
            <>
              Уже есть аккаунт?{' '}
              <button
                type="button"
                className="font-medium text-teal-300 underline-offset-2 hover:text-teal-200 hover:underline"
                onClick={() => {
                  setMode('login')
                  setError('')
                }}
              >
                Войти
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  )
}
