
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

let genAI: GoogleGenerativeAI | null = null;

const getGenAI = () => {
  if (!genAI && process.env.GEMINI_API_KEY) {
    try {
      genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    } catch (e) {
      console.error("Failed to initialize GoogleGenerativeAI", e);
    }
  }
  return genAI;
};

export const analyzeViolation = async (imageBuffer: string, pose: any) => {
  // Local Heuristic Fallback for Offline Mode
  const isOnline = navigator.onLine;
  if (!isOnline) {
    return runHeuristicAnalysis(pose, "Offline Mode");
  }

  const aiClient = getGenAI();

  if (!aiClient) {
    console.warn("Gemini API Key missing or client init failed. Falling back to heuristics.");
    return runHeuristicAnalysis(pose, "Standard monitoring active");
  }

  try {
    const model = aiClient.getGenerativeModel({
      model: "gemini-1.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            suspicionLevel: {
              type: SchemaType.STRING,
              description: 'Strictly use: High, Medium, or Low',
            },
            reasoning: {
              type: SchemaType.STRING,
              description: 'Detailed but concise observation of the event.',
            },
          },
          required: ["suspicionLevel", "reasoning"],
        }
      }
    });

    const prompt = `System alert for suspected exam misconduct.
            Subject Pose Data: Horizontal Turn (Yaw): ${pose.yaw}°, Vertical Turn (Pitch): ${pose.pitch}°.
            Flag duration exceeded 3 seconds.
            Task: Assess the visual evidence for:
            1. Use of external devices (phones/notes).
            2. Collaboration with others.
            3. Repeated distracted behavior.
            Output your assessment clearly.`;

    const base64Data = imageBuffer.split(',')[1];

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Data,
          mimeType: "image/jpeg"
        }
      }
    ]);

    const response = await result.response;
    const text = response.text();
    return JSON.parse(text);

  } catch (error) {
    console.error("Gemini Cognition Failure:", error);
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
