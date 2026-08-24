'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('searcher') // Default role
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleAuth = async (action: 'signup' | 'login') => {
    setLoading(true)
    
    if (action === 'signup') {
      // 1. Create the user in Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      })
      
      if (error) {
        alert(error.message)
      } else if (data.user) {
        // 2. Insert their chosen role into your custom 'profiles' table
        await supabase.from('profiles').insert([
          { id: data.user.id, primary_role: role }
        ])
        alert('Account created! Please check your email to verify.')
      }
    } else {
      // Login logic
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) alert(error.message)
      else router.push('/dashboard') // Redirect after login
    }
    
    setLoading(false)
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#FAF8F5] p-4 text-[#2B2B2B]">
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-md border border-gray-100">
        <h1 className="text-3xl font-serif font-bold text-center mb-6">CookSensus</h1>
        
        <div className="flex flex-col gap-4">
          <input 
            type="email" 
            placeholder="Email address" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D9534F]"
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D9534F]"
          />

          <div className="flex flex-col gap-2 mt-2">
            <label className="text-sm font-semibold">I want to:</label>
            <select 
              value={role} 
              onChange={(e) => setRole(e.target.value)}
              className="w-full p-3 border rounded-lg bg-gray-50"
            >
              <option value="searcher">Find Verified Recipes (Searcher)</option>
              <option value="contributor">Share & Synthesize (Contributor)</option>
            </select>
          </div>

          <div className="flex gap-4 mt-6">
            <button 
              onClick={() => handleAuth('login')} 
              disabled={loading}
              className="w-1/2 p-3 text-[#D9534F] bg-red-50 font-semibold rounded-lg hover:bg-red-100 transition-colors"
            >
              Log In
            </button>
            <button 
              onClick={() => handleAuth('signup')} 
              disabled={loading}
              className="w-1/2 p-3 text-white bg-[#D9534F] font-semibold rounded-lg hover:bg-red-700 transition-colors"
            >
              {loading ? 'Processing...' : 'Sign Up'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}