import { openFeedbackStore, feedbackHandler } from './feedback-store.js';
import { z } from 'zod';

export const inject = ['storageDomain', 'connection', 'profileContext'];

export async function apply(ctx) {
  const store = await openFeedbackStore(ctx.storageDomain, ctx.get('profileContext'));
  try {
    ctx.effect(() => {
      const handler = feedbackHandler(store);
      // Exact routes share DSH's authenticated /api carrier. Connection admits
      // only owner peers here; the core Gateway retains its own interceptor.
      const unregister = ['feedback/list', 'feedback/save'].map(endpoint => {
        const method = 'jobWorkbench/' + endpoint;
        const envelope = z.object({
          type: z.literal('client-request'), rpcId: z.string().min(1).max(256),
          method: z.literal(method), payload: z.unknown(),
        }).strict();
        return ctx.connection.fetch.register({
          path: '/api/' + method,
          methods: ['POST'],
          requestBody: 'buffered',
          async fetch(request) {
            let parsed;
            try { parsed = envelope.safeParse(await request.json()); }
            catch { return new Response('invalid request', { status: 400 }); }
            if (!parsed.success) return new Response('invalid request', { status: 400 });
            const result = await handler(endpoint, parsed.data.payload, request.signal,
              { principal: { kind: 'owner' } });
            return Response.json({ type: 'server-response', rpcId: parsed.data.rpcId, result });
          },
        });
      });
      return async () => {
        for (const dispose of unregister) await dispose();
        await store.close();
      };
    });
  } catch (error) {
    await store.close();
    throw error;
  }
}
