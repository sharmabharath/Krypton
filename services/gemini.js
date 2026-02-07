const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Use Gemini 1.5 Flash for speed/vision as requested
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const gemini = {
    analyzeFood: async (imageBuffer) => {
        try {
            const prompt = "Analyze this food. Return ONLY a JSON string: { 'name': 'food name', 'calories': int, 'protein': int }.";
            const imagePart = {
                inlineData: {
                    data: imageBuffer.toString("base64"),
                    mimeType: "image/jpeg",
                },
            };

            const result = await model.generateContent([prompt, imagePart]);
            const response = await result.response;
            const text = response.text();

            // Clean up code blocks if Gemini returns markdown
            const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
            return JSON.parse(jsonStr);
        } catch (error) {
            console.error("Gemini Vision Error:", error);
            return null;
        }
    },

    askCoach: async (query, context) => {
        try {
            const contextStr = JSON.stringify(context);
            const prompt = `
            You are a high-performance lifestyle coach named Jarvis. 
            Context: ${contextStr}
            User Query: ${query}
            
            Reply in a short, punchy, "Jarvis-style" tone. Be direct and data-driven.
            `;

            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error("Gemini Chat Error:", error);
            return "Systems temporarily unavailable.";
        }
    }
};

module.exports = gemini;
