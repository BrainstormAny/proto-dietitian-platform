import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../App'

interface TodayData {
  date: string
  mealPlan: any[]
  logged: { breakfast: any[], lunch: any[], dinner: any[], snack: any[] }
  caloriesConsumed: number
  caloriesTarget: number
  progressPercentage: number
}

export default function ClientPortal() {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  const [today, setToday] = useState<TodayData | null>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<any>(null)
  const [showLogModal, setShowLogModal] = useState(false)
  const [logForm, setLogForm] = useState({ mealType: 'breakfast', description: '', calories: '' })

  useEffect(() => {
    if (!user || role !== 'client') {
      navigate('/login')
      return
    }
    fetchToday()
    fetchProfile()
  }, [user, role])

  const fetchToday = async () => {
    try {
      const res = await fetch('/api/client/today')
      if (res.ok) {
        const data = await res.json()
        setToday(data)
      }
    } catch (err) {
      console.error('Failed to fetch today:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/client/profile')
      if (res.ok) {
        const data = await res.json()
        setProfile(data)
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleLogFood = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await fetch('/api/client/food-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mealType: logForm.mealType,
          description: logForm.description,
          calories: logForm.calories ? parseInt(logForm.calories) : null
        })
      })
      setShowLogModal(false)
      setLogForm({ mealType: 'breakfast', description: '', calories: '' })
      fetchToday()
    } catch (err) {
      console.error('Failed to log food:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
      </div>
    )
  }

  const progress = today?.progressPercentage || 0
  const progressColor = progress >= 100 ? 'text-emerald-600' : progress >= 75 ? 'text-teal-600' : progress >= 50 ? 'text-amber-600' : 'text-rose-600'

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-teal-600 text-white">
        <div className="max-w-md mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-lg font-semibold">My Nutrition</h1>
          <button onClick={handleLogout} className="text-sm text-teal-100">Sign Out</button>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 py-6">
        {/* Profile */}
        {profile && (
          <div className="mb-6">
            <p className="text-sm text-slate-500">Welcome back,</p>
            <h2 className="text-xl font-bold text-slate-800">{profile.name}</h2>
            {profile.dietitianName && (
              <p className="text-sm text-slate-600">Your dietitian: {profile.dietitianName}</p>
            )}
          </div>
        )}

        {/* Progress Ring */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">Today's Progress</h3>
            <span className="text-sm text-slate-500">{today?.date}</span>
          </div>
          
          <div className="flex items-center justify-center mb-4">
            <div className="relative w-32 h-32">
              <svg className="w-32 h-32 transform -rotate-90">
                <circle cx="64" cy="64" r="56" stroke="#e2e8f0" strokeWidth="12" fill="none" />
                <circle 
                  cx="64" cy="64" r="56" 
                  stroke={progress >= 100 ? '#10b981' : progress >= 75 ? '#0d9488' : progress >= 50 ? '#f59e0b' : '#f43f5e'} 
                  strokeWidth="12" fill="none"
                  strokeDasharray={351}
                  strokeDashoffset={351 - (351 * Math.min(progress, 100)) / 100}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-2xl font-bold ${progressColor}`}>{progress}%</span>
              </div>
            </div>
          </div>
          
          <div className="text-center">
            <p className="text-slate-600">
              {today?.caloriesConsumed || 0} / {today?.caloriesTarget || 2000} calories
            </p>
          </div>
        </div>

        {/* Quick Add Button */}
        <button
          onClick={() => setShowLogModal(true)}
          className="w-full bg-teal-600 text-white py-3 px-4 rounded-lg font-medium mb-6 hover:bg-teal-700 transition-colors"
        >
          + Log Food
        </button>

        {/* Today's Meals */}
        <div className="space-y-4">
          {['breakfast', 'lunch', 'dinner', 'snack'].map((meal) => {
            const logged = today?.logged[meal as keyof typeof today.logged] || []
            const plan = today?.mealPlan.find((d: any) => d.dayOfWeek === new Date().getDay())
            const planItem = plan?.[meal as keyof typeof plan]
            
            return (
              <div key={meal} className="bg-white rounded-lg shadow overflow-hidden">
                <div className="p-4 bg-slate-50 border-b flex justify-between items-center">
                  <h3 className="font-semibold text-slate-800 capitalize">{meal}</h3>
                  <span className="text-xs text-slate-500">
                    {logged.reduce((sum: number, l: any) => sum + (l.calories || 0), 0)} cal
                  </span>
                </div>
                <div className="p-4">
                  {planItem ? (
                    <p className="text-sm text-slate-600 mb-2">Plan: {planItem}</p>
                  ) : (
                    <p className="text-sm text-slate-400 italic mb-2">No meal plan</p>
                  )}
                  {logged.length > 0 ? (
                    <ul className="space-y-2">
                      {logged.map((log: any, i: number) => (
                        <li key={i} className="text-sm text-slate-700 flex justify-between">
                          <span>{log.description}</span>
                          <span className="text-slate-500">{log.calories} cal</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-400">No logs yet</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Log Modal */}
      {showLogModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-sm">
            <h3 className="text-lg font-semibold mb-4">Log Food</h3>
            <form onSubmit={handleLogFood}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Meal Type</label>
                <select
                  value={logForm.mealType}
                  onChange={(e) => setLogForm({ ...logForm, mealType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={logForm.description}
                  onChange={(e) => setLogForm({ ...logForm, description: e.target.value })}
                  placeholder="What did you eat?"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  required
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Calories (optional)</label>
                <input
                  type="number"
                  value={logForm.calories}
                  onChange={(e) => setLogForm({ ...logForm, calories: e.target.value })}
                  placeholder="0"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="flex-1 py-2 px-4 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 px-4 bg-teal-600 text-white rounded-md hover:bg-teal-700"
                >
                  Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200">
        <div className="max-w-md mx-auto flex justify-around py-3">
          <Link to="/client" className="text-teal-600 text-sm font-medium">Today</Link>
          <Link to="/client/food-log" className="text-slate-400 text-sm">Food Log</Link>
          <Link to="/client/messages" className="text-slate-400 text-sm">Messages</Link>
        </div>
      </nav>
    </div>
  )
}
