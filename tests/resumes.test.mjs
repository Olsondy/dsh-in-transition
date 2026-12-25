import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, unlink, chmod, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { openResumeStore, resumesHandler, MAX_RESUME_BYTES } from '../src/resume-store.js';
import { apply } from '../src/index.js';

assert.ok(process.env.DSH_PACKAGE_ROOT, 'Set DSH_PACKAGE_ROOT to the installed @deepseek-ai/dsh directory.');
const requireHost = createRequire(join(resolve(process.env.DSH_PACKAGE_ROOT), 'package.json'));
const host = name => import(pathToFileURL(requireHost.resolve(`@deepseek-ai/${name}`)).href);
const [{ Context }, { default: Storage }, { JsonStorageBackend }, { DomainFacility },
  { LocalAttachmentStore }, { AttachmentStore }] = await Promise.all(
  ['cordis', 'dsh-storage', 'dsh-storage-json', 'dsh-storage-domain', 'dsh-attachment-local', 'dsh-attachment'].map(host));
const owner = { principal: { kind: 'owner' } };
const { HostConnectionService } = await host('dsh-client-connection');
const target = { platform: 'boss', accountId: 'fixture-account-boss' };
const pdf = value => Buffer.from(`%PDF-1.4\n% Synthetic fixture only\n${value}\n%%EOF\n`);
function upload(data = pdf('first'), overrides = {}) {
  return { id: randomUUID(), expectedVersion: 0, name: 'resume.pdf', mediaType: 'application/pdf',
    data: data.toString('base64'), sha256: createHash('sha256').update(data).digest('hex'), ...overrides };
}
const reference = record => ({ id: record.id, version: record.version });
const check = (record, purpose = 'attachment-delivery', destination = target) => ({ reference: reference(record), purpose, target: destination });

test('authenticated Host import carrier streams a bounded request into the real runtime attachment service', async t => {
  const { runtime, profile } = await fixture(t);
  const live = runtime();
  live.ctx.provide('storageDomain', live.facility);
  live.ctx.provide('profileContext', profile);
  const connection = new HostConnectionService(live.ctx, [], {});
  let dispatches = 0;
  connection.rpc.intercept('/api', () => true, async () => { dispatches++; return { ok: true, value: 'core' }; });
  await apply(live.ctx);
  const carrier = connection.createSharedFetchHandler('/api');
  function wire(endpoint, payload, headers = {}) {
    return new Request('http://127.0.0.1/api/jobWorkbench/' + endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ type: 'client-request', rpcId: randomUUID(), method: 'jobWorkbench/' + endpoint, payload }),
    });
  }
  const input = upload();
  const response = await carrier.fetch(wire('resumes/import', input), owner);
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.result.ok, true);
  assert.equal(saved.result.value.contentDigest, 'sha256:' + input.sha256);
  const reopened = await (await carrier.fetch(wire('resumes/list', {}), owner)).json();
  assert.equal(reopened.result.value.records.length, 1);
  assert.equal(reopened.result.value.records[0].version, 1);
  assert.equal((await carrier.fetch(wire('resumes/list', {}), { principal: { kind: 'api' } })).status, 403);
  const tooLarge = await carrier.fetch(wire('resumes/import', upload(), { 'content-length': String(20 * 1024 * 1024) }), owner);
  assert.equal(tooLarge.status, 413);
  assert.equal(dispatches, 0, 'configuration and attachment routes never dispatch the core Agent gateway');
});

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'job-workbench-resumes-'));
  const runtimes = [];
  const profile = { name: 'verification', dir: join(root, 'profiles', 'verification') };
  function runtime() {
    const ctx = new Context();
    const storage = new Storage(ctx);
    const backend = new JsonStorageBackend(join(root, 'storages'));
    storage.backend.register('json', backend);
    const facility = new DomainFacility(ctx, { backend: 'json' });
    const attachments = new LocalAttachmentStore(ctx, { dshHome: join(root, 'host-home') });
    assert.ok(attachments instanceof AttachmentStore, 'Use the real mounted attachment service, not a file-write substitute.');
    const stores = [];
    let refuseWrites = false;
    const originalOpen = backend.kv.open.bind(backend.kv);
    backend.kv.open = async descriptor => {
      const unit = await originalOpen(descriptor);
      return new Proxy(unit, { get(object, key) {
        if (key === 'putRecord') return async (...args) => {
          if (refuseWrites) throw new Error('Synthetic backend refusal: private text must not escape');
          return object.putRecord(...args);
        };
        const value = Reflect.get(object, key);
        return typeof value === 'function' ? value.bind(object) : value;
      } });
    };
    const result = {
      ctx, backend, facility, attachments, refuseWrites(value) { refuseWrites = value; },
      async open(identity = profile, capability = attachments) {
        const store = await openResumeStore(facility, identity, capability);
        stores.push(store);
        return store;
      },
      async close() {
        for (const store of stores) await store.close();
        await facility.closeAll();
        await backend.close();
      },
    };
    runtimes.push(result);
    return result;
  }
  t.after(async () => {
    for (const instance of runtimes) await instance.close();
    const absolute = resolve(root);
    assert.ok(absolute.startsWith(resolve(tmpdir()) + sep) && absolute.includes('job-workbench-resumes-'));
    // attachment-local uses immutable read-only files; force cleanup stays within this verified temp root.
    await rm(absolute, { recursive: true, force: true });
  });
  return { root, profile, runtime };
}

async function allFiles(root) {
  const entries = await readdir(root, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? allFiles(join(root, entry.name)) : [join(root, entry.name)]))).flat();
}
function boundedPath(path, root) {
  const absolute = resolve(path);
  assert.ok(absolute.startsWith(resolve(root) + sep));
  return absolute;
}

test('actual runtime attachment bytes and domain metadata reopen with entirely new service instances', async t => {
  const { runtime, root } = await fixture(t);
  const first = runtime(), store = await first.open(), handler = resumesHandler(store);
  const bytes = pdf('private synthetic resume body');
  const input = upload(bytes);
  const saved = await handler('resumes/import', input, undefined, owner);
  assert.equal(saved.ok, true);
  assert.equal(saved.value.version, 1);
  assert.equal(saved.value.origin, 'workbench-upload');
  assert.equal(saved.value.contentDigest, 'sha256:' + input.sha256);
  assert.equal(saved.value.bytes, bytes.length);
  const resolved = await store.resolveAttachment(reference(saved.value), target);
  assert.equal(resolved.attachment.attachmentId, saved.value.contentDigest);
  const path = boundedPath(first.attachments.fileHostPath(resolved.attachment), root);
  assert.deepEqual(await readFile(path), bytes);
  const metadataFiles = await allFiles(join(root, 'storages'));
  const persisted = (await Promise.all(metadataFiles.map(path => readFile(path, 'utf8')))).join('\n');
  assert.ok(persisted.includes(input.sha256));
  assert.equal(persisted.includes(input.data), false);
  assert.equal(persisted.includes('private synthetic resume body'), false);
  await first.close();
  const second = runtime(), reopened = await second.open();
  assert.deepEqual(reopened.list().records, [saved.value]);
  assert.equal((await reopened.check(check(saved.value))).ready, true);
  const reopenedRef = await reopened.resolveAttachment(reference(saved.value), target);
  assert.deepEqual(await readFile(second.attachments.fileHostPath(reopenedRef.attachment)), bytes);
});

test('same-name versions append without replacing task references; an upload works across target accounts', async t => {
  const { runtime } = await fixture(t);
  const services = runtime(), store = await services.open();
  const first = await store.import(upload(pdf('version one')));
  const second = await store.import(upload(pdf('version two'), { id: first.id, expectedVersion: 1 }));
  assert.equal(first.name, second.name);
  assert.notEqual(first.contentDigest, second.contentDigest);
  assert.equal(second.version, 2);
  assert.equal(store.list().records.length, 2);
  const old = await store.resolveAttachment(reference(first), target);
  const next = await store.resolveAttachment(reference(second), { platform: 'zhilian', accountId: 'fixture-other-account' });
  assert.deepEqual(await readFile(services.attachments.fileHostPath(old.attachment)), pdf('version one'));
  assert.deepEqual(await readFile(services.attachments.fileHostPath(next.attachment)), pdf('version two'));
  await assert.rejects(store.import(upload(pdf('stale'), { id: first.id, expectedVersion: 1 })), { code: 'resumes/conflict' });
  const sameBytes = await store.import(upload(pdf('version two'), { id: first.id, expectedVersion: 2 }));
  assert.equal(sameBytes.version, 3);
  assert.equal(sameBytes.contentDigest, second.contentDigest, 'digest identity and explicit version identity are distinct');
  assert.equal((await store.check(check(first, 'attachment-delivery', { platform: 'zhilian', accountId: 'fixture-other-account' }))).ready, true);
});

test('same filename on an independent resume never merges identities; concurrent stale imports conflict', async t => {
  const { runtime } = await fixture(t);
  const store = await runtime().open();
  const input = upload();
  const outcomes = await Promise.allSettled([store.import(input), store.import(input)]);
  assert.equal(outcomes.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(outcomes.find(result => result.status === 'rejected').reason.code, 'resumes/conflict');
  const other = await store.import(upload());
  assert.notEqual(other.id, input.id);
  assert.equal(other.version, 1);
  assert.equal(store.list().records.length, 2);
});

test('profile-scoped metadata and reference lookup are isolated over a shared real attachment backend', async t => {
  const { runtime, profile } = await fixture(t);
  const services = runtime();
  const first = await services.open(), second = await services.open({ name: profile.name, dir: profile.dir + '-other' });
  const record = await first.import(upload());
  assert.equal(second.list().records.length, 0);
  await assert.rejects(second.resolveAttachment(reference(record), target), { code: 'resumes/not-found' });
  const independent = await second.import(upload(pdf('first'), { id: record.id }));
  assert.equal(independent.version, 1);
  await assert.rejects(services.open({ name: 'no-directory' }), { code: 'resumes/scope-unavailable' });
});

test('missing bytes remain blocked with newer same-name versions present, including after reopen', async t => {
  const { runtime, root } = await fixture(t);
  const services = runtime(), store = await services.open();
  const first = await store.import(upload(pdf('old source')));
  await store.import(upload(pdf('new source'), { id: first.id, expectedVersion: 1 }));
  const { attachment } = await store.resolveAttachment(reference(first), target);
  await unlink(boundedPath(services.attachments.fileHostPath(attachment), root));
  const result = await resumesHandler(store)('resumes/check', check(first), undefined, owner);
  assert.equal(result.error.code, 'resumes/bytes-missing');
  assert.equal(store.list().records.length, 2, 'list retains metadata and makes no byte-availability claim');
  await services.close();
  const reopened = await runtime().open();
  await assert.rejects(reopened.resolveAttachment(reference(first), target), { code: 'resumes/bytes-missing' });
  assert.equal((await reopened.check({ ...check(first), reference: { id: first.id, version: 2 } })).ready, true);
});

test('corruption is detected after streaming and never returns a usable reference', async t => {
  const { runtime, root } = await fixture(t);
  const services = runtime(), store = await services.open();
  const record = await store.import(upload());
  const { attachment } = await store.resolveAttachment(reference(record), target);
  const path = boundedPath(services.attachments.fileHostPath(attachment), root);
  await chmod(path, 0o600);
  await writeFile(path, pdf('other content'));
  await assert.rejects(store.check(check(record)), { code: 'resumes/integrity-failed' });
});

test('failed metadata durability publishes no version; retry succeeds without replacing older records', async t => {
  const { runtime } = await fixture(t);
  const services = runtime(), store = await services.open(), handler = resumesHandler(store);
  const first = await store.import(upload());
  services.refuseWrites(true);
  const next = upload(pdf('new content'), { id: first.id, expectedVersion: 1 });
  const result = await handler('resumes/import', next, undefined, owner);
  assert.equal(result.error.code, 'resumes/storage-failed');
  assert.equal(JSON.stringify(result).includes('private'), false);
  assert.deepEqual(store.list().records, [first]);
  services.refuseWrites(false);
  assert.equal((await store.import(next)).version, 2);
});

test('real runtime capability failures and unsupported providers cannot masquerade as filename imports', async t => {
  const { runtime, profile } = await fixture(t);
  const services = runtime();
  const noCapability = await services.open(profile, null);
  const result = await resumesHandler(noCapability)('resumes/import', upload(), undefined, owner);
  assert.equal(result.error.code, 'resumes/attachment-unavailable');
  assert.equal(noCapability.list().records.length, 0);
  await noCapability.close();
  const unsupported = new AttachmentStore(new Context());
  const unsupportedStore = await services.open(profile, unsupported);
  await assert.rejects(unsupportedStore.import(upload()), { code: 'resumes/attachment-unavailable' });
  await unsupportedStore.close();
  const actualSave = services.attachments.saveFile.bind(services.attachments);
  services.attachments.saveFile = async () => { throw new Error('Host failure containing sensitive path'); };
  const store = await services.open();
  const failed = await resumesHandler(store)('resumes/import', upload(), undefined, owner);
  assert.equal(failed.error.code, 'resumes/attachment-failed');
  assert.equal(JSON.stringify(failed).includes('sensitive'), false);
  assert.equal(store.list().records.length, 0);
  services.attachments.saveFile = actualSave;
  assert.equal((await store.import(upload())).version, 1);
});

test('a provider receipt without stored bytes or with a wrong digest never publishes metadata', async t => {
  const { runtime } = await fixture(t);
  const services = runtime(), store = await services.open();
  const actualSave = services.attachments.saveFile.bind(services.attachments);
  const input = upload(pdf('unpublished object'));
  services.attachments.saveFile = async () => ({ attachmentId: 'sha256:' + input.sha256,
    name: input.name, bytes: Buffer.from(input.data, 'base64').length });
  await assert.rejects(store.import(input), { code: 'resumes/bytes-missing' });
  assert.equal(store.list().records.length, 0);
  services.attachments.saveFile = async () => ({ attachmentId: 'sha256:' + '0'.repeat(64),
    name: input.name, bytes: Buffer.from(input.data, 'base64').length });
  await assert.rejects(store.import(input), { code: 'resumes/integrity-failed' });
  assert.equal(store.list().records.length, 0);
  services.attachments.saveFile = actualSave;
  assert.equal((await store.import(input)).version, 1);
});

test('canonical base64, format magic, extension, MIME, size and SHA-256 are checked before writes', async t => {
  const { runtime } = await fixture(t);
  const services = runtime(), store = await services.open(), handler = resumesHandler(store);
  const actualSave = services.attachments.saveFile.bind(services.attachments);
  let calls = 0;
  services.attachments.saveFile = async input => { calls++; return actualSave(input); };
  const invalid = [
    upload(Buffer.alloc(0)), upload(Buffer.alloc(MAX_RESUME_BYTES + 1, 65)),
    upload(Buffer.from('just a filename resume.pdf')), upload(pdf('ok'), { sha256: '0'.repeat(64) }),
    upload(pdf('ok'), { data: pdf('ok').toString('base64') + '\n' }),
    upload(pdf('ok'), { name: 'resume.doc', mediaType: 'application/msword' }),
    upload(pdf('ok'), { name: 'resume.txt' }), upload(pdf('ok'), { name: 'C:\\private\\resume.pdf' }),
    upload(pdf('ok'), { name: '../resume.pdf' }), upload(pdf('ok'), { mediaType: 'text/plain' }),
    { id: randomUUID(), expectedVersion: 0, name: 'filename-only.pdf' },
    upload(pdf('ok'), { raw: 'parsed text is not accepted' }),
  ];
  for (const input of invalid) {
    const result = await handler('resumes/import', input, undefined, owner);
    assert.equal(result.ok, false);
    assert.ok(result.error.code.startsWith('resumes/'));
  }
  assert.equal(calls, 0);
  assert.equal(store.list().records.length, 0);
  const doc = Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(504)]);
  assert.equal((await store.import(upload(doc, { name: 'resume.doc', mediaType: 'application/msword' }))).bytes, doc.length);
  // Container-signature admission is intentionally separate from document readability.
  const docx = Buffer.from('504b0304' + '00'.repeat(26), 'hex');
  const docxRecord = await store.import(upload(docx, { name: 'resume.docx',
    mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
  assert.equal(docxRecord.bytes, docx.length);
  assert.equal((await store.check(check(docxRecord))).ready, true);
  await assert.rejects(store.check(check(docxRecord, 'online-sync')), { code: 'resumes/content-unavailable' });
  const max = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(MAX_RESUME_BYTES - 5, 65)]);
  assert.equal((await store.import(upload(max))).bytes, MAX_RESUME_BYTES);
});

test('attachment delivery never requires parsed text; online synchronization and reply have independent prerequisites', async t => {
  const { runtime } = await fixture(t);
  const store = await runtime().open();
  const record = await store.import(upload());
  assert.equal((await store.check(check(record))).ready, true);
  await assert.rejects(store.check(check(record, 'online-sync')), { code: 'resumes/content-unavailable' });
  await assert.rejects(store.check(check(record, 'reply')), { code: 'resumes/facts-required' });
  assert.equal((await store.check(check(record))).ready, true);
});

test('only trusted Host observations can record platform sources; account identity and fresh exact versions are required', async t => {
  const { runtime } = await fixture(t);
  const services = runtime(), store = await services.open(), handler = resumesHandler(store);
  const observed = { id: randomUUID(), expectedVersion: 0, name: 'platform.pdf',
    ...target, attachmentId: 'fixture-platform-attachment', version: 'fixture-platform-v1', observedAt: new Date().toISOString() };
  for (const accountId of [undefined, '', '   ', 'fake', 'unknown', '0']) {
    assert.throws(() => store.recordPlatformAttachment({ ...observed, accountId }), { code: 'resumes/invalid' });
  }
  assert.equal((await handler('resumes/platform/record', observed, undefined, owner)).error.code, 'resumes/not-found');
  const actualSave = services.attachments.saveFile.bind(services.attachments);
  services.attachments.saveFile = () => { throw new Error('Platform references must not download or re-upload'); };
  const record = await store.recordPlatformAttachment(observed);
  assert.equal(record.origin, 'platform-attachment');
  assert.equal(record.contentDigest, null, 'unknown bytes must not gain an invented content digest');
  assert.equal(record.accountId, observed.accountId);
  assert.equal(record.observedAt, observed.observedAt);
  await assert.rejects(store.check(check(record)), { code: 'resumes/platform-observation-required' });
  await assert.rejects(store.check(check(record, 'attachment-delivery', { ...target, accountId: 'fixture-other-account' })), { code: 'resumes/account-mismatch' });
  await assert.rejects(store.check(check(record), undefined, async () => ({ available: true, ...target,
    attachmentId: observed.attachmentId, version: 'fixture-newer-v2' })), { code: 'resumes/platform-source-unavailable' });
  const fresh = async () => ({ available: true, ...target, attachmentId: observed.attachmentId, version: observed.version });
  assert.equal((await store.check(check(record), undefined, fresh)).ready, true);
  assert.equal((await resumesHandler(store, fresh)('resumes/check', check(record), undefined, owner)).value.ready, true);
  await assert.rejects(store.check(check(record, 'online-sync'), undefined, fresh), { code: 'resumes/content-unavailable' });
  await assert.rejects(store.recordPlatformAttachment({ ...observed, expectedVersion: 1, accountId: 'fixture-other-account' }), { code: 'resumes/source-mismatch' });
  const next = await store.recordPlatformAttachment({ ...observed, expectedVersion: 1, version: 'fixture-platform-v2' });
  assert.equal(next.version, 2);
  const old = await store.resolveAttachment(reference(record), target, undefined, fresh);
  assert.equal(old.version, observed.version);
  services.attachments.saveFile = actualSave;
});

test('list and handler never reveal raw bytes, content, provider references or Host paths; owner authentication fails closed', async t => {
  const { runtime } = await fixture(t);
  const store = await runtime().open(), handler = resumesHandler(store), input = upload(pdf('sensitive synthetic text'));
  await store.import(input);
  const response = await handler('resumes/list', {}, undefined, owner);
  const json = JSON.stringify(response);
  for (const forbidden of [input.data, 'sensitive synthetic text', 'attachmentId', 'host-home', 'raw', 'parsed']) {
    assert.equal(json.includes(forbidden), false);
  }
  response.value.records[0].name = 'tampered response';
  assert.equal(store.list().records[0].name, input.name);
  for (const endpoint of ['resumes/list', 'resumes/import', 'resumes/check']) {
    for (const peer of [undefined, { principal: { kind: 'api' } }]) {
      const result = await handler(endpoint, input, undefined, peer);
      assert.equal(result.error.code, 'resumes/forbidden');
    }
  }
});

test('cancellation and closed lifecycle do not publish fake imports or change pinned references', async t => {
  const { runtime } = await fixture(t);
  const services = runtime(), store = await services.open(), controller = new AbortController();
  controller.abort();
  const rejected = await resumesHandler(store)('resumes/import', upload(), controller.signal, owner);
  assert.equal(rejected.error.code, 'resumes/cancelled');
  assert.equal(store.list().records.length, 0);
  const actualSave = services.attachments.saveFile.bind(services.attachments);
  const during = new AbortController();
  services.attachments.saveFile = async input => { const ref = await actualSave(input); during.abort(); return ref; };
  await assert.rejects(store.import(upload(), during.signal), { code: 'resumes/cancelled' });
  assert.equal(store.list().records.length, 0);
  services.attachments.saveFile = actualSave;
  const pending = store.import(upload());
  const closing = store.close();
  assert.equal((await pending).version, 1, 'close drains previously accepted writes');
  await closing;
  await store.close();
  assert.throws(() => store.list(), { code: 'resumes/unavailable' });
  assert.throws(() => store.import(upload()), { code: 'resumes/unavailable' });
});

test('Client import parses the saved original, selects it on the jobs tab and keeps it when parsing fails',async()=>{
  const {readFile}=await import('node:fs/promises'),{runInNewContext}=await import('node:vm');
  const client=await readFile(new URL('../src/client.js',import.meta.url),'utf8'),source=client.match(/async function importResume\([\s\S]*?\n      }/)[0];
  for(const [parse,expected] of [[async()=>({state:'draft'}),/读出正文/],[async()=>({state:'unreadable',error:'扫描图片'}),/未读出：扫描图片/],[async()=>{throw Error('忙');},/未读出：忙/]]){
    const resumesState={loaded:true,records:[],error:'',message:'',appendTo:null},applicationState={attachment:'',approved:true},calls=[];
    const context={resumesState,applicationState,state:{tab:'jobs'},disposed:false,render(){},loadMaterials:async()=>{},crypto,btoa,Uint8Array,String,callHost:async(endpoint,payload)=>{calls.push(endpoint);return endpoint==='resumes/import'?{id:'saved',version:1,name:payload.name}:parse();}};
    await runInNewContext('('+source+')',context)({name:'a.pdf',size:4,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer});
    assert.deepEqual(calls,['resumes/import','materials/parse']);assert.equal(resumesState.error,'');assert.match(resumesState.message,expected);assert.equal(resumesState.records.length,1);assert.equal(applicationState.attachment,'saved:1');assert.equal(applicationState.approved,false);assert.equal(resumesState.importing,false);
  }
});
