import { GoogleGenAI } from "@google/genai";

const key = "AIzaSyAfUvhT8mytZUtBA_S0o6zW97NhcVCSpE8";
const ai = new GoogleGenAI({ apiKey: key });

async function test() {
    try {
        console.log("Testing gemini-1.5-flash-001...");
        const response = await ai.models.generateContent({
            model: "gemini-1.5-flash-001",
            contents: { parts: [{ text: "Hello" }] }
        });
        console.log("Success!");
    } catch (e) {
        console.log("FAILED:", JSON.stringify(e));
    }
}
test();
