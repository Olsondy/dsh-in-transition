/** Reads only supported visible BOSS online-resume sections; absence is not empty. */
export function readOnlineResumeDOM(){
  const visible=node=>!!node&&node.getClientRects().length>0&&getComputedStyle(node).visibility!=='hidden',text=node=>node?.innerText?.trim().slice(0,12000)||'',nodes=(selector,root=document)=>[...root.querySelectorAll(selector)].filter(visible);
  const identity=text(nodes('.nav-figure .label-text')[0]),resumeName=text(nodes('.baseinfo-container .user-info > .name')[0]);
  const result={foreground:document.visibilityState==='visible',identity,verification:/安全验证|请完成验证|访问异常|行为异常/.test(document.body.innerText),readable:false,fields:{},work:[],projects:[],education:[],skills:'',certificates:[],required:[],attachments:[],writeSupported:false};
  if(location.origin!=='https://www.zhipin.com'||location.pathname!=='/web/geek/resume'||!result.foreground||result.verification||!identity||resumeName&&identity!==resumeName)return result;
  result.fields.name=resumeName||identity;
  const sections=nodes('.resume-item,.resume-section'),find=label=>sections.find(section=>nodes('h3,h2,.title',section).some(node=>{const heading=[...node.childNodes].filter(child=>child.nodeType===3).map(child=>child.textContent).join('').trim();return label.test(heading||text(node));}));
  const summary=find(/^(个人优势|自我评价)$/),work=find(/^工作经历$/),projects=find(/^项目经历$/);
  const advantage=summary&&nodes('.advantage-text,.resume-summary .text,.text,.text-content',summary)[0];
  if(advantage)result.fields.advantage=text(advantage);
  const readEntries=(section,kind)=>{
    const actual=nodes(':scope > .item-primary > ul > li',section),rows=actual.length?actual:nodes('.resume-item-body > .item-primary,.item-primary',section);
    return rows.slice(0,30).map((node,index)=>{
      const period=text(nodes('.period',node)[0]).replaceAll(' ','').replace(/[–—~]/g,'-'),match=period.match(/^([0-9]{4}[.][0-9]{1,2})-(至今|[0-9]{4}[.][0-9]{1,2})$/),date=value=>value==='至今'?value:value.split('.').map((part,index)=>index?part.padStart(2,'0'):part).join('-');
      const descriptions=nodes('.primary-info > .info-text',node),sectionText=label=>{const found=descriptions.find(item=>label.test(text(item.querySelector('.text-type')).replace(/[：: ]/g,'')));return found?text(found.querySelector('.text-desc')):'';};
      return{id:'visible-'+kind+'-'+index,organization:kind==='work'?text(nodes('.text-block-main .name,.company-name',node)[0]):text(nodes('.project-company',node)[0]),title:text(nodes(kind==='work'?'.position-name,.job-name':'.text-block-main .name,.project-name',node)[0]),...(kind==='projects'?{role:text(nodes('.role-name',node)[0])}:{}),start:match?date(match[1]):text(nodes('.start-date',node)[0]),end:match?date(match[2]):text(nodes('.end-date',node)[0]),description:sectionText(/^(内容|工作内容|项目描述)$/)||text(nodes('.text,.text-content',node)[0]),achievements:sectionText(/^(业绩|工作业绩|项目业绩)$/)};
    });
  };
  if(work)result.work=readEntries(work,'work');if(projects)result.projects=readEntries(projects,'projects');
  // Read-only context for the owner's job assessment; never compared, mapped or written back.
  const rows=label=>{const section=find(label);return section?nodes(':scope > .item-primary > ul > li',section).slice(0,20):[];},placeholder=/^(暂无|暂未填写|未添加|添加)/;
  result.education=rows(/^教育经历$/).map(node=>({school:text(nodes('.school-name',node)[0]),period:text(nodes('.school-period',node)[0]),details:nodes('.school-attr-list > li',node).map(text).filter(Boolean)})).filter(item=>item.school);
  const lines=label=>rows(label).map(node=>text(nodes('.primary-info',node)[0]||node)).filter(value=>value&&!placeholder.test(value));
  result.skills=lines(/^专业技能$/).join('\n');result.certificates=lines(/^资格证书$/);
  result.attachments=nodes('.resume-attachment .annex-content').map(node=>({name:text(nodes('.basis > a',node)[0]),description:text(nodes('.desc',node)[0])})).filter(item=>item.name);
  // Unknown experience markup must not be treated as an empty list.
  const supported=section=>section&&(nodes(':scope > .item-primary > ul > li',section).length>0||/暂无|未添加|添加.*经历/.test(text(section)));
  const complete=rows=>rows.every(item=>item.organization&&item.title&&item.start&&item.end);
  result.capabilities={fields:{name:!!resumeName,advantage:!!summary&&(!!advantage||/暂未填写|添加个人优势/.test(text(summary)))},work:!!supported(work)&&complete(result.work),projects:!!supported(projects)&&complete(result.projects)};
  if(result.projects.some(item=>item.role&&!item.organization))result.mappingLimitations={projects:'平台项目使用担任角色，当前来源公司字段不能冒充该角色；暂保留平台项目。'};
  result.readable=!!resumeName;
  return result;
}
