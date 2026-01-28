
import Groq from "groq-sdk";

let groq: Groq | null = null;

const getGroq = () => {
    if (!groq && import.meta.env.VITE_GROQ_API_KEY) {
        try {
            groq = new Groq({
                apiKey: import.meta.env.VITE_GROQ_API_KEY,
                dangerouslyAllowBrowser: true // Required for client-side usage
            });
        } catch (e) {
            console.error("Failed to initialize Groq", e);
        }
    }
    return groq;
};

export const analyzeViolation = async (imageBuffer: string, pose: any) => {
    // Local Heuristic Fallback for Offline Mode
    const isOnline = navigator.onLine;
    if (!isOnline) {
        return runHeuristicAnalysis(pose, "Offline Mode");
    }

    const client = getGroq();

    if (!client) {
        console.warn("Groq API Key missing or client init failed. Falling back to heuristics.");
        return runHeuristicAnalysis(pose, "Standard monitoring active");
    }

    try {
        const prompt = `System alert for suspected exam misconduct.
            Subject Pose Data: Horizontal Turn (Yaw): ${pose.yaw}°, Vertical Turn (Pitch): ${pose.pitch}°.
            Flag duration exceeded 3 seconds.
            
            Task: Assess the probability of misconduct based ONLY on these numbers.
            - Yaw > 30 or < -30 is suspicious.
            - Pitch > 30 or < -30 is suspicious.
            
            Return a JSON object with:
            - "suspicionLevel": "High", "Medium", or "Low"
            - "reasoning": A short sentence explaining the assessment.
            `;

        const completion = await client.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "llama-3.1-8b-instant",
            response_format: { type: "json_object" }
        });

        const text = completion.choices[0].message.content;
        if (!text) throw new Error("Empty response from Groq");
        return JSON.parse(text);

    } catch (error) {
        console.error("Groq Cognition Failure:", error);
        return runHeuristicAnalysis(pose, "Standard monitoring active (AI Offline)");
    }
};

function runHeuristicAnalysis(pose: any, reasonPrefix: string) {
    const isSevere = Math.abs(pose.yaw) > 35 || Math.abs(pose.pitch) > 40;

    let reasoning = `${reasonPrefix}. Fallback assessment based on raw telemetry: `;
    if (isSevere) {
        reasoning += "Significant posture anomaly detected.";
    } else {
        reasoning += "Minor posture deviation detected.";
    }

    return {
        suspicionLevel: isSevere ? 'High' : 'Medium',
        reasoning: reasoning
    };
}
