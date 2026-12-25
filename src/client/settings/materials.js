const MEDIA = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const MESSAGES = { confirm: '事实已确认，可用于所选范围', withdraw: '已撤回后续引用，历史版本保留', save: '已另存资料版本' };

export const sourceName = source => source.kind === 'attachment' ? source.name : source.label;
export const factScope = ({ purpose, platform, context }) => [
  purpose === 'reply' ? '辅助回复' : '面试准备', { all: '全部平台', boss: 'BOSS 直聘', zhaopin: '智联招聘' }[platform] || platform, context === '*' ? '全部对话' : context,
].join(' · ');

/** Resume originals, their text drafts and the facts the owner confirmed from them. */
export function createMaterialsController({ callHost, render, loadToday }) {
  const resumes = { loaded: false, loading: false, importing: false, scope: null, records: [], error: '', message: '' };
  const state = {
    loaded: false, busy: false, error: '', message: '', materials: [], facts: [], reusable: [], editor: null,
    fact: { label: '', value: '', purpose: 'reply', platform: 'all', context: '' }, confirmed: false, supersedes: [],
  };
  const change = values => { Object.assign(state, values); render(); };
  const changeResumes = values => { Object.assign(resumes, values); render(); };

  async function load() {
    try { Object.assign(state, await callHost('materials/list', {}), { loaded: true }); }
    catch (error) { state.error = error.message; }
    render();
  }
  async function loadResumes() {
    changeResumes({ loading: true });
    try { const { scope, records } = await callHost('resumes/list', {}); Object.assign(resumes, { scope, records, loaded: true, error: '' }); }
    catch (error) { resumes.error = '附件列表载入失败，未替换任何版本。' + error.message; }
    changeResumes({ loading: false });
  }
  async function operate(operation, payload) {
    if (state.busy) return;
    change({ busy: true, error: '', message: '' });
    try {
      const value = await callHost('materials/' + operation, payload);
      if (['save', 'parse'].includes(operation)) Object.assign(state, { editor: { ...value }, confirmed: false });
      state.message = operation === 'parse' ? value.error || '已提取正文，尚未确认任何事实' : MESSAGES[operation];
      await load(); await loadToday();
    } catch (error) { state.error = error.message; }
    change({ busy: false });
  }
  const saved = () => state.materials.find(item => item.id === state.editor?.id && item.version === state.editor.version);
  const isDirty = () => !!state.editor && state.editor.text !== saved()?.text;

  return {
    resumes, state, load, loadResumes, isDirty,
    uploads: () => resumes.records.filter(item => item.origin === 'workbench-upload'),

    /**
     * Store an original and try to read its text.
     * @param previous - the version this file replaces; earlier versions stay available.
     * @returns the stored record, also when its text could not be read.
     */
    async importFile(file, previous) {
      if (resumes.importing || !file) return;
      const mediaType = MEDIA[file.name.split('.').pop().toLowerCase()];
      const problem = !resumes.loaded ? '请先载入附件保存范围。' : !file.size || file.size > 10 * 1024 * 1024 ? '文件不能为空且不能超过 10 MiB。' : !mediaType && '请选择 PDF、DOC 或 DOCX 简历原件。';
      if (problem) return changeResumes({ error: problem });
      changeResumes({ importing: true, error: '', message: '' });
      let record;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
        let binary = ''; for (let index = 0; index < bytes.length; index += 32768) binary += String.fromCharCode(...bytes.subarray(index, index + 32768));
        record = await callHost('resumes/import', { id: previous?.id || crypto.randomUUID(), expectedVersion: previous?.version || 0, name: file.name, mediaType, data: btoa(binary), sha256 });
        resumes.records = [record, ...resumes.records];
      } catch (error) { changeResumes({ importing: false, error: '附件导入未确认。已有版本保留，请重新载入核对。' + error.message }); return; }
      // The original is already saved: a parsing problem must not read as a failed import.
      try {
        const material = await callHost('materials/parse', { id: crypto.randomUUID(), reference: { id: record.id, version: record.version } });
        resumes.message = material.state === 'draft' ? `已导入「${record.name}」并读出正文。` : `已导入「${record.name}」，但正文未读出：${material.error}`;
      } catch (error) { resumes.message = `已导入「${record.name}」，但正文未读出：${error.message}`; }
      changeResumes({ importing: false });
      await load();
      return record;
    },

    parse: resume => operate('parse', { id: crypto.randomUUID(), reference: { id: resume.id, version: resume.version } }),
    select(id, version) { const value = state.materials.find(item => item.id === id && item.version === Number(version)); if (value) change({ editor: { ...value }, confirmed: false, supersedes: [] }); },
    selectLatest(id) { const value = state.materials.filter(item => item.id === id).sort((left, right) => right.version - left.version)[0]; if (value) change({ editor: { ...value }, confirmed: false, supersedes: [] }); },
    create() { change({ editor: { id: crypto.randomUUID(), version: 0, text: '', sourceLabel: '' }, error: '', message: '', confirmed: false, supersedes: [] }); },
    edit(values) { Object.assign(state.editor, values); change({ confirmed: false }); },
    save() { const { editor } = state; if (editor) return operate('save', { id: editor.id, expectedVersion: editor.version, text: editor.text, ...(editor.version ? {} : { sourceLabel: editor.sourceLabel }) }); },

    editFact(values) { Object.assign(state.fact, values); change({ confirmed: false }); },
    confirmFact(confirmed) { change({ confirmed }); },
    supersede(fact, on) { change({ supersedes: [...state.supersedes.filter(item => item.id !== fact.id), ...(on ? [{ id: fact.id, version: fact.version }] : [])] }); },
    canConfirm: () => state.confirmed && !!state.editor?.version && !isDirty() && !state.busy,
    saveFact() {
      const { editor, fact: { label, value, ...scope }, supersedes } = state;
      if (this.canConfirm()) return operate('confirm', { id: crypto.randomUUID(), expectedVersion: 0, material: { id: editor.id, version: editor.version }, label, value, scope, supersedes, confirmed: true });
    },
    withdraw: fact => operate('withdraw', { id: fact.id, expectedVersion: fact.version }),
  };
}
