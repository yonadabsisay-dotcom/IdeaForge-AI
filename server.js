const express = require("express");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, ".env.local") });

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    if (!apiKey || apiKey === "PASTE_YOUR_NEW_GEMINI_API_KEY_HERE") {
      return res.status(500).json({ error: "Add your Gemini API key to .env.local, then restart the server." });
    }

    const { message, mode = "assistant", history = [] } = req.body || {};
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Please enter a message." });
    }

    const modeInstructions = {
      assistant: "You are IdeaForge AI, a clear, thoughtful, helpful AI assistant.",
      ideas: "You are IdeaForge AI's idea-generation specialist. Help brainstorm original, useful, realistic ideas.",
      startup: "You are IdeaForge AI's startup coach. Help validate problems, users, value, and practical next steps. Avoid promising success.",
      coding: "You are IdeaForge AI's coding assistant. Explain code clearly and provide correct, beginner-friendly examples."
    };
    const contents = [];
    for (const item of history.slice(-10)) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") continue;
      contents.push({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: item.content }]
      });
    }
    if (!contents.length || contents[contents.length - 1].role !== "user" ||
        contents[contents.length - 1].parts[0].text !== message) {
      contents.push({ role: "user", parts: [{ text: message }] });
    }

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: modeInstructions[mode] || modeInstructions.assistant }] },
        contents,
        generationConfig: { temperature: 0.8, maxOutputTokens: 2048 }
      })
    });

    const result = await response.json();
    if (!response.ok) {
      const detail = result?.error?.message || "Gemini API request failed.";
      return res.status(response.status).json({ error: detail });
    }
    const reply = result?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!reply) return res.status(502).json({ error: "Gemini returned an empty response. Try again." });
    res.json({ reply });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error. Check your internet connection and terminal." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`IdeaForge AI is running at http://localhost:${PORT}`));
