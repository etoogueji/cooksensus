import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export async function POST(request: Request) {
  try {
    const { requestId, dishName } = await request.json()
    const supabase = await createClient()

    // 1. Fetch raw submissions with matching columns
    const { data: submissions, error: subError } = await supabase
      .from('raw_submissions')
      .select('recipe_title, ingredients, instructions')
      .eq('request_id', requestId)

    if (subError) throw subError

    // 2. Format submissions into readable text for OpenAI
    const combinedNotes = submissions?.length
      ? submissions
          .map(
            (s, i) =>
              `Submission ${i + 1}:\nTitle: ${s.recipe_title || 'N/A'}\nIngredients: ${
                Array.isArray(s.ingredients) ? s.ingredients.join(', ') : s.ingredients
              }\nInstructions: ${s.instructions}`
          )
          .join('\n\n---\n\n')
      : 'No community submissions provided.'

    // 3. Call OpenAI to synthesize into a master recipe
    const prompt = `You are a professional chef. Synthesize a definitive master recipe for "${dishName}" using these community submissions:

${combinedNotes}

Output a clean JSON object with this exact structure:
{
  "title": "${dishName}",
  "ingredients": ["ingredient 1", "ingredient 2"],
  "instructions": ["step 1", "step 2"],
  "cooking_time": "30 mins",
  "servings": "4"
}`

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
    })

    const recipeContent = JSON.parse(response.choices[0].message.content || '{}')

    // 4. Save to recipes table
    const { data: newRecipe, error: recipeError } = await supabase
      .from('recipes')
      .insert({
        request_id: requestId,
        title: recipeContent.title,
        ingredients: recipeContent.ingredients,
        instructions: recipeContent.instructions,
        cooking_time: recipeContent.cooking_time,
        servings: recipeContent.servings,
      })
      .select()
      .single()

    if (recipeError) throw recipeError

    // 5. Update request status to 'completed'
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