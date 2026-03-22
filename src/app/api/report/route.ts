import OpenAI from "openai";

type ReportRecord = {
  timestamp: number;
  query: string;
  cards: { past: string; present: string; future: string };
  summary: string;
};

export async function POST(request: Request) {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return new Response("Missing DEEPSEEK_API_KEY on server.", { status: 500 });
    }
    const client = new OpenAI({
      apiKey,
      baseURL: "https://api.deepseek.com",
    });

    const body = await request.json();
    const language = body?.language === "zh" ? "zh" : "en";
    const records = body?.records as ReportRecord[] | undefined;

    if (!Array.isArray(records) || records.length === 0) {
      return new Response("No records in the selected period.", { status: 400 });
    }

    const context = records
      .map((r, i) => {
        const when = new Date(r.timestamp).toISOString();
        return `[${i + 1}] ${when}
Question: ${r.query}
Cards — Past: ${r.cards.past}; Present: ${r.cards.present}; Future: ${r.cards.future}
Summary: ${r.summary}`;
      })
      .join("\n\n");

    const sectionGuide =
      language === "zh"
        ? `你必须输出恰好三个部分，按顺序，每部分一段。每段开头第一行必须是带符号的小标题（与正文同一行或下一行接正文），格式严格如下（标题行保留符号）：

✧ 本月主旋律
（一段正文，总结过去约一个月的主旋律，例如变革、等待、守护等。）

✦ 情绪脉络
（一段正文，从用户的提问中归纳反复出现的焦虑点或渴望。）

🌿 星象指引
（一段正文，基于这些历史记录，给出下个月的一条温和、可实践的行动建议。）

部分之间必须用【两个换行符】分隔。禁止 Markdown（不要用 # * - 等）。禁止编号列表。`
        : `You must output exactly three sections in order. Each section is one paragraph block. The first line of each block must begin with the symbol and title exactly as follows:

✧ The Theme of Your Month
(followed by the paragraph summarizing the dominant emotional or life theme of roughly the past month, e.g. change, waiting, protection.)

✦ Emotional Patterns
(followed by the paragraph analyzing recurring anxieties or longings implied by the user's questions.)

🌿 Celestial Guidance
(followed by the paragraph with gentle, actionable guidance for the month ahead based on the history.)

Separate sections with exactly two line breaks. No Markdown (no #, *, -). No numbered lists.`;

    const completion = await client.chat.completions.create({
      model: "deepseek-chat",
      stream: true,
      temperature: 0.75,
      messages: [
        {
          role: "system",
          content: `You synthesize tarot reading history into a monthly emotional insight report.
Output plain text only. Poetic but clear. Warm and non-judgmental.
${sectionGuide}
${
  language === "zh"
    ? "使用自然中文，像温柔而通透的智者，避免翻译腔。"
    : "Use natural, warm English."
}`,
        },
        {
          role: "user",
          content: `Here are the user's tarot sessions from roughly the last 30 days (${records.length} entries). Use them as the only evidence base:\n\n${context}`,
        },
      ],
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of completion) {
            const content = chunk.choices[0]?.delta?.content;
            if (content) {
              controller.enqueue(encoder.encode(content));
            }
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch {
    return new Response("The monthly oracle is unavailable right now.", { status: 500 });
  }
}
