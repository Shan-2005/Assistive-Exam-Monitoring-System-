
import { GoogleGenAI, Type } from "@google/genai";

// Initialize client lazily to prevent app crash if key is missing
let ai: GoogleGenAI | null = null;

const getGenAI = () => {
  if (!ai && process.env.API_KEY) {
    try {
      ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    } catch (e) {
      console.error("Failed to initialize GoogleGenAI", e);
    }
  }
  return ai;
};

export const analyzeViolation = async (imageBuffer: string, pose: any) => {
  // Local Heuristic Fallback for Offline Mode
  if (!navigator.onLine) {
    const isSevereYaw = Math.abs(pose.yaw) > 40;
    const isSeverePitch = Math.abs(pose.pitch) > 50;

    let level: 'High' | 'Medium' | 'Low' = 'Low';
    let reasoning = "Heuristic monitoring: Subject maintains normal focus.";

    if (isSevereYaw || isSeverePitch) {
      level = 'High';
      reasoning = `Isolated Heuristic: Critical deviation (${pose.yaw}°, ${pose.pitch}°). Subject visual field is outside permitted workspace. Highly suspicious.`;
    } else if (Math.abs(pose.yaw) > 25 || Math.abs(pose.pitch) > 35) {
      level = 'Medium';
      reasoning = "Isolated Heuristic: Moderate focus deviation. Subject is frequently scanning environment beyond task area.";
    }

    // Artificial delay to simulate processing
    await new Promise(r => setTimeout(r, 1500));
    return { suspicionLevel: level, reasoning };
  }

  const genAI = getGenAI();

  if (!genAI) {
    console.warn("Gemini API Key missing or client init failed. Falling back to heuristics.");
    // Fallback to heuristic logic if AI is unavailable
    const isSevere = Math.abs(pose.yaw) > 35 || Math.abs(pose.pitch) > 40;
    return {
      suspicionLevel: isSevere ? 'High' : 'Medium',
      reasoning: 'AI subsystem offline (Missing API Key). Heuristic analysis detects posture anomaly.'
    };
  }

  try {
    const response = await genAI.models.generateContent({
      model: "gemini-1.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: imageBuffer.split(',')[1],
            },
          },
          {
            text: `System alert for suspected exam misconduct.
            Subject Pose Data: Horizontal Turn (Yaw): ${pose.yaw}°, Vertical Turn (Pitch): ${pose.pitch}°.
            Flag duration exceeded 3 seconds.
            Task: Assess the visual evidence for:
            1. Use of external devices (phones/notes).
            2. Collaboration with others.
            3. Repeated distracted behavior.
            Output your assessment clearly.`
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suspicionLevel: {
              type: Type.STRING,
              description: 'Strictly use: High, Medium, or Low',
            },
            reasoning: {
              type: Type.STRING,
              description: 'Detailed but concise observation of the event.',
            },
          },
          required: ["suspicionLevel", "reasoning"],
        },
      },
    });

    const text = response.text.trim();
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Cognition Failure:", error);
    // Silent fallback to heuristic if AI fails mid-request
    const isSevere = Math.abs(pose.yaw) > 35 || Math.abs(pose.pitch) > 40;
    return {
      suspicionLevel: isSevere ? 'High' : 'Medium',
      reasoning: 'Cognitive uplink unstable. Fallback assessment based on raw telemetry: Significant posture anomaly detected.'
    };
  }
};
