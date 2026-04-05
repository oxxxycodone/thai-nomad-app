import { useEffect, useState } from 'react'
import AuthScreen from './AuthScreen.jsx'
import Dashboard from './Dashboard.jsx'
import {
  emptyProfile,
  fetchProfile,
  mapProfileRow,
  saveProfileToSupabase,
} from './profileApi.js'
import { supabase } from './supabaseClient.js'

function Background() {
  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,rgba(99,102,241,0.35),transparent),radial-gradient(ellipse_80%_50%_at_100%_50%,rgba(20,184,166,0.12),transparent),radial-gradient(ellipse_60%_40%_at_0%_80%,rgba(244,114,182,0.08),transparent)] bg-slate-950"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(to_right,rgba(148,163,184,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.04)_1px,transparent_1px)] bg-[size:64px_64px]"
        aria-hidden
      />
    </>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [authBusy, setAuthBusy] = useState(true)
  const [profile, setProfile] = useState(() => ({ ...emptyProfile }))
  const [profileLoading, setProfileLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: { session: s } }) => {
        setSession(s)
      })
      .catch((err) => {
        console.error('getSession', err)
        setSession(null)
      })
      .finally(() => {
        setAuthBusy(false)
      })

    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
    })

    return () => {
      data?.subscription?.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const uid = session?.user?.id
    if (!uid) {
      setProfile({ ...emptyProfile })
      setProfileLoading(false)
      return
    }

    let cancelled = false
    setProfileLoading(true)

    fetchProfile(uid)
      .then((row) => {
        if (cancelled) return
        setProfile(mapProfileRow(row))
      })
      .catch(() => {
        if (!cancelled) setProfile({ ...emptyProfile })
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [session?.user?.id])

  async function handleSaveProfile() {
    const uid = session?.user?.id
    if (!uid) return
    setSaving(true)
    try {
      await saveProfileToSupabase(uid, profile)
    } catch (e) {
      window.alert(e?.message ?? 'Не удалось сохранить профиль')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  return (
    <div className="relative min-h-svh font-sans antialiased text-slate-100">
      <Background />

      {authBusy ? (
        <div className="flex min-h-svh flex-col items-center justify-center gap-2 text-slate-400">
          <span
            className="h-8 w-8 animate-spin rounded-full border-2 border-teal-400/30 border-t-teal-400"
            aria-hidden
          />
          <p className="text-sm">Проверка сеанса…</p>
        </div>
      ) : (
        <div key={session ? 'app' : 'auth'} className="app-shell-enter">
          {!session ? (
            <AuthScreen />
          ) : (
            <Dashboard
              user={session.user}
              profile={profile}
              setProfile={setProfile}
              onSaveProfile={handleSaveProfile}
              saving={saving}
              profileLoading={profileLoading}
              onLogout={handleLogout}
            />
          )}
        </div>
      )}
    </div>
  )
}
