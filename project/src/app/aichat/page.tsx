'use client';

import { Suspense } from 'react';
import { ChatPage } from '@/features/aichat/components/chat-page';

// (app) 셸(공통 사이드바·FAB) 밖의 독립 챗봇 페이지. 뒤로가기만.
// useSearchParams(?q=) 사용 → Suspense 경계 필요.
export default function AiChatRoute() {
  return (
    <Suspense fallback={null}>
      <ChatPage />
    </Suspense>
  );
}
