export interface Citation {
  document_id: string;
  filename: string;
  page?: number | null;
  chunk_text: string;
  score: number;
}

export interface AgentStep {
  agent: string;
  status: string;
  latency_ms: number;
  detail?: string | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  confidence?: number | null;
  verified_claims?: number;
  unsupported_claims?: number;
  agent_trace?: AgentStep[];
}
