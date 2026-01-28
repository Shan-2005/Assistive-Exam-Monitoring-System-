
import Groq from "groq-sdk";
import fs from "fs";

const groq = new Groq({ apiKey: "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" });

async function main() {
    try {
        const models = await groq.models.list();
        const ids = models.data.map(m => m.id).join("\n");
        fs.writeFileSync("groq_models.txt", ids);
        console.log("Written to groq_models.txt");
    } catch (error) {
        console.error("Groq Error:", error);
    }
}

main();
