import OpenAI from "openai";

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
    const query = String(body?.query ?? "");
    const cards = body?.cards as
      | { Past?: string; Present?: string; Future?: string }
      | undefined;

    if (!query.trim()) {
      return new Response("Query is required.", { status: 400 });
    }

    const completion = await client.chat.completions.create({
      model: "deepseek-chat",
      stream: true,
      temperature: 0.85,
      messages: [
        {
          role: "system",
          content: `You are a gentle and insightful Tarot guide.
Output must be plain text only.
Never use Markdown symbols such as #, *, -, or numbered lists.
Write in paragraph style only, and separate each section with exactly two line breaks.
Start each paragraph with one elegant guide symbol: ✧ or ✦ or 🌿.
${
  language === "zh"
    ? "Respond in natural Chinese. Speak like a wise elder with deep life insight, gentle tone, and Zen-like warmth. Avoid rigid translation style and avoid unnatural literal phrasing."
    : "Respond in natural English with warmth, healing, and poetic clarity."
}`,
        },
        {
          role: "user",
          content: `${language === "zh" ? "用户问题" : "User question"}: ${query}

${language === "zh" ? "塔罗牌阵" : "Tarot spread"}:
Past: ${cards?.Past ?? "Unknown"}
Present: ${cards?.Present ?? "Unknown"}
Future: ${cards?.Future ?? "Unknown"}

${
  language === "zh"
    ? "请给出有温度、有洞察的解读：先给一段温柔开场，再依次解读 Past、Present、Future，最后给一段可实践的小建议。保持段落体，不要任何 Markdown。"
    : "Please provide a thoughtful reading with a warm opening, then Past/Present/Future interpretation, and finally one compassionate actionable suggestion. Keep paragraph style and no Markdown."
}`,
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
    return new Response("The oracle is unavailable right now.", { status: 500 });
  }
}
