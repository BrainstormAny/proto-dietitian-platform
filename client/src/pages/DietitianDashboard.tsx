import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../App'

interface Client {
  id: number
  name: string
  email: string
  goal: string | null
  targetCalories: number | null
  status: string
}

export default function DietitianDashboard() {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [briefing, setBriefing] = useState<any>(null)

  useEffect(() => {
    if (!user || role !== 'dietitian') {
      navigate('/login')
      return
    }
    fetchClients()
    fetchBriefing()
  }, [user, role])

  const fetchClients = async () => {
    try {
      const res = await fetch('/api/dietitian/clients')
      if (res.ok) {
        const data = await res.json()
        setClients(data)
      }
    } catch (err) {
      console.error('Failed to fetch clients:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchBriefing = async () => {
    try {
      const res = await fetch('/api/ai/morning-briefing/' + user?.id, { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        setBriefing(data)
      }
    } catch (err) {
      console.error('Failed to fetch briefing:', err)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'on_track': return 'bg-emerald-100 text-emerald-800'
      case 'needs_attention': return 'bg-orange-100 text-orange-800'
      case 'critical': return 'bg-rose-100 text-rose-800'
      default: return 'bg-slate-100 text-slate-800'
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-slate-800">Dietitian Dashboard</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">{user?.name}</span>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-600 hover:text-slate-800"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* AI Briefing */}
        {briefing && (
          <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-lg p-6 mb-6 text-white">
            <h2 className="text-lg font-semibold mb-3">☀️ Morning Briefing - {briefing.date}</h2>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-teal-100 text-sm">Clients Needing Attention</p>
                <ul className="mt-1">
                  {briefing.clientsNeedingAttention?.map((c: any, i: number) => (
                    <li key={i} className="text-sm">• {c.clientName}: {c.reason}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-teal-100 text-sm">Today's Appointments</p>
                <ul className="mt-1">
                  {briefing.appointmentsToday?.map((a: any, i: number) => (
                    <li key={i} className="text-sm">• {a.time} - {a.clientName}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-teal-100 text-sm">Quick Wins</p>
                <ul className="mt-1">
                  {briefing.quickWins?.map((w: string, i: number) => (
                    <li key={i} className="text-sm">✓ {w}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Client Roster */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold text-slate-800">Client Roster</h2>
          </div>
          <div className="divide-y">
            {clients.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                No clients yet. Clients will appear here once they register.
              </div>
            ) : (
              clients.map((client) => (
                <Link
                  key={client.id}
                  to={`/dietitian/clients/${client.id}`}
                  className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <p className="font-medium text-slate-800">{client.name}</p>
                    <p className="text-sm text-slate-500">{client.email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {client.targetCalories && (
                      <span className="text-sm text-slate-500">{client.targetCalories} cal</span>
                    )}
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(client.status)}`}>
                      {client.status.replace('_', ' ')}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
