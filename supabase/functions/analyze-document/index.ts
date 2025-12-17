import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const groqApiKey = Deno.env.get('GROQ_API_KEY');
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { documentId, fullText, projectId } = await req.json();

    if (!groqApiKey) {
      throw new Error('GROQ_API_KEY is not configured');
    }

    console.log(`Analyzing document ${documentId} for project ${projectId}`);

    const systemPrompt = `You are an expert qualitative researcher performing thematic analysis. 
Analyze the provided text and identify key themes using a bottom-up (inductive) approach.

For each theme you identify:
1. Provide a clear, concise name
2. Write a brief definition/description
3. Extract exact quotes (segments) from the text that support this theme
4. For each segment, provide the exact character positions (start_char and end_char) where the quote appears
5. Rate your confidence in each coding (0.0 to 1.0)

Return your analysis as a JSON object with this exact structure:
{
  "themes_found": [
    {
      "name": "Theme Name",
      "definition": "Brief description of what this theme represents",
      "segments": [
        {
          "quote_text": "Exact quote from the text",
          "start_char": 0,
          "end_char": 50,
          "confidence": 0.85
        }
      ]
    }
  ]
}

IMPORTANT: 
- Extract meaningful themes that capture patterns in the data
- Use exact quotes from the text - do not paraphrase
- Character positions must be accurate - verify them carefully
- Only return valid JSON, no additional text`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Analyze this text and identify themes:\n\n${fullText}` }
        ],
        temperature: 0.3,
        max_tokens: 8192,
        response_format: { type: 'json_object' }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Groq API error:', response.status, errorText);
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    const analysisContent = data.choices[0].message.content;
    console.log('Raw AI response:', analysisContent);

    let analysis;
    try {
      analysis = JSON.parse(analysisContent);
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      throw new Error('Failed to parse AI analysis results');
    }

    // Save themes and codes to database
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const themeColors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

    for (let i = 0; i < analysis.themes_found.length; i++) {
      const theme = analysis.themes_found[i];

      // Insert theme
      const { data: themeData, error: themeError } = await supabase
        .from('themes')
        .insert({
          project_id: projectId,
          name: theme.name,
          description: theme.definition,
          color: themeColors[i % themeColors.length]
        })
        .select()
        .single();

      if (themeError) {
        console.error('Error inserting theme:', themeError);
        continue;
      }

      console.log(`Created theme: ${theme.name} with id ${themeData.id}`);

      // Insert codes for this theme
      for (const segment of theme.segments) {
        const { error: codeError } = await supabase
          .from('codes')
          .insert({
            document_id: documentId,
            theme_id: themeData.id,
            quote_text: segment.quote_text,
            start_char: segment.start_char,
            end_char: segment.end_char,
            ai_confidence: segment.confidence
          });

        if (codeError) {
          console.error('Error inserting code:', codeError);
        }
      }
    }

    console.log('Analysis complete and saved to database');

    return new Response(JSON.stringify({
      success: true,
      themes_count: analysis.themes_found.length,
      analysis
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in analyze-document function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({
      error: errorMessage,
      success: false
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
