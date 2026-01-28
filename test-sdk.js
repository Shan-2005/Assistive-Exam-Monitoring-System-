
import { GoogleGenerativeAI } from "@google/generative-ai";

const key = "AIzaSyAfUvhT8mytZUtBA_S0o6zW97NhcVCSpE8";

async function test() {
    console.log("Initializing Web SDK (Node mode)...");
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    try {
        console.log("Generating content...");
        const result = await model.generateContent("Explain how gravity works in 1 sentence.");
        const response = await result.response;
        const text = response.text();
        console.log("SUCCESS:", text);
    } catch (e) {
        console.error("FAILURE:");
        console.error(e);
    }
}

test();
