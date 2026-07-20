import { STREAM_CHARS_PER_TICK, STREAM_FLUSH_INTERVAL_MS } from '../constants/chat-config';

// 스트리밍 속도 제어. 네트워크가 토큰을 버스트로 던져도, 일정 cadence 로
// 소량씩 노출해 "타이핑되는" 사용자 친화적 느낌을 준다.
// push() 로 텍스트를 계속 쌓고, onFlush 로 화면에 반영, done() 은 남은 걸 다 비운 뒤 종료.

export interface TokenThrottle {
  push: (text: string) => void;
  done: () => Promise<void>;
  cancel: () => void;
}

export function createTokenThrottle(onFlush: (chunk: string) => void): TokenThrottle {
  let queue = '';
  let finished = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let resolveDone: (() => void) | null = null;

  const stop = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const tick = () => {
    if (queue.length > 0) {
      const chunk = queue.slice(0, STREAM_CHARS_PER_TICK);
      queue = queue.slice(STREAM_CHARS_PER_TICK);
      onFlush(chunk);
    }
    if (queue.length === 0 && finished) {
      stop();
      resolveDone?.();
      resolveDone = null;
    }
  };

  const ensureTimer = () => {
    if (!timer) timer = setInterval(tick, STREAM_FLUSH_INTERVAL_MS);
  };

  return {
    push(text: string) {
      if (finished) return;
      queue += text;
      ensureTimer();
    },
    done() {
      finished = true;
      ensureTimer(); // 남은 큐를 마저 비우도록
      return new Promise<void>((resolve) => {
        if (queue.length === 0) {
          stop();
          resolve();
          return;
        }
        resolveDone = resolve;
      });
    },
    cancel() {
      finished = true;
      queue = '';
      stop();
      resolveDone?.();
      resolveDone = null;
    },
  };
}
