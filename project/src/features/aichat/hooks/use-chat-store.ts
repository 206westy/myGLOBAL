'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatMessage, ChatSource, Conversation } from '../lib/types';

// 로컬 히스토리 스토어. 플로팅 버튼·전체 페이지 질문이 같은 스토어에 축적된다.
// anonId 는 로그인 도입 전 익명 식별자 — 추후 Supabase user_id 로 승격.

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

function titleFrom(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length > 40 ? `${t.slice(0, 40)}…` : t || 'New chat';
}

interface ChatStore {
  anonId: string;
  conversations: Conversation[];
  activeId: string | null;

  createConversation: () => string;
  selectConversation: (id: string) => void;
  deleteConversation: (id: string) => void;

  addUserMessage: (convId: string, content: string) => string;
  startAssistantMessage: (convId: string) => string;
  appendAssistant: (convId: string, msgId: string, chunk: string) => void;
  finishAssistant: (
    convId: string,
    msgId: string,
    extra?: { suggestions?: string[]; sources?: ChatSource[]; content?: string },
  ) => void;
  failAssistant: (convId: string, msgId: string, message: string) => void;
}

function patchConversation(
  conversations: Conversation[],
  convId: string,
  fn: (c: Conversation) => Conversation,
): Conversation[] {
  return conversations.map((c) => (c.id === convId ? fn({ ...c, updatedAt: Date.now() }) : c));
}

function patchMessage(
  messages: ChatMessage[],
  msgId: string,
  fn: (m: ChatMessage) => ChatMessage,
): ChatMessage[] {
  return messages.map((m) => (m.id === msgId ? fn(m) : m));
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set) => ({
      anonId: uid(),
      conversations: [],
      activeId: null,

      createConversation() {
        const id = uid();
        const now = Date.now();
        const conv: Conversation = {
          id,
          title: 'New chat',
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
        set((s) => ({ conversations: [conv, ...s.conversations], activeId: id }));
        return id;
      },

      selectConversation(id) {
        set({ activeId: id });
      },

      deleteConversation(id) {
        set((s) => {
          const conversations = s.conversations.filter((c) => c.id !== id);
          const activeId = s.activeId === id ? (conversations[0]?.id ?? null) : s.activeId;
          return { conversations, activeId };
        });
      },

      addUserMessage(convId, content) {
        const msgId = uid();
        const msg: ChatMessage = { id: msgId, role: 'user', content, createdAt: Date.now() };
        set((s) => ({
          conversations: patchConversation(s.conversations, convId, (c) => ({
            ...c,
            title: c.messages.length === 0 ? titleFrom(content) : c.title,
            messages: [...c.messages, msg],
          })),
        }));
        return msgId;
      },

      startAssistantMessage(convId) {
        const msgId = uid();
        const msg: ChatMessage = {
          id: msgId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          pending: true,
        };
        set((s) => ({
          conversations: patchConversation(s.conversations, convId, (c) => ({
            ...c,
            messages: [...c.messages, msg],
          })),
        }));
        return msgId;
      },

      appendAssistant(convId, msgId, chunk) {
        set((s) => ({
          conversations: patchConversation(s.conversations, convId, (c) => ({
            ...c,
            messages: patchMessage(c.messages, msgId, (m) => ({ ...m, content: m.content + chunk })),
          })),
        }));
      },

      finishAssistant(convId, msgId, extra) {
        set((s) => ({
          conversations: patchConversation(s.conversations, convId, (c) => ({
            ...c,
            messages: patchMessage(c.messages, msgId, (m) => ({
              ...m,
              pending: false,
              content: extra?.content ?? m.content,
              suggestions: extra?.suggestions ?? m.suggestions,
              sources: extra?.sources ?? m.sources,
            })),
          })),
        }));
      },

      failAssistant(convId, msgId, message) {
        set((s) => ({
          conversations: patchConversation(s.conversations, convId, (c) => ({
            ...c,
            messages: patchMessage(c.messages, msgId, (m) => ({
              ...m,
              pending: false,
              content: m.content || `⚠️ ${message}`,
            })),
          })),
        }));
      },
    }),
    {
      name: 'aichat-store',
      partialize: (s) => ({
        anonId: s.anonId,
        conversations: s.conversations,
        activeId: s.activeId,
      }),
    },
  ),
);
