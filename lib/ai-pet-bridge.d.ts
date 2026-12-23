export type AiPetConnectionMode =
  | 'connected_handler'
  | 'connected_endpoint'
  | 'assistant_llm'
  | 'assistant_local'
  | 'local_preview';

export interface AiPetChatTurn {
  role: 'user' | 'assistant';
  text: string;
  links?: Array<{ label: string; href: string }>;
}

export interface AiPetReplyResult {
  reply: string;
  mode: AiPetConnectionMode;
  links?: Array<{ label: string; href: string }>;
  /** Without a hosted model: instructions and JIIT facts for an on-device model. */
  context?: string;
  /** True when only a language model could answer this question. */
  needsModel?: boolean;
}

export function resolveAiPetEndpoint(explicitEndpoint?: string): string | null;
export function hasExternalAiHandler(explicitEndpoint?: string): boolean;
export function dispatchAiPetEvent(action: string, detail?: Record<string, unknown>): void;
export function buildLocalAssistantReply(prompt: string, section?: string): string;
export function sendAiPetMessage(params: {
  prompt: string;
  history?: AiPetChatTurn[];
  section?: string;
  customEndpoint?: string;
  fetchImpl?: typeof fetch;
  /** Spoken conversation: ask for short, plain replies. */
  voice?: boolean;
  /** The student's own data for this question (lib/client/assistant-context.ts). */
  myData?: string;
}): Promise<AiPetReplyResult>;
