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

  // Master Recipe Modal State
  const [activeRecipe, setActiveRecipe] = useState<any | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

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

  // Fetch and display a synthesized master recipe safely
  const fetchAndShowMasterRecipe = async (requestId: string) => {
    const { data, error } = await supabase
      .from('recipes')
      .select('*')
      .eq('request_id', requestId)
      .order('created_at', { ascending: false })
      .limit(1)

    if (error) {
      alert('Could not load Master Recipe: ' + error.message)
    } else if (data && data.length > 0) {
      setActiveRecipe(data[0])
      setIsModalOpen(true)
    } else {
      alert('No Master Recipe found for this request yet.')
    }
  }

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

      await loadData()
      // Immediately pull up the fresh consensus recipe
      fetchAndShowMasterRecipe(requestId)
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
      alert('Recipe method submitted successfully!')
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
    <div className="min-h-screen bg-[#FAF8F5] text-[#2B2B2B] p-6 relative">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8 border-b pb-4">
          <div>
            <h1 className="text-2xl font-serif font-bold">CookSensus Contributor Hub</h1>
            <p className="text-sm text-gray-600">Logged in as: {user?.email}</p>
          </div>
          <button 
            onClick={handleLogout}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-semibold transition-colors"
          >
            Log Out
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left Column: Requests Feed */}
          <div>
            <h2 className="text-lg font-bold mb-4">🔥 Recipe Requests</h2>
            {bounties.length === 0 ? (
              <div className="bg-white p-6 rounded-xl border border-gray-200 text-center text-gray-500">
                <p>No active requests found.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {bounties.map((bounty) => (
                  <div 
                    key={bounty.id} 
                    onClick={() => setSelectedBounty(bounty)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all bg-white hover:border-[#D9534F] ${
                      selectedBounty?.id === bounty.id ? 'border-2 border-[#D9534F]' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-lg">{bounty.dish_name}</h3>
                        <p className="text-xs text-gray-500 mt-1">
                          Status: <span className="font-semibold capitalize text-gray-700">{bounty.status || 'open'}</span>
                        </p>
                      </div>

                      {bounty.status === 'completed' ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            fetchAndShowMasterRecipe(bounty.id)
                          }}
                          className="text-xs px-3 py-1.5 bg-emerald-600 text-white rounded-md font-semibold hover:bg-emerald-700 transition-colors shadow-sm"
                        >
                          📖 View Master Recipe
                        </button>
                      ) : (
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
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Submission Form */}
          <div>
            <h2 className="text-lg font-bold mb-4">📝 Submit Your Method</h2>
            {selectedBounty ? (
              <form onSubmit={handleRecipeSubmit} className="bg-white p-6 rounded-xl border border-gray-200 flex flex-col gap-4 shadow-sm">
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
                    placeholder="Rice, Tomato paste, Onions..." 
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
                    placeholder="1. Blend tomatoes... 2. Fry base..." 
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
              <div className="bg-white p-6 rounded-xl border border-dashed border-gray-300 text-center text-gray-500">
                <p>Select a recipe request from the left feed to submit your technique.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Master Recipe Modal */}
      {isModalOpen && activeRecipe && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl relative animate-in fade-in zoom-in-95">
            
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b pb-4 mb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#D9534F] bg-red-50 px-2.5 py-1 rounded-full border border-red-100">
                  CookSensus Master Blend
                </span>
                <h2 className="text-2xl font-serif font-bold text-gray-900 mt-2">{activeRecipe.title}</h2>
                <div className="flex gap-4 text-xs text-gray-500 mt-1">
                  <span>⏱️ Prep/Cook: {activeRecipe.cooking_time || 'N/A'}</span>
                  <span>🍽️ Servings: {activeRecipe.servings || 'N/A'}</span>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 text-xl font-bold p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-6">
              {/* Ingredients */}
              <div>
                <h3 className="font-bold text-sm text-gray-800 uppercase tracking-wide mb-2">Consensus Ingredients</h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-700">
                  {Array.isArray(activeRecipe.ingredients) ? (
                    activeRecipe.ingredients.map((ing: string, i: number) => (
                      <li key={i} className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg border border-gray-100">
                        <span className="text-xs text-[#D9534F]">✔</span> {ing}
                      </li>
                    ))
                  ) : (
                    <p className="text-sm">{activeRecipe.ingredients}</p>
                  )}
                </ul>
              </div>

              {/* Instructions */}
              <div>
                <h3 className="font-bold text-sm text-gray-800 uppercase tracking-wide mb-2">Synthesized Instructions</h3>
                <div className="space-y-2">
                  {Array.isArray(activeRecipe.instructions) ? (
                    activeRecipe.instructions.map((step: string, i: number) => (
                      <div key={i} className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-sm text-gray-700 flex gap-3">
                        <span className="font-bold text-[#D9534F]">{i + 1}.</span>
                        <span>{step}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm bg-gray-50 p-3 rounded-xl">{activeRecipe.instructions}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="mt-6 border-t pt-4 flex justify-end">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 bg-gray-900 text-white rounded-lg text-sm font-semibold hover:bg-gray-800 transition-colors"
              >
                Close View
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  )
}