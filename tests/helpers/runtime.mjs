import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const requireHost = createRequire(join(resolve(process.env.DSH_PACKAGE_ROOT), 'package.json'));
const host = name => import(pathToFileURL(requireHost.resolve('@deepseek-ai/' + name)).href);
const [{ Context }, { default: Storage }, { JsonStorageBackend }, { DomainFacility }, { LocalAttachmentStore }] = await Promise.all(['cordis', 'dsh-storage', 'dsh-storage-json', 'dsh-storage-domain', 'dsh-attachment-local'].map(host));
export const owner = { principal: { kind: 'owner' } };
export async function runtime(testContext) {
  const root = await mkdtemp(join(tmpdir(), 'job-workbench-material-account-'));
  const ctx = new Context(), storage = new Storage(ctx), backend = new JsonStorageBackend(join(root, 'storage'));
  storage.backend.register('json', backend);
  const facility = new DomainFacility(ctx, { backend: 'json' });
  const attachments = new LocalAttachmentStore(ctx, { dshHome: join(root, 'host') });
  const profile = { name: 'verification', dir: join(root, 'profile') }, stores = [];
  testContext.after(async () => {
    for (const store of stores.reverse()) await store.close();
    await facility.closeAll(); await backend.close();
    assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && root.includes('job-workbench-material-account-'));
    await rm(root, { recursive: true, force: true });
  });
  return { ctx, facility, profile, attachments, keep(store) { stores.push(store); return store; } };
}
