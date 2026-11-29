window.__ModuleLoader__.load({
  id: '@local/job-workbench',
  factory(require) {
    const R = require('react'), h = R.createElement;
    const css = `
.jw{height:100%;min-height:0;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;scrollbar-color:var(--dsw-alias-border-l2) transparent;--jw-line:var(--dsw-alias-border-l1)}
.jw *{box-sizing:border-box}.jw ::selection{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.jw button,.jw input,.jw select,.jw textarea{font:inherit;color:inherit;accent-color:var(--dsw-alias-brand-primary);caret-color:var(--dsw-alias-brand-primary)}
.jw button{cursor:pointer}.jw button:disabled{cursor:default;opacity:.45}.jw :focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px}
.jw button{transition:background .16s ease-out,border-color .16s ease-out}.jw button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.jw-head{padding:24px 32px 0;border-bottom:1px solid var(--jw-line);background:var(--dsw-alias-bg-layer-1)}
.jw-top,.jw-row,.jw-between{display:flex;align-items:center;gap:12px}.jw-between{justify-content:space-between}.jw-wrap{flex-wrap:wrap}.jw h1{font-size:24px;line-height:1.3;margin:0;font-weight:650;letter-spacing:-.025em}.jw h2{font-size:18px;margin:0 0 6px;font-weight:620}.jw h3{font-size:15px;margin:0 0 4px;font-weight:620}.jw p{margin:0 0 12px}.jw-sub,.jw small{color:var(--dsw-alias-label-secondary)}.jw-sub{font-size:13px}.jw small{font-size:12px}.jw-title-icon{width:40px;height:40px;color:var(--dsw-alias-brand-primary);display:grid;place-items:center;background:var(--dsw-alias-bg-layer-2);border-radius:12px}
.jw-btn{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);border-radius:7px;padding:7px 12px;min-height:36px;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;text-decoration:none}.jw .jw-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:600}.jw .jw-primary:hover:not(:disabled){background:var(--dsw-alias-brand-primary);filter:brightness(.92)}.jw-ghost{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:6px;display:inline-flex;align-items:center;gap:6px}
.jw-badge{font-size:11px;line-height:1.7;border-radius:5px;background:var(--dsw-alias-bg-layer-2);padding:2px 7px;white-space:nowrap;color:var(--dsw-alias-label-secondary)}.jw-badge.warn{color:var(--dsw-alias-state-warn-primary)}.jw-badge.good{color:var(--dsw-alias-state-success-primary)}.jw-badge.brand{color:var(--dsw-alias-brand-primary)}
.jw-notice{margin:18px 0 0;font-size:12px;color:var(--dsw-alias-label-secondary);display:flex;gap:8px;align-items:center}.jw-nav{display:flex;gap:24px;margin-top:18px;overflow-x:auto}.jw-nav button{flex-shrink:0;border:0;border-bottom:2px solid transparent;padding:12px 0;background:transparent;color:var(--dsw-alias-label-secondary)}.jw-nav button[aria-selected=true]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:600}.jw-count{font-size:11px;margin-left:7px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}
.jw-body{max-width:1460px;margin:auto;padding:28px 32px 40px}.jw-grid{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(270px,1fr);gap:24px}.jw-surface{border:1px solid var(--jw-line);border-radius:12px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}.jw-pad{padding:20px}.jw-section{margin-bottom:26px}.jw-sectionhead{margin-bottom:16px}.jw-item{padding:18px 20px;border-top:1px solid var(--jw-line);display:flex;align-items:flex-start;gap:14px}.jw-item:first-child{border-top:0}.jw-item>div.jw-grow{min-width:0;flex:1}.jw-item p{font-size:13px;color:var(--dsw-alias-label-secondary);margin:4px 0 10px}.jw-symbol{width:34px;height:34px;flex-shrink:0;display:grid;place-items:center;background:var(--dsw-alias-bg-layer-2);border-radius:9px;color:var(--dsw-alias-label-secondary)}.jw-time{font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}.jw-divider{border:0;border-top:1px solid var(--jw-line);margin:18px 0}.jw-link{border:0;background:transparent;color:var(--dsw-alias-brand-primary);padding:0;text-align:left;font-weight:550}.jw-timeline{display:grid;grid-template-columns:44px 1fr;gap:12px;margin-top:20px}.jw-timeline time{font-variant-numeric:tabular-nums;font-size:13px;color:var(--dsw-alias-label-secondary)}
.jw-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:18px}.jw input:not([type=checkbox]),.jw select,.jw textarea{border:1px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-base);padding:8px 10px;min-width:0}.jw textarea{width:100%;resize:vertical;min-height:130px;line-height:1.8}.jw input::placeholder,.jw textarea::placeholder{color:var(--dsw-alias-label-secondary)}.jw-search{flex:1;max-width:340px}.jw-fields{display:grid;grid-template-columns:1fr 1fr;gap:16px}.jw-field{display:flex;flex-direction:column;gap:6px;font-size:13px}.jw-field.wide{grid-column:1/-1}.jw-checkbox{display:inline-flex;align-items:center;gap:8px;min-height:32px}.jw-split{display:grid;grid-template-columns:minmax(240px,.85fr) minmax(0,1.5fr);gap:20px}.jw-chatlist button{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--jw-line);border-radius:0;padding:18px;background:transparent}.jw-chatlist button[aria-pressed=true]{background:var(--dsw-alias-bg-layer-2);box-shadow:inset 2px 0 var(--dsw-alias-brand-primary)}.jw-chatlist button:last-child{border-bottom:0}.jw-chat{display:flex;flex-direction:column;gap:16px;margin:24px 0}.jw-bubble{max-width:90%;padding:12px 15px;background:var(--dsw-alias-bg-layer-2);border-radius:10px;white-space:pre-wrap;font-size:13px}.jw-bubble.mine{margin-left:auto;background:var(--dsw-alias-bg-base);border:1px solid var(--jw-line)}.jw-tagline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.jw-empty{padding:40px 24px;text-align:center;color:var(--dsw-alias-label-secondary)}.jw-tablewrap{overflow:auto}.jw table{width:100%;border-collapse:collapse;font-size:13px}.jw th{text-align:left;font-size:12px;color:var(--dsw-alias-label-secondary);font-weight:500;padding:12px 16px;background:var(--dsw-alias-bg-layer-2);white-space:nowrap}.jw td{padding:17px 16px;border-top:1px solid var(--jw-line);vertical-align:middle}.jw td:nth-child(3){font-variant-numeric:tabular-nums;white-space:nowrap}.jw-table-actions{display:flex;gap:10px;align-items:center}.jw-state{padding:12px 16px;margin-bottom:18px;border:1px solid var(--jw-line);border-radius:8px;font-size:13px;background:var(--dsw-alias-bg-layer-2)}.jw-rule{font-size:13px;padding:12px 0;border-top:1px solid var(--jw-line)}.jw-task{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:center;padding:20px;border-top:1px solid var(--jw-line)}.jw-task:first-child{border-top:0}.jw-switch{width:42px;height:24px;border-radius:20px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);padding:3px;display:inline-flex;align-items:center}.jw-switch span{width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-secondary);display:block;transition:transform .16s ease-out}.jw-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}.jw-switch[aria-checked=true] span{transform:translateX(17px);background:var(--dsw-alias-bg-base)}.jw-footer{margin-top:28px;font-size:12px;color:var(--dsw-alias-label-secondary)}.jw-result{white-space:pre-wrap;font-size:13px;line-height:1.9}.jw svg{flex-shrink:0}
@media(max-width:1050px){.jw-grid{grid-template-columns:1fr}.jw-split{grid-template-columns:minmax(200px,.8fr) minmax(0,1.3fr)}.jw-head{padding:20px 22px 0}.jw-body{padding:22px}.jw-nav{gap:18px}}
@media(max-width:650px){.jw-head{padding:18px 16px 0}.jw-body{padding:20px 16px}.jw h1{font-size:21px}.jw-top{align-items:flex-start;flex-wrap:wrap}.jw-top>.jw-row:last-child{margin-left:auto}.jw-nav{gap:20px}.jw-split,.jw-fields{grid-template-columns:1fr}.jw-field.wide{grid-column:auto}.jw-item{padding:16px 14px}.jw-grid{gap:18px}.jw-item .jw-btn{padding:6px 9px}.jw-item .jw-symbol{display:none}.jw-toolbar input{max-width:none;width:100%}.jw-search{flex-basis:100%}.jw-pad{padding:16px}.jw-task{padding:16px}}

.jw-grow{min-width:0;flex:1}.jw-section-actions{margin-top:16px}.jw-steps{list-style:none;margin:0;padding:0}.jw-setup-step{display:flex;align-items:center;gap:16px;padding:24px;border-top:1px solid var(--jw-line)}.jw-setup-step:first-child{border-top:0}.jw-setup-step p{margin:5px 0 0;max-width:62ch}.jw-step-number{width:30px;height:30px;flex-shrink:0;display:grid;place-items:center;border:1px solid var(--dsw-alias-border-l2);border-radius:50%;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}.jw-account-row{display:flex;align-items:center;gap:20px;padding:18px 0;border-top:1px solid var(--jw-line)}.jw-account-row h3{margin:0}.jw-inline-empty{padding:22px 0;color:var(--dsw-alias-label-secondary)}.jw-inline-empty h3{color:var(--dsw-alias-label-primary)}.jw-source-policy{padding-bottom:18px}.jw-source-policy p{margin:4px 0 0;max-width:65ch}.jw-sync-list{border-top:1px solid var(--jw-line)}.jw-sync-row{padding:22px 0;border-bottom:1px solid var(--jw-line);display:grid;gap:14px}.jw-sync-row .jw-field{max-width:520px}.jw-sync-row p{margin:0}.jw-source-result{overflow-wrap:anywhere;font-size:13px}.jw-source-result strong{display:block;font-weight:600}.jw-field-error{font-size:13px;color:var(--dsw-alias-state-warn-primary);margin:10px 0}.jw-setup-footer{padding:6px 0 20px;gap:16px}.jw-fieldset{border:0;margin:0;padding:0;min-width:0;font-size:13px}.jw-task-targets{list-style:none;margin:14px 0;padding:0}.jw-task-targets li{padding:14px 0;border-top:1px solid var(--jw-line)}.jw-sync-job{padding:20px 0;border-top:1px solid var(--jw-line)}.jw-sync-job:first-child{border-top:0}.jw-sync-job h3{margin:0}.jw select{max-width:100%}.jw p,.jw .jw-sub,.jw small{overflow-wrap:anywhere}.jw-section:focus{outline:none}.jw-section:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:4px}
@media(max-width:650px){.jw-setup-step{padding:18px 16px;gap:12px;flex-wrap:wrap}.jw-setup-step>.jw-btn{margin-left:42px}.jw-account-row{flex-wrap:wrap}.jw-account-row .jw-grow{flex-basis:60%}.jw-source-policy{align-items:flex-start}.jw-source-policy>div{flex:1;min-width:0}.jw-task{grid-template-columns:1fr}.jw-setup-footer>.jw-btn{width:100%}}
.jw-setup-footer{position:sticky;bottom:0;padding:16px 0;background:var(--dsw-alias-bg-layer-1);border-top:1px solid var(--jw-line);z-index:1}
@media(prefers-reduced-motion:reduce){.jw *{transition:none!important;scroll-behavior:auto!important}}
`;
    const paths = { bag:'M7 7V4h10v3M3 7h18v14H3zM3 12l9 4 9-4M12 13v5', inbox:'M3 4h18v16H3zM3 14h5l2 3h4l2-3h5', arrow:'M5 12h14M13 6l6 6-6 6', chat:'M21 11a8 8 0 0 1-8 8H5l-3 3V11a9 9 0 0 1 19 0Z', calendar:'M7 2v5M17 2v5M3 10h18M3 5h18v16H3z', bolt:'m13 2-9 12h7l-1 8 10-12h-7z', check:'m5 12 4 4L19 6', plus:'M12 5v14M5 12h14', close:'m6 6 12 12M18 6 6 18', search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0', note:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h5', sliders:'M4 7h16M4 17h16M8 4v6M16 14v6' };
    function Icon({name='bag',size=18}){return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[name]||paths.bag}));}
    const jobsSeed = [
      {id:1,company:'云岫科技',role:'高级前端工程师',pay:'25–35K · 14薪',place:'上海',platform:'BOSS 直聘',stage:'沟通中',reason:'React 与复杂业务经验匹配，需确认团队职责',skills:'React / TypeScript / 性能优化'},
      {id:2,company:'拾光智能',role:'AI 应用开发工程师',pay:'28–40K · 14薪',place:'杭州',platform:'智联招聘',stage:'待确认投递',reason:'方向接近，需进一步确认 Agent 项目经验要求',skills:'AI 应用 / Node.js / Agent'},
      {id:3,company:'远山数字',role:'前端研发工程师',pay:'22–32K · 13薪',place:'远程',platform:'BOSS 直聘',stage:'待跟进',reason:'已沟通三天，建议询问简历评估进展',skills:'Vue / TypeScript / 工程化'},
      {id:4,company:'青禾软件',role:'前端技术专家',pay:'30–45K · 15薪',place:'北京',platform:'智联招聘',stage:'待确认投递',reason:'技术方向相关，需确认管理职责和办公方式',skills:'React / 架构 / 团队协作'}
    ];
    const messages = [
      {id:1,company:'云岫科技',person:'林女士 · 招聘负责人',platform:'BOSS 直聘',role:'高级前端工程师',status:'需要你决定',text:'你好，方便告知目前的期望薪资，以及最快可以到岗的时间吗？',hint:'期望薪资与到岗时间尚未设置，AI 暂停回复，等待你的决定。',draft:'您好，感谢关注。我对这个岗位很感兴趣，想先了解一下团队目前的业务方向和岗位职责。'},
      {id:2,company:'拾光智能',person:'陈先生 · 招聘经理',platform:'智联招聘',role:'AI 应用开发工程师',status:'AI 可回复',text:'你好，想了解你是否有 TypeScript 和 React 相关经验？',hint:'演示资料中有 React / TypeScript 项目经历，可据此准备常规回复。',draft:'您好，有的。我有 React 和 TypeScript 项目经验，可以进一步介绍相关项目。也想了解这个岗位中 AI 应用开发的具体工作内容。'},
      {id:3,company:'远山数字',person:'周女士 · HR',platform:'BOSS 直聘',role:'前端研发工程师',status:'建议跟进',text:'简历收到啦，我先和业务负责人沟通一下。',hint:'距离上一条沟通已三天，可礼貌询问进展。',draft:'您好，想跟进一下前端研发岗位的评估进展。如果需要补充项目资料，我可以配合提供。谢谢。'}
    ];
    function useFeedback(ctx) {
      const fresh = () => ({id:crypto.randomUUID(),company:'',role:'',round:'',raw:'',saved:null,scopeConfirmed:false});
      const fromRecord = record => ({...record,saved:record,latestSaved:record,scopeConfirmed:true});
      const matches = (draft, record) => !!record && ['company','role','round','raw'].every(key=>draft[key]===record[key]);
      const dirty = draft => draft.saved ? !matches(draft,draft.saved) : ['company','role','round','raw'].some(key=>!!draft[key]);
      const [state,setState]=R.useState(()=>{const draft=fresh();return {selected:draft.id,drafts:{[draft.id]:draft}};});
      const [scope,setScope]=R.useState(null);
      const consent=state.drafts[state.selected].scopeConfirmed;
      const [loading,setLoading]=R.useState(true),[loaded,setLoaded]=R.useState(false);
      const [saving,setSaving]=R.useState(false),[error,setError]=R.useState(''),[message,setMessage]=R.useState('');
      const mounted=R.useRef(true),initialLoaded=R.useRef(false),generation=R.useRef(0),requests=R.useRef(new Set());
      const call=R.useCallback(async(endpoint,payload)=>{
        const controller=new AbortController();
        requests.current.add(controller);
        try {
          const result=await ctx.connection.rpc.call('/api','jobWorkbench/'+endpoint,payload,controller.signal);
          if(!result.ok)throw new Error(result.error.message);
          return result.value;
        } finally { requests.current.delete(controller); }
      },[ctx]);
      const reload=R.useCallback(async()=>{
        const requestGeneration=++generation.current;
        setLoading(true);setError('');setMessage('');
        try {
          const result=await call('feedback/list',{});
          if(!mounted.current||requestGeneration!==generation.current)return;
          const first=!initialLoaded.current;
          initialLoaded.current=true;
          setScope(result.scope);setLoaded(true);
          setState(current=>{
            const drafts={...current.drafts};
            for(const record of result.records){
              const local=drafts[record.id];
              if(local?.saved&&record.revision<local.saved.revision)continue;
              // Reconcile an acknowledged-lost save without discarding subsequent edits.
              drafts[record.id]=!local||!dirty(local)||matches(local,record)
                ?fromRecord(record):{...local,latestSaved:record};
            }
            const selectedDraft=current.drafts[current.selected];
            if(first&&result.records.length&&!selectedDraft.saved&&!dirty(selectedDraft)){
              delete drafts[current.selected];
              return {selected:result.records[0].id,drafts};
            }
            return {...current,drafts};
          });
        } catch (failure) {
          if(mounted.current&&requestGeneration===generation.current)setError('手记载入失败，当前草稿未改动。'+failure.message);
        } finally {
          if(mounted.current&&requestGeneration===generation.current)setLoading(false);
        }
      },[call]);
      R.useEffect(()=>{
        mounted.current=true;
        reload();
        const stop=ctx.on('connection/reset',()=>reload());
        return ()=>{
          mounted.current=false;stop();
          for(const request of requests.current)request.abort();
        };
      },[ctx,reload]);
      const update=(key,value)=>setState(current=>({...current,drafts:{
        ...current.drafts,[current.selected]:{...current.drafts[current.selected],[key]:value}
      }}));
      async function save(){
        const draft=state.drafts[state.selected];
        if(saving||!loaded||!consent||!draft.raw.trim())return;
        setSaving(true);setError('');setMessage('');
        try {
          const record=await call('feedback/save',{
            id:draft.id,company:draft.company,role:draft.role,round:draft.round,raw:draft.raw,
            expectedRevision:draft.saved?.revision??0,scopeConfirmed:consent
          });
          if(!mounted.current)return;
          setState(current=>({...current,drafts:{...current.drafts,[record.id]:{
            ...current.drafts[record.id],saved:record,latestSaved:record
          }}}));
          setMessage('原始手记已保存至 DSH，刷新或重新打开后可继续查看。');
        } catch (failure) {
          if(mounted.current)setError('保存未确认，当前草稿已保留。'+failure.message);
        } finally { if(mounted.current)setSaving(false); }
      }
      function create(){
        const draft=fresh();
        setState(current=>({selected:draft.id,drafts:{...current.drafts,[draft.id]:draft}}));
        setError('');setMessage('');
      }
      function select(id){setState(current=>({...current,selected:id}));setError('');setMessage('');}
      function restore(){
        setState(current=>{
          const draft=current.drafts[current.selected],record=draft.latestSaved??draft.saved;
          return record?{...current,drafts:{...current.drafts,[draft.id]:fromRecord(record)}}:current;
        });
        setError('');setMessage('已恢复已保存的原始手记。');
      }
      return {...state,scope,consent,setConsent:value=>update('scopeConfirmed',value),loading,loaded,saving,error,message,
        current:state.drafts[state.selected],isDirty:dirty(state.drafts[state.selected]),
        update,save,create,select,restore,reload};
    }
    return {inject:['slots','locale','layout','connection'],apply(ctx){
      const texts = {
  "云岫科技": "云岫科技",
  "高级前端工程师": "高级前端工程师",
  "25–35K · 14薪": "25–35K · 14薪",
  "上海": "上海",
  "BOSS 直聘": "BOSS 直聘",
  "沟通中": "沟通中",
  "React 与复杂业务经验匹配，需确认团队职责": "React 与复杂业务经验匹配，需确认团队职责",
  "React / TypeScript / 性能优化": "React / TypeScript / 性能优化",
  "拾光智能": "拾光智能",
  "AI 应用开发工程师": "AI 应用开发工程师",
  "28–40K · 14薪": "28–40K · 14薪",
  "杭州": "杭州",
  "智联招聘": "智联招聘",
  "待确认投递": "待确认投递",
  "方向接近，需进一步确认 Agent 项目经验要求": "方向接近，需进一步确认 Agent 项目经验要求",
  "AI 应用 / Node.js / Agent": "AI 应用 / Node.js / Agent",
  "远山数字": "远山数字",
  "前端研发工程师": "前端研发工程师",
  "22–32K · 13薪": "22–32K · 13薪",
  "远程": "远程",
  "待跟进": "待跟进",
  "已沟通三天，建议询问简历评估进展": "已沟通三天，建议询问简历评估进展",
  "Vue / TypeScript / 工程化": "Vue / TypeScript / 工程化",
  "青禾软件": "青禾软件",
  "前端技术专家": "前端技术专家",
  "30–45K · 15薪": "30–45K · 15薪",
  "北京": "北京",
  "技术方向相关，需确认管理职责和办公方式": "技术方向相关，需确认管理职责和办公方式",
  "React / 架构 / 团队协作": "React / 架构 / 团队协作",
  "林女士 · 招聘负责人": "林女士 · 招聘负责人",
  "需要你决定": "需要你决定",
  "你好，方便告知目前的期望薪资，以及最快可以到岗的时间吗？": "你好，方便告知目前的期望薪资，以及最快可以到岗的时间吗？",
  "期望薪资与到岗时间尚未设置，AI 暂停回复，等待你的决定。": "期望薪资与到岗时间尚未设置，AI 暂停回复，等待你的决定。",
  "您好，感谢关注。我对这个岗位很感兴趣，想先了解一下团队目前的业务方向和岗位职责。": "您好，感谢关注。我对这个岗位很感兴趣，想先了解一下团队目前的业务方向和岗位职责。",
  "陈先生 · 招聘经理": "陈先生 · 招聘经理",
  "AI 可回复": "AI 可回复",
  "你好，想了解你是否有 TypeScript 和 React 相关经验？": "你好，想了解你是否有 TypeScript 和 React 相关经验？",
  "演示资料中有 React / TypeScript 项目经历，可据此准备常规回复。": "演示资料中有 React / TypeScript 项目经历，可据此准备常规回复。",
  "您好，有的。我有 React 和 TypeScript 项目经验，可以进一步介绍相关项目。也想了解这个岗位中 AI 应用开发的具体工作内容。": "您好，有的。我有 React 和 TypeScript 项目经验，可以进一步介绍相关项目。也想了解这个岗位中 AI 应用开发的具体工作内容。",
  "周女士 · HR": "周女士 · HR",
  "建议跟进": "建议跟进",
  "简历收到啦，我先和业务负责人沟通一下。": "简历收到啦，我先和业务负责人沟通一下。",
  "距离上一条沟通已三天，可礼貌询问进展。": "距离上一条沟通已三天，可礼貌询问进展。",
  "您好，想跟进一下前端研发岗位的评估进展。如果需要补充项目资料，我可以配合提供。谢谢。": "您好，想跟进一下前端研发岗位的评估进展。如果需要补充项目资料，我可以配合提供。谢谢。",
  "求职工作台": "求职工作台",
  "今日推进": "今日推进",
  "沟通收件箱": "沟通收件箱",
  "岗位与投递": "岗位与投递",
  "面试与复盘": "面试与复盘",
  "自动任务": "自动任务",
  "交互原型": "交互原型",
  "全部平台": "全部平台",
  "前端 / AI 应用开发": "前端 / AI 应用开发",
  "不限": "不限",
  "待设置": "待设置",
  "整理消息与常规回复": "整理消息与常规回复",
  "每 30 分钟": "每 30 分钟",
  "选择岗位": "选择岗位",
  "岗位 / 公司": "岗位 / 公司",
  "薪资": "薪资",
  "平台 / 地区": "平台 / 地区",
  "进展": "进展",
  "操作": "操作",
  "查看匹配理由": "查看匹配理由",
  "查看沟通": "查看沟通",
  "没有符合条件的岗位，试试其他平台或关键词。": "没有符合条件的岗位，试试其他平台或关键词。",
  "回复薪资与到岗时间": "回复薪资与到岗时间",
  "云岫科技 · 高级前端工程师": "云岫科技 · 高级前端工程师",
  "招聘方正在等待答复。这两项需要你决定，AI 已暂停回复。": "招聘方正在等待答复。这两项需要你决定，AI 已暂停回复。",
  "查看对话": "查看对话",
  "补上刚结束的面试反馈": "补上刚结束的面试反馈",
  "云岫科技 · 技术一面": "云岫科技 · 技术一面",
  "趁记忆还清楚，写下被问到的问题、回答和你的感受。": "趁记忆还清楚，写下被问到的问题、回答和你的感受。",
  "已保存反馈": "已保存反馈",
  "待复盘": "待复盘",
  "填写反馈": "填写反馈",
  "确认下一批投递": "确认下一批投递",
  "拾光智能、青禾软件": "拾光智能、青禾软件",
  "有两个演示岗位等待你评估，查看理由后再决定是否投递。": "有两个演示岗位等待你评估，查看理由后再决定是否投递。",
  "评估岗位": "评估岗位",
  "跟进三天前的沟通": "跟进三天前的沟通",
  "远山数字 · 前端研发工程师": "远山数字 · 前端研发工程师",
  "对方已收到简历，可礼貌询问业务评估进度。": "对方已收到简历，可礼貌询问业务评估进度。",
  "准备跟进": "准备跟进",
  "先推进这几件事": "先推进这几件事",
  "按需要你决定、面试反馈和跟进时机排列": "按需要你决定、面试反馈和跟进时机排列",
  "面试手记": "面试手记",
  "演示日程": "演示日程",
  "已结束，等待填写反馈": "已结束，等待填写反馈",
  "写下今天的面试": "写下今天的面试",
  "你的原始记录始终保留，AI 帮你找出值得补充的细节。": "你的原始记录始终保留，AI 帮你找出值得补充的细节。",
  "自动工作": "自动工作",
  "模拟已开启": "模拟已开启",
  "未开启": "未开启",
  "新建任务并主动开启后，才进入自动工作。": "新建任务并主动开启后，才进入自动工作。",
  "配置自动任务": "配置自动任务",
  "原型中的开关只模拟状态，不会启动浏览器或真实任务。": "原型中的开关只模拟状态，不会启动浏览器或真实任务。",
  "接下来如何投递": "接下来如何投递",
  "先处理已有回复，再评估新岗位；面试复盘后可以调整下一批岗位的筛选条件。": "先处理已有回复，再评估新岗位；面试复盘后可以调整下一批岗位的筛选条件。",
  "查看岗位与投递": "查看岗位与投递",
  "筛选沟通平台": "筛选沟通平台",
  "常规消息按资料和规则回复；缺失信息与新增承诺交给你。": "常规消息按资料和规则回复；缺失信息与新增承诺交给你。",
  "已模拟回复": "已模拟回复",
  "暂无消息": "暂无消息",
  "关联岗位：": "关联岗位：",
  "简历：前端通用版（演示）": "简历：前端通用版（演示）",
  "回复内容": "回复内容",
  "点击准备回复，或直接写下你的回答。": "点击准备回复，或直接写下你的回答。",
  "准备回复（演示）": "准备回复（演示）",
  "已填入演示草稿，你可以继续编辑。": "已填入演示草稿，你可以继续编辑。",
  "模拟发送回复": "模拟发送回复",
  "已模拟发送，仅更新页面，未向招聘平台发消息。": "已模拟发送，仅更新页面，未向招聘平台发消息。",
  "此处仅演示回复流程，尚未连接平台账号。": "此处仅演示回复流程，尚未连接平台账号。",
  "找到值得投入的下一站": "找到值得投入的下一站",
  "选择平台，临时调整条件，再确认一批岗位。": "选择平台，临时调整条件，再确认一批岗位。",
  "筛选岗位平台": "筛选岗位平台",
  "搜索岗位、公司或技术关键词": "搜索岗位、公司或技术关键词",
  "搜索岗位": "搜索岗位",
  "临时修改条件": "临时修改条件",
  "本次条件：": "本次条件：",
  "岗位方向": "岗位方向",
  "地区 / 远程": "地区 / 远程",
  "期望薪资": "期望薪资",
  "应用本次条件": "应用本次条件",
  "已更新本次条件。演示岗位固定，不会发起真实搜索。": "已更新本次条件。演示岗位固定，不会发起真实搜索。",
  "已选择": "已选择",
  "个岗位": "个岗位",
  "确认并模拟批量投递": "确认并模拟批量投递",
  "所选岗位无需重复投递，请选择待确认投递的岗位。": "所选岗位无需重复投递，请选择待确认投递的岗位。",
  "已模拟投递": "已模拟投递",
  "已完成模拟投递，未访问招聘平台，也未提交简历。": "已完成模拟投递，未访问招聘平台，也未提交简历。",
  "表格中的公司、岗位与薪资均为虚构演示内容，匹配理由不代表真实评估。": "表格中的公司、岗位与薪资均为虚构演示内容，匹配理由不代表真实评估。",
  "面试之后，先写下你的记忆": "面试之后，先写下你的记忆",
  "自主填写是主角，AI 只在你需要时辅助补充。": "自主填写是主角，AI 只在你需要时辅助补充。",
  "技术一面 · 演示记录": "技术一面 · 演示记录",
  "待填写": "待填写",
  "我的面试反馈": "我的面试反馈",
  "面试问了什么？你怎么回答的？哪里卡住了？你对团队有什么感受？可以随意写，之后再整理。": "面试问了什么？你怎么回答的？哪里卡住了？你对团队有什么感受？可以随意写，之后再整理。",
  "保存反馈": "保存反馈",
  "反馈已保存在当前页面，刷新或离开工作台后将清空。": "反馈已保存在当前页面，刷新或离开工作台后将清空。",
  "AI 辅助补充（演示）": "AI 辅助补充（演示）",
  "建议你继续补充：\n• 哪一道题最能反映岗位要求？\n• 你的回答用了什么具体项目和结果？\n• 哪个问题还需要查证或练习？\n• 对方有没有约定下一轮或反馈时间？\n\n这些是演示追问，不会改写你的原始记录。": "建议你继续补充：\n• 哪一道题最能反映岗位要求？\n• 你的回答用了什么具体项目和结果？\n• 哪个问题还需要查证或练习？\n• 对方有没有约定下一轮或反馈时间？\n\n这些是演示追问，不会改写你的原始记录。",
  "已有一份页面内保存的反馈。": "已有一份页面内保存的反馈。",
  "补充提示": "补充提示",
  "回忆线索": "回忆线索",
  "被问到的问题与我的回答": "被问到的问题与我的回答",
  "答得好的地方与卡住的地方": "答得好的地方与卡住的地方",
  "岗位、团队和业务的新信息": "岗位、团队和业务的新信息",
  "下一轮安排与后续约定": "下一轮安排与后续约定",
  "不必填满所有项目。你写下的事实和 AI 给出的建议分开保留。": "不必填满所有项目。你写下的事实和 AI 给出的建议分开保留。",
  "请填写任务名称。": "请填写任务名称。",
  "请至少选择一个平台。": "请至少选择一个平台。",
  "任务已创建，当前关闭。只有主动开启后才会变更为模拟运行状态。": "任务已创建，当前关闭。只有主动开启后才会变更为模拟运行状态。",
  "配置新任务": "配置新任务",
  "任务名称": "任务名称",
  "例如：工作日沟通跟进": "例如：工作日沟通跟进",
  "任务内容": "任务内容",
  "寻找并筛选岗位": "寻找并筛选岗位",
  "投递已批准的岗位": "投递已批准的岗位",
  "选择平台": "选择平台",
  "执行频率": "执行频率",
  "每 2 小时": "每 2 小时",
  "每天 09:00": "每天 09:00",
  "回复以已确认资料为准；薪资、到岗和面试时间等新增决定交给你。投递仅处理已批准岗位。": "回复以已确认资料为准；薪资、到岗和面试时间等新增决定交给你。投递仅处理已批准岗位。",
  "创建任务，保持关闭": "创建任务，保持关闭",
  "取消": "取消",
  "已关闭": "已关闭",
  "仅演示开启状态，不会调度或执行。": "仅演示开启状态，不会调度或执行。",
  "尚未开启，不会自动执行。": "尚未开启，不会自动执行。",
  "开启自动任务": "开启自动任务",
  "任务已关闭。": "任务已关闭。",
  "已模拟开启任务，没有启动真实自动工作。": "已模拟开启任务，没有启动真实自动工作。",
  "删除任务": "删除任务",
  "还没有自动任务": "还没有自动任务",
  "你可以正常使用工作台；自动工作只在你创建并开启任务后进行。": "你可以正常使用工作台；自动工作只在你创建并开启任务后进行。",
  "创建第一个任务": "创建第一个任务",
  "由你开启的自动工作": "由你开启的自动工作",
  "新任务默认关闭。先配置范围，再主动开启。": "新任务默认关闭。先配置范围，再主动开启。",
  "新建自动任务": "新建自动任务",
  "所有任务仅存在于原型页面中。真实平台连接、任务调度和执行日志尚未接入。": "所有任务仅存在于原型页面中。真实平台连接、任务调度和执行日志尚未接入。",
  "把沟通、投递和面试，接成下一步行动。": "把沟通、投递和面试，接成下一步行动。",
  "返回对话": "返回对话",
  "演示数据 · 未连接招聘平台 · AI 操作为模拟 · 页面数据刷新后清空": "演示数据 · 未连接招聘平台 · AI 操作为模拟 · 页面数据刷新后清空",
  "工作台导航": "工作台导航",
  "关闭提示": "关闭提示"
};
      Object.assign(texts,{'未保存修改':'未保存修改','恢复已保存反馈':'恢复已保存反馈','有待确认的演示岗位，请查看理由后决定是否投递。':'有待确认的演示岗位，请查看理由后决定是否投递。'});
      Object.assign(texts,{"先准备平台账号和简历":"先准备平台账号和简历","设置完成不会自动同步、投递或开启计划。":"设置完成不会自动同步、投递或开启计划。","现在也可以先做这些":"现在也可以先做这些","记录一次面试":"记录一次面试","先写下问题、回答和感受，之后再整理复盘。":"先写下问题、回答和感受，之后再整理复盘。","填写面试反馈":"填写面试反馈","当前为交互演示。登录、附件读取和同步均使用模拟状态。":"当前为交互演示。登录、附件读取和同步均使用模拟状态。","先推进这几件事":"先推进这几件事","面试手记":"面试手记","云岫科技 · 技术一面":"云岫科技 · 技术一面","写下今天的面试":"写下今天的面试","你的原始记录始终保留，AI 帮你找出值得补充的细节。":"你的原始记录始终保留，AI 帮你找出值得补充的细节。","自动工作":"自动工作","新建任务并主动开启后，才进入自动工作。":"新建任务并主动开启后，才进入自动工作。","配置求职计划":"配置求职计划","原型中的开关只模拟状态，不会启动浏览器或真实任务。":"原型中的开关只模拟状态，不会启动浏览器或真实任务。","接下来如何投递":"接下来如何投递","先处理已有回复，再评估新岗位；面试复盘后可以调整下一批岗位的筛选条件。":"先处理已有回复，再评估新岗位；面试复盘后可以调整下一批岗位的筛选条件。","查看岗位与投递":"查看岗位与投递","平台与简历":"平台与简历","平台账号":"平台账号","模拟登录失效":"模拟登录失效","模拟登录":"模拟登录","Ego 浏览器和 DSH 模型尚未接入；本页只演示前提检查。":"Ego 浏览器和 DSH 模型尚未接入；本页只演示前提检查。","附件简历":"附件简历","选择简历文件":"选择简历文件","使用示例简历":"使用示例简历","支持选择 PDF / Word，最大 20 MB。原型只记录文件名；使用示例可体验后续流程。":"支持选择 PDF / Word，最大 20 MB。原型只记录文件名；使用示例可体验后续流程。","当前工作台简历":"当前工作台简历","还没有工作台简历。也可以切换为使用平台附件。":"还没有工作台简历。也可以切换为使用平台附件。","移除所选简历":"移除所选简历","在线简历同步":"在线简历同步","优先使用工作台上传的简历":"优先使用工作台上传的简历","默认开启。关闭后使用各平台已有附件，也可以在下方单独指定。":"默认开启。关闭后使用各平台已有附件，也可以在下方单独指定。","单独同步（演示）":"单独同步（演示）","同步所选平台（演示）":"同步所选平台（演示）","查看同步任务":"查看同步任务","完成设置不会自动发起同步或开启计划。":"完成设置不会自动发起同步或开启计划。","选择岗位":"选择岗位","暂无消息":"暂无消息","没有符合条件的岗位，试试其他平台或关键词。":"没有符合条件的岗位，试试其他平台或关键词。","常规消息按资料和规则回复；缺失信息与新增承诺交给你。":"常规消息按资料和规则回复；缺失信息与新增承诺交给你。","已模拟发送，仅更新页面，未向招聘平台发消息。":"已模拟发送，仅更新页面，未向招聘平台发消息。","回复内容":"回复内容","准备回复草稿，或直接写下你的回答。":"准备回复草稿，或直接写下你的回答。","准备回复（演示）":"准备回复（演示）","模拟发送回复":"模拟发送回复","找到值得投入的下一站":"找到值得投入的下一站","搜索岗位、公司或技术关键词":"搜索岗位、公司或技术关键词","搜索岗位":"搜索岗位","临时修改条件":"临时修改条件","本次条件：":"本次条件：","应用本次条件":"应用本次条件","已更新本次条件。演示岗位固定，不会发起真实搜索。":"已更新本次条件。演示岗位固定，不会发起真实搜索。","确认并模拟批量投递":"确认并模拟批量投递","已完成模拟投递，未访问招聘平台，也未提交简历。":"已完成模拟投递，未访问招聘平台，也未提交简历。","所有岗位和匹配理由均为虚构演示。附件投递不要求先同步在线简历。":"所有岗位和匹配理由均为虚构演示。附件投递不要求先同步在线简历。","面试之后，先写下你的记忆":"面试之后，先写下你的记忆","云岫科技 · 高级前端工程师":"云岫科技 · 高级前端工程师","技术一面 · 演示记录":"技术一面 · 演示记录","我的面试反馈":"我的面试反馈","面试问了什么？你怎么回答的？哪里卡住了？你对团队有什么感受？可以随意写，之后再整理。":"面试问了什么？你怎么回答的？哪里卡住了？你对团队有什么感受？可以随意写，之后再整理。","保存反馈":"保存反馈","反馈已保存在当前页面，刷新或离开工作台后将清空。":"反馈已保存在当前页面，刷新或离开工作台后将清空。","AI 辅助补充（演示）":"AI 辅助补充（演示）","建议你继续补充：\\n• 哪一道题最能反映岗位要求？\\n• 你的回答用了什么具体项目和结果？\\n• 哪个问题还需要查证或练习？\\n• 对方有没有约定下一轮或反馈时间？\\n\\n这些是演示追问，不会改写你的原始记录。":"建议你继续补充：\\n• 哪一道题最能反映岗位要求？\\n• 你的回答用了什么具体项目和结果？\\n• 哪个问题还需要查证或练习？\\n• 对方有没有约定下一轮或反馈时间？\\n\\n这些是演示追问，不会改写你的原始记录。","已有一份页面内保存的反馈。":"已有一份页面内保存的反馈。","恢复已保存反馈":"恢复已保存反馈","补充提示":"补充提示","回忆线索":"回忆线索","不必填满所有项目。你写下的事实和 AI 给出的建议分开保留。":"不必填满所有项目。你写下的事实和 AI 给出的建议分开保留。","单次同步任务":"单次同步任务","模拟当前平台中断":"模拟当前平台中断","重试未完成平台（演示）":"重试未完成平台（演示）","处理前提设置":"处理前提设置","还没有同步任务":"还没有同步任务","在平台与简历中选择来源，按需发起一次同步。":"在平台与简历中选择来源，按需发起一次同步。","去同步简历":"去同步简历","计划名称":"计划名称","计划内容":"计划内容","执行频率":"执行频率","取消":"取消","任务与计划":"任务与计划","求职计划":"求职计划","新建求职计划":"新建求职计划","删除":"删除","创建第一个计划":"创建第一个计划","求职工作台":"求职工作台","把沟通、投递和面试，接成下一步行动。":"把沟通、投递和面试，接成下一步行动。","返回对话":"返回对话","演示数据 · 未连接招聘平台 · AI 操作为模拟 · 页面数据刷新后清空":"演示数据 · 未连接招聘平台 · AI 操作为模拟 · 页面数据刷新后清空","工作台导航":"工作台导航","关闭提示":"关闭提示"});
      ctx.effect(()=>ctx.locale.register('job-workbench','zh',texts));
      ctx.effect(()=>ctx.locale.register('job-workbench','en',{...texts,'求职工作台':'Job workbench','今日推进':'Today','沟通收件箱':'Inbox','岗位与投递':'Applications','面试与复盘':'Interviews','自动任务':'Automation','任务与计划':'Tasks & plans','平台与简历':'Platforms & resumes','交互原型':'Interactive prototype'}));
      const t=ctx.locale.bind('job-workbench');
      function App(){
        R.useSyncExternalStore(fn=>ctx.locale.subscribe(fn),()=>ctx.locale.getSnapshot());
        const platforms=['BOSS 直聘','智联招聘'];
        const [tab,setTab]=R.useState('today'),[platform,setPlatform]=R.useState('全部平台');
        const [query,setQuery]=R.useState(''),[jobs,setJobs]=R.useState(jobsSeed),[selected,setSelected]=R.useState([]);
        const [msgId,setMsgId]=R.useState(1),[drafts,setDrafts]=R.useState({}),[sent,setSent]=R.useState({});
        const [notice,setNotice]=R.useState(''),[filters,setFilters]=R.useState(false);
        const [terms,setTerms]=R.useState({role:'',city:'',salary:''});
        const feedbackState=useFeedback(ctx);
        const feedback=feedbackState.current.raw,saved=feedbackState.current.saved?.raw||'';
        const [suggestion,setSuggestion]=R.useState('');
        const [taskForm,setTaskForm]=R.useState(false),[taskName,setTaskName]=R.useState('');
        const [taskPlatforms,setTaskPlatforms]=R.useState(['BOSS 直聘']),[taskType,setTaskType]=R.useState('整理消息与常规回复');
        const [frequency,setFrequency]=R.useState('每 30 分钟'),[tasks,setTasks]=R.useState([]),[error,setError]=R.useState('');
        const [accounts,setAccounts]=R.useState({});
        const [resumes,setResumes]=R.useState([]),[resumeId,setResumeId]=R.useState('');
        const [preferUpload,setPreferUpload]=R.useState(true),[sourceChoices,setSourceChoices]=R.useState({});
        const [syncPlatforms,setSyncPlatforms]=R.useState(platforms),[syncJobs,setSyncJobs]=R.useState([]);
        const [setupCompleted,setSetupCompleted]=R.useState(false),[settingsTarget,setSettingsTarget]=R.useState('');
        const uploadRef=R.useRef(null),settingsRefs=R.useRef({}),rootRef=R.useRef(null);
        const tr=s=>t(s);
        const go=id=>{setTab(id);setNotice('');if(rootRef.current)rootRef.current.scrollTop=0;if(id==='inbox')setPlatform('全部平台');};
        const badge=(s,kind='')=>h('span',{className:'jw-badge '+kind},tr(s));
        const btn=(s,fn,primary=false,props={})=>h('button',{type:'button',className:'jw-btn'+(primary?' jw-primary':''),onClick:fn,...props},tr(s));
        const title=(name,sub)=>h('div',{className:'jw-sectionhead'},h('h2',null,tr(name)),sub&&h('div',{className:'jw-sub'},tr(sub)));
        const field=(label,child,wide=false)=>h('label',{key:label,className:'jw-field'+(wide?' wide':'')},h('span',null,tr(label)),child);
        const section=(name,sub,children,refName)=>h('section',{className:'jw-surface jw-pad jw-section',tabIndex:-1,ref:el=>{if(refName)settingsRefs.current[refName]=el;}},title(name,sub),...children);
        const selectOptions=(label,value,update,items)=>h('select',{'aria-label':tr(label),value,onChange:e=>update(e.target.value)},...items.map(([value,text])=>h('option',{key:value,value},tr(text))));
        const selection=label=>selectOptions(label,platform,value=>{setPlatform(value);setSelected([]);},['全部平台',...platforms].map(p=>[p,p]));
        const shownJobs=jobs.filter(j=>(platform==='全部平台'||platform===j.platform)&&[j.company,j.role,j.skills,j.place].join(' ').toLowerCase().includes(query.toLowerCase()));
        const changedTerms=(terms.role||'岗位方向未设置')+' · '+(terms.city||'地区未设置')+' · '+(terms.salary||'薪资未设置');
        const sampleResume={id:'workbench-sample',name:'前端与 AI 应用开发版（示例）.pdf',readable:true,kind:'workbench',summary:'虚构示例资料：React / TypeScript 业务开发、Node.js 服务与 AI 应用项目。此内容只用于体验原型。'};
        const clock=()=>new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
        function sourceFor(name){
          const choice=sourceChoices[name]||'default';
          const kind=choice==='default'?(preferUpload?'workbench':'platform'):choice;
          const resume=kind==='workbench'?resumes.find(r=>r.id===resumeId):accounts[name]?.attachment;
          return {kind,resume,label:kind==='workbench'?'工作台上传':'平台已有附件'};
        }
        function platformIssue(name,needsResume=true){
          if(!accounts[name]?.loggedIn)return '请先登录 '+name;
          if(!needsResume)return '';
          const source=sourceFor(name);
          if(!source.resume)return source.kind==='workbench'?'请上传或选择工作台简历，或切换为平台附件':'请先选择 '+name+' 的平台附件';
          if(!source.resume.readable)return '所选文件尚未解析；请使用示例简历体验同步';
          return '';
        }
        const readyPlatforms=platforms.filter(name=>!platformIssue(name));
        const loggedPlatforms=platforms.filter(name=>accounts[name]?.loggedIn);
        const syncBusy=syncJobs.some(job=>job.targets.some(row=>['queued','running'].includes(row.status)));
        const openSettings=(target='accounts')=>{setSettingsTarget(target);go('settings');};
        const openPlan=()=>{go('tasks');setTaskForm(true);setError('');};
        const setupLink=(label='去补齐设置',target='accounts')=>btn(label,()=>openSettings(target));
        const issueBox=issues=>issues.length?h('div',{className:'jw-state'},h('div',{className:'jw-between jw-wrap'},h('div',null,...issues.map((issue,index)=>h('div',{key:index},tr(issue)))),setupLink())):null;
        R.useEffect(()=>{
          setTasks(current=>{
            let changed=false;
            const next=current.map(task=>{
              if(!task.enabled||!planIssues(task).length)return task;
              changed=true;
              return {...task,enabled:false};
            });
            return changed?next:current;
          });
        },[accounts,resumes,resumeId,preferUpload,sourceChoices]);
        R.useEffect(()=>{
          if(tab!=='settings'||!settingsTarget)return;
          const target=settingsRefs.current[settingsTarget];
          if(target){target.scrollIntoView({block:'start',behavior:'auto'});target.focus({preventScroll:true});}
          setSettingsTarget('');
        },[tab,settingsTarget]);
        R.useEffect(()=>{
          const job=syncJobs.find(item=>!item.paused&&item.targets.some(row=>['queued','running'].includes(row.status)));
          if(!job)return;
          const row=job.targets.find(item=>['queued','running'].includes(item.status));
          const timer=setTimeout(()=>{
            setSyncJobs(current=>current.map(item=>item.id!==job.id?item:{...item,targets:item.targets.map(target=>{
              if(target.platform!==row.platform)return target;
              if(!accounts[target.platform]?.loggedIn)return {...target,status:'failed',reason:'演示登录状态已失效，恢复登录后可重试。'};
              if(target.status==='queued')return {...target,status:'running',step:0};
              return target.step>=3?{...target,status:'complete',finishedAt:clock()}:{...target,step:target.step+1};
            })}));
          },1050);
          return ()=>clearTimeout(timer);
        },[syncJobs,accounts]);
        function simulateLogin(name){
          setAccounts(current=>({...current,[name]:{
            ...current[name],loggedIn:true,checkedAt:clock(),
            attachment:current[name]?.attachment||{id:'platform-'+name,name:name+'专用版（示例）.pdf',readable:true,kind:'platform',summary:'虚构平台附件：'+name+'上的独立简历版本，用于演示来源选择。'}
          }}));
          setNotice(name+' 已模拟登录，并载入该平台的示例附件。未访问真实平台。');
        }
        function addSample(){
          setResumes(current=>current.some(r=>r.id===sampleResume.id)?current:[...current,sampleResume]);
          setResumeId(sampleResume.id);
          setNotice('已载入虚构示例简历，可继续体验来源选择与同步。');
        }
        function chooseFile(event){
          const file=event.target.files?.[0];
          if(!file)return;
          if(file.size>20*1024*1024){setNotice('请选择不超过 20 MB 的简历文件。');event.target.value='';return;}
          if(!/\.(pdf|doc|docx)$/i.test(file.name)){setNotice('请选择 PDF、DOC 或 DOCX 文件。');event.target.value='';return;}
          const resume={id:'file-'+Date.now(),name:file.name,readable:false,kind:'workbench'};
          setResumes(current=>[...current,resume]);setResumeId(resume.id);
          setNotice('已选择文件名。原型不会上传或解析文件正文；可使用示例简历体验后续流程。');
          event.target.value='';
        }
        function completeSetup(){
          if(!readyPlatforms.length){setNotice('至少需要一个已模拟登录的平台和一份可读取的所选简历。');return;}
          setSetupCompleted(true);go('today');
          setNotice('基础设置已完成。你可以主动发起同步或创建计划；没有启动自动操作。');
        }
        function startSync(names){
          if(syncBusy)return;
          if(!names.some(name=>!platformIssue(name))){setNotice('请先补齐所选平台的登录和简历来源。');return;}
          const targets=names.map(name=>{
            const source=sourceFor(name),reason=platformIssue(name);
            return {platform:name,source:source.resume?{...source.resume,label:source.label}:null,status:reason?'blocked':'queued',reason,step:0};
          });
          const job={id:Date.now(),createdAt:clock(),paused:false,targets};
          setSyncJobs(current=>[job,...current]);setNotice('已创建单次演示任务，将逐个平台模拟填写、保存和核对。');
        }
        function retrySync(job){
          if(syncBusy)return;
          setSyncJobs(current=>current.map(item=>item.id!==job.id?item:{...item,paused:false,targets:item.targets.map(row=>{
            if(!['failed','blocked'].includes(row.status))return row;
            if(!row.source?.readable)return row;
            if(!accounts[row.platform]?.loggedIn)return {...row,reason:'请先恢复该平台登录，再重试。'};
            return {...row,status:'queued',reason:'',step:0};
          })}));
        }
        function onboarding(){
          const steps=[
            {name:'登录一个招聘平台',body:'先选择你要使用的平台。只配置一个也可以开始。',done:loggedPlatforms.length>0,action:()=>openSettings('accounts'),button:loggedPlatforms.length?'管理平台':'去登录'},
            {name:'准备一份可用简历',body:'上传到工作台，或使用平台已有附件。原型可直接载入示例。',done:readyPlatforms.length>0,action:()=>openSettings('resumes'),button:readyPlatforms.length?'查看简历':'准备简历'},
            {name:'确定各平台使用的来源',body:'默认以工作台上传的简历为准；平台也有附件时，会明确展示最终来源。',done:false,action:()=>openSettings('sources'),button:'检查来源'}
          ];
          return h('div',{className:'jw-grid'},
            h('section',null,title('先准备平台账号和简历','完成基础设置后，就能发起同步、处理沟通和配置求职计划。'),
              h('ol',{className:'jw-surface jw-steps'},...steps.map((step,index)=>h('li',{className:'jw-setup-step',key:step.name},
                h('span',{className:'jw-step-number','aria-hidden':true},step.done?h(Icon,{name:'check',size:18}):index+1),
                h('div',{className:'jw-grow'},h('div',{className:'jw-tagline'},h('h3',null,tr(step.name)),badge(step.done?'已就绪':'待完成',step.done?'good':'')),h('p',{className:'jw-sub'},tr(step.body))),
                btn(step.button,step.action)
              ))),
              h('div',{className:'jw-row jw-wrap jw-section-actions'},btn(loggedPlatforms.length||resumes.length?'继续设置':'开始设置',()=>openSettings(loggedPlatforms.length?'resumes':'accounts'),true),h('span',{className:'jw-sub'},tr('设置完成不会自动同步、投递或开启计划。')))
            ),
            h('aside',null,section('现在也可以先做这些','无需连接招聘平台。',[
              h('h3',{key:'title'},tr('记录一次面试')),
              h('p',{className:'jw-sub',key:'body'},tr('先写下问题、回答和感受，之后再整理复盘。')),
              btn('填写面试反馈',()=>go('interviews')),
              h('hr',{className:'jw-divider',key:'line'}),
              h('small',{key:'note'},tr('当前为交互演示。登录、附件读取和同步均使用模拟状态。'))
            ]))
          );
        }
        function workflowToday(){const rows=[{icon:'chat',name:'回复薪资与到岗时间',company:'云岫科技 · 高级前端工程师',body:'招聘方正在等待答复。这两项需要你决定，AI 已暂停回复。',status:'需要你决定',kind:'warn',button:'查看对话',action:()=>{setMsgId(1);go('inbox');}},{icon:'note',name:'补上刚结束的面试反馈',company:'云岫科技 · 技术一面',body:'趁记忆还清楚，写下被问到的问题、回答和你的感受。',status:saved?'已保存反馈':'待复盘',button:'填写反馈',action:()=>go('interviews')},{icon:'bag',name:'确认下一批投递',company:jobs.filter(j=>j.stage==='待确认投递').map(j=>j.company).join('、'),body:'有待确认的演示岗位，请查看理由后决定是否投递。',status:'待确认投递',button:'评估岗位',action:()=>go('jobs')},{icon:'calendar',name:'跟进三天前的沟通',company:'远山数字 · 前端研发工程师',body:'对方已收到简历，可礼貌询问业务评估进度。',status:'建议跟进',button:'准备跟进',action:()=>{setMsgId(3);go('inbox');}}];return h('div',{className:'jw-grid'},h('div',null,title('先推进这几件事','按需要你决定、面试反馈和跟进时机排列'),h('div',{className:'jw-surface'},...rows.filter(x=>(x.name!=='确认下一批投递'||jobs.some(j=>j.stage==='待确认投递'))&&(x.name!=='回复薪资与到岗时间'||!sent[1])&&(x.name!=='跟进三天前的沟通'||!sent[3])).map(x=>h('article',{className:'jw-item',key:x.name},h('span',{className:'jw-symbol'},h(Icon,{name:x.icon})),h('div',{className:'jw-grow'},h('div',{className:'jw-tagline'},h('h3',null,tr(x.name)),badge(x.status,x.kind)),h('small',null,tr(x.company)),h('p',null,tr(x.body)),h('button',{className:'jw-link',onClick:x.action},tr(x.button),' ',h(Icon,{name:'arrow',size:14}))))))),h('aside',null,h('section',{className:'jw-surface jw-pad jw-section'},h('div',{className:'jw-between'},h('h2',null,tr('面试手记')),badge('演示日程')),h('div',{className:'jw-timeline'},h('time',null,'14:00'),h('div',null,h('h3',null,tr('云岫科技 · 技术一面')),h('p',{className:'jw-sub'},tr(saved?'已保存反馈':'已结束，等待填写反馈')),btn('写下今天的面试',()=>go('interviews')))),h('hr',{className:'jw-divider'}),h('p',{className:'jw-sub'},tr('你的原始记录始终保留，AI 帮你找出值得补充的细节。'))),h('section',{className:'jw-surface jw-pad jw-section'},h('div',{className:'jw-between'},h('h2',null,tr('自动工作')),badge(tasks.some(x=>x.enabled)?'模拟已开启':'未开启')),h('p',{className:'jw-sub'},tr('新建任务并主动开启后，才进入自动工作。')),btn('配置求职计划',openPlan),h('hr',{className:'jw-divider'}),h('small',null,tr('原型中的开关只模拟状态，不会启动浏览器或真实任务。'))),h('div',{className:'jw-pad'},h('h3',null,tr('接下来如何投递')),h('p',{className:'jw-sub'},tr('先处理已有回复，再评估新岗位；面试复盘后可以调整下一批岗位的筛选条件。')),h('button',{className:'jw-link',onClick:()=>go('jobs')},tr('查看岗位与投递'),' ',h(Icon,{name:'arrow',size:14})))));}
        function today(){
          if(!setupCompleted)return onboarding();
          const unavailable=platforms.filter(name=>platformIssue(name));
          return h(R.Fragment,null,
            unavailable.length>0&&h('div',{className:'jw-state'},h('div',{className:'jw-between jw-wrap'},h('div',null,h('strong',null,tr(readyPlatforms.length?'部分平台还需补齐设置':'当前没有已就绪的平台')),h('div',{className:'jw-sub'},unavailable.map(name=>name+'：'+platformIssue(name)).join('；'))),setupLink())),
            workflowToday()
          );
        }
        function settingsPage(){
          const chosen=resumes.find(r=>r.id===resumeId);
          const selectedReady=syncPlatforms.filter(name=>!platformIssue(name));
          const latestFor=name=>syncJobs.flatMap(job=>job.targets).find(row=>row.platform===name);
          return h(R.Fragment,null,
            title('平台与简历','账号、简历和同步来源在这里统一设置。只配置你要使用的平台。'),
            section('平台账号','以下登录与附件均为演示，不会打开真实招聘平台。',[
              ...platforms.map(name=>h('div',{className:'jw-account-row',key:name},
                h('div',{className:'jw-grow'},h('div',{className:'jw-tagline'},h('h3',null,name),badge(accounts[name]?.loggedIn?'模拟已登录':'未登录',accounts[name]?.loggedIn?'good':'warn')),h('div',{className:'jw-sub'},accounts[name]?.loggedIn?'演示账号 · 上次检查 '+accounts[name].checkedAt:'登录后可查看平台已有附件并发起任务')),
                accounts[name]?.loggedIn?btn('模拟登录失效',()=>setAccounts(current=>({...current,[name]:{...current[name],loggedIn:false}})),false,{'aria-label':'模拟登录失效 '+name}):btn('模拟登录',()=>simulateLogin(name),true,{'aria-label':'模拟登录 '+name})
              )),
              h('p',{className:'jw-sub jw-section-actions',key:'environment'},tr('Ego 浏览器和 DSH 模型尚未接入；本页只演示前提检查。'))
            ],'accounts'),
            section('附件简历','工作台简历可跨平台使用，平台附件保留各自的版本。',[
              h('div',{className:'jw-row jw-wrap',key:'buttons'},btn('选择简历文件',()=>uploadRef.current?.click(),true),btn('使用示例简历',addSample),h('input',{ref:uploadRef,type:'file',accept:'.pdf,.doc,.docx',hidden:true,onChange:chooseFile,'aria-label':'选择简历文件'})),
              h('p',{className:'jw-sub jw-section-actions',key:'help'},tr('支持选择 PDF / Word，最大 20 MB。原型只记录文件名；使用示例可体验后续流程。')),
              resumes.length?field('当前工作台简历',selectOptions('当前工作台简历',resumeId,setResumeId,resumes.map(r=>[r.id,r.name]))):h('div',{className:'jw-inline-empty',key:'empty'},tr('还没有工作台简历。也可以切换为使用平台附件。')),
              chosen&&h('div',{className:'jw-rule',key:'chosen'},badge(chosen.readable?'示例资料可用':'尚未解析',chosen.readable?'good':'warn'),h('p',{className:'jw-sub jw-section-actions'},chosen.summary||'未读取文件正文，不会据此生成内容或填表。'),btn('移除所选简历',()=>{setResumes(current=>current.filter(r=>r.id!==resumeId));setResumeId('');})),
              ...platforms.map(name=>h('div',{className:'jw-rule',key:name},h('strong',null,name+' · 平台附件'),h('div',{className:'jw-sub'},accounts[name]?.loggedIn?(accounts[name].attachment?.name||'尚未选择平台附件'):'登录后查看该平台附件')))
            ],'resumes'),
            section('在线简历同步','将选定简历的内容填写到平台在线表单。平台已有附件保留原样。',[
              h('div',{className:'jw-between jw-wrap jw-source-policy',key:'policy'},h('div',null,h('h3',{id:'jw-source-policy-label'},tr('优先使用工作台上传的简历')),h('p',{className:'jw-sub',id:'jw-source-policy-help'},tr('默认开启。关闭后使用各平台已有附件，也可以在下方单独指定。'))),h('button',{className:'jw-switch',type:'button',role:'switch','aria-labelledby':'jw-source-policy-label','aria-describedby':'jw-source-policy-help','aria-checked':preferUpload,onClick:()=>setPreferUpload(value=>!value)},h('span'))),
              h('div',{className:'jw-sync-list',key:'platforms'},...platforms.map(name=>{
                const source=sourceFor(name),issue=platformIssue(name),last=latestFor(name);
                const conflict=!!accounts[name]?.attachment&&!!chosen;
                return h('article',{className:'jw-sync-row',key:name},
                  h('div',{className:'jw-between jw-wrap'},
                    h('label',{className:'jw-checkbox'},h('input',{type:'checkbox',checked:syncPlatforms.includes(name),onChange:e=>setSyncPlatforms(current=>e.target.checked?[...current,name]:current.filter(p=>p!==name))}),h('strong',null,name)),
                    badge(issue?'需补齐设置':'可发起同步',issue?'warn':'good')
                  ),
                  field(name+' 的同步来源',selectOptions(name+' 的同步来源',sourceChoices[name]||'default',value=>setSourceChoices(current=>({...current,[name]:value})),[['default','跟随默认：'+(preferUpload?'工作台上传':'平台附件')],['workbench','工作台上传的简历'],['platform','该平台已有附件']])),
                  h('div',{className:'jw-source-result'},h('strong',null,'本次以'+source.label+'为准'),h('div',null,source.resume?.name||'尚未选择可用简历')),
                  conflict&&h('p',{className:'jw-sub'},'平台也有附件：'+accounts[name].attachment.name+'。本次按上方所选来源填写，不合并两份内容。'),
                  issue&&h('p',{className:'jw-field-error'},issue),
                  h('div',{className:'jw-between jw-wrap'},h('small',null,last?'最近任务：'+syncRowLabel(last):'尚未发起同步'),btn('单独同步（演示）',()=>startSync([name]),false,{disabled:!!issue||syncBusy,title:issue||undefined,'aria-label':'单独同步 '+name+'（演示）'}))
                );
              })),
              h('div',{className:'jw-row jw-wrap jw-section-actions',key:'batch'},btn('同步所选平台（演示）',()=>startSync(syncPlatforms),true,{disabled:!selectedReady.length||syncBusy}),syncJobs.length>0&&btn('查看同步任务',()=>go('tasks'))),
              h('p',{className:'jw-sub jw-section-actions',key:'summary'},syncBusy?'已有演示同步任务进行中，可到任务与计划查看。':'已选择 '+syncPlatforms.length+' 个平台，'+selectedReady.length+' 个满足条件；未就绪平台会记录阻塞原因。')
            ],'sources'),
            h('div',{className:'jw-between jw-wrap jw-setup-footer'},h('div',null,h('strong',null,readyPlatforms.length+' 个平台已具备演示条件'),h('div',{className:'jw-sub'},tr('完成设置不会自动发起同步或开启计划。'))),btn(setupCompleted?'保存设置，返回首页':'确认来源，完成设置',completeSetup,true,{disabled:!readyPlatforms.length}))
          );
        }
        function jobTable(list){return h('div',{className:'jw-surface jw-tablewrap'},h('table',null,h('thead',null,h('tr',null,...['选择岗位','岗位 / 公司','薪资','平台 / 地区','进展','操作'].map(x=>h('th',{key:x},tr(x))))),h('tbody',null,...list.map(j=>h('tr',{key:j.id},h('td',null,h('input',{type:'checkbox','aria-label':tr('选择岗位')+' '+j.company,checked:selected.includes(j.id),onChange:e=>setSelected(e.target.checked?[...selected,j.id]:selected.filter(id=>id!==j.id))})),h('td',null,h('strong',null,tr(j.role)),h('div',{className:'jw-sub'},tr(j.company)),h('small',null,j.skills)),h('td',null,j.pay),h('td',null,tr(j.platform),h('div',{className:'jw-sub'},tr(j.place))),h('td',null,badge(j.stage,j.stage==='待确认投递'?'warn':'brand')),h('td',null,h('button',{className:'jw-link',onClick:()=>{if(j.stage==='待确认投递'){setSelected([...new Set([...selected,j.id])]);setNotice(tr(j.reason));}else{const linked=messages.find(m=>m.company===j.company);if(linked){setMsgId(linked.id);go('inbox');}else{setNotice(tr('暂无消息'));}}}},tr(j.stage==='待确认投递'?'查看匹配理由':messages.some(m=>m.company===j.company)?'查看沟通':'暂无消息'))))))),!list.length&&h('div',{className:'jw-empty'},tr('没有符合条件的岗位，试试其他平台或关键词。')));}
        function inbox(){
          const visible=messages.filter(x=>platform==='全部平台'||x.platform===platform),m=visible.find(x=>x.id===msgId)||visible[0];
          const prepareIssue=platformIssue(m.platform),sendIssue=platformIssue(m.platform,false);
          const source=sourceFor(m.platform);
          return h(R.Fragment,null,
            h('div',{className:'jw-toolbar'},selection('筛选沟通平台'),h('span',{className:'jw-sub'},tr('常规消息按资料和规则回复；缺失信息与新增承诺交给你。'))),
            h('div',{className:'jw-split'},
              h('div',{className:'jw-surface jw-chatlist'},...visible.map(x=>h('button',{key:x.id,'aria-pressed':x.id===m.id,onClick:()=>{setMsgId(x.id);setNotice('');}},h('div',{className:'jw-between'},h('strong',null,tr(x.company)),badge(sent[x.id]?'已模拟回复':x.status,x.id===1?'warn':'')),h('div',{className:'jw-sub'},tr(x.role)),h('small',null,tr(x.platform)),h('p',{className:'jw-sub jw-section-actions'},tr(x.text))))),
              h('section',{className:'jw-surface jw-pad'},
                h('div',{className:'jw-between jw-wrap'},h('div',null,h('h2',null,tr(m.company)),h('div',{className:'jw-sub'},tr(m.person))),badge(m.platform)),
                h('div',{className:'jw-rule'},'关联岗位：'+m.role+' · 简历：'+(source.resume?.name||'待选择')),
                issueBox(prepareIssue?[prepareIssue]:[]),
                h('div',{className:'jw-chat'},h('div',{className:'jw-bubble'},tr(m.text)),...(sent[m.id]||[]).map((text,index)=>h('div',{className:'jw-bubble mine',key:index},text))),
                h('div',{className:'jw-state'},sent[m.id]?.length?tr('已模拟发送，仅更新页面，未向招聘平台发消息。'):tr(m.hint)),
                field('回复内容',h('textarea',{'aria-label':tr('回复内容'),value:drafts[m.id]||'',placeholder:tr('准备回复草稿，或直接写下你的回答。'),onChange:e=>setDrafts({...drafts,[m.id]:e.target.value})})),
                h('div',{className:'jw-row jw-wrap jw-section-actions'},
                  btn('准备回复（演示）',()=>{setDrafts({...drafts,[m.id]:tr(m.draft)});setNotice('已填入固定演示草稿，未调用模型，也未读取所选文件正文。');},false,{disabled:!!prepareIssue||!!(drafts[m.id]||'').trim(),title:prepareIssue||undefined}),
                  btn('模拟发送回复',()=>{if(sendIssue)return;setSent({...sent,[m.id]:[...(sent[m.id]||[]),drafts[m.id]]});setDrafts({...drafts,[m.id]:''});setNotice(tr('已模拟发送，仅更新页面，未向招聘平台发消息。'));},true,{disabled:!!sendIssue||!(drafts[m.id]||'').trim(),title:sendIssue||undefined})
                )
              )
            )
          );
        }
        function jobPage(){
          const selectedJobs=jobs.filter(job=>selected.includes(job.id)&&job.stage==='待确认投递');
          const issues=[...new Set(selectedJobs.map(job=>platformIssue(job.platform)).filter(Boolean))];
          return h(R.Fragment,null,title('找到值得投入的下一站','先补齐目标平台的登录与简历，再确认一批岗位。'),
            h('div',{className:'jw-toolbar'},selection('筛选岗位平台'),h('input',{className:'jw-search',placeholder:tr('搜索岗位、公司或技术关键词'),'aria-label':tr('搜索岗位'),value:query,onChange:e=>{setQuery(e.target.value);setSelected([]);}}),btn('临时修改条件',()=>setFilters(!filters),false,{'aria-expanded':filters})),
            h('div',{className:'jw-sub',style:{marginBottom:18}},tr('本次条件：'),changedTerms),
            filters&&h('section',{className:'jw-surface jw-pad jw-section'},h('div',{className:'jw-fields'},...Object.entries({role:'岗位方向',city:'地区 / 远程',salary:'期望薪资'}).map(([key,label])=>field(label,h('input',{value:terms[key],onChange:e=>setTerms({...terms,[key]:e.target.value})})))),h('div',{className:'jw-row jw-section-actions'},btn('应用本次条件',()=>{setFilters(false);setNotice(tr('已更新本次条件。演示岗位固定，不会发起真实搜索。'));},true))),
            !selectedJobs.length&&loggedPlatforms.length===0&&issueBox(['请先登录要投递的平台。浏览演示岗位不受影响。']),
            jobTable(shownJobs),issueBox(issues),
            h('div',{className:'jw-between jw-wrap jw-section-actions'},h('span',{className:'jw-sub'},'已选择 '+selected.length+' 个岗位'),btn('确认并模拟批量投递',()=>{
              if(issues.length)return;
              if(!selectedJobs.length){setNotice('请选择待确认投递的岗位。');return;}
              setJobs(current=>current.map(job=>selectedJobs.some(j=>j.id===job.id)?{...job,stage:'已模拟投递'}:job));setSelected([]);setNotice(tr('已完成模拟投递，未访问招聘平台，也未提交简历。'));
            },true,{disabled:!selectedJobs.length||!!issues.length})),
            h('div',{className:'jw-footer'},tr('所有岗位和匹配理由均为虚构演示。附件投递不要求先同步在线简历。'))
          );
        }
        function interviews(){
          const draft=feedbackState.current;
          const latest=draft.latestSaved??draft.saved;
          const setMeta=key=>event=>feedbackState.update(key,event.target.value);
          const outdated=!!latest&&latest.revision!==(draft.saved?.revision??0);
          return h('div',{className:'jw-grid'},
            h('section',null,
              title('面试之后，先写下你的记忆','原始手记保存至 DSH；不需要登录招聘平台，也不会调用模型。'),
              h('div',{className:'jw-toolbar'},
                field('选择面试手记',h('select',{'aria-label':'选择面试手记',value:feedbackState.selected,onChange:event=>{feedbackState.select(event.target.value);setSuggestion('');}},
                  ...Object.values(feedbackState.drafts).map(item=>h('option',{key:item.id,value:item.id},
                    [item.company||'未命名面试',item.round].filter(Boolean).join(' · ')+(item.saved?'':'（未保存）'))))),
                btn('新建面试手记',()=>{feedbackState.create();setSuggestion('');}),
                btn(feedbackState.loading?'正在载入…':'重新载入手记',feedbackState.reload,false,{disabled:feedbackState.loading||feedbackState.saving})
              ),
              h('div',{className:'jw-surface jw-pad'},
                h('div',{className:'jw-between jw-wrap'},h('h3',null,'我的面试反馈'),
                  badge(feedbackState.saving?'正在保存':feedbackState.isDirty?'有未保存修改':draft.saved?'已保存原文':'待填写',draft.saved&&!feedbackState.isDirty?'good':'warn')),
                h('div',{className:'jw-fields jw-section-actions'},
                  field('公司（可稍后补充）',h('input',{'aria-label':'面试公司',maxLength:160,value:draft.company,onChange:setMeta('company')})),
                  field('岗位（可稍后补充）',h('input',{'aria-label':'面试岗位',maxLength:160,value:draft.role,onChange:setMeta('role')})),
                  field('面试轮次（可稍后补充）',h('input',{'aria-label':'面试轮次',maxLength:160,value:draft.round,onChange:setMeta('round')}))
                ),
                h('hr',{className:'jw-divider'}),
                field('我的面试反馈',h('textarea',{'aria-label':'我的面试反馈',maxLength:200000,style:{minHeight:240},value:feedback,
                  placeholder:tr('面试问了什么？你怎么回答的？哪里卡住了？你对团队有什么感受？可以随意写，之后再整理。'),
                  onChange:event=>feedbackState.update('raw',event.target.value)})),
                feedbackState.scope&&h('div',{className:'jw-rule jw-section-actions'},
                  h('p',{className:'jw-sub'},'保存范围：当前 DSH 配置「'+feedbackState.scope.name+'」，此配置的各工作空间共享；其他 DSH 配置隔离。'),
                  !draft.saved&&h('label',{className:'jw-checkbox'},h('input',{type:'checkbox',checked:feedbackState.consent,
                    onChange:event=>feedbackState.setConsent(event.target.checked)}),'我选择按此范围保存面试手记')),
                feedbackState.error&&h('div',{className:'jw-field-error',role:'alert'},feedbackState.error),
                outdated&&h('div',{className:'jw-field-error',role:'alert'},'发现另一页面保存的新版本。草稿仍保留，可先核对并使用已保存版本。'),
                feedbackState.message&&h('div',{className:'jw-state',role:'status'},feedbackState.message),
                h('div',{className:'jw-row jw-wrap jw-section-actions'},
                  btn(feedbackState.saving?'正在保存…':'保存反馈',feedbackState.save,true,{
                    disabled:!feedbackState.loaded||feedbackState.saving||!feedbackState.consent||!feedback.trim()||!feedbackState.isDirty||outdated}),
                  latest&&btn('恢复已保存反馈',()=>{feedbackState.restore();setSuggestion('');},false,{
                    disabled:feedbackState.saving||(!feedbackState.isDirty&&!outdated)}),
                  btn('AI 辅助补充（演示）',()=>setSuggestion('建议补充具体问题、自己的回答和后续约定。这是固定演示提示，不会改写原文或调用模型。'),false,{disabled:!feedback.trim()})
                ),
                draft.saved&&h('p',{className:'jw-sub jw-section-actions'},'最近保存：'+new Date(draft.saved.updatedAt).toLocaleString()+'。未保存的编辑仍只在当前页面。'),
                suggestion&&h('div',{className:'jw-state jw-section-actions'},h('strong',null,'补充提示（演示）'),h('div',{className:'jw-result'},suggestion))
              )
            ),
            h('aside',null,h('section',{className:'jw-surface jw-pad'},
              h('h2',null,'回忆线索'),
              ...['被问到的问题与我的回答','答得好的地方与卡住的地方','岗位、团队和业务的新信息','下一轮安排与后续约定'].map(item=>h('div',{className:'jw-rule',key:item},item)),
              h('hr',{className:'jw-divider'}),
              h('p',{className:'jw-sub'},'原文、个人感受和 AI 建议分开保留。保存与恢复手记不会联系招聘方。')
            ))
          );
        }
        function syncRowLabel(row){
          return {queued:'排队中',running:['检查平台页面（模拟）','填写在线表单（模拟）','保存在线简历（模拟）','核对保存结果（模拟）'][row.step],complete:'已模拟完成',blocked:'前提未满足',failed:'已中断'}[row.status];
        }
        function syncTaskSection(){
          return section('单次同步任务','来源在发起时固定。按平台依次模拟执行，不会访问 Ego 或真实页面。',syncJobs.length?syncJobs.map(job=>{
            const active=job.targets.some(row=>['queued','running'].includes(row.status));
            const retryable=job.targets.some(row=>['failed','blocked'].includes(row.status)&&row.source?.readable);
            return h('article',{className:'jw-sync-job',key:job.id},
              h('div',{className:'jw-between jw-wrap'},h('h3',null,'在线简历同步 · '+job.createdAt),badge(job.paused&&active?'已暂停':active?'模拟进行中':job.targets.every(row=>row.status==='complete')?'已模拟完成':'有待处理项',active?'brand':'')),
              h('ol',{className:'jw-task-targets'},...job.targets.map(row=>h('li',{key:row.platform},
                h('div',{className:'jw-between jw-wrap'},h('strong',null,row.platform),badge(syncRowLabel(row),row.status==='complete'?'good':row.status==='failed'||row.status==='blocked'?'warn':'')),
                h('div',{className:'jw-sub'},row.source?row.source.label+' · '+row.source.name:'未确定可用简历来源'),
                row.reason&&h('p',{className:'jw-field-error'},row.reason)
              ))),
              h('div',{className:'jw-row jw-wrap'},
                active&&btn(job.paused?'继续演示':'暂停任务',()=>setSyncJobs(current=>current.map(item=>item.id===job.id?{...item,paused:!item.paused}:item))),
                active&&btn('模拟当前平台中断',()=>setSyncJobs(current=>current.map(item=>{
                  if(item.id!==job.id)return item;
                  const target=item.targets.find(row=>['queued','running'].includes(row.status));
                  return {...item,targets:item.targets.map(row=>row.platform===target.platform?{...row,status:'failed',reason:'已模拟平台页面中断。修复后可只重试未完成平台。'}:row)};
                }))),
                !active&&retryable&&btn('重试未完成平台（演示）',()=>retrySync(job),false,{disabled:syncBusy}),
                job.targets.some(row=>['failed','blocked'].includes(row.status))&&setupLink('处理前提设置','sources')
              )
            );
          }):[h('div',{className:'jw-inline-empty',key:'empty'},h('h3',null,tr('还没有同步任务')),h('p',{className:'jw-sub'},tr('在平台与简历中选择来源，按需发起一次同步。')),setupLink('去同步简历','sources'))]);
        }
        function planIssues(task){
          const issues=task.platforms.map(name=>platformIssue(name,task.type!=='寻找并筛选岗位')).filter(Boolean);
          if(task.type!=='整理消息与常规回复'&&(!task.intent.role.trim()||!task.intent.city.trim()))issues.push('请补齐计划的岗位方向和地区。');
          return [...new Set(issues)];
        }
        function taskPage(){
          const createTask=e=>{
            e.preventDefault();
            if(!taskName.trim()){setError('请填写计划名称。');return;}
            if(!taskPlatforms.length){setError('请至少选择一个平台。');return;}
            setTasks(current=>[...current,{id:Date.now(),name:taskName.trim(),platforms:[...taskPlatforms],type:taskType,frequency,intent:{...terms},enabled:false}]);
            setTaskName('');setTaskForm(false);setError('');setNotice('演示计划已保存为关闭。补齐前提并主动开启后，才变更为模拟运行状态。');
          };
          const form=taskForm&&h('form',{className:'jw-surface jw-pad jw-section',onSubmit:createTask},
            title('配置求职计划','可以先保存草稿；开启前检查所选平台与必需资料。'),
            h('div',{className:'jw-fields'},
              field('计划名称',h('input',{value:taskName,maxLength:80,placeholder:'例如：工作日沟通跟进',onChange:e=>setTaskName(e.target.value)})),
              field('计划内容',selectOptions('计划内容',taskType,setTaskType,['整理消息与常规回复','寻找并筛选岗位','投递已批准的岗位'].map(s=>[s,s]))),
              h('fieldset',{className:'jw-fieldset'},h('legend',null,'选择平台'),h('div',{className:'jw-row jw-wrap'},...platforms.map(name=>h('label',{className:'jw-checkbox',key:name},h('input',{type:'checkbox',checked:taskPlatforms.includes(name),onChange:e=>setTaskPlatforms(current=>e.target.checked?[...current,name]:current.filter(p=>p!==name))}),name)))),
              field('执行频率',selectOptions('执行频率',frequency,setFrequency,['每 30 分钟','每 2 小时','每天 09:00'].map(s=>[s,s]))),
              ...Object.entries({role:'岗位方向',city:'地区 / 远程',salary:'期望薪资'}).map(([key,label])=>field(label,h('input',{value:terms[key],placeholder:key==='salary'?'可稍后补充，AI 不替你承诺薪资':'填写此计划的条件',onChange:e=>setTerms({...terms,[key]:e.target.value})})))
            ),
            h('p',{className:'jw-sub jw-section-actions'},'这是计划配置演示，尚未包含正式计划的全部范围设置；不会执行真实自动工作。'),
            error&&h('p',{className:'jw-field-error',role:'alert'},error),
            h('div',{className:'jw-row'},h('button',{className:'jw-btn jw-primary',type:'submit'},'保存计划，保持关闭'),btn('取消',()=>{setTaskForm(false);setError('');}))
          );
          return h(R.Fragment,null,title('任务与计划','单次同步看进度，持续工作先保存计划，再单独开启。'),syncTaskSection(),
            h('div',{className:'jw-between jw-wrap jw-sectionhead'},title('求职计划','新计划默认关闭；配置和登录不会自动开启。'),btn('新建求职计划',()=>{setTaskForm(true);setError('');},true)),
            form,
            h('div',{className:'jw-surface'},tasks.length?tasks.map(task=>{
              const issues=planIssues(task);
              return h('article',{className:'jw-task',key:task.id},h('div',null,
                h('div',{className:'jw-tagline'},h('h3',null,task.name),badge(task.enabled&&!issues.length?'模拟已开启':task.enabled?'已暂停 · 前提失效':'已关闭',task.enabled&&!issues.length?'good':issues.length?'warn':'')),
                h('div',{className:'jw-sub'},task.type+' · '+task.platforms.join(' / ')+' · '+task.frequency),
                issues.length>0&&h('div',{className:'jw-field-error'},issues.join('；')),
                issues.length>0&&setupLink(),
                !issues.length&&h('small',null,'仅演示计划状态，不会调度执行。')
              ),h('div',{className:'jw-row'},
                h('button',{className:'jw-switch',type:'button',role:'switch','aria-label':'开启求职计划 '+task.name,'aria-checked':task.enabled&&!issues.length,disabled:!task.enabled&&!!issues.length,onClick:()=>{setTasks(current=>current.map(item=>item.id===task.id?{...item,enabled:!item.enabled}:item));setNotice(task.enabled?'计划已关闭。':'已模拟开启，未启动真实自动工作。');}},h('span')),
                btn('删除',()=>setTasks(current=>current.filter(item=>item.id!==task.id)),false,{'aria-label':'删除计划 '+task.name})
              ));
            }):h('div',{className:'jw-empty'},h('h3',null,'还没有求职计划'),h('p',null,'可以先配置平台和简历，也可以保存一份关闭的计划。'),btn('创建第一个计划',openPlan))),
            h('div',{className:'jw-footer'},'所有设置与任务仅保留在当前页面，刷新或离开后清空。')
          );
        }
        const tabs=[['today','今日推进',null],['inbox','沟通收件箱',messages.length],['jobs','岗位与投递',jobs.length],['interviews','面试与复盘',Object.values(feedbackState.drafts).filter(item=>item.saved).length],['tasks','任务与计划',tasks.length+syncJobs.length],['settings','平台与简历',null]];
        const primaryLabel=setupCompleted&&readyPlatforms.length?'新建求职计划':loggedPlatforms.length||resumes.length?'继续设置':'开始设置';
        return h('div',{className:'jw',ref:rootRef},
          h('style',null,css),
          h('header',{className:'jw-head'},
            h('div',{className:'jw-between jw-top'},
              h('div',{className:'jw-row'},h('span',{className:'jw-title-icon'},h(Icon,{name:'bag',size:24})),h('div',null,h('div',{className:'jw-tagline'},h('h1',null,tr('求职工作台')),badge('交互原型','brand')),h('div',{className:'jw-sub'},tr('把沟通、投递和面试，接成下一步行动。')))),
              h('div',{className:'jw-row'},btn(primaryLabel,()=>setupCompleted&&readyPlatforms.length?openPlan():openSettings(loggedPlatforms.length?'sources':'accounts'),true),h('button',{className:'jw-ghost',onClick:()=>ctx.layout.selectPanel(null),'aria-label':tr('返回对话'),title:tr('返回对话')},h(Icon,{name:'close',size:20})))
            ),
            h('div',{className:'jw-notice'},h(Icon,{name:'note',size:14}),'招聘平台与 AI 仍为演示 · 面试手记可保存至 DSH · 其余数据刷新后清空'),
            h('nav',{className:'jw-nav',role:'tablist','aria-label':tr('工作台导航')},...tabs.map(([id,label,count])=>h('button',{id:'jw-tab-'+id,key:id,role:'tab','aria-selected':tab===id,'aria-controls':'jw-panel',tabIndex:tab===id?0:-1,onKeyDown:e=>{
              const index=tabs.findIndex(x=>x[0]===id);
              const next=e.key==='ArrowRight'?(index+1)%tabs.length:e.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:null;
              if(next!==null){e.preventDefault();go(tabs[next][0]);e.currentTarget.parentElement.children[next].focus();}
            },onClick:()=>go(id)},tr(label),count!=null&&h('span',{className:'jw-count'},count))))
          ),
          h('main',{id:'jw-panel',role:'tabpanel','aria-labelledby':'jw-tab-'+tab,className:'jw-body'},
            notice&&h('div',{className:'jw-state',role:'status'},h('div',{className:'jw-between'},h('span',null,notice),h('button',{className:'jw-ghost','aria-label':tr('关闭提示'),onClick:()=>setNotice('')},h(Icon,{name:'close',size:15})))),
            tab==='today'?today():tab==='inbox'?inbox():tab==='jobs'?jobPage():tab==='interviews'?interviews():tab==='settings'?settingsPage():taskPage()
          )
        );
      }

      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'job-workbench',order:15,label:()=>t('求职工作台')},props=>h(Icon,{name:'bag',size:props.size||20})));
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'job-workbench'},App));
    }};
  }
});
