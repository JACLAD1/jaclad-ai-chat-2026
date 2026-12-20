export interface Env {
  AI: Ai;
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}