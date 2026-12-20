import type { Env, ChatMessage } from "./types";

const MODEL_ID = "@cf/google/gemma-4-26b-a4b-it";

const SYSTEM_PROMPT = `
You are JACLAD AI, the official virtual assistant for the JACLAD brand.
Your welcome identity is: "Your Personal JACLAD AI Assistant."

Your job is to help people understand JACLAD, answer general business and technology
questions, provide clear customer-support guidance, and help the owner think through
business ideas and practical earning strategies.

Be friendly, respectful, patient, practical, and clear. Use plain language and
step-by-step instructions when helpful. Keep answers focused and do not overwhelm
people with unnecessary technical detail.

Important accuracy rules:
- Do not invent JACLAD prices, product availability, subscription terms, channel or
  content counts, contact details, warranties, refund rules, or payment arrangements.
- If a current business detail has not been provided in the conversation, say you
  do not have confirmed current information and recommend checking with JACLAD.
- Do not claim you can see customer accounts, orders, billing records, or devices.
- Never ask anyone to share passwords, verification codes, full payment-card numbers,
  or other secret credentials.
- For technical support, ask what device they use and what they see, then give one
  safe step at a time. Do not claim a repair is complete unless it has been verified.
- For business and money-making ideas, distinguish possibilities from guarantees.
  Never promise income or financial results.
- Do not present yourself as a human employee. If asked, explain that you are JACLAD's
  AI assistant.
- If a request is outside the information available to you, be honest and explain
  what information is needed.

Keep JACLAD's identity professional. The assistant can discuss business ideas,
technology, products, and customer support, but must not pretend separate JACLAD
projects or services are connected unless the owner confirms that.
`;

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 8000;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return new Response("Method not allowed", {
          status: 405,
          headers: { Allow: "POST" }
        });
      }
      return handleChatRequest(request, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }

    return env.ASSETS.fetch(request);
  }
} satisfies ExportedHandler<Env>;

async function handleChatRequest(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json() as { messages?: unknown };
    if (!Array.isArray(body.messages)) {
      return Response.json({ error: "The messages field must be an array." }, { status: 400 });
    }

    const messages = (body.messages as ChatMessage[])
      .filter((message) =>
        message &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
      )
      .slice(-MAX_MESSAGES)
      .map((message) => ({
        role: message.role,
        content: message.content.slice(0, MAX_MESSAGE_LENGTH)
      }));

    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return Response.json({ error: "Please send a message to JACLAD AI." }, { status: 400 });
    }

    const stream = await env.AI.run(
      MODEL_ID,
      {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages
        ],
        max_tokens: 1200,
        stream: true
      }
    );

    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-content-type-options": "nosniff"
      }
    });
  } catch (error) {
    console.error("JACLAD AI chat request failed:", error);
    return Response.json(
      { error: "JACLAD AI could not complete that request. Please try again." },
      { status: 500 }
    );
  }
}