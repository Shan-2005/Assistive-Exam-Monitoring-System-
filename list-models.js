
const key = "AIzaSyAfUvhT8mytZUtBA_S0o6zW97NhcVCSpE8";
const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;

async function listModels() {
    console.log("Listing available models...");
    try {
        const response = await fetch(url);
        if (!response.ok) {
            console.log(`ERROR: ${response.status} ${response.statusText}`);
            const text = await response.text();
            console.log(text);
        } else {
            const data = await response.json();
            console.log("SUCCESS! Available Models:");
            if (data.models) {
                console.log("FIRST_MODEL:", data.models[0].name);
            } else {
                console.log("No models found in response.");
            }
        }
    } catch (error) {
        console.error("Network Error:", error);
    }
}

listModels();
