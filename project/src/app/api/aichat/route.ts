import { streamRag } from '@/features/aichat/server/rag';
import type { RagRequest } from '@/features/aichat/lib/types';

// BFF (tier 2): 검증/직렬화만. 실제 호출은 features/aichat/server/rag 가 소유.
// SSE 스트리밍이므로 Node 런타임 + 동적 렌더 강제, 버퍼링 비활성화.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    return String((e as { message: unknown }).message);
  }
  return fallback;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<RagRequest>;
    const query = body.query?.trim();
    if (!query) {
      return Response.json({ error: 'Question is empty.' }, { status: 400 });
    }
    if (!body.conversationId) {
      return Response.json({ error: 'conversationId is required.' }, { status: 400 });
    }

    const upstream = await streamRag({
      query,
      conversationId: body.conversationId,
      history: body.history ?? [],
    });

    return new Response(upstream, {
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store, no-transform',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      },
    });
  } catch (e) {
    return Response.json({ error: errorMessage(e, 'RAG request failed') }, { status: 500 });
  }
}
