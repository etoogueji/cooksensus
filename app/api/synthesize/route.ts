import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export async function POST(request: Request) {
  try {
    const { requestId, dishName } = await request.json()
    const supabase = await createClient()

    // 1. Fetch raw submissions
    const { data: submissions, error: subError } = await supabase
      .from('raw_submissions')
      .select('recipe_title, ingredients, instructions')
      .eq('request_id', requestId)

    if (subError) throw subError

    // 2. Mock Consensus Synthesis Engine (Bypasses OpenAI 429 for local dev)
    const mockIngredients = Array.from(
      new Set(
        submissions?.flatMap((s) =>
          Array.isArray(s.ingredients)
            ? s.ingredients
            : typeof s.ingredients === 'string'
            ? s.ingredients.split(',').map((i: string) => i.trim())
            : []
        ) || ['Default Salt', 'Default Oil']
      )
    )

    const mockInstructions = submissions?.map(
      (s, idx) => `Step ${idx + 1} (${s.recipe_title || 'Method'}): ${s.instructions}`
    ) || ['Cook until golden brown.']

    const masterRecipe = {
      title: `${dishName} (CookSensus Master Blend)`,
      ingredients: mockIngredients.length ? mockIngredients : ['Rice', 'Tomatoes', 'Seasoning'],
      instructions: mockInstructions.length ? mockInstructions : ['Combine all ingredients and simmer.'],
      cooking_time: '45 mins',
      servings: '4-6',
    }

    // 3. Insert directly into Supabase recipes table
    const { data: newRecipe, error: recipeError } = await supabase
      .from('recipes')
      .insert({
        request_id: requestId,
        title: masterRecipe.title,
        ingredients: masterRecipe.ingredients,
        instructions: masterRecipe.instructions,
        cooking_time: masterRecipe.cooking_time,
        servings: masterRecipe.servings,
      })
      .select()
      .single()

    if (recipeError) throw recipeError

    // 4. Update request status
    await supabase
      .from('recipe_requests')
      .update({ status: 'completed' })
      .eq('id', requestId)

    return NextResponse.json({ success: true, recipe: newRecipe })
  } catch (err: any) {
    console.error('Synthesis error:', err)
    return NextResponse.json({ error: err.message || 'Failed to synthesize' }, { status: 500 })
  }
}