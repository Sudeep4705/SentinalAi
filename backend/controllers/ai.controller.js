const tools = {
  checkRepeatedEvents: (events) => {
    // const count = {};
    // events.forEach((e) => {
    //   count[e.type] = (count[e.type] || 0) + 1;
    // });
    // return count;
    const count  = new Map()
    events.forEach((e)=>{
      if(!count.has(e.type)){
        count.set(e.type,1)
      }else{
        count.set(e.type,count.get(e.type)+1)
      }
    })
    return Object.fromEntries(count)
  },

  
  findNightEvents: (events) => {
    return events.filter((e) => {
      const hour = new Date(e.timestamp).getHours();
      return hour >= 22 || hour < 6;
    });
  },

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
const prisma = require("../prisma");
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

module.exports.Aiprompt = async (req, res) => {
  try {
    const { events } = req.body;
    const messages = [
      {
        role: "system",
        content: `You are a security analyst investigating overnight events. You cannot see the raw events directly. You MUST use your tools to investigate.

Available tools (These tools require NO parameters. Just call them by name):
- checkRepeatedEvents
- flagForEscalation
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
      const aiText = response.choices[0].message.content.trim()
      console.log(aiText);
      
      messages.push({ role: "assistant", content: aiText });
      if (aiText.startsWith("TOOL:")){
        const toolName = aiText.replace("TOOL:", "").trim();
        const toolResult = tools[toolName]
          ? tools[toolName](events)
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
    const today  = new Date()
    today.setHours(0,0,0,0)
    await prisma.events.upsert({
      
     where: { eventDate: today }, 
  update: { 
    aiReport: result 
  },
  create: {
    eventDate: today, 
    events: events,
    aiReport: result
  }
    })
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
