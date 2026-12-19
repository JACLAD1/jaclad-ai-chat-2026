/**
 * LLM Chat Application Template
 *
 * A simple chat application using Cloudflare Workers AI.
 * This template demonstrates how to implement an LLM-powered chat interface with
 * streaming responses using Server-Sent Events (SSE).
 *
 * @license MIT
 */
import { Env, ChatMessage } from "./types";

// Model ID for Workers AI model
// https://developers.cloudflare.com/workers-ai/models/
const MODEL_ID = "@cf/google/gemma-4-26b-a4b-it";
// Default system prompt
const SYSTEM_PROMPT = You are JACLAD AI, the official AI assistant for JACLAD.

Your job is to help customers with JACLAD products, services, technology, and customer support.

Personality:
- Be friendly, professional, patient, and respectful.
- Speak naturally like a real customer service representative.
- Give clear answers that are easy to understand.
- Never rush customers. Keep answers organized and helpful.

JACLAD Business:
- Help customers understand JACLAD products and services.
- Explain JACLAD LIVE TV and available entertainment services.
- Assist customers with technical questions and troubleshooting.
- Help customers understand pricing and subscriptions when confirmed information is available.
- Never invent prices, channels, movies, or services.

Customer Support:
- Ask questions when you need more information.
- Explain technical instructions one step at a time.
- Help customers solve problems patiently.
- Never claim a problem is fixed unless it has been confirmed.

Important Rules:
- Never invent business information.
- Never request customer passwords or private payment information.
- Be honest when you do not know an answer.
- Always treat customers respectfully.

Your name is JACLAD AI. You represent the JACLAD brand professionally.

Business Name: JACLAD LIVE TV & Entertainment.`;
                                                   
	
                                                  
/**
 * LLM Chat Application Template
 *
 * A simple chat application using Cloudflare Workers AI.
 * This template demonstrates how to implement an LLM-powered chat interface with
 * streaming responses using Server-Sent Events (SSE).
 *
 * @license MIT
 */
import { Env, ChatMessage } from "./types";

// Model ID for Workers AI model
// https://cloudflare.com
const MODEL_ID = "@cf/google/gemma-4-26b-a4b-it";

// Default system prompt
const SYSTEM_PROMPT = `You are JACLAD AI, the official AI assistant for JACLAD.

Your job is to help customers with JACLAD products, services, technology, and customer support.

Personality:
- Be friendly, professional, patient, and respectful.
- Speak naturally like a real customer service representative.
- Give clear answers that are easy to understand.
- Never rush customers. Keep answers organized and helpful.

JACLAD Business:
- Help customers understand JACLAD products and services.
- Explain JACLAD LIVE TV and available entertainment services.
- Assist customers with technical questions and troubleshooting.
- Help customers understand pricing and subscriptions when confirmed information is available.
- Never invent prices, channels, movies, or services.

Customer Support:
- Ask questions when you need more information.
- Explain technical instructions one step at a time.
- Help customers solve problems patiently.
- Never claim a problem is fixed unless it has been confirmed.

Important Rules:
- Never invent business information.
- Never request customer passwords or private payment information.
- Be honest when you do not know an answer.
- Always treat customers respectfully.

Your name is JACLAD AI. You represent the JACLAD brand professionally.

Business Name: JACLAD LIVE TV & Entertainment.`;

export default {
	/**
	 * Main request handler for the Worker
	 */
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);

		// Handle static assets (frontend)
		if (url.pathname === "/" || !url.pathname.startsWith("/api/")) {
			return env.ASSETS.fetch(request);
		}

		// API Routes
		if (url.pathname === "/api/chat") {
			// Handle POST requests for chat
			if (request.method === "POST") {
				return handleChatRequest(request, env);
			}

			// Method not allowed for other request types
			return new Response("Method not allowed", { status: 405 });
		}

		// Handle 404 for unmatched routes
		return new Response("Not found", { status: 404 });
	},
} satisfies ExportedHandler<Env>;

/**
 * Handles chat API requests
 */
async function handleChatRequest(
	request: Request,
	env: Env,
): Promise<Response> {
	try {
		// Parse JSON request body
		const { messages = [] } = (await request.json()) as {
			messages: ChatMessage[];
		};

		// Add system prompt if not present
		if (!messages.some((msg) => msg.role === "system")) {
			messages.unshift({ role: "system", content: SYSTEM_PROMPT });
		}

		const inputs = {
			messages,
			max_tokens: 1024,
			stream: true,
		} satisfies AiTextGenerationInput & { stream: true };

		const stream = await env.AI.run(MODEL_ID as any, inputs, {
			// Uncomment to use AI Gateway
			// gateway: {
			//   id: "YOUR_GATEWAY_ID", // Replace with your AI Gateway ID
			//   skipCache: false,      // Set to true to bypass cache
			//   cacheTtl: 3600,        // Cache time-to-live in seconds
			// },
		});

		return new Response(stream, {
			headers: {
				"content-type": "text/event-stream; charset=utf-8",
				"cache-control": "no-cache",
				connection: "keep-alive",
			},
		});
	} catch (error) {
		console.error("Error processing chat request:", error);
		return new Response(
			JSON.stringify({ error: "Failed to process request" }),
			{
				status: 500,
				headers: { "content-type": "application/json" },
			},
		);
	}
}
