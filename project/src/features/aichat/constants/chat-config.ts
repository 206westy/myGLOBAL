// mybot /api/rag 고정 설정값. 타겟 사용자(CS 매니저)에게 인지부하를 주지 않도록
// UI 로 노출하지 않고 서버(BFF)에서 상수로 주입한다. 변경 필요 시 이 파일만 수정.

export const CHAT_DEFAULTS = {
  chat_mode: 'PSK Documentation Mode',
  answer_language: 'English',
  llm_model: 'gpt-5.4',
  auto_model: false,
  format_preference: 'auto',
  deep_search: true,
} as const;

// 스트리밍 노출 속도(속도 제어). 네트워크 버스트와 무관하게 일정 cadence 로 flush.
export const STREAM_FLUSH_INTERVAL_MS = 18; // tick 주기
export const STREAM_CHARS_PER_TICK = 2; // tick 당 노출 글자 수
