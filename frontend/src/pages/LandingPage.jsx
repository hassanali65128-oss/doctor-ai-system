import { useEffect, useState } from 'react'
import { Stethoscope, Activity } from 'lucide-react'
import { checkHealth } from '../services/api'

function LandingPage() {
  const [healthStatus, setHealthStatus] = useState('checking')

  useEffect(() => {
    let isMounted = true

    checkHealth()
      .then((data) => {
        if (isMounted && data?.status === 'healthy') {
          setHealthStatus('healthy')
        }
      })
      .catch(() => {
        if (isMounted) {
          setHealthStatus('offline')
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-6">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-10 text-center">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
          <Stethoscope className="h-7 w-7" />
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          AI-Powered Doctor&rsquo;s Note Taker &amp; Prescription System
        </h1>

        <p className="mt-4 text-lg text-slate-600">
          AI-assisted clinical documentation and prescription drafting.
        </p>

        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-sm text-slate-600">
          <Activity
            className={`h-4 w-4 ${
              healthStatus === 'healthy'
                ? 'text-emerald-600'
                : healthStatus === 'offline'
                  ? 'text-amber-600'
                  : 'text-slate-400 animate-pulse'
            }`}
          />
          <span>
            {healthStatus === 'healthy'
              ? 'Backend API connected'
              : healthStatus === 'offline'
                ? 'Backend API offline'
                : 'Checking backend API...'}
          </span>
        </div>
      </div>
    </main>
  )
}

export default LandingPage
