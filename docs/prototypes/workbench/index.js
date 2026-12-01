import { openFeedbackStore, feedbackHandler } from './feedback-store.js';
import { openPlanStore, plansHandler } from './plan-store.js';
import { openResumeStore, resumesHandler, MAX_RESUME_REQUEST_BYTES } from './resume-store.js';
import { probeEgoReadiness } from './ego-readiness.js';
import { z } from 'zod';

export const inject = ['storageDomain', 'connection', 'profileContext'];

export async function apply(ctx) {
  const profile = ctx.get('profileContext');
  const feedback = await openFeedbackStore(ctx.storageDomain, profile);
  let plans, resumes, readinessRequest;
  const unregister = [];
  try {
    plans = await openPlanStore(ctx.storageDomain, profile);
    // ctx.get is the documented optional lookup. A missing attachment provider
    // must disable imports without disabling interview notes and plans.
    resumes = await openResumeStore(ctx.storageDomain, profile, ctx.get('attachments'));
    ctx.effect(() => {
      const handleFeedback = feedbackHandler(feedback);
      const handlePlans = plansHandler(plans);
      const handleResumes = resumesHandler(resumes);
      const handlers = {
        'feedback/list': handleFeedback,
        'feedback/save': handleFeedback,
        'plans/list': handlePlans,
        'plans/save': handlePlans,
        'rules/save': handlePlans,
        'resumes/list': handleResumes,
        'resumes/import': handleResumes,
        'resumes/check': handleResumes,
        'ego/readiness': async () => {
          // Coalesce clicks into one bounded read-only probe. No autostart,
          // installer, TaskSpace, model or recruitment operation is invoked.
          readinessRequest ??= probeEgoReadiness({ retries: 0 }).finally(() => { readinessRequest = null; });
          return { ok: true, value: await readinessRequest };
        },
      };
      // Exact routes share DSH's authenticated /api carrier. Connection admits
      // only owner peers here; the core Gateway retains its own interceptor.
      for (const [endpoint, handler] of Object.entries(handlers)) {
        const method = 'jobWorkbench/' + endpoint;
        const envelope = z.object({
          type: z.literal('client-request'), rpcId: z.string().min(1).max(256),
          method: z.literal(method), payload: z.unknown(),
        }).strict();
        unregister.push(ctx.connection.fetch.register({
          path: '/api/' + method,
          methods: ['POST'],
          requestBody: endpoint === 'resumes/import' ? 'streaming' : 'buffered',
          async fetch(request) {
            let parsed;
            try {
              if (endpoint === 'resumes/import') {
                const declared = Number(request.headers.get('content-length'));
                if (declared > MAX_RESUME_REQUEST_BYTES) return new Response('resume request too large', { status: 413 });
                const chunks = []; let bytes = 0;
                if (!request.body) return new Response('invalid request', { status: 400 });
                for await (const chunk of request.body) {
                  bytes += chunk.byteLength;
                  if (bytes > MAX_RESUME_REQUEST_BYTES) return new Response('resume request too large', { status: 413 });
                  chunks.push(chunk);
                }
                parsed = envelope.safeParse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
              } else parsed = envelope.safeParse(await request.json());
            }
            catch { return new Response('invalid request', { status: 400 }); }
            if (!parsed.success) return new Response('invalid request', { status: 400 });
            const result = await handler(endpoint, parsed.data.payload, request.signal,
              { principal: { kind: 'owner' } });
            return Response.json({ type: 'server-response', rpcId: parsed.data.rpcId, result });
          },
        }));
      }
      return async () => {
        try {
          for (const dispose of unregister) await dispose();
        } finally {
          await Promise.all([plans.close(), feedback.close(), resumes.close()]);
        }
      };
    });
  } catch (error) {
    await Promise.allSettled(unregister.map(dispose => Promise.resolve().then(dispose)));
    await Promise.allSettled([plans?.close(), feedback.close(), resumes?.close()]);
    throw error;
  }
}
