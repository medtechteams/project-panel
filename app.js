const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const num=n=>Number(n).toLocaleString('fa-IR')
const state={Pending:'آماده اجرا',Running:'در حال اجرا',Paused:'متوقف',Blocked:'نیاز به اطلاعات',Failed:'خطای اجرا',Outdated:'نسخه قدیمی','Awaiting Approval':'منتظر بررسی شما','Revision Requested':'نیاز به اصلاح',Completed:'تکمیل شد',Approved:'تأیید شد','Not Applicable':'نامرتبط',review:'بررسی مالک',passed:'موفق',disabled:'خاموش',not_applicable:'نامرتبط',needs_evidence:'نیاز به مدرک',blocked:'متوقف'}
const tag=s=>'<span class="pill '+(['Blocked','Awaiting Approval','needs_evidence','Revision Requested'].includes(s)?'warn':['Failed','Outdated','blocked'].includes(s)?'err':['disabled','not_applicable','Not Applicable'].includes(s)?'sub':'')+'">'+esc(state[s]||s)+'</span>'
const msg=(s,c='')=>'<div class="notice '+c+'">'+esc(s)+'</div>'
const button=(a,t,c='',v='')=>'<button data-act="'+a+'" data-value="'+esc(v)+'" class="'+c+'">'+esc(t)+'</button>'
const area=(id,label,hint='')=>'<label class="field">'+esc(label)+'<textarea id="'+id+'" placeholder="'+esc(hint)+'"></textarea></label>'
const input=(id,label,ph='',type='text')=>'<label class="field">'+esc(label)+'<input id="'+id+'" type="'+type+'" placeholder="'+esc(ph)+'"></label>'
const check=(id,label)=>'<label class="check"><input id="'+id+'" type="checkbox"><span>'+esc(label)+'</span></label>'
const val=id=>$('#'+id)?.value?.trim()||'',yes=id=>$('#'+id)?.checked===true
const repoIcon='<div class="repoicon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h3m9-4v4h-3M9 3v14"/><path d="M13 8h3m-3 3h2"/></svg></div>'
let app,repos=[],p,chosen,busy=false,timer,repoError=''
const phase=id=>app.stages.find(r=>r.id===id.slice(0,3))
const main=html=>{$('#main').innerHTML=html;scrollTo(0,0)}
function toast(t){
 if($('#modal').open){$('#dialogError')?.remove();$('#modalContent').insertAdjacentHTML('afterbegin','<div id="dialogError">'+msg(t,'err')+'</div>');$('#modal').scrollTop=0;return}
 clearTimeout(timer);$('#toast').textContent=t;$('#toast').hidden=false
 timer=setTimeout(()=>$('#toast').hidden=true,7000)
}
async function api(action,body={}){
 const signal=action==='session'?AbortSignal.timeout(12000):undefined
 const response=await fetch(backend+'/api/'+action,{method:'POST',signal,headers:{'Content-Type':'application/json','X-Orchestrator':session},body:JSON.stringify(body)}).catch(()=>{
  if(signal?.aborted)throw Error('مجری تا ۱۲ ثانیه پاسخ نداد. اجرای آن را بررسی کن و دوباره وارد شو.')
  throw Error('اتصال به مجری برقرار نشد. راه‌انداز را باز کن و دسترسی اتصال محلی مرورگر را بررسی کن.')
 })
 const value=await response.json()
 if(response.status===401)login(value.error)
 if(!response.ok)throw Error(value.error)
 return value.data
}
function modal(html){
 $('#modalContent').innerHTML=html
 if(!$('#modal').open)$('#modal').showModal()
}
function health(){
 const cod=app.codexTest
 $('#health').innerHTML='<button data-act="tools">ابزارها</button><button data-act="profiles">حساب‌ها</button><button data-act="monitor">پایش</button><button data-act="logout">خروج</button><button data-act="github"><i class="dot '+(app.github.ok?'good':'bad')+'"></i> GitHub</button><button data-act="codex"><i class="dot '+(cod.ok?'good':!app.codex.ok||cod.state==='failed'?'bad':'wait')+'"></i> Codex · '+(cod.ok?'آماده':cod.state==='failed'?'نیاز به بررسی':'آزمون اتصال')+'</button>'
}
function codex(){
 const c=app.codexTest
 modal('<div class="stack"><h2>وضعیت اتصال Codex</h2>'+msg(app.codex.ok?app.codex.value.version+' · ورود برقرار است':app.codex.error,app.codex.ok?'':'err')+
 (c.state==='unknown'?msg('پردازش یک درخواست واقعی هنوز بررسی نشده است.','warn'):msg(c.ok?'پاسخ زنده مدل دریافت شد.':c.error,c.ok?'':'err'))+
 '<p>برای آزمون یک پیام کوتاه بدون اطلاعات پروژه ارسال می‌شود. در صورت محدودیت اجرای محلی، پنل را با راه‌انداز ویندوز اجرا کن یا از ورود دستی پاسخ استفاده کن.</p>'+button('probe','ارسال پیام آزمایشی','primary')+'</div>')
}
async function boot(){
 app=await api('boot');health()
 const key=location.hash.slice(1)
 if(app.projects.some(x=>x.id===key))return openProject(key)
 await dashboard()
}
async function dashboard(){
 p=null;history.replaceState(null,'',location.pathname)
 app.projects=await api('projects')
 main('<div class="row top"><div><h1>پروژه‌های من</h1><p class="muted">چرخه تولید نرم‌افزار از تعریف مسئله تا نگهداری</p></div>'+button('reload','به‌روزرسانی فهرست')+'</div>'+
 (app.projects.length?'<div class="projects">'+app.projects.map(x=>'<button class="project card pad" data-act="project" data-value="'+x.id+'"><div class="row"><bdi>'+esc(x.name.split('/')[1])+'</bdi>'+tag(x.state)+'</div><span>'+esc(x.task?x.task+' · '+phase(x.task).title:'پایان مسیر')+'</span><progress class="progress" value="'+x.done+'" max="'+x.total+'"></progress><small>'+num(x.done)+' از '+num(x.total)+' مرحله تعیین تکلیف شده</small></button>').join('')+'</div>':'')+
 '<div class="grid"><section class="card"><div class="row cardtitle"><h2>اتصال از GitHub <span id="count" class="count"></span></h2><input id="search" type="search" placeholder="جست‌وجوی مخزن…" aria-label="جست‌وجوی مخزن"></div><div class="repos" id="repoList"><p class="screen">در حال دریافت فهرست مخزن‌ها…</p></div></section>'+
 '<div class="stack"><section class="card pad stack"><h2>شروع یک پروژه</h2>'+
 [['مخزن را انتخاب کن','نوع پروژه و موارد مورد نیازش را مشخص کن.'],['اولین گزارش را بررسی کن','A01 اتصال، ساختار و نسخه اولیه را بدون مصرف مدل می‌سنجد.'],['با تأیید خودت جلو برو','تغییرات هر مرحله را ببین و بعد برای ثبت در Git تصمیم بگیر.']].map(([t,d],i)=>'<div class="how"><b>'+num(i+1)+'</b><div><h3>'+t+'</h3><p>'+d+'</p></div></div>').join('')+
 '</section><section class="card pad dark"><h2>ساختار گردش کار</h2><div class="mini"><div><strong>۸</strong>فاز</div><div><strong>۷۶</strong>مرحله</div><div><strong>۳۱۸</strong>چک</div></div><p class="muted">برای هر قابلیت، فاز E جداگانه تکرار می‌شود. هر پروژه تاریخچه خودش را دارد.</p></section>'+
 msg('خلاصه پروژه متصل در مخزن مرکزی خصوصی ثبت می‌شود. قبل از هر تغییر در مخزن پروژه، فایل‌ها و شاخه مقصد را می‌بینی.')+'</div></div>')
 try{repos=await api('repositories');repoError=''}catch(e){repoError=e.message;repos=[]}
 if($('#search')){$('#search').oninput=renderRepos;renderRepos()}
}
function renderRepos(){
 const list=repos.filter(r=>r.name.toLowerCase().includes(val('search').toLowerCase())&&!app.projects.some(x=>x.name===r.name))
 $('#count').textContent='· '+num(list.length)+' مخزن خصوصی'
 if(repoError){$('#repoList').innerHTML='<div class="screen stack">'+msg(repoError,'warn')+'<p>برای ورود دوباره، روی دستگاه مجری <bdi>Connect-GitHub.cmd</bdi> را اجرا کن و بعد فهرست را به‌روز کن.</p>'+button('reload','بررسی دوباره اتصال')+'</div>';return}
 $('#repoList').innerHTML=list.map(r=>'<div class="repo row"><div class="inline">'+repoIcon+'<div><strong dir="ltr">'+esc(r.name.split('/')[1])+'</strong><small>'+(r.empty?'خالی':'دارای محتوا')+' &nbsp;·&nbsp; <bdi>'+esc(r.branch)+'</bdi></small></div></div>'+button('attach','اتصال +','',r.name)+'</div>').join('')||'<p class="screen">'+esc(repoError||'مخزنی پیدا نشد.')+'</p>'
}
function attach(name){
 chosen=repos.find(v=>v.name===name)
 modal('<div class="stack"><h2>اتصال پروژه</h2><p><bdi>'+esc(name)+'</bdi></p><div class="pair"><label class="field">نوع پروژه<select id="kind">'+(chosen.empty?'':'<option value="existing">ادامه پروژه موجود</option>')+'<option value="new">پروژه تازه</option></select></label><label class="field">پروفایل<select id="profile"><option value="light">Light · سبک</option><option value="standard">Standard · استاندارد</option><option value="enterprise">Enterprise · گسترده</option></select></label></div>'+
 accountSelect()+input('features','شناسه قابلیت‌ها با جداکننده ویرگول','FE-01')+input('cap','بودجه داخلی توکن برای کل پروژه، اختیاری','بدون سقف داخلی','number')+
 '<small>بودجه برای کنترل پیش از اجراست. سهمیه حساب را نشان نمی‌دهد و تضمین سقف سخت نیست.</small>'+
 msg('اتصال، خلاصه وضعیت را در مخزن مرکزی خصوصی ثبت می‌کند. مخزن خود پروژه فقط پس از تأیید شما تغییر می‌کند.')+
 button('connect','اتصال و مشاهده A01','primary')+'</div>')
}
async function openProject(id){
 p=await api('project',{id})
 history.replaceState(null,'','#'+id)
 project()
}
function sidebar(){
 return '<aside class="card side"><div class="row"><h3>مسیر پروژه</h3><small>'+num(p.done)+' از '+num(p.total)+'</small></div><progress class="progress" value="'+p.done+'" max="'+p.total+'"></progress>'+
 app.phases.map(a=>'<details '+(p.task?.startsWith(a.id)?'open':'')+'><summary>'+a.id+' · '+esc(a.title)+'</summary>'+p.sequence.filter(t=>t[0]===a.id).map(t=>{
  const h=p.history.find(x=>x.key===t)
  return '<button class="'+(p.task===t?'current':'')+'" data-act="'+(h?'doc':'inspect')+'" data-value="'+t+'"><code>'+t+'</code>'+esc(phase(t).title)+'<i class="dot '+(h?h.status==='Approved'?'good':'':p.task===t?'wait':'')+'"></i></button>'
 }).join('')+'</details>').join('')+'</aside>'
}
const toolLabels={documents:'اسناد پروژه',git:'Git · خواندن',context7:'Context7',properui:'Proper UI',pixlpin:'Pixlpin',twentyfirst:'21st.dev',mobbin:'Mobbin',figma:'Figma',playwright:'Playwright','axe-core':'axe-core',lighthouse:'Lighthouse',sentry:'Sentry',posthog:'PostHog'}
const methods={
 properui:[['search_screens','ساختار صفحهٔ وب'],['search_components','اجزای رابط'],['search_sections','بخش‌های صفحه'],['search_flows','مسیرهای وب'],['report','مرجع منتخب مخزن']],
 pixlpin:[['search_flows','مسیرهای واقعی کاربر'],['search_screens','صفحه‌های واقعی'],['report','مرجع منتخب مخزن']],
 twentyfirst:[['find','جست‌وجوی ایده و کامپوننت'],['report','مرجع منتخب مخزن']],
 context7:[['resolve-library-id','جست‌وجوی کتابخانه'],['query-docs','خواندن مستندات']],
 figma:[['get_metadata','ساختار و اندازه‌های طرح'],['get_design_context','جزئیات طراحی و مؤلفه‌ها'],['report','خروجی طرح از مخزن']],
 mobbin:[['search_screens','صفحه‌ها'],['search_flows','مسیرهای کاربر'],['search_sections','بخش‌های صفحه'],['report','مرجع منتخب از مخزن']]
}
function connectionLabel(name,s){
 if(name==='context7')return 'جست‌وجوی عمومی'
 if(name==='properui')return 'جست‌وجوی عمومی · بدون حساب'
 if(s.rest)return 'دسترسی خواندن با کلید محلی'
 if(s.unavailable)return 'پاسخ سرویس دریافت نشد'
 if(s.ready)return ({mobbin:'ورود تأیید شد · جست‌وجو با اشتراک پولی',figma:'ورود تأیید شد · نیازمند دسترسی به فایل',pixlpin:'متصل · جست‌وجوی محدود روزانه',twentyfirst:'متصل · فقط جست‌وجوی مرجع'})[name]
 return isLocal?button('connectTool',s.pending?'ادامهٔ ورود':('اتصال به '+toolLabels[name]),'small',name):'ورود از پنل محلی'
}
async function toolsPanel(){
 const states=await api('services')
 modal('<div class="stack"><h2>ابزارهای موتور</h2><p>دسترسی خواندن از طریق Codex انجام می‌شود. پس از ورود در مرورگر، وضعیت را به‌روز کن.</p>'+
 Object.entries(states).map(([name,s])=>'<div class="item"><div class="row"><bdi>'+toolLabels[name]+'</bdi>'+
 connectionLabel(name,s)+
 '</div><div id="service-'+name+'"></div></div>').join('')+
 '<small>Playwright روی فایل‌های انتخابی و پیشنهاد همان مرحله اجرا می‌شود. در نقش‌های تست، axe-core دسترسی‌پذیری را می‌سنجد. گزارش‌های Lighthouse، Sentry و PostHog از مخزن خصوصی خود پروژه خوانده می‌شوند.</small>'+button('tools','به‌روزرسانی وضعیت')+'</div>')
}
function toolFields(r){
 const names=r.tools||['documents']
 const lookup=names.filter(k=>!['documents','playwright','git'].includes(k))
 const options=lookup.flatMap(k=>(methods[k]||[['report','گزارش مخزن']]).map(([op,label])=>'<option value="'+k+'/'+op+'">'+toolLabels[k]+' · '+label+'</option>'))
 const toolUI=options.length?'<details'+(p.reports?.length?' open':'')+'><summary>دریافت مرجع برای این مرحله'+(p.reports?.length?' · '+num(p.reports.length)+' گزارش در مخزن':'')+'</summary><div class="stack"><label class="field">ابزار و عملیات<select id="serviceMethod">'+options.join('')+'</select></label><div id="serviceInputs" class="stack"></div><small>فقط مشخصات بالا برای سرویس انتخابی ارسال می‌شود. اطلاعات خصوصی یا رمز وارد نکن. گزارش محلی از Git خوانده می‌شود.</small>'+button('lookup','دریافت و بررسی مرجع')+'<div id="sourcesFromTools" class="stack"></div></div></details>':''
 const scan=names.includes('axe-core')?'<label class="check"><input type="checkbox" id="scanAxe" checked><span>بررسی دسترسی‌پذیری با axe-core · خطای جدی یا بحرانی مانع تأیید می‌شود.</span></label>':''
 const pw=names.includes('playwright')?'<details><summary>آزمون مرورگر Playwright</summary><div class="stack"><p>یک فایل HTML و وابستگی‌های آن را از همین پروژه انتخاب کن. مرورگر فقط نسخهٔ انتخابی و تغییرات پیشنهادی را بدون شبکه اجرا می‌کند. فقط از دادهٔ آزمایشی استفاده کن.</p>'+area('browserPlan','برنامهٔ آزمون · JSON اختیاری','')+'<pre class="mono">'+esc(JSON.stringify({entry:'index.html',sizes:['mobile','desktop'],steps:[{op:'click',id:'save'},{op:'text',id:'status',value:'ثبت شد'},{op:'noOverflow'}]},null,2))+'</pre><small>اگر برنامه خالی باشد و یک HTML انتخاب شده باشد، با اجازهٔ اجرا، سرریز افقی هر سه اندازه بررسی می‌شود. شناسه‌ها همان data-testid صفحه‌اند. دستورهای visible، text، fill، click و noOverflow مجازند.</small>'+scan+check('browserConsent','اجازه اجرای محلی فایل‌های انتخابی و تغییرات پیشنهادی را در مرورگر می‌دهم.')+'</div></details>':''
 const tips=r.advice?.length?'<details><summary>چه وقت از این ابزارها استفاده کنیم؟</summary>'+r.advice.map(v=>'<p><bdi>'+esc(toolLabels[v.tool])+'</bdi> · '+esc(v.when)+'</p>').join('')+'</details>':''
 return '<small>ابزارهای مجاز · '+names.map(k=>esc(toolLabels[k])).join('، ')+'</small>'+tips+toolUI+pw
}
function serviceInputs(){
 const [service,method]=val('serviceMethod').split('/')
 const keys=method==='report'?['path']:service==='context7'?(method==='resolve-library-id'?['libraryName','query']:['libraryId','query']):service==='figma'?['fileKey','nodeId']:['mobbin','pixlpin','properui','twentyfirst'].includes(service)?['query']:['path']
 const map={libraryName:'نام کتابخانه',libraryId:'شناسهٔ کتابخانه',query:'پرس‌وجوی عمومی',fileKey:'کلید فایل Figma',nodeId:'شناسهٔ گره مانند 1:2',path:'مسیر گزارش پالایش‌شده در مخزن'}
 const matches=(p.reports||[]).filter(f=>f.startsWith('reports/'+service+'/'))
 $('#serviceInputs').innerHTML=keys.map(k=>input('arg-'+k,map[k],k==='path'?'reports/'+service+'/summary.json':'')).join('')
 if(method!=='report'&&['pixlpin','properui','twentyfirst'].includes(service)){
  $('#arg-query').maxLength=200
  const hint={pixlpin:'عبارت عمومی دربارهٔ مسیر یا صفحه بنویس. هر جست‌وجو از سهمیهٔ روزانهٔ حساب کم می‌کند.',properui:'ساختار یا تعامل را توصیف کن. فقط نتایج مرجع خوانده می‌شوند.',twentyfirst:'نوع کامپوننت و ویژگی بصری را بنویس. جست‌وجو کد یا طرحی منتشر نمی‌کند.'}
  $('#serviceInputs').insertAdjacentHTML('beforeend','<small>'+hint[service]+'</small>')
 }
 if(service==='mobbin'&&['search_screens','search_flows'].includes(method)){
  $('#serviceInputs').insertAdjacentHTML('beforeend','<label class="field">پلتفرم<select id="arg-platform"><option value="web">وب</option><option value="ios">iOS</option></select></label>')
 }
 if(method==='report'&&matches.length){
  $('#arg-path').setAttribute('list','reportList')
  $('#arg-path').value=matches[0]
  $('#serviceInputs').insertAdjacentHTML('beforeend','<datalist id="reportList">'+matches.map(f=>'<option value="'+esc(f)+'"></option>').join('')+'</datalist>')
 }
}
function getBrowserPlan(){
 const raw=val('browserPlan')
 if(!raw&&!yes('browserConsent'))return
 let plan
 if(!raw){
  const html=[...selected].filter(f=>f.endsWith('.html'))
  if(html.length!==1)throw Error('برای آزمون پیش‌فرض یک فایل HTML انتخاب کن یا برنامهٔ آزمون را بنویس.')
  plan={entry:html[0],sizes:['mobile','tablet','desktop'],steps:[{op:'noOverflow'}]}
 }else{
  try{plan=JSON.parse(raw);if(!plan||typeof plan!=='object'||Array.isArray(plan))throw Error()}catch{throw Error('ساختار برنامهٔ آزمون مرورگر معتبر نیست.')}
 }
 if($('#scanAxe'))plan.accessibility=yes('scanAxe')
 return plan
}
async function getMaterial(){
 const [service,method]=val('serviceMethod').split('/')
 const args=Object.fromEntries($$('#serviceInputs input, #serviceInputs select').map(f=>[f.id.slice(4),f.value.trim()]))
 const d=await api('lookup',{id:p.id,task:p.task,sha:p.sha,service,method,args,path:args.path,authorized:true})
 const thumbnail=d.preview?'<img class="toolPreview" alt="پیش‌نمایش مرجع" src="'+esc(d.preview)+'">':''
 $('#sourcesFromTools').insertAdjacentHTML('beforeend','<div class="item"><bdi>'+toolLabels[service]+'</bdi>'+thumbnail+'<pre>'+esc(d.excerpt)+'</pre>'+(d.key?'<label class="check"><input class="toolRef" type="checkbox" value="'+esc(d.key)+'">افزودن همین متن به ورودی ایجنت · اعتبار ۱۵ دقیقه</label>':'')+'</div>')
}
function setup(r){
 const auto=r.tier==='L0'
 return '<div class="pad stack">'+(p.revision?msg('اصلاح خواسته‌شده · '+p.revision,'warn'):'')+
 (auto?msg(r.id==='A01'?'شناسه مخزن، نوع، پروفایل و مرجع بررسی می‌شوند. تا تأیید شما تغییری به Git ارسال نمی‌شود.':'ارزیابی فقط نام و ساختار فایل‌های مجاز را می‌خواند. کدی از مخزن اجرا نمی‌شود.'):
 area('note','توضیحات و تصمیم‌های این مرحله',r.id==='A03'?'مسئله، کاربر، تصمیم‌گیر، نتیجه مورد انتظار و نشانه موفقیت را بنویس.':'اطلاعات لازم یا پاسخ پرسش‌ها را بنویس.')+
 (p.available.length?'<details><summary>افزودن فایل‌های مرتبط به زمینه · اختیاری</summary><input id="filesearch" placeholder="بخشی از مسیر فایل"><div id="sourceList"></div></details>':'')+
 '<small>فقط فایل‌هایی که انتخاب می‌کنی و مستندات مرتبط مراحل قبل به همراه توضیحات برای مدل فرستاده می‌شوند. رمز و اطلاعات حساس وارد نکن.</small>')+
 (!auto&&p.cap&&!p.revision?'<label class="field">اولویت مصرف بودجه<select id="priority"><option value="normal">عادی</option><option value="essential">ضروری</option><option value="optional">اختیاری</option></select></label>':'')+
 (auto?'':toolFields(r))+testForm(r)+'<h3>موارد بررسی</h3>'+r.items.map(c=>'<div class="item"><label class="check"><input type="checkbox" class="opt" data-id="'+c.id+'" '+(c.optional?'':'disabled ')+(c.optional&&p.profile==='light'&&!c.light?'':'checked')+'><span><code>'+c.id+'</code> &nbsp;'+esc(c.title)+'<small>'+esc(c.expected)+'</small></span></label></div>').join('')+
 (r.when||r.items.some(c=>c.optional)?input('reason','دلیل و اثر کنارگذاری، در صورت نیاز'):'')+
 (r.when?button('skip','ثبت پیشنهاد نامرتبط بودن مرحله','small'):'')+
 (auto?'':check('consent','اجازه می‌دهم زمینه انتخابی برای همین اجرا به Codex ارسال شود.')+
 '<details><summary>بررسی متن ورودی یا ثبت دستی پاسخ</summary><div class="stack">'+button('prompt','نمایش درخواست آماده')+'<div id="preview"></div>'+area('response','پاسخ ساختاریافته مطابق قرارداد JSON')+button('manual','اعتبارسنجی پاسخ دستی')+'</div></details>')+
 button('run',auto?'اجرای بررسی محلی':'اجرای ایجنت با Codex','primary')+'</div>'
}
function evidence(c,r){
 const t=r.items.find(i=>i.id===c.id).type,k=c.id
 return '<div class="stack">'+input(k+'src','منبع مدرک و تاریخ')+input(k+'obs','مشاهده واقعی')+
 (r.id==='F09'?input(k+'environment','مرورگر، نسخه و اندازهٔ صفحه'):'')+
 (k==='F09-01'?'<small>نسخهٔ مرجع C05 · <bdi>'+esc(p.draft.designRef?.slice(0,12))+'</bdi></small>'+input(k+'reference','نشانی طرح و شناسهٔ صفحهٔ مصوب')+check(k+'compared','خروجی مرورگر با طرح و مسیر اصلی کاربر مقایسه شد.')+check(k+'yes','مقایسه روی نسخهٔ جاری موفق بود.'):'')+
 (k==='H09-03'?'<label class="field">درس‌آموخته<select id="disposition"><option value="">انتخاب کن</option><option value="local_only">فقط در همین پروژه</option><option value="candidate">پیشنهاد برای بررسی جداگانه</option></select></label><small>این مرحله چیزی در دانش مشترک منتشر نمی‌کند.</small><div class="stack" id="candidateFields" hidden>'+input('impact','بخش‌های اثرپذیر و خطر تغییر')+input('validation','شاهد اعتبار پیشنهاد')+check('sanitized','اطلاعات خصوصی و نشانه‌های پروژه حذف شده‌اند.')+'</div>':'')+
 (['review','test','client'].includes(t)||k==='F09-01'?input(k+'who',t==='client'?'نام نماینده مشتری':'نام مجری مستقل'):'')+
 (t==='client'&&r.id==='G08'?check(k+'yes','مشتری همین نسخه را بدون شرط باز پذیرفته است.'):'')+
 (t==='test'?check(k+'yes','تست روی همین نسخه اجرا و قبول شد.'):'')+
 (t==='zero'?input(k+'open','تعداد موارد باز','','number'):'')+
 (t==='permit'?input(k+'target','مقصد')+input(k+'until','انقضای مجوز','','datetime-local')+check(k+'yes','مجوز جداگانه مالک برای این مقصد و نسخه ثبت شده است. این پنل استقرار انجام نمی‌دهد.'):'')+
 (t==='match'?input(k+'expected','انتظار مصوب'):'')+
 (t==='limit'?'<select id="'+k+'op"><option value="max">سقف</option><option value="min">کف</option></select>'+input(k+'bound','حد توافق‌شده','','number')+input(k+'actual','مقدار مشاهده‌شده','','number'):'')+'</div>'
}
function opinion(a){
 if(!a)return ''
 const label={recommend:'پیشنهاد ایجنت',agree:'موافقت مستدل',challenge:'مخالفت ایجنت'}[a.position]
 const basis={fact:'واقعیت مستند',inference:'استنباط',hypothesis:'فرضیه'}[a.basis]
 return '<div class="item stack"><h3>'+esc(label)+' · '+esc(basis)+'</h3>'+
 (a.ownerView?'<p>نظر مالک · '+esc(a.ownerView)+'</p>':'')+
 '<p>دلیل · '+esc(a.reason)+'</p>'+(a.risk?msg('ریسک · '+a.risk,'warn'):'')+
 '<p>پیشنهاد · '+esc(a.recommendation)+'</p></div>'
}
function summaryCard(report){
 if(!report)return ''
 const {usage,issues,result,decision}=report
 const owner=decision.owner
 const parts=['برآورد '+(usage.estimated==null?'—':num(usage.estimated)),'مصرف واقعی '+(usage.actual==null?'نامعلوم':num(usage.actual))+' توکن']
 const refs=(report.evidence?.references||[]).map(v=>(toolLabels[v.service]||v.service)+(v.method==='report'?' (گزارش)':''))
 if(refs.length)parts.push('منابع ورودی '+[...new Set(refs)].join('، '))
 if(report.evidence?.checks?.length)parts.push('آزمون اجراشده '+report.evidence.checks.join('، '))
 if(issues.open.length)parts.push(num(issues.open.length)+' مدرک یا بررسی باز')
 if(issues.missingTests.length)parts.push(num(issues.missingTests.length)+' آزمون ناموفق یا اجرا نشده')
 const next={resolve:'رفع مانع',review:'بررسی و تصمیم مالک',resolve_disagreement:'تصمیم مالک دربارهٔ اختلاف',recorded:'تصمیم ثبت شد'}
 return '<div class="stack"><div class="row"><b>'+esc(next[decision.action])+'</b>'+tag(result.state)+'</div><small>'+esc(parts.join(' · '))+'</small>'+opinion(result.assessment)+
 (owner?.ownerDecision?msg('تصمیم مالک · '+owner.ownerDecision):'')+(owner?.choice?msg('انتخاب مالک · '+owner.choice):'')+'</div>'
}
function metricRows(){
 return (p.metrics||[]).map(m=>'<div class="item"><bdi>'+esc(m.stage)+'</bdi> · پذیرش بار اول '+(m.firstPassRate==null?'—':num(m.firstPass)+' از '+num(m.approved))+' · اصلاح '+num(m.revisions)+' · توقف یا خطا '+num(m.blocked)+' · تست ناموفق '+num(m.failedTests)+' · مصرف '+num(m.knownTokens)+(m.unknown?' + نامعلوم':'')+'</div>').join('')
}
function draft(r,d){
 const ready=p.state==='Awaiting Approval'
 return '<div class="pad stack">'+summaryCard(d.report)+(d.code?msg(d.code,'warn'):'')+d.questions.map(q=>msg(q.text,'warn')).join('')+
 (d.skip?msg('پیشنهاد کنارگذاری با دلیل · '+d.reason,'warn'):'')+
 (d.path?'<h3>خروجی پیشنهادی</h3><pre>'+esc(d.files[d.path])+'</pre>':'')+
 '<div class="row"><small>مجری · '+esc(d.author)+'</small><small>مبنای اجرا · <bdi>'+esc(d.build.slice(0,12))+'</bdi></small></div>'+
 d.checks.map(c=>'<div class="item"><div class="row"><code>'+c.id+'</code>'+tag(c.status)+'</div><p>'+esc(r.items.find(v=>v.id===c.id)?.title)+'</p>'+
 (typeof c.actual==='string'?'<small>'+esc(c.actual)+'</small>':c.actual?'<details><summary>شاهد</summary><pre>'+esc(JSON.stringify(c.actual,null,2))+'</pre></details>':'')+
 (ready&&c.status==='needs_evidence'?evidence(c,r):'')+'</div>').join('')+
 (Object.keys(d.files).length?'<h3>فایل‌های پیشنهادی</h3>'+Object.entries(d.files).map(([k,v])=>'<details class="item"><summary><bdi>'+esc(k)+'</bdi></summary>'+(Object.hasOwn(d.before,k)?'<b>قبل</b><pre class="mono">'+esc(d.before[k])+'</pre><b>بعد</b>':'')+'<pre class="mono">'+esc(v)+'</pre></details>').join(''):'')+
 (d.tests.length?'<pre>'+esc(JSON.stringify(d.tests,null,2))+'</pre>':'')+
 (ready? (d.data.choices?'<label>انتخاب استک با مالک<select id="choice"><option value="">انتخاب کن</option>'+d.data.choices.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label>':'')+
 msg('گزارش، شواهد، توضیحات و تصمیم در شاخه orchestrator/flow ذخیره می‌شوند. به‌جز ایجاد اولیه مخزن خالی، شاخه اصلی تغییر نمی‌کند.')+
 (!p.sha?check('initial','مخزن خالی است. اولین کامیت را در شاخه پیش‌فرض و شاخه فلو ایجاد کن.'):'')+
 (d.assessment?.position==='challenge'?area('ownerDecision','تصمیم نهایی مالک با توجه به ریسک','اگر خروجی باید تغییر کند، درخواست اصلاح بده.'):'')+
 check('confirm','خروجی و شواهد این نسخه را بررسی کرده‌ام و ثبت آن‌ها را در همین پروژه تأیید می‌کنم.')+
 button('approve',d.skip?'ثبت نامرتبط بودن در GitHub':'تأیید و ثبت در GitHub','primary')+
 '<details><summary>برگرداندن برای اصلاح</summary>'+area('revision','علت و انتظار اصلاح')+button('revise','درخواست اصلاح','danger')+'</details>':'')+'</div>'
}
let selected=new Set()
function project(){
 selected=new Set()
 const r=p.task&&phase(p.task)
 main('<div class="top row"><div class="break"><button class="flat small" data-act="home">همه پروژه‌ها ←</button><h1><bdi>'+esc(p.name)+'</bdi></h1><div class="muted">'+(p.kind==='new'?'پروژه تازه':'پروژه موجود')+' · '+esc(p.profile)+' · مصرف ثبت‌شده '+num(p.tokens)+(p.cap?' از '+num(p.cap):'')+(p.missingUsage?' · بخشی از مصرف نامعلوم است':'')+'</div></div><div class="inline">'+button('settings','حساب و بودجه')+(p.sha?button('ci','نتیجه CI'):'')+button('history','تاریخچه')+button('refresh','بررسی نسخه Git')+'</div></div>'+
 '<div class="work">'+sidebar()+'<section class="card">'+(r?'<div class="stage"><div class="row"><div class="inline"><code>'+p.task+'</code><h2>'+esc(r.title)+'</h2></div>'+tag(p.state)+'</div><p>'+esc(r.goal)+'</p><small>'+esc(r.name)+' &nbsp; · &nbsp; '+r.tier+' &nbsp; · &nbsp; '+num(r.items.length)+' مورد بررسی</small></div>':'<div class="pad">تمام مراحل این نسخه تعیین تکلیف شده‌اند.</div>')+
 (p.error?'<div class="pad">'+msg(p.error,'err')+'</div>':'')+
 (p.draft?draft(r,p.draft):'')+
 (p.state==='Running'?'<div class="pad stack">'+msg('اجرا در جریان است. این مرحله هنوز تأیید نشده است.')+button('stop','توقف اجرا','danger')+'</div>':['Completed','Awaiting Approval','Outdated'].includes(p.state)?'':setup(r))+'</section></div>')
 if($('#serviceInputs'))serviceInputs()
 if(p.retry?.task===p.task&&p.retry&&$('#note')){
  const b=p.retry
  $('#note').value=b.note
  if($('#browserPlan')&&b.browser)$('#browserPlan').value=JSON.stringify(b.browser,null,2)
  if($('#scanAxe'))$('#scanAxe').checked=b.browser?.accessibility!==false
  if($('#priority'))$('#priority').value=b.priority||'normal'
  if($('#reason'))$('#reason').value=b.reason
  if($('#cases')&&Array.isArray(b.cases)&&b.cases.length)$('#cases').value=JSON.stringify(b.cases,null,2)
  if($('#writeCode'))$('#writeCode').checked=b.requestCode
  if(Array.isArray(b.sources))selected=new Set(b.sources.filter(v=>p.available.includes(v)))
  if(Array.isArray(b.off))for(const box of $$('.opt:not(:disabled)'))box.checked=!b.off.includes(box.dataset.id)
 }
 if($('#filesearch')){$('#filesearch').oninput=sources;sources()}
}
function sources(){
 const paths=p.available.filter(path=>path.toLowerCase().includes(val('filesearch').toLowerCase())).slice(0,40)
 $('#sourceList').innerHTML='<small>حداکثر ۴۰ نتیجه در هر جست‌وجو، حداکثر ۱۲ فایل انتخابی</small>'+paths.map(f=>'<label class="check"><input type="checkbox" class="src" data-path="'+esc(f)+'" '+(selected.has(f)?'checked':'')+'><bdi>'+esc(f)+'</bdi></label>').join('')
}
document.onchange=e=>{if(e.target.id==='serviceMethod')serviceInputs();if(e.target.id==='disposition')$('#candidateFields').hidden=e.target.value!=='candidate';if(e.target.matches('.src')){const f=e.target.dataset.path;e.target.checked?selected.add(f):selected.delete(f)}}
function options(mode){
 const references=$$('.toolRef:checked').map(i=>i.value)
 const browser=mode==='skip'?undefined:getBrowserPlan()
 return {...(references.length&&mode!=='skip'?{references}:{}),browser,browserConsent:yes('browserConsent'),id:p.id,task:p.task,sha:p.sha,priority:val('priority')||'normal',note:val('note'),off:$$('.opt:not(:checked)').map(e=>e.dataset.id),reason:val('reason'),consent:yes('consent'),requestCode:yes('writeCode'),cases:getCases(),sources:[...selected],mode,...(mode==='manual'?{response:val('response')}:{})}
}
function approval(){
 const evidence={},n=k=>val(k)===''?null:Number(val(k))
 for(const c of p.draft.checks.filter(c=>c.status==='needs_evidence')){
  const k=c.id
  const extra=k==='H09-03'?{disposition:val('disposition'),...(val('disposition')==='candidate'?{validation:val('validation'),impact:val('impact'),sanitized:yes('sanitized')}:{})}:k.startsWith('F09-')?{environment:val(k+'environment'),reference:val(k+'reference'),compared:yes(k+'compared')}:{}
  evidence[k]={...extra,build:p.draft.build,observation:val(k+'obs'),source:val(k+'src'),person:val(k+'who'),accepted:yes(k+'yes'),passed:yes(k+'yes'),granted:yes(k+'yes'),expected:val(k+'expected'),target:val(k+'target'),until:val(k+'until')?new Date(val(k+'until')).toISOString():'',open:n(k+'open'),actual:n(k+'actual'),bound:n(k+'bound'),op:val(k+'op')}
 }
 return {id:p.id,digest:p.draft.digest,action:'approve',ownerDecision:val('ownerDecision'),choice:val('choice'),initial:yes('initial'),confirm:yes('confirm'),evidence}
}
async function action(a,v){
 if(a==='tools'){modal('<p>در حال بررسی دسترسی ابزارها…</p>');return toolsPanel()}
 if(a==='lookup')return getMaterial()
 if(a==='connectTool'){
  const d=await api('connect-service',{service:v})
  if(d.connected)return toolsPanel()
  $('#service-'+v).innerHTML='<a target="_blank" rel="noopener noreferrer" href="'+esc(d.url)+'">ادامهٔ ورود رسمی در مرورگر ↗</a>'
  return
 }
 if(['login','logout','profiles','editProfile','saveProfile','probeProfile','settings','saveSettings','monitor','sync','ci'].includes(a))return extras(a,v)
 if(a==='home'||a==='reload'){if(!session)return login();history.replaceState(null,'',location.pathname);return boot()}
 if(a==='project')return openProject(v)
 if(a==='github')return modal('<div class="stack"><h2>حساب GitHub</h2>'+msg(app.github.ok?'حساب متصل · '+app.github.value.name:app.github.error,app.github.ok?'':'err')+'<p>فقط مخزن‌های خصوصی فعال حساب نمایش داده می‌شوند. برای تمدید ورود در ویندوز، Connect-GitHub.cmd را اجرا و سپس صفحه را تازه کن.</p></div>')
 if(a==='codex')return codex()
 if(a==='probe'){app.codexTest=await api('probe');health();return codex()}
 if(a==='attach')return attach(v)
 if(a==='connect'){
  const x=await api('attach',{name:chosen.name,account:val('account'),kind:val('kind'),profile:val('profile'),cap:Number(val('cap')||0),features:(val('features')||'FE-01').split(/[,،\s]+/)})
  $('#modal').close();return openProject(x.id)
 }
 if(a==='history')return modal('<div class="stack"><h2>تاریخچه اجرا و تصمیم</h2><details><summary>عملکرد نقش‌ها در این پروژه</summary>'+metricRows()+'</details>'+([...p.events].reverse().map(e=>'<div class="item"><div class="row"><code>'+e.key+'</code>'+tag(e.state)+'</div><small>'+new Date(e.at).toLocaleString('fa-IR')+' · '+esc(e.reason||e.commit?.slice(0,9)||'')+(e.usage?' · مصرف '+(e.usage.total==null?'نامعلوم':num(e.usage.total))+(e.estimate?' · برآورد '+num(e.estimate):''):'')+'</small></div>').join('')||'رویدادی ثبت نشده.')+'</div>')
 if(a==='doc'){
  const d=await api('document',{id:p.id,key:v})
  return modal('<div class="stack"><h2>'+esc(phase(v).title)+'</h2><bdi>'+esc(d.path)+'</bdi>'+summaryCard(d.report)+'<pre>'+esc(d.doc)+'</pre><a target="_blank" rel="noopener" href="https://github.com/'+esc(p.name)+'/commit/'+d.commit+'">مشاهده کامیت و شواهد در GitHub ↗</a></div>')
 }
 if(a==='inspect'){
  if(v===p.task){$('.stage').scrollIntoView();return}
  const r=phase(v)
  return modal('<div class="stack"><h2>'+esc(r.title)+'</h2><p>'+esc(r.goal)+'</p>'+msg('تا تعیین تکلیف مراحل قبلی، اجرای این مرحله فعال نمی‌شود.')+r.items.map(c=>'<div class="item"><code>'+esc(c.id)+'</code> '+esc(c.action)+'</div>').join('')+'</div>')
 }
 if(a==='prompt'){
  const d=await api('prompt',options('prompt'))
  $('#preview').innerHTML='<small>'+esc(d.tier)+' · برآورد '+num(d.estimate)+' توکن</small><textarea id="prepared" readonly dir="auto"></textarea>'+button('copy','کپی متن')
  $('#prepared').value=d.prompt;return
 }
 if(a==='copy'){await navigator.clipboard.writeText($('#prepared').value);return toast('درخواست کپی شد.')}
 if(a==='refresh')p=await api('refresh',{id:p.id})
 if(a==='approve')p=await api('decide',approval())
 if(a==='revise')p=await api('decide',{id:p.id,digest:p.draft.digest,action:'revise',reason:val('revision')})
 if(['run','manual','skip'].includes(a)){
  const b=options(a==='run'?'codex':a)
  if(a==='run'&&phase(p.task).tier!=='L0'&&!b.consent)throw Error('ارسال به مدل هنوز انتخاب نشده است.')
  if(a==='skip'&&!b.reason)throw Error('دلیل نامرتبط بودن مرحله را بنویس.')
  const screen=$('.work section')
  screen.insertAdjacentHTML('afterbegin','<div id="running" class="pad stack">'+msg('در حال بررسی نسخه Git و اجرای مرحله…')+button('stop','توقف اجرا','danger')+'</div>')
  scrollTo(0,0)
  try{p=await api('start',b)}catch(e){
   $('#running')?.remove()
   if(p&&session){
    const fresh=await api('project',{id:p.id}).catch(()=>null)
    if(fresh&&fresh.events.length!==p.events.length){p=fresh;project()}
   }
   throw e
  }
 }
 project()
}
$('#close').onclick=()=>$('#modal').close()
$('#home').dataset.act='home'
document.onclick=async e=>{
 const b=e.target.closest('button[data-act]')
 if(!b)return
 if(b.dataset.act==='stop'){try{await api('stop',{id:p.id});toast('درخواست توقف ثبت شد.')}catch(e){toast(e.message)}return}
 if(busy)return
 busy=true;document.body.classList.add('busy')
 const text=b.innerHTML
 b.disabled=true
 if(['login','run','connect','approve','refresh','probe','skip','manual'].includes(b.dataset.act))b.textContent='در حال انجام…'
 try{await action(b.dataset.act,b.dataset.value)}catch(e){toast(e.message)}
 finally{busy=false;b.disabled=false;b.innerHTML=text;document.body.classList.remove('busy')}
}
const backend=$('meta[name=api]').content
const isLocal=$('meta[name=mode]').content==='local'
let session=isLocal?sessionStorage.getItem('orch-session')||'':''
function remember(s){
 session=s
 if(isLocal){if(s)sessionStorage.setItem('orch-session',s);else sessionStorage.removeItem('orch-session')}
}
function login(error){
 remember('');p=null;app=null;repos=[];chosen=null;$('#modal').close();$('#health').innerHTML=''
 main('<div class="signin card pad stack"><div class="row"><h1>ورود به پنل پروژه‌ها</h1><span class="pill">ورود یک‌بارمصرف</span></div><p>روی دستگاه مجری، فایل <bdi>Pair-Code.cmd</bdi> را باز کن. کد ورود فقط پنج دقیقه اعتبار دارد.</p>'+input('pin','کد ورود','کد یک‌بارمصرف')+
 button('login','ورود به پنل','primary')+(error?msg(error,'warn'):'')+'<small>برای ورود محلی با حساب ویندوز، می‌توانی <bdi>Start-Orchestrator.cmd</bdi> را اجرا کنی. رمز حساب GitHub یا Codex را وارد نکن.</small><small>مقصد · <bdi>'+esc(backend||location.origin)+'</bdi></small></div>')
 $('#pin').autocomplete='one-time-code'
 $('#pin').type='password'
 if(!isLocal&&backend.startsWith('http://127.0.0.1:')){
  $('.signin .field').insertAdjacentHTML('beforebegin','<div class="notice">اگر مرورگر به شبکهٔ محلی دسترسی ندارد، کد را مستقیماً در پنل محلی وارد کن.<br><a href="'+esc(backend)+'/" target="_blank" rel="noopener noreferrer">باز کردن پنل محلی ↗</a></div>')
 }
 $('#pin').onkeydown=e=>{if(e.key==='Enter')$('[data-act=login]').click()}
}
async function signIn(pin){
 try{remember(await api('session',{pin}))}catch(e){return login(e.message)}
 await boot()
}
async function entry(){
 const code=location.hash.match(/^#pair=([0-9a-f]{20})$/)?.[1]
 if(code){history.replaceState(null,'',location.pathname);await signIn(code)}
 else if(session)await boot()
 else login()
}
function accountSelect(current='default'){
 return '<label class="field">حساب Codex<select id="account" dir="ltr">'+app.profiles.map(v=>'<option '+(v.id===current?'selected':'')+'>'+esc(v.id)+'</option>').join('')+'</select></label>'
}
function accountPanel(){
 const rows=app.profiles.map(v=>'<div class="item"><div class="row"><bdi>'+esc(v.id)+'</bdi><div class="inline">'+button('probeProfile','آزمون زنده','small',v.id)+button('editProfile','مدل‌ها','small',v.id)+'</div></div><small>'+['L1','L2','L3'].map(k=>k+' · '+esc(v.models[k]||'پیش‌فرض')).join(' / ')+'</small></div>').join('')
 modal('<div class="stack"><h2>حساب‌ها و مدل‌ها</h2>'+rows+button('editProfile','افزودن حساب')+msg('برای هر حساب جدید، پس از انتخاب یک نام، ورود رسمی را روی مجری انجام بده. آزمون زنده یک درخواست کوتاه به همان حساب می‌فرستد.')+'</div>')
}
function editProfile(id){
 const v=app.profiles.find(a=>a.id===id)
 modal('<div class="stack"><h2>تنظیم مدل هر سطح</h2>'+input('alias','شناسه حساب','team2')+
 ['L1','L2','L3'].map((k,i)=>input(k,k+' · '+['اقتصادی','معمول','قوی'][i],'پیش‌فرض CLI')).join('')+
 '<small>فقط نام مدل‌های در دسترس حساب را وارد کن. کلید یا رمز وارد نکن.</small>'+button('saveProfile','ذخیره تنظیمات','primary')+'</div>')
 if(v){$('#alias').value=id;$('#alias').disabled=true;for(const k of ['L1','L2','L3'])$('#'+k).value=v.models[k]||''}
}
function testForm(r){
 if(!/^[D-H]/.test(r.id))return ''
 const code=/^(D0[5-9]|E0[1-9])$/.test(r.id)
 return (code?check('writeCode','این مأموریت باید پیشنهاد تغییر کد داشته باشد.'):'')+
 '<details class="item"><summary>تست واقعی تابع جاوااسکریپت</summary><div class="stack"><p>یک فایل JS مستقل و یک تابع همگام انتخاب کن. موتور تست را روی تغییر پیشنهادی یا فایل قبلی انتخاب‌شده اجرا می‌کند. شکست هر مورد، ثبت را متوقف می‌کند.</p>'+
 area('cases','تست‌های مستقل از مدل · JSON','[]')+'<small>فیلد check اختیاری است. شناسه چک تست متناظر را قرار بده. مثال ساختاری</small><pre class="mono">'+esc(JSON.stringify([{id:'TC-01',path:'src/balance.js',fn:'balance',args:[10,3],expected:7}],null,2))+'</pre></div></details>'
}
function getCases(){
 if(!val('cases'))return []
 try{return JSON.parse(val('cases'))}catch{throw Error('ساختار JSON تست‌ها معتبر نیست.')}
}
async function monitor(sync){
 const info=await api('monitor',{sync}),records=new Map((info.remote.value||[]).map(v=>[v.id,v]))
 for(const row of info.local)records.set(row.id,row)
 const list=[...records.values()]
 const rows=list.map(row=>{
  const last=row.documents.at(-1),href=last?'https://github.com/'+row.name+'/blob/'+last.commit+'/'+last.path:null
  const destination=href&&/^https:\/\/github\.com\/medtechteams\/[\w.-]+\/blob\/[0-9a-f]+\/docs\/[a-zA-Z0-9_.\/-]+$/.test(href)?'<a href="'+esc(href)+'" target="_blank" rel="noopener">آخرین سند ↗</a>':''
  return '<article class="card pad stack"><div class="row"><bdi>'+esc(row.name)+'</bdi>'+tag(row.state)+'</div><div class="row"><span>'+esc(row.current||'')+' · '+esc(row.title)+'</span><b>'+num(row.progress)+'٪</b></div><progress class="progress" value="'+Number(row.progress)+'" max="100"></progress><p>تأییدشده '+num(row.approved)+' &nbsp;·&nbsp; نامرتبط '+num(row.excluded)+' &nbsp;·&nbsp; معطل مدرک '+num(row.counters.evidence)+' &nbsp;·&nbsp; مانع '+num(row.counters.blocked)+'</p><p>تست کد '+num(row.counters.productTests)+' &nbsp;·&nbsp; بررسی نحو '+num(row.counters.codeChecks)+' &nbsp;·&nbsp; توکن '+num(row.usage.known)+(row.usage.unknown?' + نامعلوم':'')+'</p><div class="row"><small>'+esc(({synced:'همگام',pending:'در صف همگام‌سازی',local:'محلی'})[row.sync?.state]||'گزارش مرکزی')+' · '+esc(row.account)+' · '+esc(new Date(row.updated).toLocaleString('fa-IR'))+'</small>'+destination+(row.sync?button('project','مشاهده','small',row.id):'')+'</div></article>'
 }).join('')
 main('<div class="top row"><h1>پایش مرکزی</h1><div class="inline">'+button('home','بازگشت')+button('sync','همگام‌سازی','primary')+'</div></div><div class="stack">'+
 (!info.remote.ok?msg('ارتباط مخزن مرکزی برقرار نیست. اطلاعات محلی نمایش داده می‌شود.','warn'):msg('خلاصه پروژه‌ها روی شاخه خصوصی orchestrator/monitor نگهداری می‌شود. متن مستندات و کد پروژه به آن منتقل نمی‌شود.'))+
 (rows||'<div class="card screen">هنوز پروژه‌ای برای پایش ثبت نشده است.</div>')+'</div>')
}
async function extras(a,v){
 switch(a){
 case 'login':return signIn(val('pin'))
 case 'logout':await api('logout');return login()
 case 'profiles':return accountPanel()
 case 'editProfile':return editProfile(v)
 case 'saveProfile':{
  const account=val('alias'),models=Object.fromEntries(['L1','L2','L3'].map(k=>[k,val(k)]))
  app.profiles=await api('configure',{account,models})
  accountPanel()
  if(account!=='default')$('#modalContent').insertAdjacentHTML('afterbegin','<div class="notice">برای ورود این حساب در پوشه برنامه اجرا کن <pre class="mono">node runtime/login.mjs '+esc(account)+'</pre></div>')
  return
 }
 case 'probeProfile':{
  const result=await api('probe',{account:v})
  accountPanel()
  $('#modalContent').insertAdjacentHTML('afterbegin',msg(v+' · '+(result.ok?'پاسخ واقعی دریافت شد':result.error),result.ok?'':'err'));return
 }
 case 'settings':
  modal('<div class="stack"><h2>تنظیمات اجرای پروژه</h2>'+accountSelect(p.account)+input('cap','سقف داخلی توکن','۰ یعنی بدون سقف','number')+button('saveSettings','ثبت تغییر','primary')+'</div>')
  $('#cap').value=p.cap;return
 case 'saveSettings':
  p=await api('settings',{id:p.id,account:val('account'),cap:Number(val('cap'))})
  $('#modal').close();return project()
 case 'monitor':return monitor(false)
 case 'sync':return monitor(true)
 case 'ci':{
  const result=await api('ci',{id:p.id})
  modal('<div class="stack"><h2>بررسی‌های GitHub</h2><bdi>'+esc(result.sha)+'</bdi>'+result.checks.map(v=>'<div class="item"><bdi>'+esc(v.name)+'</bdi> · '+esc(v.result||v.status)+' <a target="_blank" rel="noopener" href="'+esc(v.url)+'">مشاهده ↗</a></div>').join('')+(!result.total?msg('برای این نسخه گزارشی ثبت نشده است.','warn'):'')+'</div>')
  return
 }
 }
}
entry().catch(e=>login(e.message))
