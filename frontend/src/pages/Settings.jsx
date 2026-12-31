import { User, ShieldCheck, Sliders } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout'
import Input from '../components/common/Input'
import { useAuth } from '../hooks/useAuth'

function Settings() {
  const { user } = useAuth()

  return (
    <DashboardLayout title="Settings">
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Settings</h2>
            <p className="mt-1 text-sm text-slate-500">
              Authenticated account details loaded from the FastAPI backend.
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            Live Account Profile
          </span>
        </div>

        {/* Account Information */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Doctor Profile</h3>
              <p className="text-xs text-slate-500">Read-only profile from PostgreSQL.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Full Name" name="full_name" value={user?.full_name || ''} disabled />
            <Input label="Email Address" name="email" value={user?.email || ''} disabled />
            <Input label="User ID" name="id" value={user?.id ? `#${user.id}` : ''} disabled />
            <Input label="Role" name="role" value={user?.role || ''} disabled />
          </div>
        </section>

        {/* Security Notice */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Security &amp; Session</h3>
              <p className="text-xs text-slate-500">JWT bearer authentication active.</p>
            </div>
          </div>
          <p className="text-sm text-slate-600">
            Passwords are stored as bcrypt hashes in PostgreSQL and never exposed by the API.
            Profile editing and password change endpoints are reserved for a future update.
          </p>
        </section>

        {/* Preferences (visual preview) */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Application Preferences</h3>
              <p className="text-xs text-slate-500">Visual preview only — not persisted to backend yet.</p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-sm">
            {[
              {
                title: 'Require manual review before approving SOAP notes',
                description: 'All newly created notes start in Draft status until explicitly approved.',
                enabled: true,
              },
              {
                title: 'Lock approved prescriptions from silent editing',
                description: 'Enforced on the backend with HTTP 409 Conflict.',
                enabled: true,
              },
            ].map((pref) => (
              <div key={pref.title} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium text-slate-900">{pref.title}</p>
                  <p className="text-xs text-slate-500">{pref.description}</p>
                </div>
                <span className="inline-flex shrink-0 items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700">
                  Enforced
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </DashboardLayout>
  )
}

export default Settings
