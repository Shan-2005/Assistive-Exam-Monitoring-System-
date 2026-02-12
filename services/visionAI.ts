import Groq from "groq-sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Detection result interface
export interface VisionAnalysisResult {
    isSuspicious: boolean;
    suspicionLevel: 'Low' | 'Medium' | 'High';
    behaviors: string[];
    reasoning: string;
    confidence: number;
}

// Service status
let groqClient: Groq | null = null;
let geminiClient: GoogleGenerativeAI | null = null;

// Initialize clients
const initGroq = () => {
    if (!groqClient && import.meta.env.VITE_GROQ_API_KEY) {
        try {
            groqClient = new Groq({
                apiKey: import.meta.env.VITE_GROQ_API_KEY,
                dangerouslyAllowBrowser: true
            });
            console.log("✅ Groq Vision initialized");
        } catch (e) {
            console.warn("⚠️ Groq initialization failed:", e);
        }
    }
    return groqClient;
};

const initGemini = () => {
    if (!geminiClient && import.meta.env.VITE_GEMINI_API_KEY) {
        try {
            geminiClient = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);
            console.log("✅ Gemini Vision initialized");
        } catch (e) {
            console.warn("⚠️ Gemini initialization failed:", e);
        }
    }
    return geminiClient;
};

// Convert data URL to base64
const dataURLToBase64 = (dataURL: string): string => {
    return dataURL.split(',')[1];
};

/**
 * Analyze exam behavior using Groq Vision (llama-3.2-90b-vision-preview)
 * Ultra-fast cloud GPU inference
 */
const analyzeWithGroq = async (imageDataURL: string, studentId: string): Promise<VisionAnalysisResult | null> => {
    const client = initGroq();
    if (!client) return null;

    try {
        const base64Image = dataURLToBase64(imageDataURL);

        const prompt = `You are an AI exam monitoring system analyzing student behavior during an examination.

TASK: Analyze this student's behavior and detect any suspicious activities that may indicate cheating or rule violations.

DETECTION CRITERIA:
1. **Looking Away**: Student's head is turned significantly away from the screen/exam paper
2. **Phone/Device**: Student is holding or looking at a phone, tablet, or unauthorized device
3. **Multiple People**: More than one person is visible in the frame
4. **Eyes Closed**: Student's eyes are closed for an extended period
5. **Talking/Mouth Movement**: Student appears to be talking or communicating
6. **Suspicious Hand Movements**: Unusual gestures, reaching for items, writing on unauthorized materials

RESPONSE FORMAT (JSON):
{
  "isSuspicious": true/false,
  "suspicionLevel": "Low" | "Medium" | "High",
  "behaviors": ["list of detected behaviors"],
  "reasoning": "brief explanation of what you observed",
  "confidence": 0.0-1.0
}

Be strict but fair. Normal exam behaviors (looking down at paper, thinking, minor head movements) should NOT be flagged.
ONLY flag genuine violations.`;

        const completion = await client.chat.completions.create({
            model: "llama-3.2-90b-vision-preview",
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: prompt },
                        {
                            type: "image_url",
                            image_url: {
                                url: `data:image/jpeg;base64,${base64Image}`
                            }
                        }
                    ]
                }
            ],
            temperature: 0.3,
            max_tokens: 500,
            response_format: { type: "json_object" }
        });

        const result = completion.choices[0]?.message?.content;
        if (!result) throw new Error("Empty response from Groq");

        const parsed = JSON.parse(result);
        console.log(`🔍 Groq Vision Analysis [Student ${studentId}]:`, parsed);
        return parsed;

    } catch (error: any) {
        console.error("❌ Groq Vision error:", error.message || error);
        return null;
    }
};

/**
 * Analyze exam behavior using Google Gemini 2.0 Flash
 * Fallback with excellent multimodal understanding
 */
const analyzeWithGemini = async (imageDataURL: string, studentId: string): Promise<VisionAnalysisResult | null> => {
    const client = initGemini();
    if (!client) return null;

    try {
        const model = client.getGenerativeModel({
            model: "gemini-2.0-flash-exp",
            generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 500,
                responseMimeType: "application/json"
            }
        });

        const base64Image = dataURLToBase64(imageDataURL);

        const prompt = `You are an exam monitoring AI. Analyze this student's behavior for cheating/violations.

Detect:
- Looking away from screen/paper (head turned >40°)
- Phone/unauthorized device usage
- Multiple people in frame
- Eyes closed for extended period
- Talking/mouth movement
- Suspicious hand movements

Respond in JSON:
{
  "isSuspicious": boolean,
  "suspicionLevel": "Low" | "Medium" | "High",
  "behaviors": ["detected behaviors"],
  "reasoning": "what you observed",
  "confidence": 0.0-1.0
}

Be strict but fair. Normal exam behaviors should NOT be flagged.`;

        const result = await model.generateContent([
            { text: prompt },
            {
                inlineData: {
                    mimeType: "image/jpeg",
                    data: base64Image
                }
            }
        ]);

        const text = result.response.text();
        const parsed = JSON.parse(text);
        console.log(`🔍 Gemini Vision Analysis [Student ${studentId}]:`, parsed);
        return parsed;

    } catch (error: any) {
        console.error("❌ Gemini Vision error:", error.message || error);
        return null;
    }
};

/**
 * Heuristic fallback when all cloud APIs fail
 * Uses basic pose data (if available)
 */
const heuristicFallback = (pose?: { yaw: number; pitch: number }): VisionAnalysisResult => {
    if (!pose) {
        return {
            isSuspicious: false,
            suspicionLevel: 'Low',
            behaviors: [],
            reasoning: "AI offline - visual monitoring only",
            confidence: 0.5
        };
    }

    const isSevere = Math.abs(pose.yaw) > 40 || Math.abs(pose.pitch) > 45;
    const behaviors = [];

    if (Math.abs(pose.yaw) > 40) behaviors.push("Extreme head rotation (horizontal)");
    if (Math.abs(pose.pitch) > 45) behaviors.push("Extreme head rotation (vertical)");

    return {
        isSuspicious: isSevere,
        suspicionLevel: isSevere ? 'High' : 'Medium',
        behaviors,
        reasoning: `AI offline - Heuristic analysis: ${isSevere ? 'severe' : 'minor'} head position anomaly`,
        confidence: isSevere ? 0.7 : 0.4
    };
};

/**
 * Main analysis function with cascading fallback
 * 1. Try Groq Vision (fastest)
 * 2. Try Gemini 2.0 Flash (free, accurate)
 * 3. Heuristic fallback (offline mode)
 */
export const analyzeStudentBehavior = async (
    imageDataURL: string,
    studentId: string,
    pose?: { yaw: number; pitch: number }
): Promise<VisionAnalysisResult> => {
    // Check online status
    if (!navigator.onLine) {
        console.log("📴 Offline mode - using heuristic analysis");
        return heuristicFallback(pose);
    }

    // Try Groq Vision first (primary, fastest)
    const groqResult = await analyzeWithGroq(imageDataURL, studentId);
    if (groqResult) return groqResult;

    // Fallback to Gemini
    console.log("🔄 Groq unavailable, trying Gemini...");
    const geminiResult = await analyzeWithGemini(imageDataURL, studentId);
    if (geminiResult) return geminiResult;

    // Final fallback to heuristics
    console.log("⚠️ All cloud AI failed, using heuristic fallback");
    return heuristicFallback(pose);
};

/**
 * Batch analysis for multiple students (optimized for 30 students)
 * Processes in parallel with rate limiting
 */
export const analyzeBatch = async (
    students: Array<{ id: string; imageDataURL: string; pose?: { yaw: number; pitch: number } }>,
    maxConcurrent: number = 5
): Promise<Map<string, VisionAnalysisResult>> => {
    const results = new Map<string, VisionAnalysisResult>();

    // Process in batches to avoid rate limits
    for (let i = 0; i < students.length; i += maxConcurrent) {
        const batch = students.slice(i, i + maxConcurrent);
        const batchPromises = batch.map(student =>
            analyzeStudentBehavior(student.imageDataURL, student.id, student.pose)
                .then(result => ({ id: student.id, result }))
        );

        const batchResults = await Promise.all(batchPromises);
        batchResults.forEach(({ id, result }) => results.set(id, result));

        // Small delay between batches to respect rate limits
        if (i + maxConcurrent < students.length) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }

    return results;
};
