const tools = {
  checkRepeatedEvents: (events) => {
    const count = {};
    events.forEach((e) => {
      count[e.type] = (count[e.type] || 0) + 1;
    });
    return count;
  },
  findNightEvents: (events) => {
    return events.filter((e) => {
      const hour = new Date(e.timestamp).getHours();
      return hour >= 22 || hour < 6;
    });
  },
  getEventByZone: (events, zone) => events.filter((e) => e.zone === zone),

  flagForEscalation: (events) => {
    const risky = events.filter((e) =>
      ["TRESSPASSING", "FENCE_ALERT", "BADGE_FAIL"].includes(e.type),
    );
    return { shouldEscalate: risky.length >= 2, count: risky.length };
  },

  getFailedBadgeSwipes: (events) =>
    events.filter((e) => e.type === "BADGE_FAIL"),
};

const Groq = require("groq-sdk");
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

module.exports.Aiprompt = async (req, res) => {
  try {
    const { events } = req.body;
    const messages = [
      {
        role: "system",
        content: `You are a security analyst investigating overnight events. You cannot see the raw events directly. You MUST use your tools to investigate.

Available tools:
- checkRepeatedEvents
- flagForEscalation
- getEventByZone (Use format: TOOL: getEventByZone|ZoneName)
- getFailedBadgeSwipes

Rules:
1. Start by calling tools to investigate. Only output ONE tool call per response. 
2. If you need more information, write exactly: TOOL: toolName
3. Once you have enough information, STOP calling tools. Your final answer must be ONLY a JSON object with these EXACT keys:
{
  "whatHappened": "2-3 sentences on what happened",
  "isSuspicious": "yes/no and why",
  "actionNeeded": "What to do next",
  "needsEscalation": true/false,
  "confidence": "high/medium/low"
}`,
      },
    {
  role: "user",
  content: `Investigate the overnight shift. Start by using your tools to figure out what happened.`,
}
    ];

    let result = null;
    for (let i = 0; i < 5; i++) {
      const response = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages,
      });
      const aiText = response.choices[0].message.content.trim();
      console.log(aiText);
      
      messages.push({ role: "assistant", content: aiText });
      if (aiText.startsWith("TOOL:")) {
        const cleanText = aiText.replace("TOOL:", "").replace("|"," ").trim();
        console.log("clean text:",cleanText);
        
        const parts =  cleanText.split(" ")
        console.log("parts of the arry:",parts);
        
        const toolName = parts[0]
        console.log("toolName:",toolName);
        
        const toolArgs = parts.slice(1).join(" ")
        console.log("toolArgs:",toolArgs);
        
        const toolResult = tools[toolName]
          ? tools[toolName](events,toolArgs)
          : { error: "tool not found" };
        messages.push({
          role: "user",
          content: `Result: ${JSON.stringify(toolResult)}. Continue or give final JSON.`,
        });
      } else {
        try {
          result = JSON.parse(aiText.replace(/```json|```/g, "").trim());
          break;
        } catch {
          messages.push({
            role: "user",
            content: "Return ONLY valid JSON, nothing else.",
          });
        }
      }
    }
    res.json({
      message: result || {
        whatHappened: "Could not complete",
        isSuspicious: "unknown",
        actionNeeded: "Manual review",
      },
    });
  } catch(err) {
    console.log(err);
    res.status(500).json({ error: err.message });
  }
};
