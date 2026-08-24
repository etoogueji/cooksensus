'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null)
  const [bounties, setBounties] = useState<any[]>([])
  const [selectedBounty, setSelectedBounty] = useState<any>(null)
  const [recipeTitle, setRecipeTitle] = useState('')
  const [ingredients, setIngredients] = useState('')
  const [instructions, setInstructions] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      router.push('/login')
      return
    }
    setUser(user)

    const { data: bountyData, error: bountyError } = await supabase
      .from('recipe_requests')
      .select('*')

    if (bountyError) {
      console.error('Error fetching bounties:', bountyError)
    } else {
      setBounties(bountyData || [])
    }
  }

  // Single, consolidated AI synthesis handler
  const handleSynthesize = async (requestId: string, dishName: string) => {
    setLoadingId(requestId)
    try {
      const res = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, dishName }),
      })

      const result = await res.json()
      if (!res.ok) throw new Error(result.error)

      alert('AI Consensus generated successfully! Master Recipe created.')
      loadData()
    } catch (error: any) {
      alert(`Error: ${error.message}`)
    } finally {
      setLoadingId(null)
    }
  }

  const handleRecipeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBounty) return
    setLoading(true)

    const ingredientsArray = ingredients.split(',').map((item) => item.trim())

    const { error } = await supabase.from('raw_submissions').insert([
      {
        request_id: selectedBounty.id,
        user_id: user.id,
        recipe_title: recipeTitle,
        ingredients: ingredientsArray,
        instructions: instructions,
      },
    ])

    if (error) {
      alert('Error submitting recipe: ' + error.message)
    } else {
      alert('Recipe method submitted successfully to the consensus engine!')
      setRecipeTitle('')
      setIngredients('')
      setInstructions('')
      setSelectedBounty(null)
    }
    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2B2B2B] p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8 border-b pb-4">
          <div>
            <h1 className="text-2xl font-serif font-bold">CookSensus Contributor Hub</h1>
            <p className="text-sm text-gray-600">Logged in as: {user?.email}</p>
          </div>
          <button 
            onClick={handleLogout}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-semibold"
          >
            Log Out
          </button>
        </div>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Left Column: Trending Bounties Feed */}
          <div>
            <h2 className="text-lg font-bold mb-4">🔥 Trending Recipe Requests</h2>
            {bounties.length === 0 ? (
              <div className="bg-white p-6 rounded-xl border border-gray-200 text-center text-gray-500">
                <p>No active requests found.</p>
                <p className="text-xs mt-1">Insert a row into your Supabase `recipe_requests` table to see it appear here!</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {bounties.map((bounty) => (
                  <div 
                    key={bounty.id} 
                    onClick={() => setSelectedBounty(bounty)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all bg-white hover:border-[#D9534F] ${selectedBounty?.id === bounty.id ? 'border-2 border-[#D9534F]' : 'border-gray-200'}`}
                  >
                    <div className="flex justify-between items-start">
                      <h3 className="font-bold text-lg">{bounty.dish_name}</h3>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSynthesize(bounty.id, bounty.dish_name)
                        }}
                        disabled={loadingId === bounty.id}
                        className="text-xs px-3 py-1.5 bg-[#D9534F] text-white rounded-md font-semibold hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50"
                      >
                        {loadingId === bounty.id ? 'Synthesizing...' : '🤖 Synthesize AI'}
                      </button>
                    </div>
                    
                    <p className="text-xs text-gray-500 mt-2">Region: {bounty.region || 'Global'} • Searches: {bounty.search_count}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Recipe Submission Form */}
          <div>
            <h2 className="text-lg font-bold mb-4">📝 Submit Your Method</h2>
            {selectedBounty ? (
              <form onSubmit={handleRecipeSubmit} className="bg-white p-6 rounded-xl border border-gray-200 flex flex-col gap-4">
                <p className="text-sm font-semibold text-[#D9534F]">Answering request for: {selectedBounty.dish_name}</p>
                
                <div>
                  <label className="text-xs font-semibold text-gray-600">Recipe Title / Style Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g., Smoky Party Jollof Style" 
                    value={recipeTitle}
                    onChange={(e) => setRecipeTitle(e.target.value)}
                    required
                    className="w-full p-2.5 border rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9534F]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600">Ingredients (comma-separated)</label>
                  <input 
                    type="text" 
                    placeholder="Rice, Tomato paste, Onions, Scotch bonnet..." 
                    value={ingredients}
                    onChange={(e) => setIngredients(e.target.value)}
                    required
                    className="w-full p-2.5 border rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9534F]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600">Step-by-Step Instructions</label>
                  <textarea 
                    rows={4}
                    placeholder="1. Blend tomatoes and peppers... 2. Fry base in oil..." 
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    required
                    className="w-full p-2.5 border rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9534F]"
                  />
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full p-3 bg-[#D9534F] text-white font-semibold rounded-lg hover:bg-red-700 transition-colors mt-2 disabled:opacity-50"
                >
                  {loading ? 'Submitting...' : 'Publish Recipe Method'}
                </button>
              </form>
            ) : (
              <div className="bg-gray-50 p-6 rounded-xl border border-dashed border-gray-300 text-center text-gray-500">
                <p>Select a recipe request from the left feed to submit your cooking technique.</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}