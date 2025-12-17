const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const MAX_CHUNK_SIZE = 15000;
const TARGET_CHUNKS = 12;

export interface AnalyzedTheme {
    name: string;
    description: string;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const chunkText = (text: string): string[] => {
    const chunks: string[] = [];

    // Calculate optimal chunk size to target ~12 requests, but cap at 15k chars
    const calculatedSize = Math.ceil(text.length / TARGET_CHUNKS);
    const chunkSize = Math.min(calculatedSize, MAX_CHUNK_SIZE);

    console.log(`Text length: ${text.length}, Target chunks: ${TARGET_CHUNKS}, Calculated size: ${chunkSize}`);

    let currentChunk = "";
    const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];

    for (const sentence of sentences) {
        if ((currentChunk + sentence).length > chunkSize && currentChunk.length > 0) {
            chunks.push(currentChunk.trim());
            currentChunk = "";
        }
        currentChunk += sentence;
    }
    if (currentChunk.trim()) {
        chunks.push(currentChunk.trim());
    }
    return chunks;
};

const callGroq = async (messages: any[], jsonMode: boolean = true) => {
    const maxRetries = 3;
    let baseDelay = 2000;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            const response = await fetch(GROQ_API_URL, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    messages,
                    model: "openai/gpt-oss-120b",
                    response_format: jsonMode ? { type: "json_object" } : undefined
                })
            });

            if (response.status === 429) {
                const retryAfter = response.headers.get("Retry-After");
                const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : baseDelay * Math.pow(2, attempt);
                console.warn(`Groq Rate Limit (429). Retrying in ${waitTime}ms... (Attempt ${attempt + 1}/${maxRetries})`);
                await wait(waitTime);
                continue;
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error("Groq API Error:", errorData);
                throw new Error(`Groq API failed: ${response.status}`);
            }

            const data = await response.json();
            return data.choices?.[0]?.message?.content;
        } catch (error) {
            if (attempt === maxRetries) throw error;
            console.warn(`Groq API Attempt ${attempt + 1} failed. Retrying...`, error);
            await wait(baseDelay * Math.pow(2, attempt));
        }
    }
};

const parseThemeResponse = (content: string): AnalyzedTheme[] => {
    if (!content) return [];
    try {
        let cleanContent = content;
        if (content.includes("```json")) {
            cleanContent = content.split("```json")[1].split("```")[0].trim();
        } else if (content.includes("```")) {
            cleanContent = content.split("```")[1].split("```")[0].trim();
        }

        const parsed = JSON.parse(cleanContent);
        if (Array.isArray(parsed)) return parsed;
        if (parsed.themes && Array.isArray(parsed.themes)) return parsed.themes;
        return [];
    } catch (e) {
        console.error("Failed to parse AI response:", content);
        return [];
    }
};

export const analyzeThemes = async (interviewText: string): Promise<AnalyzedTheme[]> => {
    try {
        const chunks = chunkText(interviewText);
        console.log(`Processing ${chunks.length} chunks...`);

        const allThemes: AnalyzedTheme[] = [];

        // 1. Analyze chunks sequentially to avoid rate limits
        for (const [index, chunk] of chunks.entries()) {
            console.log(`Analyzing chunk ${index + 1}/${chunks.length}...`);
            const content = await callGroq([
                {
                    role: "system",
                    content: `Analyze this text segment and identify key qualitative themes. Return JSON array: [{"name": "Theme", "description": "Desc"}]`
                },
                { role: "user", content: chunk }
            ]);

            const chunkThemes = parseThemeResponse(content);
            allThemes.push(...chunkThemes);

            await wait(2000); // 2s delay between chunks
        }

        if (allThemes.length === 0) return [];

        // 2. Merge and deduplicate
        console.log(`Merging ${allThemes.length} partial themes...`);
        const mergePrompt = `Refine and deduplicate this list of themes into a final, consolidated list of distinct themes. 
        Merge similar concepts. Return JSON: [{"name": "Theme", "description": "Desc"}]
        
        Input Themes: ${JSON.stringify(allThemes)}`;

        const finalContent = await callGroq([
            {
                role: "system",
                content: "You are a qualitative researcher expert at synthesizing themes."
            },
            { role: "user", content: mergePrompt }
        ]);

        return parseThemeResponse(finalContent);

    } catch (error) {
        console.error("Error analyzing themes:", error);
        throw error;
    }
};
