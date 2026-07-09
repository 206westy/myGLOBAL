// aichat 데이터 계약. FE(api.ts)·BFF(route)·BE(server/rag) 가 공유한다.

export type ChatRole = 'user' | 'assistant';

// 로컬 히스토리 단위. 로그인 도입 시 Supabase chat_conversations/chat_messages 로
// 그대로 매핑되도록 shape 를 유지한다(그때 conversationId→id, 필드명 동일).
export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  // assistant 전용 부가 데이터
  suggestions?: string[];
  sources?: ChatSource[];
  pending?: boolean; // 스트리밍 중
}

export interface ChatSource {
  index: number; // [Web N] 의 N
  title?: string;
  url?: string;
  kind: 'web' | 'doc';
}

export interface Conversation {
  id: string; // === RAG conversation_id (멀티턴 컨텍스트 유지 키)
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

// mybot /api/rag 로 보낼 요청 (BFF 가 multipart/form-data 로 직렬화)
export interface RagRequest {
  query: string;
  conversationId: string;
  history: { role: ChatRole; content: string }[];
}

// ---- SSE 이벤트 (data: {"type","data"}) ----
export interface RagResponseEvent {
  type: 'response';
  data: string; // 토큰 조각
}
export interface RagSuggestionsEvent {
  type: 'suggestions';
  data: string[];
}
export interface RagCompleteEvent {
  type: 'complete';
  data: string;
}
export interface RagTraceEvent {
  type: 'trace';
  data: string[] | string;
}

// 진행 상태성 이벤트 (thought/tool_selection/context_eval). 답변 전 "생각 중" 표시용.
export interface RagStatusEvent {
  type: 'thought' | 'tool_selection' | 'context_eval';
  data: string;
}
export interface RagContextEvent {
  type: 'context';
  data: {
    mode: string;
    language: string;
    user_question: string;
    ai_response: string;
    question_type?: string;
    llm_context?: {
      web_search_sources?: { title?: string; url?: string }[];
      retrieved_docs?: { title?: string; url?: string }[];
    };
    user_message_id?: string;
    ai_message_id?: string;
  };
}

export type RagEvent =
  | RagResponseEvent
  | RagSuggestionsEvent
  | RagCompleteEvent
  | RagTraceEvent
  | RagStatusEvent
  | RagContextEvent;
