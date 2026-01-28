
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: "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" });

async function main() {
    console.log("Testing Groq API (Text Only)...");
    try {
        const chatCompletion = await groq.chat.completions.create({
            "messages": [
                {
                    "role": "user",
                    "content": "Is looking up (Pitch -50) a sign of cheating? Answer Yes or No."
                }
            ],
            "model": "llama-3.1-8b-instant",
            "temperature": 1,
            "max_completion_tokens": 1024,
            "top_p": 1,
            "stream": false,
            "stop": null
        });

        console.log("SUCCESS!");
        console.log(chatCompletion.choices[0].message.content);
    } catch (error) {
        console.error("Groq Error:", error);
    }
}

main();
