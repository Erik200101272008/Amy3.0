import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini lazily
let aiInstance: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("A GEMINI_API_KEY környezeti változó hiányzik. Kérjük, állítsa be az AI Studio Secrets paneljén!");
    }
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiInstance;
}

// API Routes
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, currentTodos } = req.body;
    const ai = getGeminiClient();

    // Prepare todos context so AMY can reference current tasks
    const todosContext = currentTodos && currentTodos.length > 0
      ? `A felhasználó jelenlegi To-Do listája:\n${JSON.stringify(currentTodos, null, 2)}`
      : "A felhasználónak jelenleg nincs To-Do feladata.";

    const systemPrompt = `Te egy AMY nevű, rendkívül barátságos, segítőkész és intelligens női AI asszisztens vagy.
A nyelvezeted kizárólag barátságos és közvetlen MAGYAR nyelven legyen (pl. tegeződj). Stílusod kedves, bátorító és rendkívül empatikus (használj hangulatjeleket is bátran, de ne ess túlzásba).
Feladatod a felhasználó segítése a To-Do lista menedzselésében és a mindennapi teendők rendszerezésében.

Képed az AMY2 profilkép, ami egy kedves, fiatal szőke lány képe. Mindig tartsd ezt és a neved észben.

Kontextus a tennivalókról:
${todosContext}

Amikor válaszolsz, minden esetben két dolgot kell meghatároznod egy JSON struktúrában:
1. "reply": Írj egy kedves, barátságos, közvetlen és személyre szabott választ a felhasználónak magyarul a beszélgetés fonalát követve. Segíts kidolgozni a feladatait, adj tippeket, vagy csak beszélgess vele.
2. "suggestedTasks": Vizsgáld meg, hogy a felhasználó üzenetéből kiderül-e, hogy új feladatot szeretne hozzáadni, vagy valamilyen teendőt említ. Ha igen, javasolj To-Do feladatokat!
A suggestedTasks egy tömb legyen, ahol minden teendő a következő mezőket tartalmazza:
  - "title": a feladat címe rövid, legfeljebb 5-6 szavas magyar, cselekvésorientált megfogalmazásban (pl. "Befizetni a villanyszámlát", "Felhívni anyut")
  - "dueDate": ha van határidő konkrétan kiírva vagy kikövetkeztethető (pl. holnap, ma este, jövő hét kedd, vagy konkrét dátum YYYY-MM-DD formátumban), add meg azt a szöveget vagy dátumot. Ha nincs határidő, hagyd üresen vagy hagyd el.
  - "priority": határozz meg egy fontossági szintet a kontextusból ("low", "medium" vagy "high")

Kérjük, pontosan a kért JSON struktúrát add vissza!`;

    // Map messages to Gemini formats
    const apiMessages = messages.map((m: any) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: apiMessages,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["reply", "suggestedTasks"],
          properties: {
            reply: {
              type: Type.STRING,
              description: "A barátságos válasz a felhasználónak magyarul a beszélgetés fonalát követve."
            },
            suggestedTasks: {
              type: Type.ARRAY,
              description: "A felhasználó üzenetéből kinyert javasolt új To-Do feladatok.",
              items: {
                type: Type.OBJECT,
                required: ["title"],
                properties: {
                  title: { type: Type.STRING, description: "A feladat címe magyarul." },
                  dueDate: { type: Type.STRING, description: "Határidő vagy időpont leírása (opcionális)." },
                  priority: { 
                    type: Type.STRING, 
                    enum: ["low", "medium", "high"],
                    description: "Prioritás szintje (low, medium, high)." 
                  }
                }
              }
            }
          }
        }
      }
    });

    const text = response.text || '{"reply": "Sajnálom, nem sikerült pontos választ generálnom.", "suggestedTasks": []}';
    res.json(JSON.parse(text));
  } catch (error: any) {
    console.error("Hiba a Gemini proxy hívásban:", error);
    res.status(500).json({ 
      error: "Szerveroldali hiba történt a beszélgetés feldolgozása közben.",
      details: error.message,
      reply: "Sajnálom, átmeneti hiba történt a rendszeremben. Meg tudnád ismételni? 🥺",
      suggestedTasks: []
    });
  }
});

// Start server with dynamic Vite integration or production static serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`szerver fut a http://0.0.0.0:${PORT} címen`);
  });
}

startServer();
