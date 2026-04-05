import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class RootErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-svh bg-slate-950 p-8 font-sans text-slate-200">
          <h1 className="text-lg font-semibold text-white">
            Ошибка при загрузке приложения
          </h1>
          <pre className="mt-4 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-4 text-sm text-red-300">
            {String(this.state.error?.message ?? this.state.error)}
          </pre>
          <p className="mt-4 text-sm text-slate-500">
            Откройте консоль браузера (F12) для подробностей. Частая причина —
            неверные{' '}
            <span className="font-mono">VITE_SUPABASE_URL</span> /{' '}
            <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> в{' '}
            <span className="font-mono">.env</span>.
          </p>
        </div>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>,
)
