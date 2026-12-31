import { Menu, Search, Bell } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

function getInitials(name) {
  if (!name) return 'DR'
  return name
    .replace(/^Dr\.\s*/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'DR'
}

function Topbar({ title, onMenuClick }) {
  const { user } = useAuth()
  const displayName = user?.full_name || 'Authenticated User'
  const roleLabel = user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Doctor'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-lg font-semibold text-slate-900 sm:text-xl">{title}</h1>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        {/* Visual-only global search */}
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Use page search for live filtering"
            aria-label="Quick search (visual only)"
            readOnly
            className="w-60 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-500 placeholder:text-slate-400 focus:outline-none cursor-default"
          />
        </div>

        {/* Visual-only notification icon */}
        <button
          type="button"
          aria-label="Notifications (visual placeholder)"
          title="Notifications are not yet connected"
          className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <Bell className="h-5 w-5" />
        </button>

        {/* Doctor profile */}
        <div className="flex items-center gap-2.5 border-l border-slate-200 pl-3 sm:pl-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
            {getInitials(displayName)}
          </div>
          <div className="hidden text-left sm:block leading-tight">
            <p className="text-sm font-medium text-slate-900">{displayName}</p>
            <p className="text-xs text-slate-500">{roleLabel}</p>
          </div>
        </div>
      </div>
    </header>
  )
}

export default Topbar
