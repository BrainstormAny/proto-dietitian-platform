import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../App'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'dietitian' | 'client'>('dietitian')
  const [error, setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password, role)
      navigate(role === 'dietitian' ? '/dietitian' : '/client')
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-6 text-slate-800">Dietitian Platform</h1>
        
        <div className="flex gap-2 mb-6">
          <button
            type="button"
            onClick={() => setRole('dietitian')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              role === 'dietitian' 
                ? 'bg-teal-600 text-white' 
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Dietitian
          </button>
          <button
            type="button"
            onClick={() => setRole('client')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              role === 'client' 
                ? 'bg-teal-600 text-white' 
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Client
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm mb-4">{error}</div>
          )}
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          
          <button
            type="submit"
            className="w-full bg-teal-600 text-white py-2 px-4 rounded-md hover:bg-teal-700 transition-colors font-medium"
          >
            Sign In
          </button>
        </form>
        
        <p className="mt-4 text-center text-sm text-slate-600">
          Don't have an account?{' '}
          <Link to="/register" className="text-teal-600 hover:underline">Register</Link>
        </p>
        
        <div className="mt-6 p-3 bg-slate-50 rounded-md text-xs text-slate-500">
          <p className="font-medium mb-1">Demo accounts:</p>
          <p>Dietitian: dietitian@example.com / password123</p>
          <p>Client: john@example.com / password123</p>
        </div>
      </div>
    </div>
  )
}
