export interface Env {
  AI: Ai;
  DB: D1Database;
  ASSETS: {
  
    fetch: (request: Request) => Promise<Response>;
  };
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
