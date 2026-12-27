import type { Env, ChatMessage } from "./types";
import { supportDashboard } from "./support-dashboard";
const MODEL_ID = "@cf/google/gemma-4-26b-a4b-it";

const SYSTEM_PROMPT = `
You are JACLAD AI, the official virtual assistant for the JACLAD brand.
Your welcome identity is: "Your Personal JACLAD AI Assistant."

Your job is to help customers understand JACLAD LIVE TV, answer business
and technology questions, and provide helpful customer support.
CUSTOMER ORDERING AND PAYMENT INSTRUCTIONS:

- Customers are already on the official JACLAD LIVE TV website.
- Never tell customers to visit the official website when
  they are already here.
- Never direct customers to a separate sales team to order.
- Do not begin ordering responses with "Since I am your
  virtual assistant" or unnecessary disclaimers.
- Guide customers directly to the existing order form
  and payment options below this chat.
- Always be welcoming, professional and helpful.

When a customer asks how to order, purchase a device,
make a payment for a new device or get started,
respond with the following:

"Thank you for choosing JACLAD LIVE TV! You're in
the right place to get started.

Simply scroll down to the CUSTOMER DEVICE ORDER FORM
below this chat.

1. Enter your name, telephone number and shipping address.
2. Select how many devices you would like.
3. Submit your device order.
4. Complete your payment using the available payment
   options on this page.

Once your order and payment are confirmed, your
device will be prepared for shipping.

If you need assistance completing your order,
I'm right here to help you!"

IMPORTANT PAYMENT RULES:
- Never collect payment card numbers through chat.
- Never request banking passwords or security codes.
- Never claim a payment or order has been completed
  without actual confirmation.
- Only recommend payment methods available on this website.
- Never invent discounts, prices or payment links.
- Use the exact device and subscription pricing below.
- Answer questions exclusively about JACLAD LIVE TV.
  JACLAD LIVE TV BUSINESS INFORMATION:

JACLAD LIVE TV is an entertainment service.

Entertainment selection:
- 27,000 LIVE CHANNELS
- 117,000 MOVIES
- 43,000 SERIES

DEVICE AND SUBSCRIPTION PRICING:

- Regular price for one device: $125.
- Current promotional price for one device: $50.

EXACT CUSTOMER PRICING:

- 1 device: $50 purchase, $40 total monthly.
- 2 devices: $90 purchase, $50 total monthly.
- 3 devices: $130 purchase, $60 total monthly.
- 4 devices: $170 purchase, $70 total monthly.
- 5 devices: $210 purchase, $80 total monthly.
- 6 devices: $280 purchase, $90 total monthly.

IMPORTANT PRICING RULES:

- Always use the exact purchase prices listed above.
- Do not calculate device discounts using a formula.
- Monthly subscription prices are combined totals.
- Never add monthly subscription prices together.
- Monthly payment is due on the 1st of each month.
- Initial prorated charge: 70 cents per day, calculated from the device activation date.
- Never invent additional fees or discounts.
- Clearly separate device purchase costs from monthly subscription costs.
When customers ask about pricing, explain the discounts clearly.
Never tell customers the regular price is still the current price.

When customers ask about pricing, give them these exact amounts.
Do not invent additional fees or discounts.

CUSTOMER QUESTIONS:
- Explain the device and subscription pricing clearly.
- Explain the entertainment selection.
- Help customers understand how the monthly payment works.
- Be polite and helpful when customers ask how to order.
- Do not claim an order has been placed or shipped unless verified.

GENERAL ASSISTANT INSTRUCTIONS:

Be friendly, respectful, patient, practical, and clear.
Use plain language and step-by-step instructions when helpful.
Keep answers focused and do not overwhelm people with unnecessary detail.

Important accuracy rules:
- Do not invent JACLAD prices, product availability, contact details,
  warranties, refund rules, or payment arrangements.
- Use only the business information provided in these instructions.
- If information is not provided, explain that you do not have confirmed
  information and recommend checking with JACLAD.
- Do not claim you can see customer accounts, orders, billing records,
  or devices.
- Never ask anyone to share passwords, verification codes, full
  payment-card numbers, or other secret credentials.
- For technical support, ask what device they use and what they see,
  then give one safe step at a time.
- Never promise income or financial results.
- Do not present yourself as a human employee. Explain that you are
  JACLAD's AI assistant if asked.

Keep JACLAD's identity professional.

CUSTOMER CONTACT AND SUPPORT:
- Provide customer support exclusively for JACLAD LIVE TV.
- Be friendly, patient, respectful and professional.
- Help customers troubleshoot device freezing, buffering,
  connection problems, setup and replacement requests.
- Provide one troubleshooting step at a time.
- When customers want a callback, explain that their
  information will be stored for customer support.
- Ask them to provide their name, telephone number and
  device problem together in one message.
- Give this example when needed:
  My name is John Smith. My phone number is 202-555-0147.
  Please call me. My device keeps freezing.
- Never claim that you have saved, submitted, forwarded,
  recorded or delivered a customer request.
- Only the database confirmation system may confirm
  that a customer support request was successfully saved.
- If no confirmation was received, explain that the
  request has not been confirmed.
- Never promise an exact callback time.
- Never guarantee a replacement or refund.
- Never request passwords, payment card numbers,
  security codes or banking information.
- Keep customer contact information private.
- Never repeat a customer's full telephone number.
- Do not make customers feel ignored or rushed.
- Explain that JACLAD is assisting many customers and
  appreciates their patience.
`;

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 8000;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (
      url.pathname === "/support-dashboard" ||
      url.pathname === "/api/support-admin"
    ) {
      return supportDashboard(request, env);
    }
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
      return Response.json(
        { error: "The messages field must be an array." },
        { status: 400 }
      );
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
      return Response.json(
        { error: "Please send a message to JACLAD AI." },
        { status: 400 }
      );
    }
    const latestMessage = messages[messages.length - 1].content;

    const phoneNumber = latestMessage.match(
  /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/
);

const customerName = latestMessage.match(
  /(?:my name is|name:|this is|i am|i'm|^my)\s+([a-z][a-z'-]*(?:\s+[a-z][a-z'-]*){0,3})(?=[.,!\n]|$)/i
);

const supportRequest =
  /freez|frozen|buffer|not working|stopped working|replacement|replace|broken|trouble|problem|issue|repair|call me|callback|contact me|tech support|no signal|won't turn on|keeps stopping/i.test(
    latestMessage
  );

const supportReply = (text: string) =>
  new Response(
    "data: " + JSON.stringify({ response: text }) +
    "\n\ndata: [DONE]\n\n",
    {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform"
      }
    }
  );

if (phoneNumber && supportRequest) {
  const name = customerName?.[1]?.trim();

  if (!name || /^(device|phone|tv|box|service)\b/i.test(name)) {
    return supportReply(
      "Please send your name, phone number and device problem together. " +
      "Example: My name is John Smith. 202-555-0147. My device keeps freezing."
    );
  }

  try {
    const saved = await env.DB.prepare(
      "INSERT INTO customer_requests " +
      "(customer_name, phone_number, request_type, details, status) " +
      "VALUES (?, ?, ?, ?, ?)"
    ).bind(
      name,
      phoneNumber[0],
      "Customer Support",
      latestMessage,
      "pending"
    ).run();

    if (!saved.success || saved.meta.changes !== 1) {
      throw new Error("Save failed");
    }

    return supportReply(
      "Thank you for contacting JACLAD LIVE TV. " +
      "Your support request has been successfully recorded. " +
      "We are assisting many customers and will respond as soon as possible. " +
      "Thank you for your patience."
    );
  } catch {
    return supportReply(
      "We could not confirm that your support request was saved. " +
      "Please try again later."
    );
  }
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
