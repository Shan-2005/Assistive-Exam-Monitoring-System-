
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeViolation = async (imageBuffer: string, pose: any) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: imageBuffer.split(',')[1],
            },
          },
          {
            text: `This student has been flagged by an automated exam proctoring system for looking away. 
            Automated pose data detected: Yaw: ${pose.yaw}°, Pitch: ${pose.pitch}°.
            Analyze the image and provide a suspicion report. 
            Does the student appear to be looking at a phone, another student's paper, or just stretching?`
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
              description: 'One of: High, Medium, Low',
            },
            reasoning: {
              type: Type.STRING,
              description: 'Short explanation of the assessment.',
            },
          },
          required: ["suspicionLevel", "reasoning"],
        },
      },
    });

    return JSON.parse(response.text.trim());
  } catch (error) {
    console.error("Gemini analysis failed:", error);
    return { suspicionLevel: 'Low', reasoning: 'Analysis error occurred.' };
  }
};
