(function(){
const D=window.DATA, $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(n<0?'−$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US');
const num=n=>Number(n).toLocaleString('en-US');
const KEY='autopilot-v1';
const PUBLIC=window.AP_PUBLIC===true;
let S={start:'',ticks:{},m:{},calc:{},pipe:[0,0,0,0],cost:0,name:'',profile:null};
function normalize(x){
  const o=x&&typeof x==='object'&&!Array.isArray(x)?x:{}, obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'', nn=v=>{v=Number(v);return isFinite(v)&&v>=0?v:0};
  const r={start:/^\d{4}-\d\d-\d\d$/.test(o.start)?o.start:'',ticks:{},m:{},calc:{},pipe:[0,0,0,0],cost:0,name:str(o.name,40).trim(),profile:null,vids:[],ch:{}};
  Object.keys(obj(o.ticks)).slice(0,200).forEach(k=>{if(/^[\w-]{1,20}$/.test(k)&&o.ticks[k])r.ticks[k]=1});
  Object.keys(obj(o.m)).slice(0,40).forEach(k=>{const v=o.m[k];if(/^[\w-]{1,20}$/.test(k)&&v!==''&&v!=null&&isFinite(Number(v)))r.m[k]=nn(v)});
  const c=obj(o.calc);['niche','cViews','cRpm','cVids','cPer','cTools','cHours'].forEach(k=>{if(c[k]!=null&&c[k]!==''&&isFinite(Number(c[k])))r.calc[k]=nn(c[k])});if('ypp' in c)r.calc.ypp=!!c.ypp;
  if(Array.isArray(o.pipe))r.pipe=[0,1,2,3].map(i=>Math.min(999,Math.floor(nn(o.pipe[i]))));
  r.cost=[0,1,2].includes(Number(o.cost))?Number(o.cost):0;
  if(o.profile&&typeof o.profile==='object'&&!Array.isArray(o.profile)){r.profile={};Object.keys(o.profile).slice(0,20).forEach(k=>{if(/^[a-zA-Z]{1,16}$/.test(k)&&typeof o.profile[k]==='string')r.profile[k]=o.profile[k].slice(0,60)})}
  if(Array.isArray(o.vids))o.vids.slice(0,500).forEach((v,i)=>{if(!v||typeof v!=='object')return;
    r.vids.push({id:/^[\w-]{1,24}$/.test(v.id)?v.id:'v'+i,title:str(v.title,140)||'Untitled',kind:v.kind==='Short'?'Short':'Long',stage:Math.min(7,Math.floor(nn(v.stage))),
      date:/^\d{4}-\d\d-\d\d$/.test(v.date)?v.date:'',views:v.views==null||v.views===''?null:Math.round(nn(v.views)),earn:v.earn==null||v.earn===''?null:Math.round(nn(v.earn)*100)/100})});
  const ch=obj(o.ch);r.ch={name:str(ch.name,80),niche:str(ch.niche,80),long:ch.long===''||ch.long==null?'':Math.min(14,Math.floor(nn(ch.long))),short:ch.short===''||ch.short==null?'':Math.min(50,Math.floor(nn(ch.short)))};
  return r;
}
try{S=normalize(JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){S=normalize({})}
let shCol=null,shJobs=[],shState='load',shSeen='',shAsk='';
const hadLocal=Object.keys(S.ticks).length>0||!!S.start||!!S.name;

/* saving: this device always; the account when the page is given a database */
let docRef=null,writing=false,dirty=false,timer=0;
async function push(){
  if(!docRef)return; if(writing){dirty=true;return}
  writing=true;
  try{await docRef.set(JSON.parse(JSON.stringify(S)))}catch(e){if(e&&e.code!=='unavailable'){docRef=null;setSync(false)}}
  writing=false; if(dirty){dirty=false;push()}
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){} clearTimeout(timer); timer=setTimeout(push,700)}
function setSync(on){const el=$('#sync');el.textContent=on?'Saved to your account':'Saved on this device';el.classList.toggle('on',on)}
(async()=>{try{
  if(!window.claude||!window.claude.use){shState='off';renderShorts();return}
  const db=await window.claude.use('db'); if(!db){shState='off';renderShorts();return}
  const ref=db.doc('state/main'); const snap=await ref.get();
  docRef=ref; setSync(true); shStart(db);
  if(snap.exists){S=normalize(JSON.parse(JSON.stringify(snap.data())));S.profile=cleanProfile(S.profile);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){} renderAll()}
  else if(hadLocal)push();
}catch(e){}})();

const WEEKS=D.phases.flatMap(p=>p.weeks);
const TASKS=WEEKS.flatMap(w=>w.tasks.map(t=>Object.assign({week:w.n},t)));
const NW=WEEKS.length;
function nowWeek(){
  if(!S.start)return 1;
  const d=Math.floor((Date.now()-new Date(S.start+'T00:00').getTime())/864e5);
  return Math.min(NW,Math.max(1,Math.floor(d/7)+1));
}
const doneIn=list=>list.filter(t=>S.ticks[t.id]).length;

/* shorts maker: the page keeps the queue; Claude cuts the clips on the PC and writes them back */
const SH_ST={queued:['idle','Waiting for Claude'],making:['warn','Being cut'],ready:['go','Pick one to post'],post:['warn','Posting asked'],posted:['go','Posted'],failed:['stop','Could not be made']};
function ytId(u){try{const x=new URL(u.trim()),h=x.hostname.replace(/^(www|m|music)\./,'');
  if(h==='youtu.be')return (x.pathname.slice(1).match(/^[\w-]{11}/)||[null])[0];
  if(h==='youtube.com'){if(x.pathname==='/watch'){const v=x.searchParams.get('v')||'';return /^[\w-]{11}$/.test(v)?v:null}
    const m=x.pathname.match(/^\/(shorts|live|embed)\/([\w-]{11})/);if(m)return m[2]}}catch(e){}return null}
function shStart(db){
  shCol=db.collection('shorts');
  const t=setTimeout(()=>{if(shState==='load'){shState='slow';renderShorts()}},10000);
  shCol.onSnapshot(snap=>{clearTimeout(t);shState='ok';shJobs=snap.docs.map(d=>Object.assign({},d.data(),{id:d.id})).sort((a,b)=>(b.created||0)-(a.created||0));renderShorts()},
    ()=>{clearTimeout(t);shState='off';renderShorts()});
}
function clipHtml(j,c){
  const n=Number(c.n)||0, blob=/^[\w-]+$/.test(c.blob||'')?'/_blob/'+c.blob:'', picked=j.pick===n, canPick=j.status==='ready';
  let acts='<button type="button" class="mini" data-copy="t" data-job="'+esc(j.id)+'" data-n="'+n+'">Copy title</button><button type="button" class="mini" data-copy="d" data-job="'+esc(j.id)+'" data-n="'+n+'">Copy description</button>';
  if(canPick){
    if(shAsk===j.id+':'+n)acts='<div class="confirm"><span>Post this one to your channel?</span><button type="button" class="mini go" data-post="'+esc(j.id)+'" data-n="'+n+'">Yes, post it</button><button type="button" class="mini" data-cancel="1">Cancel</button></div>';
    else if(j.mine)acts+='<button type="button" class="mini go" data-ask="'+esc(j.id)+':'+n+'">Post this one</button>';
  }
  return '<div class="clip'+(picked?' picked':'')+'">'+(blob?'<video controls preload="none" playsinline src="'+blob+'"'+(/^[\w-]+$/.test(c.poster||'')?' poster="/_blob/'+c.poster+'"':'')+'></video>':'')
    +'<h4>'+n+'. '+esc(c.title)+'</h4><p class="desc">'+esc(c.desc)+'</p>'+(c.why?'<p class="why">'+esc(c.why)+(c.len?' · '+esc(c.len)+' s':'')+'</p>':'')
    +(picked?'<span class="pill '+(j.status==='posted'?'go':'warn')+'">'+(j.status==='posted'?'Posted':'Your pick')+'</span>':'')
    +'<div class="clip-acts">'+acts+'</div></div>';
}
function renderShorts(){
  const how=$('#shHow'), box=$('#shJobs'); if(!box)return;
  how.textContent=shState==='off'?'The queue needs your Claude account. Open this page signed in on claude.ai.':
    shState==='slow'?'The queue can\'t be reached yet. It will appear by itself when it answers.':
    'The cutting runs on your PC, not in this page. After you add a link, tell Claude “make my shorts”. When the ten are here, press Post on one and tell Claude “post my pick”. The video files are also on your PC, in the yt-autopilot work folder.';
  $('#shAdd').disabled=shState!=='ok';
  const key=JSON.stringify(shJobs)+shAsk+shState; if(key===shSeen)return; shSeen=key;
  if(shState!=='ok'){box.innerHTML='';return}
  if(!shJobs.length){box.innerHTML='<p class="muted" style="margin-top:22px">Nothing in the queue yet. Add your first video above.</p>';return}
  box.innerHTML=shJobs.map(j=>{
    const st=SH_ST[j.status]||SH_ST.queued, clips=Array.isArray(j.clips)?j.clips:[];
    const link=/^[\w-]{11}$/.test(j.vid||'')?'https://www.youtube.com/watch?v='+j.vid:'';
    let body='';
    if(j.status==='failed')body='<p class="note">'+esc(j.error||'Claude could not make clips from this video.')+'</p>';
    else if(clips.length)body=(j.mine?'':'<p class="note" style="margin:0 0 14px">Posting is off for this video: it is a sample, or the permission box was not ticked.</p>')
      +(j.status==='posted'&&/^https:\/\/(www\.)?youtube\.com\//.test(j.postedUrl||'')?'<p class="note" style="margin:0 0 14px">Posted: <a href="'+esc(j.postedUrl)+'" target="_blank" rel="noopener">'+esc(j.postedUrl)+'</a></p>':'')
      +'<div class="clips">'+clips.map(c=>clipHtml(j,c)).join('')+'</div>';
    else body='<p class="note">'+(j.status==='making'?'Claude is cutting the clips now.':'Tell Claude “make my shorts” to start this one.')+'</p>';
    return '<div class="panel job"><div class="job-head"><h3>'+esc(j.title||'Video '+(j.vid||''))+'</h3><span class="pill '+st[0]+'">'+st[1]+'</span>'
      +(j.status==='queued'||j.status==='failed'?'<button type="button" class="mini" data-del="'+esc(j.id)+'">Remove</button>':'')
      +'<span class="small muted">'+(link?'<a href="'+link+'" target="_blank" rel="noopener">'+link+'</a>':'')+(j.note?' · Aim: '+esc(j.note):'')+'</span></div><div class="job-body">'+body+'</div></div>';
  }).join('');
}
function copyText(t,btn){
  const done=()=>{const o=btn.textContent;btn.textContent='Copied';setTimeout(()=>{btn.textContent=o},1200)};
  const old=()=>{const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{document.execCommand('copy');done()}catch(e){}a.remove()};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,old);else old();
}
($('#shForm')||document.createElement('form')).addEventListener('submit',async e=>{
  e.preventDefault(); const msg=$('#shMsg'), vid=ytId($('#shUrl').value);
  if(!shCol){msg.textContent='The queue is not connected yet.';return}
  if(!vid){msg.textContent='That is not a YouTube video link. Paste the link from the address bar or the Share button.';return}
  if(!$('#shMine').checked){msg.textContent='Tick the box first. YouTube pays nothing for clips of other people’s videos, even with permission to monetize, and owners can have them taken down, so this tool is for your own videos or ones you are allowed to clip.';return}
  if(shJobs.some(j=>j.vid===vid&&j.status!=='failed')){msg.textContent='That video is already in the queue.';return}
  $('#shAdd').disabled=true;
  try{await shCol.doc('j'+Date.now()).set({vid:vid,note:$('#shNote').value.trim().slice(0,200),mine:$('#shMine').checked,status:'queued',created:Date.now()});
    $('#shUrl').value='';$('#shNote').value='';$('#shMine').checked=false;msg.textContent='Added. Now tell Claude “make my shorts”.'}
  catch(err){msg.textContent='Could not save it. Try again in a moment.'}
  $('#shAdd').disabled=shState!=='ok';
});
($('#shJobs')||document.createElement('div')).addEventListener('click',async e=>{
  const b=e.target.closest('button'); if(!b)return;
  if(b.dataset.copy){const j=shJobs.find(x=>x.id===b.dataset.job),c=j&&(j.clips||[]).find(x=>Number(x.n)===Number(b.dataset.n));if(c)copyText(b.dataset.copy==='t'?c.title||'':c.desc||'',b);return}
  if(b.dataset.ask){shAsk=b.dataset.ask;renderShorts();return}
  if(b.dataset.cancel){shAsk='';renderShorts();return}
  if(b.dataset.post&&shCol){b.disabled=true;shAsk='';try{await shCol.doc(b.dataset.post).update({pick:Number(b.dataset.n),status:'post',pickedAt:Date.now()})}catch(err){b.disabled=false}return}
  if(b.dataset.del&&shCol){b.disabled=true;try{await shCol.doc(b.dataset.del).delete()}catch(err){b.disabled=false}}
});

/* studio: the video board */
const STAGES=['Idea','Script','Voice','Visuals','Edit','Title & thumbnail','Scheduled','Posted'];
const VFILS=[['all','All'],['idea','Ideas'],['make','Being made'],['sched','Scheduled'],['posted','Posted']];
let vFil='all',vDel='';
const vGroup=v=>v.stage===0?'idea':v.stage===6?'sched':v.stage===7?'posted':'make';
function stTiles(){
  const V=S.vids, c=S.ch, wk=Date.now()-7*864e5;
  const up=k=>V.filter(v=>v.kind===k&&v.stage===7&&v.date&&new Date(v.date+'T00:00').getTime()>=wk).length;
  const goal=(n,g)=>g>0?n+' of '+g:String(n);
  const T=[['Ideas waiting',V.filter(v=>v.stage===0).length,'Keep 10 or more ahead','var(--sticker)'],['Being made',V.filter(v=>v.stage>0&&v.stage<6).length,'Script to thumbnail','var(--blue)'],
    ['Long videos, last 7 days',goal(up('Long'),+c.long||0),'Posted against your goal','var(--pink)'],['Shorts, last 7 days',goal(up('Short'),+c.short||0),'Posted against your goal','var(--good)']];
  const pv=V.filter(v=>v.stage===7),tv=pv.reduce((a,v)=>a+(+v.views||0),0),te=pv.reduce((a,v)=>a+(+v.earn||0),0);
  $('#vSum').textContent=pv.length?pv.length+' posted · '+num(tv)+' views · '+money(te)+' earned'+(tv>0&&te>0?' · your real RPM is $'+(te/tv*1000).toFixed(2)+' per 1,000 views':''):'';
  $('#stTiles').innerHTML=T.map(t=>'<div class="tile" style="--tc:'+t[3]+'"><span class="lbl"><i class="dot"></i>'+esc(t[0])+'</span><span class="val">'+esc(t[1])+'</span><span class="sub">'+esc(t[2])+'</span></div>').join('');
}
function renderStudio(){
  if(!Array.isArray(S.vids))S.vids=[]; if(!S.ch||typeof S.ch!=='object')S.ch={};
  $$('[data-ch]').forEach(i=>{if(document.activeElement!==i)i.value=S.ch[i.dataset.ch]==null?'':S.ch[i.dataset.ch]});
  $('#vFilter').innerHTML=VFILS.map(f=>'<button type="button" aria-pressed="'+(f[0]===vFil)+'" data-f="'+f[0]+'">'+f[1]+'</button>').join('');
  stTiles();
  const list=S.vids.filter(v=>vFil==='all'||vGroup(v)===vFil).sort((a,b)=>a.stage-b.stage||String(a.date||'9').localeCompare(String(b.date||'9')));
  $('#vList').innerHTML=list.length?list.map(v=>'<div class="vrow" data-v="'+esc(v.id)+'">'
    +'<input type="text" class="v-title" data-k="title" maxlength="140" aria-label="Title" value="'+esc(v.title)+'">'
    +'<select data-k="kind" aria-label="Kind">'+['Long','Short'].map(k=>'<option'+(k===v.kind?' selected':'')+'>'+k+'</option>').join('')+'</select>'
    +'<select data-k="stage" aria-label="Stage">'+STAGES.map((n,i)=>'<option value="'+i+'"'+(i===v.stage?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'
    +'<input type="date" data-k="date" aria-label="Publish date" value="'+esc(v.date||'')+'">'
    +'<input type="number" data-k="views" min="0" step="1" placeholder="Views" aria-label="Views" value="'+esc(v.views==null?'':v.views)+'">'
    +'<input type="number" data-k="earn" min="0" step="0.01" placeholder="Earned $" aria-label="Earned in dollars" value="'+esc(v.earn==null?'':v.earn)+'">'
    +(vDel===v.id?'<button type="button" class="mini go" data-vdel="'+esc(v.id)+'">Really remove</button>':'<button type="button" class="mini" data-vask="'+esc(v.id)+'">Remove</button>')+'</div>').join('')
    :'<p class="vempty">'+(S.vids.length?'Nothing at this stage.':'No videos yet. Add your first ten ideas above.')+'</p>';
}
$('.ch-form').addEventListener('input',e=>{const i=e.target.closest('[data-ch]');if(!i)return;S.ch[i.dataset.ch]=i.type==='number'?(i.value===''?'':Math.max(0,+i.value||0)):i.value.slice(0,80);save();stTiles()});
$('#vFilter').addEventListener('click',e=>{const b=e.target.closest('button');if(b){vFil=b.dataset.f;renderStudio()}});
$('#vAdd').addEventListener('submit',e=>{e.preventDefault();const t=$('#vTitle').value.trim();if(!t)return;
  S.vids.push({id:'v'+Date.now().toString(36),title:t.slice(0,140),kind:$('#vKind').value==='Short'?'Short':'Long',stage:0,date:'',views:null});$('#vTitle').value='';if(vFil!=='all'&&vFil!=='idea')vFil='all';save();renderStudio()});
$('#vList').addEventListener('change',e=>{const r=e.target.closest('.vrow'),k=e.target.dataset.k,v=r&&S.vids.find(x=>x.id===r.dataset.v);if(!v||!k)return;
  if(k==='title')v.title=e.target.value.trim().slice(0,140)||v.title;else if(k==='kind')v.kind=e.target.value==='Short'?'Short':'Long';
  else if(k==='stage')v.stage=Math.min(7,Math.max(0,+e.target.value||0));else if(k==='date')v.date=/^\d{4}-\d\d-\d\d$/.test(e.target.value)?e.target.value:'';
  else if(k==='views')v.views=e.target.value===''?null:Math.max(0,Math.round(+e.target.value||0));
  else if(k==='earn')v.earn=e.target.value===''?null:Math.max(0,Math.round((+e.target.value||0)*100)/100);
  if(k==='stage'&&v.stage>=6)toast('Before it goes up: run the six checks on your Home page.');
  save(); if(k==='stage')renderStudio();else stTiles()});
$('#vList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.vask){vDel=b.dataset.vask;renderStudio();return}
  if(b.dataset.vdel){S.vids=S.vids.filter(x=>x.id!==b.dataset.vdel);vDel='';save();renderStudio()}});

/* welcome questions, help, privacy, visit log: the same parts as Flipline */
function el(tag,attrs,kids){const n=document.createElement(tag);if(attrs)for(const k in attrs){if(k==='text')n.textContent=attrs[k];else if(k==='class')n.className=attrs[k];else n.setAttribute(k,attrs[k])}(kids||[]).forEach(c=>{if(c!=null)n.appendChild(typeof c==='string'?document.createTextNode(c):c)});return n}
let toastT=0;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2400)}
function firstName(n){n=String(n||'').trim().split(/\s+/)[0]||'';return n?n.charAt(0).toUpperCase()+n.slice(1,24):''}
const QUESTIONS=[
 {k:'name',title:'What should we call you?',sub:'A first name or nickname is fine. It shows in your greeting.',type:'text'},
 {k:'niche',title:'Which niche is your channel in?',sub:'This sets the pay rate in your earnings calculator.',type:'one',opts:D.niches.slice(1).map((n,i)=>['n'+(i+1),n.name])},
 {k:'style',title:'How will you make your videos?',sub:'This decides which tools the guide points you to.',type:'one',opts:[['aivoice','Faceless, with an AI voice'],['myvoice','Faceless, with my own voice'],['camera','On camera'],['unsure','Not sure yet']]},
 {k:'hours',title:'How many hours a week can you put in?',sub:'This sets your weekly pace.',type:'one',opts:[['u5','Under 5'],['5_10','5 to 10'],['10_15','10 to 15'],['15p','More than 15']]},
 {k:'budget',title:'How much can you spend a month?',sub:'This picks your setup on the Costs page.',type:'one',opts:[['free','$0, free tools only'],['diy','About $30 on AI tools'],['more','$100 or more on tools'],['out','I will pay freelancers']]},
 {k:'exp',title:'Have you posted on YouTube before?',sub:'This decides where the guide starts you.',type:'one',opts:[['never','Never'],['few','A few videos'],['subs','I have a channel with subscribers'],['ypp','My channel is already monetized']]},
 {k:'goal',title:"What's your 10-week goal?",sub:'It shows on your dashboard so you keep it in view.',type:'one',opts:[['profit','A first profitable month'],['first','Post my first 10 videos'],['1k','Reach 1,000 subscribers'],['ypp','Get monetized'],['500','$500 a month']]}
];
function cleanProfile(p){if(!p||typeof p!=='object')return null;const o={};QUESTIONS.forEach(q=>{if(q.k==='name')return;const v=p[q.k];if(typeof v==='string')o[q.k]=v.slice(0,60);const ot=p[q.k+'Other'];if(typeof ot==='string')o[q.k+'Other']=ot.slice(0,60)});return o}
function optLabel(q,v,p){if(v==='other')return (p&&p[q.k+'Other'])||'Other';const f=q.opts.find(o=>o[0]===v);return f?f[1]:''}
function profileSummary(p){if(!p)return [];return QUESTIONS.filter(q=>q.k!=='name'&&p[q.k]!=null).map(q=>optLabel(q,p[q.k],p)).filter(Boolean)}
const wiz={step:0,ans:{},cancellable:false};
function askName(cancellable,startStep){wiz.cancellable=!!cancellable;wiz.ans=Object.assign({name:S.name||''},S.profile||{});wiz.step=startStep||0;$('#nameModal').hidden=false;renderWiz()}
function renderWiz(){const q=QUESTIONS[wiz.step],b=$('#wizBody');b.textContent='';
  const dots=$('#wizDots');dots.textContent='';QUESTIONS.forEach((_,i)=>dots.appendChild(el('i',{class:i===wiz.step?'on':i<wiz.step?'done':''})));
  const step=el('div',{class:'wiz-step'},[el('p',{class:'small muted',text:'Question '+(wiz.step+1)+' of '+QUESTIONS.length,style:'font-weight:700'}),el('h2',{id:'wizTitle',text:q.title}),el('p',{class:'q-sub',text:q.sub})]);
  if(q.type==='text'){const inp=el('input',{id:'nameInput',type:'text',maxlength:'40',autocomplete:'given-name',placeholder:'Your name','aria-label':'Your name',style:'width:100%;font-size:17px;padding:11px 12px'});inp.value=wiz.ans.name||'';step.appendChild(inp);setTimeout(()=>inp.focus(),30)}
  else{const box=el('div',{class:'choices',role:'radiogroup','aria-labelledby':'wizTitle'}),cur=wiz.ans[q.k];
    const oi=el('input',{type:'text',placeholder:'Type your answer',maxlength:'60','aria-label':'Other answer'});oi.value=wiz.ans[q.k+'Other']||'';oi.addEventListener('input',()=>{wiz.ans[q.k+'Other']=oi.value});
    const ot=el('div',{class:'other-text'},[oi]);ot.hidden=cur!=='other';
    q.opts.concat([['other','Other']]).forEach(o=>{const ip=el('input',{type:'radio',name:'q-'+q.k,value:o[0]});ip.checked=cur===o[0];
      ip.addEventListener('change',()=>{wiz.ans[q.k]=o[0];ot.hidden=o[0]!=='other';if(!ot.hidden)oi.focus()});
      box.appendChild(el('label',{class:'choice'+(o[0]==='other'?' other':'')},[ip,el('span',{text:o[1]})]))});
    box.appendChild(ot);step.appendChild(box)}
  step.appendChild(el('p',{class:'wiz-err',id:'wizErr',hidden:''}));
  b.appendChild(step);
  $('#wizBack').hidden=wiz.step===0&&!wiz.cancellable;$('#wizBack').textContent=wiz.step===0?'Cancel':'Back';
  $('#wizSkip').hidden=q.k==='name';$('#wizNext').textContent=wiz.step===QUESTIONS.length-1?'Finish':'Next';
}
function wizErr(t){const e=$('#wizErr');e.textContent=t;e.hidden=false}
function wizDone(){
  const first=!S.name;S.name=String(wiz.ans.name||'').trim().slice(0,40);S.profile=cleanProfile(wiz.ans);
  const p=S.profile||{};
  if(/^n\d$/.test(p.niche||'')){const i=+p.niche.slice(1),n=D.niches[i];if(n){S.calc=Object.assign({},D.calcDefaults,S.calc,{niche:i,cRpm:+((n.lo+n.hi)/2).toFixed(2)});if(!S.ch||typeof S.ch!=='object')S.ch={};if(!S.ch.niche)S.ch.niche=n.name}}
  if(p.budget)S.cost=p.budget==='free'?0:p.budget==='out'?2:1;
  if(first&&!S.start)S.start=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
  $('#nameModal').hidden=true;save();renderAll();logVisit(true);
  toast(first?'Welcome, '+firstName(S.name)+'. Your dashboard is ready.':'Your answers are saved.');
}
$('#nameForm').addEventListener('submit',e=>{e.preventDefault();const q=QUESTIONS[wiz.step];
  if(q.type==='text'){const v=$('#nameInput').value.trim();if(!v){wizErr('Type a name to go on.');return}wiz.ans.name=v}
  else{if(!wiz.ans[q.k]){wizErr('Pick one, or press Skip.');return}if(wiz.ans[q.k]==='other'&&!String(wiz.ans[q.k+'Other']||'').trim()){wizErr('Type your answer, or pick another.');return}}
  if(wiz.step<QUESTIONS.length-1){wiz.step++;renderWiz()}else wizDone()});
$('#wizSkip').addEventListener('click',()=>{const q=QUESTIONS[wiz.step];delete wiz.ans[q.k];delete wiz.ans[q.k+'Other'];if(wiz.step<QUESTIONS.length-1){wiz.step++;renderWiz()}else wizDone()});
$('#wizBack').addEventListener('click',()=>{if(wiz.step===0){$('#nameModal').hidden=true;return}wiz.step--;renderWiz()});
$('#lpStart').addEventListener('click',()=>askName(true,0));$('#lpStart2').addEventListener('click',()=>askName(true,0));
$('#lpHowBtn').addEventListener('click',()=>$('#lp-how').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));

/* visit log (public site only): first name + random device id + time; nothing else */
function usageOn(){const c=window.AP_USAGE;if(!PUBLIC||!c||!c.url||!c.key)return false;try{return localStorage.getItem('ap-share')!=='off'}catch(e){return false}}
function deviceId(){try{let id=localStorage.getItem('ap-device');if(!id){const a=new Uint8Array(6);crypto.getRandomValues(a);id='d-'+Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem('ap-device',id)}return id}catch(e){return null}}
function logVisit(force){if(!usageOn()||!S.name)return;let last=0;try{last=Number(localStorage.getItem('ap-lastping')||0)}catch(e){}if(!force&&Date.now()-last<30*60*1000)return;const id=deviceId();if(!id)return;
  const c=window.AP_USAGE;fetch(c.url+'/rest/v1/visits',{method:'POST',keepalive:true,headers:{'apikey':c.key,'Authorization':'Bearer '+c.key,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify({device_id:id,first_name:firstName(S.name)||null})}).then(r=>{if(r.ok)try{localStorage.setItem('ap-lastping',String(Date.now()))}catch(e){}}).catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)logVisit(false)});

const HELP=[['What is YouTube automation?','Running a channel where AI tools or freelancers do most of the making: the script, the voice, the visuals and the edit. You still choose the ideas and check every video. The guide walks you through it week by week.'],
 ['Is AI content allowed on YouTube?','Yes, AI tools are allowed. What YouTube refuses to pay for is content that looks templated, mass-produced or copied from other people. Realistic AI scenes must be labelled when you upload. The Playbook page has the rules in plain words.'],
 ['How much money do I need?','You can start at $0 with free tools. The Costs page compares a free setup, a do-it-yourself AI setup at about $32 a month, and paying freelancers.'],
 ['How long until I make money?','Ad money needs the YouTube Partner Program, which most new channels take 6 to 12 months or more to reach. Affiliate links can earn from your first video. The Earnings page shows honest numbers for your niche.'],
 ['How do I use the guide?','Open the Guide and work on this week only. Open a step to see how long it takes, what it costs and exactly what to do, then tick it when it is done. Your home page always shows what is next.'],
 ['What is the Studio page for?','It is your video board. Add every idea, move each video along its stage from script to posted, give it a publish date, and type in its views a week later.'],
 ['Where is my data saved?',null],
 ['What if I clear my browser or switch devices?',null],
 ['How do I use the Progress page?','Type your channel numbers from YouTube Studio once a week: videos, subscribers, watch hours, click-through rate and how much of each video people watch. Each bar shows how close you are to its target, and the pill tells you if you are on track.'],
 ['How do I use the Costs page?','Pick the setup closest to yours: free tools, do-it-yourself with AI, or paying freelancers. The table shows what each part costs a month. Check a tool\u2019s own page before you pay, because prices change.'],
 ['How does the Earnings page work?','Pick your niche, then type the views you expect and what each video costs you. The receipt shows the money in, the money out and what is left. Ad money stays at zero until you tick that your channel is in the YouTube Partner Program.'],
 ['What is the Playbook?','The rules and the traps. It has what YouTube pays for and refuses to pay for, the ten mistakes the videos warned about, and where the creators disagree with each other.'],
 ['How does the Shorts maker work?','Paste a link to one of your own videos and add it to the queue. Tell Claude \u201cmake my shorts\u201d and it cuts ten vertical clips with captions, each with a title and description. Press Post on the one you like and tell Claude \u201cpost my pick\u201d.']];
const PAGE_HELP={plan:4,studio:5,score:8,costs:9,money:10,playbook:11,shorts:12};
function helpText(i){let a=HELP[i][1];
  if(i===6)a=PUBLIC?'Everything you enter (steps, videos, numbers, answers) is saved only in this browser on this device. See the Privacy page for details.':'Your progress is saved to your own Claude account, and a copy stays in this browser. See the Privacy page for details.';
  if(i===7)a=PUBLIC?'Your progress lives in this browser, so clearing site data erases it, and a different device starts fresh. To move or protect it, download a backup on the Privacy page and restore it on the other device.':'Your progress follows your Claude account, so it is there on any device where you are signed in.';
  return a}
function renderHelp(){const f=$('#helpFaq');f.textContent='';HELP.forEach((q,i)=>{if(PUBLIC&&i===12)return;let a=helpText(i);
  if(i===6)a=PUBLIC?'Everything you enter (steps, videos, numbers, answers) is saved only in this browser on this device. See the Privacy page for details.':'Your progress is saved to your own Claude account, and a copy stays in this browser. See the Privacy page for details.';
  if(i===7)a=PUBLIC?'Your progress lives in this browser, so clearing site data erases it, and a different device starts fresh. To move or protect it, download a backup on the Privacy page and restore it on the other device.':'Your progress follows your Claude account, so it is there on any device where you are signed in.';
  f.appendChild(el('details',null,[el('summary',{text:q[0]}),el('p',{text:a})]))})}
const BACKUP_VERSION=1;
function renderPrivacy(){const b=$('#pvBody');b.textContent='';const on=!!(window.AP_USAGE&&window.AP_USAGE.url);
  const h=t=>b.appendChild(el('h3',{text:t})),ul=items=>b.appendChild(el('ul',null,items.map(t=>el('li',{text:t}))));
  if(PUBLIC){
    h('What stays on your device');ul(['Your ticked steps, your videos, your channel details and your numbers.','Your answers to the welcome questions.','Your name. It is used for your greeting.']);
    b.appendChild(el('p',{text:'None of that is sent anywhere. Tubeline has no accounts and no ads, and nothing is sold.'}));
    b.appendChild(el('p',{text:'Like any website, loading the page shows your internet address (IP) to the services that deliver it: GitHub, which hosts the site, and Google Fonts, which supplies the lettering'+(on?', and the visit log\u2019s host, Supabase':'')+'. Tubeline does not store it.'}));
    h('What the developer can see');
    if(on){ul(['Your first name, a random device ID, and the times you open Tubeline.',"That's it. Not your steps, videos, numbers, answers, or anything you type.",'Visit records are kept for up to 12 months. Turn sharing off below at any time; to have your past visits deleted, open an issue on the site\u2019s GitHub page.']);
      const cb=el('input',{type:'checkbox',id:'shareSw','aria-label':'Share my visits with the developer'});try{cb.checked=localStorage.getItem('ap-share')!=='off'}catch(e){cb.checked=true}
      cb.addEventListener('change',()=>{try{localStorage.setItem('ap-share',cb.checked?'on':'off')}catch(e){}toast(cb.checked?'Visit sharing turned on.':'Visit sharing turned off.')});
      b.appendChild(el('div',{class:'doc-row'},[el('span',null,[el('b',{text:'Share my visits'}),el('br'),el('span',{class:'small muted',text:'Lets the developer see your first name and how often you visit.'})]),el('label',{class:'switch'},[cb,el('span')])]))}
    else b.appendChild(el('p',{text:'Nothing. Tubeline does not track you.'}));
    h('Back up your progress');b.appendChild(el('p',{text:'Save a backup file, then open it here on another phone, computer or browser to carry your progress over.'}));
    const bk=el('button',{type:'button',class:'btn',text:'Download a backup'}),rs=el('button',{type:'button',class:'btn ghost',text:'Restore from a backup'}),pick=el('input',{type:'file',accept:'.json,application/json',hidden:''});
    bk.addEventListener('click',()=>{const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify({app:'autopilot',version:BACKUP_VERSION,saved:new Date().toISOString(),data:S},null,1)],{type:'application/json'})),download:'tubeline-backup-'+new Date().toISOString().slice(0,10)+'.json'});
      document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);toast('Backup saved. Keep the file somewhere safe.')});
    rs.addEventListener('click',()=>{pick.value='';pick.click()});
    pick.addEventListener('change',()=>{const f=pick.files&&pick.files[0];if(!f)return;if(f.size>2e6){toast("That file isn't a Tubeline backup.");return}f.text().then(t=>{const o=JSON.parse(t);
      if(!o||o.app!=='autopilot'||!o.data||typeof o.data!=='object'||Array.isArray(o.data)){toast("That file isn't a Tubeline backup.");return}
      if(o.version>BACKUP_VERSION){toast('That backup is from a newer Tubeline. Reload the page and try again.');return}
      if(!confirm('Replace your progress on this device with the backup from '+String(o.saved||'').slice(0,10)+'?'))return;
      localStorage.setItem(KEY,JSON.stringify(normalize(o.data)));location.hash='home';location.reload()}).catch(()=>toast("That file couldn't be read."))});
    b.appendChild(el('div',{style:'display:flex;flex-wrap:wrap;gap:10px'},[bk,rs,pick]));
    h('Erase your data');b.appendChild(el('p',{text:"This deletes everything Tubeline saved in this browser and starts you over. It can't be undone."}));
    const er=el('button',{type:'button',class:'btn danger',text:'Erase everything on this device'});let armed=false;
    er.addEventListener('click',()=>{if(!armed){armed=true;er.textContent='Click again to erase for good';setTimeout(()=>{armed=false;er.textContent='Erase everything on this device'},4000);return}try{[KEY,'ap-share','ap-lastping','ap-device','tl-theme'].forEach(k=>localStorage.removeItem(k))}catch(e){}location.hash='welcome';location.reload()});
    b.appendChild(er)}
  else{
    h('What this workspace saves');ul(['Your ticked steps, videos, channel details, numbers and welcome answers are saved to this page in your Claude account, with a copy in this browser.','The Shorts maker keeps its queue, the clips and their titles and descriptions here too.']);
    h('Who can see it');ul(['Only you, and anyone you choose to share this page with from its Share menu.','Nobody else can open it.']);
    const ed=el('button',{type:'button',class:'btn ghost',text:'Change my welcome answers'});ed.addEventListener('click',()=>askName(true,0));b.appendChild(ed)}
}
function publicCopy(){
  if(!PUBLIC)return;document.body.classList.add('public');
  $('#wizPrivacy').textContent=window.AP_USAGE&&window.AP_USAGE.url?"Tubeline's developer sees only your first name and how often you open the app. Your answers, videos and numbers stay on this device.":'Your name and answers stay in this browser. Nobody else can see them.';
}
publicCopy();

/* routing */
const VIEWS=['home','plan','shorts','studio','money','costs','score','playbook','welcome','privacy','help'];
function route(){
  let h=location.hash.slice(1), anchor=null;
  if(/^week-\d+$/.test(h)){anchor=h;h='plan'}
  if(!VIEWS.includes(h)||(PUBLIC&&h==='shorts'))h='home';
  if(!S.name&&(h==='home'||h==='welcome'))h='welcome';else if(S.name&&h==='welcome')h='home';
  document.body.classList.toggle('on-welcome',h==='welcome');
  if(h==='privacy')renderPrivacy(); if(h==='help')renderHelp();
  VIEWS.forEach(v=>{const e=$('#view-'+v);if(e)e.hidden=v!==h});
  $$('.nav a,.side-links a').forEach(a=>{a.getAttribute('href')==='#'+h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  if(anchor){const el=document.getElementById(anchor);if(el)el.scrollIntoView({block:'start'})}else window.scrollTo(0,0);
}
const calm=matchMedia('(prefers-reduced-motion:reduce)');
function countUp(root){
  if(calm.matches)return;
  root.querySelectorAll('.tile .val').forEach(n=>{
    const t=n.textContent,m=t.match(/^(\$?)([\d,]+)$/);if(!m)return;const end=+m[2].replace(/,/g,'');if(!(end>0))return;
    const t0=performance.now();
    (function f(now){const k=Math.min(1,(now-t0)/700),e=1-Math.pow(1-k,4);n.textContent=m[1]+Math.round(end*e).toLocaleString('en-US');if(k<1)requestAnimationFrame(f);else n.textContent=t})(t0)});
}
function splitWords(){
  $$('.page-head h2,.lp-copy h1,.lp-how h2').forEach(h=>{if(h.dataset.split)return;h.dataset.split='1';const words=h.textContent.trim().split(/\s+/);h.setAttribute('aria-label',words.join(' '));h.textContent='';
    words.forEach((w,i)=>{const sp=document.createElement('span');sp.className='w';sp.style.setProperty('--i',i);sp.setAttribute('aria-hidden','true');sp.textContent=w;h.appendChild(sp);if(i<words.length-1)h.appendChild(document.createTextNode(' '))})});
}
let shown='';
function go(){
  const page=()=>{route();const h=(VIEWS.find(v=>{const e=$('#view-'+v);return e&&!e.hidden}))||'home';markMore();if(h!==shown){shown=h;const el=$('#view-'+h);el.classList.add('enter');setTimeout(()=>el.classList.remove('enter'),1100);countUp(el);requestAnimationFrame(()=>reveal(el))}};
  if(document.startViewTransition&&!calm.matches&&shown){document.startViewTransition(page)}else page();
}
addEventListener('hashchange',go);

/* ---- theme: light or dark, kept on this device ---- */
function themeUi(){const dark=document.documentElement.dataset.theme==='dark';
  $$('[data-theme-btn]').forEach(b=>{const t=dark?'Light mode':'Dark mode';b.setAttribute('aria-label','Switch to '+t.toLowerCase());b.title=t;const sp=b.querySelector('span');if(sp)sp.textContent=t});
  const m=$('meta[name="theme-color"]');if(m)m.content=dark?'#0F0F0F':'#FFFFFF'}
function themeFlip(){const T=window.TL_THEME;if(!T)return;const d=document.documentElement,f=()=>{T.toggle();themeUi()};
  if(document.startViewTransition&&!calm.matches){d.classList.add('theming');document.startViewTransition(f).finished.finally(()=>d.classList.remove('theming'))}else f()}
document.addEventListener('click',e=>{if(e.target.closest('[data-theme-btn]'))themeFlip()});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>setTimeout(themeUi,0));
themeUi();

/* ---- things below the fold rise into place the first time they are scrolled to ---- */
const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const n=e.target;io.unobserve(n);n.classList.add('in');setTimeout(()=>n.classList.remove('rise','in'),1000)}),{rootMargin:'0px 0px -6% 0px'}):null;
if(io){const bo=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('off',!e.isIntersecting)));$$('.badge3d').forEach(b=>bo.observe(b))}
function reveal(root){if(!io||calm.matches||!root)return;
  root.querySelectorAll('.panel,.cell,.lpf,.lp-steps li,.lp-how>h2,.month,.faq details,.tile').forEach(n=>{if(n.classList.contains('rise'))return;const r=n.getBoundingClientRect();if(!r.height||r.top<innerHeight*.94)return;n.classList.add('rise');io.observe(n)})}

/* ---- getting around ---- */
function goToTask(id){
  const show=()=>{const row=document.querySelector('.guide-row[data-task="'+CSS.escape(id)+'"]');if(!row)return;
    let d=row.querySelector('details');if(d)d.open=true;for(let n=row.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;
    row.scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'});const sum=row.querySelector('summary');if(sum)sum.focus({preventScroll:true})};
  if(shown==='plan')show();else{location.hash='plan';setTimeout(show,420)}
}
function goToRung(box,i){const show=()=>{const r=$(box).children[i];if(r){r.scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'})}};if(shown==='playbook')show();else{location.hash='playbook';setTimeout(show,420)}}
function goToHelp(i){location.hash='help';setTimeout(()=>{const d=$('#helpFaq').children[PUBLIC&&i>12?i-1:i];if(d){d.open=true;d.scrollIntoView({block:'center'});d.querySelector('summary').focus({preventScroll:true})}},shown==='help'?0:420)}
$('#openWeek').addEventListener('click',e=>{const id=e.currentTarget.dataset.task;if(id){e.preventDefault();goToTask(id)}});
document.addEventListener('click',e=>{const b=e.target.closest('.next-go');if(b)goToTask(b.dataset.go)});
function closeOnBackdrop(d){d.addEventListener('click',e=>{if(e.target===d)d.close()})}

/* phone: three tabs and a More sheet */
const moreSheet=$('#moreSheet'),moreBtn=$('#moreBtn');
function fillMore(){const L=$('#moreList');L.textContent='';const dk=document.documentElement.dataset.theme==='dark';
  $$('.nav a:not(.pri),.side-links a').forEach(a=>{const c=a.cloneNode(true);c.removeAttribute('class');if(!c.querySelector('svg'))c.insertAdjacentHTML('afterbegin','<svg class="ico" aria-hidden="true"><use href="#i-lock"/></svg>');L.appendChild(c)});
  const tb=el('button',{type:'button',class:'sheet-item','data-theme-btn':''});tb.innerHTML='<svg class="ico" aria-hidden="true"><use href="#i-'+(dk?'sun':'moon')+'"/></svg>';tb.appendChild(document.createTextNode(dk?'Light mode':'Dark mode'));L.appendChild(tb)}
moreBtn.addEventListener('click',()=>{fillMore();moreSheet.showModal();moreBtn.setAttribute('aria-expanded','true')});
moreSheet.addEventListener('close',()=>{moreBtn.setAttribute('aria-expanded','false')});
moreSheet.addEventListener('click',e=>{if(e.target.closest('a,button'))moreSheet.close()});
closeOnBackdrop(moreSheet);
function markMore(){const cur=$('.nav a[aria-current="page"],.side-links a[aria-current="page"]');moreBtn.classList.toggle('on',!!cur&&!cur.classList.contains('pri'))}

/* search everything: Ctrl or Cmd + K, or / */
const cmdk=$('#cmdk'),cmdIn=$('#cmdIn');let cmdSel=0,cmdItems=[],cmdAll=null;
function cmdBuild(){
  const out=[];const page=(h,l)=>out.push({label:l,hint:'Page',text:'',run:()=>{location.hash=h}});
  page('home','Home');page('plan','The 10-week guide');page('studio','Channel studio');if(!PUBLIC)page('shorts','Shorts maker');
  page('money','Earnings calculator');page('costs','Costs and tools');page('score','Progress: my numbers');page('playbook','Playbook: rules and traps');page('help','Help');page('privacy','Privacy');
  out.push({label:'Change my welcome answers',hint:'Action',text:'name niche budget goal',run:()=>askName(true,0)});
  out.push({label:'Add a video idea',hint:'Action',text:'studio new video board',run:()=>{location.hash='studio';setTimeout(()=>$('#vTitle').focus(),420)}});
  TASKS.forEach(t=>out.push({label:t.t,hint:'Week '+t.week+(S.ticks[t.id]?', done':''),text:(t.steps||[]).join(' ')+' '+(t.tip||''),deep:true,run:()=>goToTask(t.id)}));
  D.rules.forEach((r,i)=>out.push({label:r.lvl,hint:'Rule',text:(r.sub||'')+' '+(r.items||[]).join(' '),deep:true,run:()=>goToRung('#rules',i)}));
  D.traps.forEach((r,i)=>out.push({label:r.lvl,hint:'Trap',text:(r.items||[]).join(' '),deep:true,run:()=>goToRung('#traps',i)}));
  HELP.forEach((q,i)=>{if(PUBLIC&&i===12)return;out.push({label:q[0],hint:'Help',text:helpText(i),deep:true,run:()=>goToHelp(i)})});
  out.forEach(c=>{c.l=c.label.toLowerCase();c.t=String(c.text).toLowerCase()});
  return out;
}
function renderCmd(){
  const words=cmdIn.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!words.length)cmdItems=cmdAll.filter(c=>!c.deep);
  else{const inLabel=cmdAll.filter(c=>words.every(w=>c.l.includes(w))),inText=cmdAll.filter(c=>!inLabel.includes(c)&&words.every(w=>c.l.includes(w)||c.t.includes(w)));cmdItems=inLabel.concat(inText).slice(0,14)}
  if(cmdSel>=cmdItems.length)cmdSel=0;
  const L=$('#cmdList');L.textContent='';
  if(!cmdItems.length)L.appendChild(el('p',{class:'cmd-empty',text:'Nothing matches. Try another word.'}));
  cmdItems.forEach((c,i)=>{const it=el('div',{class:'cmd-item',role:'option',id:'cmd-'+i,'aria-selected':String(i===cmdSel)},[el('span',{text:c.label}),el('small',{text:c.hint})]);
    it.addEventListener('mousemove',()=>{if(cmdSel!==i){cmdSel=i;markCmd()}});it.addEventListener('click',()=>runCmd(i));L.appendChild(it)});
  cmdIn.setAttribute('aria-activedescendant',cmdItems.length?'cmd-'+cmdSel:'');
  $('#cmdCount').textContent=words.length?(cmdItems.length?cmdItems.length+' results':'No results'):'';
}
function markCmd(){$$('#cmdList .cmd-item').forEach((n,i)=>n.setAttribute('aria-selected',String(i===cmdSel)));cmdIn.setAttribute('aria-activedescendant',cmdItems.length?'cmd-'+cmdSel:'');const n=$('#cmd-'+cmdSel);if(n)n.scrollIntoView({block:'nearest'})}
function openCmd(){if(cmdk.open||!S.name)return;cmdAll=cmdBuild();cmdIn.value='';cmdSel=0;cmdk.showModal();renderCmd();cmdIn.focus()}
function runCmd(i){const c=cmdItems[i];cmdk.close();if(c)c.run()}
cmdIn.addEventListener('input',()=>{cmdSel=0;renderCmd()});
cmdIn.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){cmdSel=cmdItems.length?(cmdSel+1)%cmdItems.length:0;markCmd();e.preventDefault()}
  else if(e.key==='ArrowUp'){cmdSel=cmdItems.length?(cmdSel-1+cmdItems.length)%cmdItems.length:0;markCmd();e.preventDefault()}
  else if(e.key==='Enter'){runCmd(cmdSel);e.preventDefault()}});
closeOnBackdrop(cmdk);
$('#searchBtn').addEventListener('click',openCmd);
if(/Mac|iPhone|iPad/.test(navigator.platform||''))$('#searchBtn kbd').textContent='⌘ K';
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'){e.preventDefault();cmdk.open?cmdk.close():openCmd()}});

/* a ? beside each page title opens that page's help answer in place */
const helpPop=$('#helpPop');let helpFrom=null;
Object.keys(PAGE_HELP).forEach(v=>{const h=$('#view-'+v+' .page-head h2');if(!h)return;const row=el('div',{class:'ph-row'});h.parentNode.insertBefore(row,h);row.appendChild(h);
  const b=el('button',{type:'button',class:'help-q','aria-label':'Help: '+h.textContent.trim(),'aria-haspopup':'dialog',text:'?'});
  b.addEventListener('click',()=>{const i=PAGE_HELP[v];$('#helpPopTitle').textContent=HELP[i][0];$('#helpPopText').textContent=helpText(i);helpPop.showModal();$('#helpPopClose').focus()});row.appendChild(b)});
$('#helpPopClose').addEventListener('click',()=>helpPop.close());
$('#helpPopAll').addEventListener('click',()=>helpPop.close());
closeOnBackdrop(helpPop);

/* home */
function renderHome(){
  const w=nowWeek(), wk=WEEKS[w-1], done=doneIn(TASKS), pct=TASKS.length?Math.round(done/TASKS.length*100):0;
  $('#dhDate').textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  $('#greet').textContent=(S.name?firstName(S.name)+', week ':'Week ')+w+' of '+NW;
  $('#dhSub').textContent=wk.title+'. '+wk.goal;
  const nx=TASKS.find(t=>!S.ticks[t.id]),ow=$('#openWeek');ow.dataset.task=nx?nx.id:'';ow.textContent=nx?'Continue: '+nx.t:'Open the guide';ow.title=nx?nx.t:'';ow.setAttribute('href',nx?'#week-'+nx.week:'#plan');
  $('#startDate').value=S.start||'';
  $('#dayLabel').textContent=S.start?'Day '+Math.max(1,Math.floor((Date.now()-new Date(S.start+'T00:00').getTime())/864e5)+1):'Pick the day you start';
  $('#dhPills').innerHTML=D.pills.map(p=>'<span class="spill"><b>'+esc(p[0])+'</b>'+esc(p[1])+'</span>').join('');
  const C=2*Math.PI*74;
  $('#ring').innerHTML='<svg viewBox="0 0 168 168"><circle cx="84" cy="84" r="74" fill="none" stroke="var(--line-2)" stroke-width="12"/><circle class="prog" cx="84" cy="84" r="74" fill="none" stroke="var(--good)" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+C+'" stroke-dashoffset="'+(C*(1-pct/100))+'"/></svg><div class="rc"><span class="rv">'+pct+'%</span><span class="rl">'+done+' of '+TASKS.length+' steps</span></div>';
  const cols=['var(--blue)','var(--pink)','var(--good)','var(--warn)','var(--blue)','var(--pink)'];
  $('#tiles').innerHTML=D.metrics.slice(0,6).map((m,i)=>{
    const v=S.m[m.id], has=v!==undefined&&v!=='', p=has?Math.min(100,v/m.target*100):0;
    return '<a class="tile" href="#score" style="--tc:'+cols[i]+'"><span class="lbl"><i class="dot"></i>'+esc(m.name)+'</span><span class="val'+(has?'':' empty')+'">'+(has?num(v)+esc(m.unit):'—')+'</span><div class="goalbar"><i style="width:'+p+'%"></i></div><span class="sub">Target '+num(m.target)+esc(m.unit)+'</span></a>';
  }).join('');
  const next=TASKS.filter(t=>!S.ticks[t.id]).slice(0,4);
  $('#nextList').innerHTML=next.length?next.map(t=>'<div class="next-row"><input type="checkbox" class="ck" data-id="'+esc(t.id)+'" aria-label="Done: '+esc(t.t)+'"><span><button type="button" class="next-go" data-go="'+esc(t.id)+'">'+esc(t.t)+'</button><small>Week '+t.week+' · '+esc(t.time)+'</small></span></div>').join(''):'<p class="muted small">Every step is done. Keep the upload schedule going.</p>';
  $('#preList').innerHTML=D.preflight.map(x=>'<li>'+esc(x)+'</li>').join('');
  $('#homeWeekTitle').textContent='Week '+w+': '+wk.title;
  $('#homeWeekGoal').textContent=doneIn(wk.tasks)+' of '+wk.tasks.length+' steps done';
  $('#weeks').innerHTML=WEEKS.map(x=>{const d=doneIn(x.tasks),f=x.tasks.length?d/x.tasks.length*100:0;
    return '<a class="wk'+(x.n===w?' now':'')+(f===100?' done':'')+'" href="#week-'+x.n+'" title="Week '+x.n+': '+esc(x.title)+'"><i class="f" style="height:'+f+'%"></i><span>'+x.n+'</span></a>'}).join('');
  renderPipe(); quick();
}
const PC=['var(--line)','var(--blue)','var(--pink)','var(--good)'];
function renderPipe(){
  const tot=S.pipe.reduce((a,b)=>a+b,0);
  $('#pipeBar').innerHTML=S.pipe.map((n,i)=>(n=n|0)>0?'<i style="flex:'+n+' 0 0;background:'+PC[i]+'"></i>':'').join('');
  $('#pipe').innerHTML=D.pipeline.map((s,i)=>'<div><span><i style="background:'+PC[i]+'"></i>'+esc(s)+'</span><b>'+(S.pipe[i]|0)+'</b><span class="pm"><button type="button" data-p="'+i+'" data-d="-1" aria-label="One fewer '+esc(s)+'">−</button><button type="button" data-p="'+i+'" data-d="1" aria-label="One more '+esc(s)+'">+</button></span></div>').join('');
  $('#pipeNote').textContent=tot?tot+' videos in the works':'Count your videos by stage';
}
function quick(){
  const v=+$('#qViews').value, n=D.niches[$('#qNiche').selectedIndex]||D.niches[0], st=$('#qSticker');
  if(!v){st.className='qsticker idle';$('#qV').textContent='Type';$('#qP').textContent='your views';return}
  const lo=v/1000*n.lo, hi=v/1000*n.hi;
  $('#qV').textContent=money((lo+hi)/2); $('#qP').textContent=money(lo)+' to '+money(hi)+' a month';
  st.className='qsticker'; void st.offsetWidth; st.classList.add('slap');
}

/* guide */
function taskHtml(t){
  return '<div class="guide-row" data-task="'+esc(t.id)+'"><div class="g-check"><input type="checkbox" class="ck" data-id="'+esc(t.id)+'"'+(S.ticks[t.id]?' checked':'')+' aria-label="Done: '+esc(t.t)+'"></div><details class="g"><summary><span class="g-title'+(S.ticks[t.id]?' done':'')+'">'+esc(t.t)+'</span><span class="g-more">How</span></summary><div class="g-body"><div class="g-facts"><span><b>Time</b> '+esc(t.time)+'</span><span><b>Cost</b> '+esc(t.cost)+'</span></div><ol class="g-steps">'+t.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+(t.tip?'<div class="g-tip"><b>Tip:</b> '+esc(t.tip)+'</div>':'')+(t.links&&t.links.length?'<div class="g-links">'+t.links.map(l=>'<a href="'+esc(l[1])+'" target="_blank" rel="noopener">'+esc(l[0])+'</a>').join('')+'</div>':'')+'</div></details></div>';
}
function renderPlan(){
  const w=nowWeek();
  $('#planIntro').textContent=D.planIntro;
  $('#months').innerHTML=D.phases.map((p,pi)=>'<div class="month"><div class="month-side"><h3>'+esc(p.name)+'</h3><p class="muted small">'+esc(p.sub)+'</p><span class="count small" data-pc="'+pi+'"></span><div class="meter"><i data-pm="'+pi+'"></i></div></div><div class="week-list">'+p.weeks.map(x=>'<div class="week panel'+(x.n===w?' is-now':'')+'" id="week-'+x.n+'"><div class="num">'+String(x.n).padStart(2,'0')+'</div><div><h3>'+esc(x.title)+(x.n===w?'<span class="now-chip">This week</span>':'')+'</h3><p class="goal"><b>Goal:</b> '+esc(x.goal)+'</p>'+x.tasks.map(taskHtml).join('')+'</div></div>').join('')+'</div></div>').join('');
  counts();
}
function counts(){
  D.phases.forEach((p,pi)=>{const ts=p.weeks.flatMap(x=>x.tasks),d=doneIn(ts);
    const c=document.querySelector('[data-pc="'+pi+'"]'),m=document.querySelector('[data-pm="'+pi+'"]');
    if(c)c.textContent=d+' of '+ts.length+' done'; if(m)m.style.width=(ts.length?d/ts.length*100:0)+'%'});
}
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.matches('.ck[data-id]')){
    const id=el.dataset.id; if(el.checked)S.ticks[id]=1; else delete S.ticks[id];
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); save();
    $$('.ck[data-id]').forEach(c=>{if(c.dataset.id===id&&c!==el)c.checked=el.checked});
    const row=document.querySelector('.guide-row[data-task="'+CSS.escape(id)+'"] .g-title'); if(row)row.classList.toggle('done',el.checked);
    counts(); if(el.closest('#nextList'))setTimeout(renderHome,380); else renderHome();
  }
});
$('#gSearch').addEventListener('input',e=>{
  const q=e.target.value.trim().toLowerCase(); let n=0;
  TASKS.forEach(t=>{const hit=!q||(t.t+' '+t.steps.join(' ')+' '+(t.tip||'')).toLowerCase().includes(q);
    const row=document.querySelector('.guide-row[data-task="'+CSS.escape(t.id)+'"]'); if(row){row.hidden=!hit; if(hit)n++}});
  $$('.week').forEach(w=>{w.hidden=!w.querySelector('.guide-row:not([hidden])')});
  const c=$('#gCount'); c.hidden=!q; c.textContent=n+(n===1?' step matches':' steps match');
});
$('#openAll').onclick=()=>$$('.g').forEach(d=>d.open=true);
$('#closeAll').onclick=()=>$$('.g').forEach(d=>d.open=false);

/* earnings */
const CF=['cViews','cRpm','cVids','cPer','cTools','cHours'];
function fillNiches(){
  const o=D.niches.map((n,i)=>'<option value="'+i+'">'+esc(n.name)+' ($'+n.lo+' to $'+n.hi+')</option>').join('');
  $('#qNiche').innerHTML=o; $('#cNiche').innerHTML=o;
  const c=Object.assign({},D.calcDefaults,S.calc);
  $('#cNiche').value=c.niche; $('#qNiche').value=c.niche;
  CF.forEach(f=>{$('#'+f).value=c[f]}); $('#cYpp').checked=!!c.ypp;
}
function calc(stamp){
  const n=D.niches[+$('#cNiche').value]||D.niches[0], g=f=>+$('#'+f).value||0, ypp=$('#cYpp').checked;
  const views=g('cViews'),rpm=g('cRpm'),vids=g('cVids'),per=g('cPer'),tools=g('cTools'),hours=g('cHours');
  S.calc={niche:+$('#cNiche').value,cViews:views,cRpm:rpm,cVids:vids,cPer:per,cTools:tools,cHours:hours,ypp:ypp};
  const rev=ypp?views/1000*rpm:0, cost=vids*per+tools, profit=rev-cost, be=rpm?cost/rpm*1000:0, hrs=vids*hours;
  const v=!ypp?['close','NOT PAID YET']:profit>0&&profit>=rev*.3?['buy','PAYS']:profit>=0?['close','THIN']:['pass','LOSES'];
  $('#cNicheHint').textContent=n.note||'';
  const R=[];
  if(!ypp)R.push('Ads pay nothing until the channel is accepted into the Partner Program. Until then every dollar here is your own.');
  R.push('To cover costs you need about '+num(Math.round(be))+' monetized views a month at this RPM.');
  if(hrs&&ypp)R.push('That is '+money(profit/hrs)+' an hour for '+num(hrs)+' hours of your time.');
  R.push('RPM for '+n.name+' usually sits between $'+n.lo+' and $'+n.hi+'. New channels start near the low end.');
  $('#receipt').innerHTML='<div class="receipt-head"><div><h3>'+esc(n.name)+'</h3><p class="muted small">One month</p></div><span class="verdict '+v[0]+(stamp?' stamp':'')+'">'+v[1]+'</span></div><div class="lines"><span>Ad revenue ('+num(views)+' views × $'+rpm+' RPM)</span><span>'+money(rev)+'</span><span>Videos ('+vids+' × '+money(per)+')</span><span>'+money(-vids*per)+'</span><span>Tools</span><span>'+money(-tools)+'</span><span class="tot">Left over</span><span class="tot">'+money(profit)+'</span></div><div class="figs"><div><b>'+num(Math.round(be))+'</b><span>views to break even</span></div><div><b>'+(vids?money(cost/vids):'$0')+'</b><span>all-in cost per video</span></div></div><div class="reasons">'+R.map(r=>'<p>'+esc(r)+'</p>').join('')+'</div>';
}
$('#calc').addEventListener('input',e=>{
  if(e.target.id==='cNiche'){const n=D.niches[+e.target.value];$('#cRpm').value=((n.lo+n.hi)/2).toFixed(1)}
  calc(true); save();
});
$('#calc').addEventListener('submit',e=>e.preventDefault());
$('#qViews').addEventListener('input',quick); $('#qNiche').addEventListener('change',quick);

/* costs */
function renderCosts(){
  $('#costSeg').innerHTML=D.costs.map((c,i)=>'<button type="button" aria-pressed="'+(i===S.cost)+'" data-c="'+i+'">'+esc(c.name)+'</button>').join('');
  const c=D.costs[S.cost]||D.costs[0], tot=c.rows.reduce((a,r)=>a+r[2],0);
  $('#costTable').innerHTML='<thead><tr><th>Item</th><th>What it is for</th><th class="amt">A month</th></tr></thead><tbody>'+c.rows.map(r=>'<tr><td><b>'+esc(r[0])+'</b></td><td>'+esc(r[1])+'</td><td class="amt">'+money(r[2])+'</td></tr>').join('')+'<tr class="total"><td>Total</td><td></td><td class="amt">'+money(tot)+'</td></tr></tbody>';
  $('#costNote').textContent=c.note;
}
$('#costSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.cost=+b.dataset.c;save();renderCosts()}});
document.addEventListener('click',e=>{const b=e.target.closest('button[data-p]');if(b){const i=+b.dataset.p;S.pipe[i]=Math.max(0,S.pipe[i]+ +b.dataset.d);save();renderPipe()}});

/* progress */
function pillFor(m,v){
  if(v===undefined||v==='')return ['idle','No number yet'];
  const r=v/m.target; return r>=1?['go','On track']:r>=.7?['warn','Close']:['stop','Behind'];
}
function renderScore(){
  $('#metrics').innerHTML=D.metrics.map(m=>{const v=S.m[m.id],p=pillFor(m,v),has=v!==undefined&&v!=='';
    return '<div class="metric" data-m="'+esc(m.id)+'"><div><div class="name">'+esc(m.name)+'</div><div class="tg">Target '+num(m.target)+esc(m.unit)+'</div><div class="how">'+esc(m.how)+'</div></div><input type="number" min="0" step="any" value="'+(has?esc(v):'')+'" placeholder="Yours" aria-label="'+esc(m.name)+'"><div class="bullet"><i style="width:'+(has?Math.min(100,v/m.max*100):0)+'%"></i><b style="left:'+Math.min(100,m.target/m.max*100)+'%"></b></div><span class="pill '+p[0]+'">'+p[1]+'</span></div>'}).join('');
}
$('#metrics').addEventListener('input',e=>{
  const row=e.target.closest('.metric'); if(!row)return;
  const m=D.metrics.find(x=>x.id===row.dataset.m), raw=e.target.value;
  if(raw==='')delete S.m[m.id]; else S.m[m.id]=+raw;
  const v=S.m[m.id], p=pillFor(m,v);
  row.querySelector('.bullet i').style.width=(v!==undefined?Math.min(100,v/m.max*100):0)+'%';
  const pl=row.querySelector('.pill'); pl.className='pill '+p[0]; pl.textContent=p[1];
  save(); renderHome();
});
const rungs=(list)=>list.map((r,i)=>'<div class="rung"><span class="step">'+(i+1)+'</span><div class="lvl">'+esc(r.lvl)+(r.sub?'<small>'+esc(r.sub)+'</small>':'')+'</div><div>'+(r.items?'<ul>'+r.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(r.url?'<p class="small"><a href="'+esc(r.url)+'" target="_blank" rel="noopener">'+esc(r.src||'Source')+'</a></p>':'')+'</div></div>').join('');

function renderStatic(){
  $('#moneyIntro').textContent=D.moneyIntro; $('#rpmNote').textContent=D.rpmNote;
  $('#rpmTable').innerHTML='<thead><tr><th>Niche</th><th class="amt">Low</th><th class="amt">High</th><th>Notes</th></tr></thead><tbody>'+D.niches.map(n=>'<tr><td><b>'+esc(n.name)+'</b></td><td class="amt">$'+n.lo+'</td><td class="amt">$'+n.hi+'</td><td>'+esc(n.note||'')+'</td></tr>').join('')+'</tbody>';
  $('#costIntro').textContent=D.costIntro;
  $('#toolTable').innerHTML='<thead><tr><th>Job</th><th>Tool</th><th>Price</th><th>Notes</th></tr></thead><tbody>'+D.tools.map(t=>'<tr><td><b>'+esc(t[0])+'</b></td><td>'+esc(t[1])+'</td><td>'+esc(t[2])+'</td><td>'+esc(t[3])+'</td></tr>').join('')+'</tbody>';
  $('#scoreIntro').textContent=D.scoreIntro; $('#ladder').innerHTML=rungs(D.ladder);
  $('#pbIntro').textContent=D.pbIntro; $('#pbTip').textContent=D.pbTip;
  $('#rules').innerHTML=rungs(D.rules); $('#traps').innerHTML=rungs(D.traps);
  $('#disTable').innerHTML='<thead><tr><th>Question</th><th>One side</th><th>The other</th><th>What the evidence supports</th></tr></thead><tbody>'+D.disagree.map(d=>'<tr>'+d.map((x,i)=>'<td>'+(i?esc(x):'<b>'+esc(x)+'</b>')+'</td>').join('')+'</tr>').join('')+'</tbody>';
  $('#videos').innerHTML=D.videos.map(v=>'<div class="panel pad vid"><a href="'+esc(v.url)+'" target="_blank" rel="noopener">'+esc(v.title)+'</a><span class="muted small">'+esc(v.channel)+' · '+esc(v.meta)+'</span><span><span class="fit '+(v.course?'warn':'ok')+'">'+(v.course?'Sells a course or tool':'No course')+'</span></span><p class="take">'+esc(v.take)+'</p><ul>'+v.points.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ul></div>').join('');
  $('#faq').innerHTML=D.faq.map(f=>'<details><summary>'+esc(f[0])+'</summary><p>'+esc(f[1])+'</p></details>').join('');
  $('#footLine').textContent=D.footLine; $('#disclaimer').textContent=D.disclaimer;
}
$('#startDate').addEventListener('change',e=>{S.start=e.target.value;save();renderHome();renderPlan()});
function renderAll(){fillNiches();renderStatic();renderPlan();renderCosts();renderScore();calc(false);renderHome();renderShorts();renderStudio();splitWords();go()}
S.profile=cleanProfile(S.profile);
renderAll();
})();
