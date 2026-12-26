import { openFeedbackStore, feedbackHandler } from './feedback-store.js';
import { openPlanStore, plansHandler } from './plan-store.js';
import { openResumeStore, resumesHandler, MAX_RESUME_REQUEST_BYTES } from './resume-store.js';
import { probeEgoReadiness, createEgoHealthProbe } from './ego-readiness.js';
import { openInterviewReviews, reviewsHandler } from './interview-review.js';
import { openControlledTasks, controlledPage, tasksHandler } from './controlled-tasks.js';
import { createEgoTaskDriver } from './ego-task-driver.js';
import { openPersonalMaterials, materialsHandler } from './personal-materials.js';
import { createBossBrowser } from './boss-browser.js';
import { openBossAccount, bossHandler } from './boss-account.js';
import { openTodayItems, todayHandler } from './today-items.js';
import { openBossApplications, applicationsHandler } from './boss-applications.js';
import { createBossLiveBrowser } from './boss-live-browser.js';
import { openBossFixture } from './boss-fixture.js';
import { openBossConversations, conversationsHandler } from './boss-conversations.js';
import { openOnlineResume, onlineResumeHandler } from './online-resume.js';
import { openOnlineResumeFixture } from './online-resume-fixture.js';
import { createOnlineResumeBrowser } from './online-resume-browser.js';
import { openJobOpenings, openingsHandler } from './job-openings.js';
import { openJobFit, fitHandler } from './job-fit.js';
import { describeWorkbenchModel } from './workbench-model.js';
import { z } from 'zod';

export const inject = ['storageDomain', 'connection', 'profileContext'];

export async function apply(ctx) {
  const profile = ctx.get('profileContext');
  const feedback = await openFeedbackStore(ctx.storageDomain, profile);
  let plans, resumes, reviews, tasks, materials, boss, today, applications, conversations, fixture, online, onlineFixture, openings, fit, readinessRequest;
  const unregister = [];
  try {
    plans = await openPlanStore(ctx.storageDomain, profile);
    // ctx.get is the documented optional lookup. A missing attachment provider
    // must disable imports without disabling interview notes and plans.
    resumes = await openResumeStore(ctx.storageDomain, profile, ctx.get('attachments'));
    tasks = await openControlledTasks(ctx.storageDomain, profile, plans, createEgoTaskDriver());
    materials = await openPersonalMaterials(ctx.storageDomain, profile, resumes);
    reviews = await openInterviewReviews(ctx.storageDomain, profile, feedback, ctx, undefined, plans, materials);
    boss = await openBossAccount(ctx.storageDomain, profile, createBossBrowser());
    fixture = await openBossFixture(ctx.storageDomain, profile);
    applications = await openBossApplications(ctx.storageDomain, profile, boss, resumes, plans, createBossLiveBrowser(), fixture);
    openings = await openJobOpenings(ctx.storageDomain, profile, applications, boss, fixture, materials, plans, ctx, undefined, undefined, createBossLiveBrowser());
    conversations = await openBossConversations(ctx.storageDomain, profile, boss, materials, plans, applications, createBossLiveBrowser(), fixture, ctx, undefined, identity => online?.latestResume(identity));
    onlineFixture = await openOnlineResumeFixture(ctx.storageDomain, profile, fixture);
    online = await openOnlineResume(ctx.storageDomain, profile, boss, resumes, materials, createOnlineResumeBrowser(), onlineFixture);
    fit = await openJobFit(ctx.storageDomain, profile, applications, boss, fixture, materials, plans, ctx, online);
    today = await openTodayItems(ctx.storageDomain, profile, tasks, materials, boss, applications, conversations, online);
    ctx.effect(() => {
      const handleFeedback = feedbackHandler(feedback);
      const handlePlans = plansHandler(plans, signal => describeWorkbenchModel(ctx, signal));
      const handleResumes = resumesHandler(resumes);
      const handleReviews = reviewsHandler(reviews);
      const handleTasks = tasksHandler(tasks);
      const handleMaterials = materialsHandler(materials);
      const handleBoss = bossHandler(boss);
      const handleToday = todayHandler(today);
      const handleApplications = applicationsHandler(applications);
      const handleConversations = conversationsHandler(conversations);
      const handleOnline = onlineResumeHandler(online);
      const handlers = {
        ...Object.fromEntries(['list','assess','cancel','decide'].map(name => ['fit/' + name, fitHandler(fit)])),
        ...Object.fromEntries(['list','generate','edit','cancel','send','resolve'].map(name => ['openings/' + name, openingsHandler(openings)])),
        ...Object.fromEntries(['list','configure','inspect','catalog','savePreferences','source','mapping','prepare','decide','run','reconcile','resolveUnknown','recompare','stop'].map(name => ['online/' + name, handleOnline])),
        ...Object.fromEntries(['list','collect','read','draft','resolve','remember','decline','restore','say','send','reconcile','generate','progress','trace','models','chooseModel','syncDrafts','cancelDrafting','edit','skip'].map(name => ['conversations/' + name, handleConversations])),
        ...Object.fromEntries(['list','collect','attachments','detail','prepare','run','reconcile','stop','end','controlled'].map(name => ['applications/' + name, handleApplications])),
        'materials/list': handleMaterials,
        'materials/parse': handleMaterials,
        'materials/save': handleMaterials,
        'materials/fact': handleMaterials,
        'materials/withdraw': handleMaterials,
        'boss/list': handleBoss,
        'boss/open': handleBoss,
        'boss/read': handleBoss,
        'boss/select': handleBoss,
        'today/list': handleToday,
        'today/remind': handleToday,
        'feedback/list': handleFeedback,
        'feedback/save': handleFeedback,
        'plans/list': handlePlans,
        'plans/save': handlePlans,
        'rules/save': handlePlans,
        'rules/model': handlePlans,
        'resumes/list': handleResumes,
        'resumes/import': handleResumes,
        'resumes/check': handleResumes,
        'reviews/list': handleReviews,
        'reviews/generate': handleReviews,
        'reviews/adopt': handleReviews,
        'reviews/cancel': handleReviews,
        'tasks/list': handleTasks,
        'tasks/create': handleTasks,
        'tasks/run': handleTasks,
        'tasks/pause': handleTasks,
        'tasks/cancel': handleTasks,
        'tasks/reconcile': handleTasks,
        'tasks/resolve': handleTasks,
        'ego/readiness': async () => {
          // Coalesce clicks; the metadata bridge cannot issue platform actions.
          readinessRequest ??= probeEgoReadiness({ retries: 0, timeoutMs: 5000, readOnlyHealth: createEgoHealthProbe() }).finally(() => { readinessRequest = null; });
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
              { principal: { kind: 'owner' } }, new URL(request.headers.get('origin') || 'http://' + request.headers.get('host')).origin);
            return Response.json({ type: 'server-response', rpcId: parsed.data.rpcId, result });
          },
        }));
      }
      unregister.push(ctx.connection.fetch.register({
        path: '/api/jobWorkbench/boss-fixture', methods: ['GET','POST'], requestBody: 'buffered',
        async fetch(request) {
          const url = new URL(request.url), job = url.searchParams.get('job'), kind = url.searchParams.get('kind');
          if (!['contact','online','attachment','jobs','attachments','detail','send','conversations','conversation','intent'].includes(kind) || !/^controlled-(alpha|beta|gamma)$/.test(job || '')) return new Response('invalid controlled target', { status: 400 });
          if (request.method === 'GET') return new Response(fixture.page(job, kind, url.searchParams.get('lease')), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
          try { return Response.json(await fixture.commit(await request.json())); } catch { return new Response('no active controlled scope', { status: 409 }); }
        },
      }));
      unregister.push(ctx.connection.fetch.register({
        path: '/api/jobWorkbench/controlled', methods: ['GET','POST'], requestBody: 'buffered',
        async fetch(request) {
          const url = new URL(request.url);
          const id = url.searchParams.get('id'), index = Number(url.searchParams.get('index'));
          if (!z.string().uuid().safeParse(id).success || !Number.isInteger(index) || index < 0 || index > 1) return new Response('invalid controlled target', { status: 400 });
          try {
            if (request.method === 'GET') return new Response(controlledPage(tasks.observation(id,index)), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
            const payload = await request.json();
            if (payload.id !== id || payload.index !== index) return new Response('target mismatch', { status: 400 });
            return Response.json(await tasks.commit(id,index));
          } catch (error) {
            if (error.code === 'tasks/controlled-failure') return Response.json({ ...tasks.observation(id,index), state:'failure' }, { status:409 });
            return new Response('controlled target unavailable', { status:409 });
          }
        },
      }));
      unregister.push(ctx.connection.fetch.register({
        path: '/api/jobWorkbench/online-fixture', methods: ['GET','POST'], requestBody: 'buffered',
        async fetch(request) {
          if(request.method==='GET')return new Response(onlineFixture.page(new URL(request.url).searchParams.get('lease')),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
          try{return Response.json(await onlineFixture.commit(await request.json()));}catch{return new Response('controlled online scope changed',{status:409});}
        },
      }));
      return async () => {
        try {
          for (const dispose of unregister) await dispose();
        } finally {
          await Promise.all([openings.close(), fit.close()]);
          await Promise.all([online.close(), conversations.close(), applications.close(), reviews.close(), tasks.close(), today.close()]);
          await materials.close();
          await Promise.all([boss.close(), fixture.close(), onlineFixture.close(), plans.close(), feedback.close(), resumes.close()]);
        }
      };
    });
  } catch (error) {
    await Promise.allSettled(unregister.map(dispose => Promise.resolve().then(dispose)));
    await Promise.allSettled([openings?.close(), fit?.close()]);
    await Promise.allSettled([online?.close(), onlineFixture?.close(), conversations?.close(), applications?.close(), today?.close(), boss?.close(), materials?.close(), tasks?.close(), reviews?.close(), plans?.close(), feedback.close(), resumes?.close(), fixture?.close()]);
    throw error;
  }
}
