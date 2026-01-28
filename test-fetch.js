
const key = "AIzaSyAfUvhT8mytZUtBA_S0o6zW97NhcVCSpE8";
const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`;

async function test() {
    console.log("Testing Direct API Call...");
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: "Hello" }] }]
            })
        });

        if (!response.ok) {
            console.log(`ERROR: ${response.status} ${response.statusText}`);
            const text = await response.text();
            console.log(text);
        } else {
            const data = await response.json();
            console.log("SUCCESS!");
            console.log(JSON.stringify(data, null, 2));
        }
    } catch (error) {
        console.error("Network Error:", error);
    }
}

test();
