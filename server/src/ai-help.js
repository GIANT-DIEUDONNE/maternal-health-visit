import { z } from "zod";
import { requireAuth } from "./auth.js";

const messageSchema = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().trim().min(1).max(2000)
}).strict();

const chatInput = z.object({
  messages: z.array(messageSchema).min(1).max(10)
}).strict().superRefine((value, context) => {
  if (value.messages[value.messages.length - 1]?.role !== "user") {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "The latest message must be from the user." });
  }
  if (value.messages.reduce((total, message) => total + Buffer.byteLength(message.text, "utf8"), 0) > 14000) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Chat history is too large. Start a new question." });
  }
});

const systemInstruction = [
  "You are the helpful assistant for the Maternal Health Visit Reminder application.",
  "Explain how to use the app to mothers, nurses, and administrators, including care plans, visit availability requests, account settings, and common workflows.",
  "You may provide general, cautious maternal-health information, but never diagnose, prescribe, or replace a qualified healthcare professional.",
  "For urgent symptoms or emergencies, tell the user to contact local emergency services or a healthcare provider immediately.",
  "Do not claim to access the user's account, appointment, or medical record. Do not ask for passwords, verification codes, or identifying medical details.",
  "Respond in the same language as the user's latest message when possible."
].join(" ");

export function createAiHelpRouter(express, options = {}) {
  const router = express.Router();
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  const model = options.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  const fetchImpl = options.fetchImpl ?? fetch;

  router.post("/chat", requireAuth, async (req, res) => {
    const input = chatInput.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Send up to 10 valid chat messages, ending with your question." });
    if (!apiKey) return res.status(503).json({ error: "AI help is not configured yet. Please contact your administrator." });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: input.data.messages.map(({ role, text }) => ({ role, parts: [{ text }] })),
            generationConfig: { maxOutputTokens: 700 }
          }),
          signal: controller.signal
        }
      );
      if (!response.ok) {
        const details = await response.json().catch(() => ({}));
        console.error("Gemini API request failed:", {
          status: response.status,
          code: details.error?.status || details.error?.code || "unknown"
        });
        return res.status(502).json({ error: "AI help is temporarily unavailable. Please try again later." });
      }
      const result = await response.json();
      const answer = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
      if (!answer) return res.status(502).json({ error: "AI help did not return a response. Please try again." });
      return res.json({ answer });
    } catch (error) {
      if (error?.name === "AbortError") {
        return res.status(504).json({ error: "AI help took too long to respond. Please try again." });
      }
      console.error("AI help request failed:", error);
      return res.status(502).json({ error: "AI help is temporarily unavailable. Please try again later." });
    } finally {
      clearTimeout(timeout);
    }
  });

  return router;
}
