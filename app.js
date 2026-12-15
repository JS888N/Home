'use strict';
const $=s=>document.querySelector(s), E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), uid=()=>crypto.randomUUID(), n=v=>Number(v)||0, round=v=>{const x=Number(v);return Math.sign(x)*Math.round((Math.abs(x)+Number.EPSILON*Math.max(1,Math.abs(x)))*100)/100};
const cfg=window.XJK_CONFIG||{}, cloud=!!(cfg.url&&cfg.key), baseURL=(cfg.url||'').replace(/\/$/,'');
const day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const localDT=(d=new Date())=>day(d)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
const month=(d=new Date())=>day(d).slice(0,7), months=()=>Array.from({length:6},(_,i)=>month(new Date(new Date().getFullYear(),new Date().getMonth()-i,1)));
const signs={SGD:'S$',MYR:'RM',CNY:'¥',USD:'US$',HKD:'HK$',EUR:'€',JPY:'¥',GBP:'£',AUD:'A$'};
const currencies=Object.keys(signs), money=(a,c='SGD')=>(signs[c]||c+' ')+n(a).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const categoriesDefault=[['支出','餐饮','🍜','早餐,午餐,晚餐,咖啡奶茶,零食'],['支出','交通','🚇','地铁巴士,打车,油费'],['支出','购物','🛍️','衣服,生活用品,电子产品'],['支出','住房','🏠','房租,水电,维修'],['支出','娱乐','🎟️','电影,游戏,约会'],['支出','旅行','✈️','机票,住宿,门票'],['支出','医疗','🩹','药品,看病'],['支出','其他','🌷','礼物,杂项'],['收入','工资','💸','工资,奖金'],['收入','其他收入','🎁','红包,退款,利息']];
let rows=[], session=null, homeId='', userEmail='', page=0, selectedMonth=month(), recordMonth=month(), busy=false;
const record=(kind,data,id=uid())=>({id,kind,data});
function seed(demo=false){const w1=record('wallet',{name:'女王的国库',emoji:'👑',currency:'SGD',opening:demo?2200:0,rate:1}),w2=record('wallet',{name:'先生的零花钱',emoji:'🐻',currency:'SGD',opening:demo?1600:0,rate:1}),w3=record('wallet',{name:'藏宝阁',emoji:'🎀',currency:'SGD',opening:demo?4500:0,rate:1});
const result=[w1,w2,w3,...categoriesDefault.map(([type,name,emoji,subs])=>record('category',{type,name,emoji,subs:subs.split(',')})),record('settings',{base:'SGD',nickname:'我们的小家',girl:'女孩',boy:'男孩',anniversary:demo?day(new Date(new Date().setDate(new Date().getDate()-365))):'',anniversaryExample:demo})];
if(demo){const t=(kind,amount,wallet,category,sub,offset,who,note,to,toAmount)=>record('tx',{type:kind,amount,wallet:wallet.id,category,sub,note,person:who,datetime:localDT(new Date(Math.max(new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime(),Date.now()-offset*3600000))),currency:'SGD',sgdRate:1,to:to?.id||'',toAmount:toAmount||0});
result.push(t('支出',18.5,w1,'餐饮','咖啡奶茶',1,'我','一起喝咖啡'),t('支出',42,w2,'餐饮','晚餐',4,'他','两个人的晚餐'),t('转账',350,w2,'','',24,'他','一起存钱',w3,350),t('收入',3200,w1,'工资','工资',40,'我','本月工资'),t('支出',82.5,w1,'购物','衣服',49,'我','新衣服'),t('支出',12,w2,'交通','地铁巴士',55,'他','通勤'),record('tx',{type:'支出',wallet:w1.id,amount:26.8,currency:'SGD',sgdRate:1,category:'餐饮',sub:'晚餐',note:'示例：上个月的晚餐',person:'我',datetime:months()[1]+'-15T19:30'}),record('tx',{type:'收入',wallet:w2.id,amount:2800,currency:'SGD',sgdRate:1,category:'工资',sub:'工资',note:'示例：上个月的工资',person:'他',datetime:months()[1]+'-25T09:00'}),record('budget',{month:month(),category:'餐饮',limit:250}),record('budget',{month:month(),category:'购物',limit:70}),record('goal',{name:'一起去旅行',emoji:'✈️',target:3000,saved:900,start:day(),due:day(new Date(new Date().setMonth(new Date().getMonth()+6))),currency:'SGD'}),record('goal',{name:'我们的梦想小屋',emoji:'🏡',target:10000,saved:1500,start:day(),due:day(new Date(new Date().setMonth(new Date().getMonth()+24))),currency:'SGD'}));}
return result}
const list=k=>rows.filter(x=>x.kind===k), dat=k=>list(k).map(x=>({...x.data,id:x.id})), wallets=()=>dat('wallet'), txs=()=>dat('tx'), cats=()=>orderedCategories(dat('category')), settings=()=>dat('settings')[0]||{base:'SGD',nickname:'我们的小家'}, base=()=>settings().base||'SGD', currRate=c=>c==='SGD'?1:n(settings().rates?.[c])||n(wallets().find(w=>w.currency===c)?.rate)||0;
function orderedCategories(categories){const rank=c=>Number.isSafeInteger(c.sortOrder)&&c.sortOrder>=0?c.sortOrder:Infinity;return [...categories].sort((a,b)=>{const x=rank(a),y=rank(b);return x===y?0:x<y?-1:1})}
const rateBase=()=>currRate(base())||1, convert=t=>n(t.amount)*n(t.sgdRate||1)/rateBase(), wallet=id=>wallets().find(w=>w.id===id), name=id=>wallet(id)?.name||'未找到钱包';
function walletDelta(t,id){let d=0;if(t.wallet===id){if(t.type==='收入'||t.type==='调整')d+=n(t.amount);else if(t.type==='支出'||t.type==='转账')d-=n(t.amount)}if(t.type==='转账'&&t.to===id)d+=n(t.toAmount);return round(d)}
function cents(v){return Math.round(round(n(v))*100)}
function balance(w){return (cents(w.opening)+txs().reduce((s,t)=>s+cents(walletDelta(t,w.id)),0))/100}
function walletAudit(w,date){const ordered=txs().filter(t=>t.wallet===w.id||(t.type==='转账'&&t.to===w.id)).sort((a,b)=>String(a.datetime).localeCompare(String(b.datetime))||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id)));let running=cents(w.opening),opening=running,inc=0,out=0,trans=0,adjust=0;const entries=[];for(const t of ordered){const d=cents(walletDelta(t,w.id)),day=String(t.datetime||'').slice(0,10);if(day<date){running+=d;opening=running;continue}if(day!==date)continue;running+=d;if(t.type==='收入')inc+=d;else if(t.type==='支出')out-=d;else if(t.type==='调整')adjust+=d;else if(t.type==='转账')trans+=d;entries.push({t,delta:d/100,balance:running/100})}return {opening:opening/100,closing:running/100,inc:inc/100,out:out/100,trans:trans/100,adjust:adjust/100,entries}}
function stats(m){const ts=txs().filter(t=>t.datetime?.slice(0,7)===m), inc=ts.filter(t=>t.type==='收入').reduce((s,t)=>s+convert(t),0), out=ts.filter(t=>t.type==='支出').reduce((s,t)=>s+convert(t),0), grouped=Object.create(null);ts.filter(t=>t.type==='支出').forEach(t=>{const k=canonicalCat('支出',t.category);grouped[k]=(grouped[k]||0)+convert(t)});return {inc,out,grouped,ts}}
const dailyWallets=()=>wallets().filter(w=>!w.savingsJar), jars=()=>wallets().filter(w=>w.savingsJar), jarTotal=()=>jars().reduce((sum,w)=>sum+balance(w)*n(w.rate||1)/rateBase(),0), trendMonths=()=>months().filter(m=>m>='2026-11');
function total(){return wallets().reduce((s,w)=>s+balance(w)*n(w.rate||1)/rateBase(),0)}
function toast(msg){$('#toast').textContent=msg;$('#toast').style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>$('#toast').style.display='none',3200)}
function formatError(e){return e?.message||String(e)}
function loadDemo(){try{rows=JSON.parse(localStorage.getItem('xjk-demo-v1'))||seed(true)}catch{rows=seed(true)}}
function saveDemo(){localStorage.setItem('xjk-demo-v1',JSON.stringify(rows))}
async function api(path,{method='GET',body,auth=true,headers={},keepalive=false}={}){if(auth&&session&&session.expires_at&&session.expires_at<Date.now()/1000+30)await refresh();const r=await fetch(baseURL+path,{method,cache:'no-store',keepalive,headers:{apikey:cfg.key,'Content-Type':'application/json',...(auth&&session?{Authorization:'Bearer '+session.access_token}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});const str=await r.text();let result;try{result=JSON.parse(str)}catch{result=str}if(!r.ok)throw new Error(result?.message||result?.msg||result?.error_description||result?.error||'请求失败 ('+r.status+')');return result}
function setSession(s){session={...s,expires_at:Math.floor(Date.now()/1000)+n(s.expires_in||3600)};localStorage.setItem('xjk-session',JSON.stringify(session))}
let userId='',revision=null,syncAt=null,syncError='',syncFallback=false,loadedOnce=false,syncChain=Promise.resolve(),pollPending=false,refreshPromise=null,lastFallback=0;
const syncText=()=>!cloud?'体验模式':syncError?'同步异常 · 点击重试':!syncAt?'连接中…':(syncFallback?'兼容同步 · 待升级数据库':'已同步 · '+syncAt.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}));
function paintSync(){const el=$('#sync-state');if(el){el.textContent=syncText();el.classList.toggle('sync-failed',!!syncError)}}
function syncMark(err=''){syncError=err;if(!err)syncAt=new Date();paintSync()}
function serial(fn){const next=syncChain.then(fn,fn);syncChain=next.catch(()=>{});return next}
async function refresh(){if(!refreshPromise){const token=session?.refresh_token;refreshPromise=api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:token},auth:false}).then(s=>{if(session?.refresh_token===token)setSession(s)}).finally(()=>refreshPromise=null)}await refreshPromise}
async function revisionRead(){const h=await api('/rest/v1/xjk_households?select=revision&id=eq.'+encodeURIComponent(homeId));if(!h.length)throw Error('当前账号无法访问此共享账本，请检查成员设置');return String(h[0].revision)}
async function allRows(){const data=[];for(let i=0;;i+=500){const batch=await api('/rest/v1/xjk_items?select=id,kind,data&household_id=eq.'+encodeURIComponent(homeId)+'&order=id.asc',{headers:{Range:i+'-'+(i+499),'Range-Unit':'items'}});if(!Array.isArray(batch))throw Error('返回的数据格式异常');data.push(...batch);if(batch.length<500)break}return data}
function remoteActivity(old,next){if(!loadedOnce||pushEnabled())return;const seen=new Set(old.map(x=>x.id));const add=next.filter(x=>!seen.has(x.id)&&x.data.actorId&&x.data.actorId!==userId&&(x.kind==='tx'||x.kind==='memo'));if(add.length){const a=add[0];toast(add.length>1?'另一半有 '+add.length+' 条新动态 ♡':a.kind==='memo'?'另一半给你留了一张小纸条 ♡':a.data.type==='调整'?'另一半调整了钱包余额 ♡':'另一半刚刚记了一笔「'+(a.data.sub||a.data.category||a.data.type)+'」♡')}}
async function pullDirect(force=true){if(!cloud||!session||!homeId)return;const expectedHome=homeId,expectedUser=userId;try{let rev=null;const initial=!loadedOnce?allRows().then(data=>({data}),error=>({error})):null;try{rev=await revisionRead();syncFallback=false}catch(e){if(!/revision|column/i.test(formatError(e)))throw e;syncFallback=true;if(!force&&Date.now()-lastFallback<20000){paintSync();return}}if(!force&&rev!==null&&rev===revision&&loadedOnce){syncMark();return}
const fetched=initial?await initial:null;if(fetched?.error)throw fetched.error;const next=fetched?fetched.data:await allRows();if(expectedHome!==homeId||expectedUser!==userId)return;const old=rows;remoteActivity(old,next);rows=next;revision=initial?null:rev;lastFallback=Date.now();loadedOnce=true;syncMark();render()}catch(e){syncMark(formatError(e));throw e}}
async function pull(force=true){return serial(()=>pullDirect(force))}
async function save(kind,data,id){id=id||uid();if(cloud){await serial(async()=>{const old=rows.find(r=>r.id===id);const result=await api('/rest/v1/xjk_items?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:{id,kind,data,household_id:homeId}});if(!Array.isArray(result)||result.length!==1)throw Error('服务器没有确认保存，请重新同步检查');rows=rows.filter(r=>r.id!==id);rows.push({id,kind,data:result[0].data});revision=null;void sendPartnerPush(kind,old?'update':'create',data,old?.data);try{await pullDirect(true)}catch{render();toast('已保存至云端，但刷新失败，请重试同步')}})}else{rows=rows.filter(r=>r.id!==id);rows.push(record(kind,data,id));saveDemo();render()}return id}
// Transaction-only write guard: new rows cannot overwrite an existing ID; edits compare the original JSON atomically.
function txSnapshot(id){return id?rows.find(r=>r.kind==='tx'&&r.id===id)?.data||null:null}
function canonicalJSON(v){if(Array.isArray(v))return '['+v.map(canonicalJSON).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalJSON(v[k])).join(',')+'}';return JSON.stringify(v)}
function moneyState(d){return {amount:n(d.amount),currency:d.currency||'SGD',type:d.type,wallet:d.wallet,to:d.type==='转账'?(d.to||''):'',toAmount:d.type==='转账'?n(d.toAmount):0}}
function txMoneyChanged(a,b){return canonicalJSON(moneyState(a))!==canonicalJSON(moneyState(b))}
function txMoneyDescription(t){return t.type+' · '+name(t.wallet)+' · '+money(t.amount,t.currency)+(t.type==='转账'?' → '+name(t.to)+' '+money(t.toAmount,wallet(t.to)?.currency||t.currency):'')}
async function openChangeHistory(){
 modal('流水修改记录','<div class="notice">仅供对账排查，不影响日常流水。正在读取…</div>',null);
 const form=$('#form');
 try{
 let entries;
 if(cloud){entries=await api('/rest/v1/rpc/xjk_read_tx_changes',{method:'POST',body:{p_home:homeId}})}else{entries=txs().flatMap(t=>(t.amountHistory||[]).map(a=>({recorded_at:a.at,actor_id:a.by,before_data:a.before,after_data:a.after}))).sort((a,b)=>String(b.recorded_at).localeCompare(String(a.recorded_at)))}
 if($('#form')!==form)return;
 form.innerHTML='<div class="notice">最近 100 条修改记录。数据库审计安装前的历史无法补回。账号代表写入身份，不一定是本人手动操作。</div>'+ (entries.length?entries.map(a=>'<div class="card" style="margin-top:10px"><b>'+E(a.after_data?.sub||a.after_data?.category||a.before_data?.sub||'流水修改')+'</b><p>'+E(new Date(a.recorded_at).toLocaleString('zh-CN',{hour12:false}))+' · '+(a.actor_id===userId||a.actor_id==='demo'?'本账号':a.actor_id?'另一账号':'账号未知')+'</p><p>原：'+E(a.before_data?txMoneyDescription(a.before_data):'—')+'<br>新：'+E(a.after_data?txMoneyDescription(a.after_data):'—')+'</p></div>').join(''):'<p>暂无修改记录。</p>');
 }catch(e){if($('#form')===form)form.innerHTML='<div class="notice">无法读取审计记录：'+E(formatError(e))+'。请确认已运行 V1.4.9 数据库升级脚本。</div>'}
}
async function saveTransaction(data,id,expected=null){
 const before=expected;const payload={...before,...data};delete payload.id;
 if(payload.type!=='转账'){delete payload.to;delete payload.toAmount}else{delete payload.category;delete payload.sub}
 if(before){
  if(txMoneyChanged(before,payload)){
   payload.amountHistory=[...(Array.isArray(before.amountHistory)?before.amountHistory:[]),{at:new Date().toISOString(),by:cloud?userId:'demo',before:moneyState(before),after:moneyState(payload)}].slice(-8);
  }
 }else{payload.originalAmount=payload.amount;payload.originalCurrency=payload.currency}
 const conflict=()=>Error('这笔流水的云端版本已变化或不存在，请关闭编辑页并重新打开最新记录。本次未覆盖云端。');
 const apply=async()=>{
  const current=rows.find(r=>r.id===id);
  if(!cloud){
   if(before?(!current||canonicalJSON(current.data)!==canonicalJSON(before)):!!current)throw conflict();
   rows=rows.filter(r=>r.id!==id);rows.push(record('tx',payload,id));saveDemo();render();return;
  }
  if(before&&canonicalJSON(before)===canonicalJSON(payload)){await pullDirect(true);return}
  let result;
  if(before){
   result=await api('/rest/v1/rpc/xjk_update_tx_checked',{method:'POST',body:{p_id:id,p_home:homeId,p_expected:before,p_data:payload}});
  }else{
   result=await api('/rest/v1/xjk_items?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:{id,kind:'tx',data:payload,household_id:homeId}});
  }
  if(!Array.isArray(result)||result.length!==1){try{await pullDirect(true)}catch{}throw conflict()}
  rows=rows.filter(r=>r.id!==id);rows.push({id,kind:'tx',data:result[0].data});revision=null;
  void sendPartnerPush('tx',before?'update':'create',payload,before);
  try{await pullDirect(true)}catch{render();toast('已保存至云端，但刷新失败，请重试同步')}
 };
 if(cloud)await serial(apply);else await apply();return id;
}
async function remove(id){if(cloud){await serial(async()=>{const old=rows.find(r=>r.id===id);const result=await api('/rest/v1/xjk_items?id=eq.'+encodeURIComponent(id)+'&household_id=eq.'+encodeURIComponent(homeId),{method:'DELETE',headers:{Prefer:'return=representation'}});if(!Array.isArray(result)||result.length!==1){await pullDirect(true);if(rows.some(x=>x.id===id))throw Error('服务器未确认删除，请检查权限')}rows=rows.filter(r=>r.id!==id);revision=null;if(result?.length===1&&old)void sendPartnerPush(old.kind,'delete',null,old.data);try{await pullDirect(true)}catch{render();toast('已删除云端记录，但刷新失败，请重试同步')}})}else{rows=rows.filter(r=>r.id!==id);saveDemo();render()}}
async function loadHouse(){const candidate=session?.user?.id;let me,m;if(candidate){[me,m]=await Promise.all([api('/auth/v1/user'),api('/rest/v1/xjk_members?select=household_id&user_id=eq.'+encodeURIComponent(candidate))]);if(me.id!==candidate)m=await api('/rest/v1/xjk_members?select=household_id&user_id=eq.'+encodeURIComponent(me.id))}else{me=await api('/auth/v1/user');m=await api('/rest/v1/xjk_members?select=household_id&user_id=eq.'+encodeURIComponent(me.id))}userEmail=me.email||'';userId=me.id;if(!m.length){homeId='';renderJoin();return}homeId=m[0].household_id;revision=null;loadedOnce=false;await pull()}
function backgroundSync(){if(!cloud||!session||!homeId||document.hidden||busy||pollPending)return;pollPending=true;pull(false).catch(()=>{}).finally(()=>pollPending=false)}
function opt(val,label,sel){return '<option value="'+E(val)+'" '+(val===sel?'selected':'')+'>'+E(label)+'</option>'}
function options(items,sel){return items.map(x=>opt(x,x,sel)).join('')}
// Original pastel hand-drawn icon collection. Stored selections use stable icon keys.
const art={
 flower:['小花','<path d="M22 7q5-5 9 1q5 6-1 10q7 0 8 6q1 7-7 8q3 7-4 9q-6 2-8-6q-5 5-10 0q-5-5 2-10q-8-3-4-9q3-6 10-2q-2-7 5-7z" fill="#f6bcd0"/><circle cx="22" cy="23" r="6" fill="#ffe4a4"/>'],
 bowl:['餐饮','<path d="M5 20q16 2 34 0q-2 18-17 19Q7 37 5 20z" fill="#f7c9a8"/><path d="M4 20h36M17 39h10M16 16q-5-6 0-9M26 16q-5-6 1-10"/><path d="M28 20L38 5M33 20L42 8" stroke="#a88470"/>'],
 toast:['早餐','<path d="M9 16Q2 7 12 5q10-4 20 0q10 2 3 11l-1 20q0 4-5 4H15q-5 0-5-5z" fill="#eabf93"/><path d="M13 16q-7-7 2-8h14q8 1 2 8l-1 18H14z" fill="#fff0ce"/><path d="M19 19l8-1 1 8-8 1z" fill="#ffe2a1"/>'],
 rice:['午餐','<path d="M8 20Q5 12 12 11q1-6 8-4q7-5 11 2q8 1 6 11" fill="#fff8df"/><path d="M5 20h34q-1 18-17 19Q6 38 5 20z" fill="#c9e2d9"/><path d="M17 39h10M12 27q10 5 20 0"/>'],
 dinner:['晚餐','<circle cx="22" cy="23" r="14" fill="#dfe6fa"/><circle cx="22" cy="23" r="8" fill="#fff7ee"/><path d="M4 8v28M1 6v11q3 6 6 0V6M39 7q-7 10-4 16h4v14"/>'],
 coffee:['咖啡','<path d="M8 14h24v14q0 10-12 10T8 28z" fill="#edc5d9"/><path d="M32 18h3q8 0 5 7q-2 4-8 3M5 39h31"/><path d="M16 9q-4-5 0-8M24 9q4-4 1-8"/><path d="M18 22q-5-5-8 0q1 5 8 8q8-3 9-8q-3-5-9 0z" fill="#fff2c8"/>'],
 cake:['零食甜品','<path d="M7 22q4-8 9-6q3-10 10-5q8-2 12 11v15H7z" fill="#f9c4d8"/><path d="M7 27q7 5 14 0t17 0v10H7z" fill="#fff0bc"/><circle cx="24" cy="7" r="5" fill="#d890ad"/><path d="M24 3q1-4 6-4"/>'],
 train:['地铁','<rect x="9" y="4" width="26" height="31" rx="9" fill="#d8d7f3"/><path d="M13 10h18v12H13z" fill="#fff9e9"/><path d="M14 35l-5 6M30 35l5 6M12 40h20"/><circle cx="16" cy="28" r="2" fill="#f4b4ca"/><circle cx="28" cy="28" r="2" fill="#f4b4ca"/>'],
 car:['汽车','<path d="M6 22l5-11q2-3 6-3h11q4 0 6 4l4 10v12H6z" fill="#bfe0d2"/><path d="M13 13h17l4 9H9z" fill="#fff7e8"/><path d="M6 26h32M9 34v5M35 34v5"/><circle cx="12" cy="29" r="2" fill="#ffe2a1"/><circle cx="32" cy="29" r="2" fill="#ffe2a1"/>'],
 fuel:['油费','<rect x="8" y="5" width="23" height="34" rx="3" fill="#f6c7b2"/><rect x="12" y="9" width="15" height="12" rx="2" fill="#fff4d3"/><path d="M31 16h4l4 5v11q0 6-5 5V24M5 40h29"/>'],
 bag:['购物','<path d="M8 14h28l3 25H5z" fill="#ead5f8"/><path d="M15 17v-5q0-8 7-8t7 8v5"/><path d="M22 25q-5-5-8-1q-2 5 8 10q10-5 8-10q-3-4-8 1z" fill="#f5bbd2"/>'],
 shirt:['衣服','<path d="M14 6l-12 8 7 10 5-4v19h16V20l5 4 7-10-12-8q-3 7-8 7t-8-7z" fill="#cddff2"/><path d="M19 17h7"/>'],
 basket:['生活用品','<path d="M6 21h32l-4 17H10z" fill="#f2d9b9"/><path d="M11 20q2-14 11-14t11 14M3 21h38M15 25v9M22 25v9M29 25v9"/>'],
 phone:['电子产品','<rect x="11" y="4" width="22" height="36" rx="5" fill="#d9cdf1"/><rect x="14" y="9" width="16" height="24" rx="2" fill="#fff7ec"/><circle cx="22" cy="36" r="1.5" fill="#e4a2bb"/><path d="M18 20l4 4 5-7" stroke="#91b797"/>'],
 house:['住房','<path d="M7 20v19h30V20" fill="#fff0ce"/><path d="M3 21L22 4l19 17-5 3L22 11 8 24z" fill="#f5bcd0"/><path d="M19 39V26h7v13M11 25h5v6h-5M29 25h5v6h-5" fill="#d0e3ee"/>'],
 bulb:['水电','<path d="M11 16q0-12 11-12t11 12q0 7-6 13l-1 5h-8l-1-5q-6-6-6-13z" fill="#ffe0a0"/><path d="M18 34h8M18 38h8M19 42h6M21 28v-9l-4-4M21 19l6-4M3 15h5M36 15h5"/>'],
 tool:['维修','<path d="M26 7q8-6 14 1l-9 8 1 5 5 1 7-8q1 9-6 14q-5 3-12 0L12 40q-4 3-8-1t0-8l15-12q-2-8 7-12z" fill="#c8d9e9"/>'],
 ticket:['娱乐','<path d="M4 12h36v8q-9 3 0 7v8H4v-8q9-4 0-7z" fill="#efd2a8"/><path d="M16 15v3M16 22v3M16 29v3"/><path d="M28 16l2 6 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1z" fill="#f6bcd0"/>'],
 movie:['电影','<path d="M5 16h34v23H5z" fill="#cabee8"/><path d="M5 16L3 8 37 3l2 8z" fill="#f6b8cc"/><path d="M10 7l5 7M21 5l5 7M31 4l5 7M5 21h34"/><path d="M18 25l10 5-10 5z" fill="#fff7dd"/>'],
 game:['游戏','<path d="M14 13h16q8 1 11 20q1 7-7 4l-7-7H17l-7 7q-8 3-7-4q3-19 11-20z" fill="#d5c8ed"/><path d="M13 18v12M7 24h12"/><circle cx="31" cy="21" r="2.5" fill="#f3b1c9"/><circle cx="35" cy="27" r="2.5" fill="#b8decb"/>'],
 heart:['约会','<path d="M22 37Q4 27 4 15q0-10 10-9 6 0 8 7 3-7 9-7 10-1 9 9 0 12-18 22z" fill="#f4b6ce"/><path d="M9 15q1-5 5-5" stroke="#fff9ed"/>'],
 plane:['旅行机票','<path d="M4 26l14-4L17 5q1-4 5-3l5 19 10 5q5 2 4 6l-14-3-3 10h-4l-2-10-14 3z" fill="#d5e5f5"/>'],
 hotel:['住宿','<rect x="8" y="7" width="28" height="33" rx="3" fill="#f3c4d3"/><path d="M14 13h5v5h-5zM25 13h5v5h-5zM14 23h5v5h-5zM25 23h5v5h-5z" fill="#fff2d7"/><path d="M18 40V31h8v9" fill="#e6e3f7"/>'],
 medicine:['药品','<g transform="rotate(43 22 22)"><rect x="13" y="5" width="18" height="34" rx="9" fill="#fff2d8"/><path d="M13 22h18v8q0 9-9 9t-9-9z" fill="#f0b0c8"/><path d="M15 12q2-4 6-4" stroke="#fff"/></g>'],
 cross:['医疗','<rect x="5" y="9" width="34" height="29" rx="8" fill="#e0e9dc"/><path d="M16 9V5h12v4"/><path d="M18 16h8v7h7v8h-7v7h-8v-7h-7v-8h7z" fill="#f3b5c7"/>'],
 gift:['礼物','<rect x="7" y="18" width="30" height="21" rx="3" fill="#edc7e9"/><path d="M5 13h34v9H5z" fill="#f6c6d4"/><path d="M22 13q-18-3-13-10 6-6 13 10q9-16 14-9 4 6-14 9M19 13h6v26h-6z" fill="#fff0bb"/>'],
 money:['工资','<rect x="4" y="10" width="36" height="25" rx="4" fill="#cbe6d2"/><rect x="9" y="15" width="26" height="15" rx="3" fill="#e9f3dd"/><circle cx="22" cy="22.5" r="6" fill="#ffe7a7"/><path d="M20 18h4M22 17v11M20 22h4"/>'],
 star:['奖金','<path d="M22 3l6 12 14 2-10 10 2 14-12-7-12 7 2-14L2 17l14-2z" fill="#ffdda0"/><path d="M17 23q5 5 10 0M16 20h.1M28 20h.1"/>'],
 envelope:['红包','<rect x="8" y="5" width="28" height="34" rx="5" fill="#e9a8be"/><path d="M8 10l14 12 14-12" fill="#f5cbd9"/><circle cx="22" cy="22" r="5" fill="#ffe6a5"/>'],
 refund:['退款','<path d="M9 17q5-12 17-10 12 1 14 14q1 13-12 18-11 4-20-5" fill="#e0efd9"/><path d="M7 6v14h14M12 20q3-9 13-9"/><path d="M23 20h7M26 17v12M23 26h7"/>'],
 coin:['利息','<circle cx="22" cy="22" r="17" fill="#ffe1a1"/><circle cx="22" cy="22" r="12" fill="#fff1bd"/><path d="M17 17q8-5 11 1 2 5-7 5-7 1-5 6 5 4 12-1M22 12v20"/>'],
 transfer:['转账','<path d="M5 14h28l-7-7M33 14l-7 7M39 30H11l7-7M11 30l7 7" stroke="#a3a1ca" stroke-width="4"/><path d="M5 14h28M39 30H11" stroke="#d8d5f2" stroke-width="1"/>'],
 book:['学习','<path d="M4 9q11-4 18 3 7-7 18-3v29q-11-3-18 1-7-4-18-1z" fill="#d9d2f2"/><path d="M22 12v27M9 16l9 2M9 23l9 2M26 18l9-2M26 25l9-2"/>'],
 pet:['宠物','<path d="M21 22q2-2 5 0l9 10q5 8-5 8l-8-2-8 2q-10 0-5-8z" fill="#e8bdad"/><ellipse cx="9" cy="16" rx="5" ry="7" fill="#f1c7d5"/><ellipse cx="20" cy="10" rx="5" ry="8" fill="#f1c7d5"/><ellipse cx="31" cy="12" rx="5" ry="7" fill="#f1c7d5"/><ellipse cx="39" cy="21" rx="4" ry="6" fill="#f1c7d5"/>'],
 plant:['植物','<path d="M22 30V9M22 21q-12 1-14-10 11-2 14 10M22 15q1-12 14-11-1 12-14 11" fill="#b9d9b5"/><path d="M11 28h22l-4 13H15z" fill="#efc4ce"/>'],
 music:['音乐','<path d="M16 31V10l21-5v23M16 16l21-5" stroke-width="3"/><ellipse cx="10" cy="33" rx="8" ry="6" fill="#f1bfd6"/><ellipse cx="31" cy="30" rx="8" ry="6" fill="#d1d0ef"/>'],
 sport:['运动','<circle cx="22" cy="22" r="17" fill="#f3cba4"/><path d="M5 22h34M22 5v34M10 10q17 12 24 24M34 10Q17 22 10 34"/>'],
 beauty:['美容','<rect x="12" y="20" width="12" height="20" rx="3" fill="#e7b2ce"/><path d="M14 20V8l8-5v17" fill="#d98da8"/><path d="M30 17q7-3 9 4v15h-9z" fill="#f4d9aa"/><path d="M32 17V9h5v8"/>'],
 wallet:['钱包','<path d="M5 12q0-5 5-5h24l4 8v22H5z" fill="#eac4d8"/><path d="M5 15h33M28 22h13v10H28z" fill="#f6e4b7"/><circle cx="32" cy="27" r="1.6" fill="#a67f83"/>'],
 globe:['多货币','<circle cx="22" cy="22" r="17" fill="#d1e6e0"/><path d="M5 22h34M22 5q-17 17 0 34M22 5q17 17 0 34M9 12q13 7 26 0M9 32q13-7 26 0"/>']
};
Object.assign(art,{
 milk:['牛奶','<path d="M10 12l6-8h14l5 8v26H10z" fill="#f8eef1"/><path d="M10 12h25M16 4v8M30 4v8"/><path d="M15 21h15v11H15z" fill="#c9e3ea"/><path d="M22 24q-7 6 0 7 7-1 0-7z" fill="#fff"/>'],
 tea:['奶茶','<path d="M8 14h28l-5 25H13z" fill="#e6bfa7"/><path d="M6 14h32v-4H6z" fill="#f8dfd0"/><path d="M23 10l4-8h9" stroke="#a58383"/><circle cx="17" cy="30" r="2" fill="#a57c76"/><circle cx="25" cy="34" r="2" fill="#a57c76"/><circle cx="29" cy="28" r="2" fill="#a57c76"/>'],
 burger:['汉堡','<path d="M6 19Q7 4 22 4t16 15z" fill="#f2c891"/><path d="M6 19h32l-3 6H9z" fill="#a8cea7"/><path d="M8 25h28v6H8z" fill="#c99585"/><path d="M6 31h32q0 9-7 9H13q-7 0-7-9z" fill="#f2c891"/><path d="M15 11h2M24 9h2M30 13h2"/>'],
 pizza:['披萨','<path d="M6 8q16-8 32 0L23 40z" fill="#fff0a8"/><path d="M6 8q16-8 32 0l-3 6q-12-7-26 0z" fill="#e0ae82"/><circle cx="19" cy="20" r="4" fill="#e9a2ad"/><circle cx="29" cy="16" r="3" fill="#e9a2ad"/><circle cx="23" cy="30" r="3" fill="#e9a2ad"/>'],
 sushi:['寿司','<path d="M5 15Q22 4 39 15v19Q22 43 5 34z" fill="#9fbcb1"/><ellipse cx="22" cy="15" rx="17" ry="10" fill="#fff6dc"/><ellipse cx="22" cy="15" rx="7" ry="5" fill="#f5b4ad"/><path d="M13 15h3M28 15h3" stroke="#b2cba7"/>'],
 fruit:['水果','<path d="M22 13q-7-8-15-2-10 11 3 27 5 5 12 0 7 5 12 0 13-16 3-27-8-6-15 2z" fill="#efa9bb"/><path d="M22 13V5M22 9q8-9 13-3-4 8-13 3z" fill="#a9c9a6"/>'],
 ice:['冰淇淋','<path d="M11 22l11 20 11-20z" fill="#e8c395"/><path d="M8 21q-6-9 5-12q1-10 12-7 8 2 7 10 11 4 4 10z" fill="#f3bad1"/><path d="M15 26l13 8M30 25L17 35"/>'],
 bread:['面包','<path d="M5 26Q3 13 18 7q18-7 22 8 5 14-13 22Q7 45 5 26z" fill="#e9c08e"/><path d="M12 16l7 8M22 10l7 8M32 10l5 6" stroke="#fff0d0" stroke-width="4"/>'],
 bus:['巴士','<rect x="6" y="5" width="32" height="34" rx="7" fill="#f2d4a5"/><rect x="10" y="10" width="24" height="15" rx="2" fill="#e1edf1"/><path d="M11 39v3M33 39v3M10 29h24"/><circle cx="13" cy="33" r="2" fill="#fff"/><circle cx="31" cy="33" r="2" fill="#fff"/>'],
 bike:['骑车','<circle cx="10" cy="31" r="9" fill="#e2d7f3"/><circle cx="34" cy="31" r="9" fill="#e2d7f3"/><path d="M10 31l12-16 12 16H10l7-17M21 31L34 9h-7M13 14h9" stroke-width="2.4"/>'],
 parking:['停车','<rect x="4" y="4" width="36" height="36" rx="9" fill="#cddff2"/><path d="M17 32V12h8q8 0 8 6t-8 6h-8" stroke-width="3"/>'],
 shoes:['鞋子','<path d="M6 15l11 6 5-11 8 13 11 5v9H4v-9z" fill="#d5d0f3"/><path d="M4 32h37M20 22l7-3M24 26l7-3" stroke="#fff"/>'],
 handbag:['包包','<path d="M7 15h30l4 24H3z" fill="#e8c6b4"/><path d="M14 17V9q0-7 8-7t8 7v8"/><path d="M18 23h8v8h-8z" fill="#f8e1a0"/>'],
 watch:['手表','<path d="M17 2h10l2 11H15zM15 31h14l-2 11H17z" fill="#d9c8e9"/><circle cx="22" cy="22" r="12" fill="#fff0d5"/><circle cx="22" cy="22" r="9" fill="#fff9f6"/><path d="M22 15v8l5 3"/>'],
 camera:['相机','<path d="M5 12h9l4-5h10l4 5h7v25H5z" fill="#d9d0ed"/><circle cx="23" cy="25" r="10" fill="#c9e0e9"/><circle cx="23" cy="25" r="6" fill="#a4b3cd"/><path d="M9 17h5"/>'],
 glasses:['眼镜','<circle cx="12" cy="23" r="9" fill="#d7e8ef"/><circle cx="32" cy="23" r="9" fill="#d7e8ef"/><path d="M21 22h2M3 22l-2-5M41 22l2-5" stroke-width="2.5"/>'],
 bed:['家具','<path d="M5 12v28M39 27v13M5 27h34v8H5z" fill="#e1cbe9"/><rect x="8" y="20" width="12" height="7" rx="3" fill="#fff2d6"/><path d="M20 20h13q6 0 6 7H20z" fill="#d1e4d7"/>'],
 laundry:['洗衣','<rect x="7" y="4" width="30" height="36" rx="5" fill="#dbe9ef"/><path d="M7 13h30"/><circle cx="22" cy="26" r="10" fill="#bfcedf"/><path d="M15 25q4-4 7 0t7 0v5H15z" fill="#f4c4d6"/><circle cx="12" cy="9" r="1.5" fill="#e8b1c9"/>'],
 broom:['清洁','<path d="M24 3L12 29" stroke-width="4"/><path d="M10 25l14 6-3 10-18-8z" fill="#f5d5a1"/><path d="M9 30l-2 5M14 32l-2 5M19 34l-2 6"/>'],
 wifi:['网络','<path d="M4 14q18-15 36 0M10 21q12-10 24 0M16 28q6-5 12 0" stroke="#a4b8dc" stroke-width="4"/><circle cx="22" cy="35" r="3" fill="#d6c7ef"/>'],
 umbrella:['保险','<path d="M3 23Q3 5 22 5t19 18q-6-8-13 0-6-8-12 0-7-8-13 0z" fill="#f2c1d5"/><path d="M22 5V3M22 23v13q0 6 6 4 3-1 3-5"/>'],
 gym:['健身','<path d="M8 15v14M36 15v14M16 8v28M28 8v28M16 22h12" stroke-width="5" stroke="#aebddc"/><path d="M7 12h8v20H7zM29 12h8v20h-8z" fill="#e4c9e9"/>'],
 book2:['书本','<rect x="8" y="5" width="28" height="34" rx="4" fill="#f2c4d4"/><path d="M13 5v34M17 13h14M17 20h14M17 27h8"/><path d="M25 5h5v12l-2.5-3-2.5 3z" fill="#ffe3a0"/>'],
 pencil:['文具','<path d="M6 34l3-9L31 3l10 10-22 22-10 3z" fill="#ffe1a2"/><path d="M9 25l10 10M29 5l10 10"/><path d="M6 34l3 4 6-2z" fill="#a7a2bc"/>'],
 lipstick:['化妆','<path d="M16 18V9l10-7v16z" fill="#dc91ad"/><path d="M13 18h16v22H13z" fill="#e8cbe6"/><path d="M13 25h16"/>'],
 perfume:['香水','<rect x="9" y="17" width="26" height="23" rx="8" fill="#e9d1f1"/><path d="M16 17V9h12v8M18 3h8v6h-8z" fill="#f2d3a9"/><path d="M17 24h10v8H17z" fill="#fff3e2"/>'],
 scissors:['理发','<circle cx="13" cy="31" r="8" fill="#efbdd1"/><circle cx="30" cy="31" r="8" fill="#efbdd1"/><path d="M17 25L38 4M25 25L6 4" stroke-width="4"/>'],
 cat:['猫咪','<path d="M7 15L5 3l14 8q3-2 6 0L39 3l-2 12q8 22-15 25Q-1 37 7 15z" fill="#f0ceb4"/><circle cx="15" cy="23" r="2" fill="#98777b"/><circle cx="29" cy="23" r="2" fill="#98777b"/><path d="M19 29l3 3 3-3M4 27h8M32 27h8"/>'],
 dog:['狗狗','<path d="M9 13Q1 7 4 24q0 8 9 5M35 13q8-6 5 11 0 8-9 5" fill="#d7b39c"/><ellipse cx="22" cy="23" rx="15" ry="17" fill="#f4d7bc"/><circle cx="15" cy="21" r="2" fill="#98777b"/><circle cx="29" cy="21" r="2" fill="#98777b"/><path d="M18 28h8l-4 4z" fill="#98777b"/>'],
 suitcase:['行李','<rect x="6" y="12" width="32" height="27" rx="6" fill="#c8ddd0"/><path d="M15 12V5h14v7M14 12v27M30 12v27M11 39v3M33 39v3"/>'],
 passport:['证件','<rect x="9" y="4" width="26" height="36" rx="4" fill="#dbbdd7"/><circle cx="22" cy="20" r="8" fill="#f5dfb6"/><path d="M14 20h16M22 12q-10 8 0 16M22 12q10 8 0 16M16 33h12"/>'],
 bandage:['创可贴','<g transform="rotate(-35 22 22)"><rect x="4" y="14" width="36" height="16" rx="8" fill="#f2cbb4"/><rect x="16" y="14" width="12" height="16" rx="3" fill="#fff0df"/><path d="M9 20h1M11 24h1M33 20h1M35 24h1"/></g>'],
 tree:['公园','<path d="M19 27h6v14h-6z" fill="#cfab91"/><path d="M7 29q-10-11 4-16 0-15 12-10 10-1 10 10 14 6 4 16z" fill="#b9d9b7"/>'],
 cake2:['生日','<path d="M6 19h32v20H6z" fill="#ffe2ab"/><path d="M6 20q6 8 11 1 5 6 11 0 6 7 10-1v8H6z" fill="#f5b9ce"/><path d="M13 19v-8M22 19v-8M31 19v-8" stroke="#d99cb7" stroke-width="3"/><path d="M13 9l-2-4 2-3 2 3zM22 9l-2-4 2-3 2 3zM31 9l-2-4 2-3 2 3z" fill="#f5d38f"/>'],
 ring:['戒指','<circle cx="22" cy="26" r="13" fill="none" stroke="#d5b67c" stroke-width="6"/><path d="M14 7l8-5 8 5-8 10z" fill="#cde2ee"/>'],
 umbrella2:['雨天','<path d="M3 22Q5 6 22 6t19 16q-6-6-13 0-6-6-12 0-7-6-13 0z" fill="#d6d2ef"/><path d="M22 6V3M22 22v14q0 6 5 4M5 3l-2 4M39 3l-2 4"/>'],
 cash:['现金','<rect x="5" y="10" width="34" height="24" rx="5" fill="#c5dfcb"/><rect x="10" y="15" width="24" height="14" rx="2" fill="#e6efd7"/><circle cx="22" cy="22" r="5" fill="#f5dda3"/>'],
 bank:['银行','<path d="M3 15L22 4l19 11z" fill="#e2d2ee"/><path d="M7 16h30v4H7zM9 20h5v15H9zM20 20h5v15h-5zM30 20h5v15h-5zM4 35h36v5H4z" fill="#d7e4ed"/>'],
 piggy:['储蓄','<path d="M10 14q10-8 24 0l5 3v15h-5l-2 8h-5l-1-6H17l-1 6h-5l-2-9Q1 26 5 19z" fill="#efb5cb"/><path d="M12 14l-2-8 10 5M21 11h7M37 20h5v8h-5" stroke="#b9788e"/><circle cx="31" cy="18" r="1.5" fill="#98777b"/>'],
 briefcase:['工作','<rect x="4" y="12" width="36" height="27" rx="5" fill="#d9c1ad"/><path d="M15 12V6h14v6M4 24h36M18 21h8v7h-8z" fill="#f4ddb0"/>']
});
const emojiArt={'🍜':'bowl','🚇':'train','🛍️':'bag','🏠':'house','🎟️':'ticket','✈️':'plane','🩹':'cross','🌷':'flower','💸':'money','🎁':'gift'};
const subArt={'早餐':'toast','午餐':'rice','晚餐':'dinner','咖啡奶茶':'coffee','零食':'cake','地铁巴士':'train','打车':'car','油费':'fuel','衣服':'shirt','生活用品':'basket','电子产品':'phone','房租':'house','水电':'bulb','维修':'tool','电影':'movie','游戏':'game','约会':'heart','机票':'plane','住宿':'hotel','门票':'ticket','药品':'medicine','看病':'cross','礼物':'gift','杂项':'flower','工资':'money','奖金':'star','红包':'envelope','退款':'refund','利息':'coin'};
function iconSVG(key){return '<svg class="drawn-icon" viewBox="0 0 44 44" aria-hidden="true" fill="none" stroke="#98777b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(Object.hasOwn(art,key)?art[key]:art.flower)[1]+'</svg>'}
const catIcon=c=>c?.icon&&Object.hasOwn(art,c.icon)?c.icon:emojiArt[c?.emoji]||'flower';
const resolveCat=(type,label)=>cats().find(c=>c.type===type&&(c.name===label||(c.aliases||[]).includes(label)));
const canonicalCat=(type,label)=>resolveCat(type,label)?.name||label;
const canonicalSub=(c,label)=>c?.subAliases&&Object.hasOwn(c.subAliases,label)?c.subAliases[label]:label;
const iconFor=(c,sub)=>{const k=canonicalSub(c,sub);return (c?.subIcons&&Object.hasOwn(c.subIcons,k)?c.subIcons[k]:null)||(Object.hasOwn(subArt,k)?subArt[k]:null)||catIcon(c)};

// Original hand-drawn style illustrations: notebook, coin purse, savings jar and cozy house.
const navIcons=[
'<g transform="rotate(-5 20 22)"><path d="M11 7q-3 1-3 5l1 24q0 3 4 3l19-1q3 0 3-4l-1-24q0-3-4-3z" fill="#ffe5bd"/><path d="M13 7l1 31M5 13l7-1M6 21l7-1M6 30l7-1M19 15l10-1M19 21l7-1" stroke="#a37666"/><path d="M20 30l-1 6 6-3 13-15-4-4z" fill="#f3adc7"/><path d="M32 17l4 4M20 30l4 3" stroke="#a37666"/></g><path d="M36 4v5M33 6.5h6" stroke="#c998b4"/>',
'<g transform="rotate(4 21 21)"><path d="M11 13q2-4 10-4 7 0 11 4l5 10q5 13-7 15H13Q3 37 6 26z" fill="#f5bbd2"/><path d="M12 15q10 3 20 0M12 19q9 2 18 0" stroke="#ac728c"/><circle cx="18" cy="9" r="4" fill="#fff0bb"/><circle cx="26" cy="9" r="4" fill="#fff0bb"/><path d="M21 28q-5-6-8-2-3 5 8 10 11-5 8-10-3-4-8 2z" fill="#fff5f7" stroke="#bd8297"/></g><path d="M35 8l4-3M38 12l4-1" stroke="#d2ab82"/>',
'<path d="M14 14q-5 3-5 10v10q0 5 7 5h12q6 0 6-5V23q0-6-5-9z" fill="#dcefdc"/><path d="M13 11q8-2 18 0l-1 5H14z" fill="#f6c4db"/><path d="M21 3q7 0 7 5t-7 3q-5 0-5-4t5-4z" fill="#ffe6a6"/><path d="M21 24q-4-5-7-1-3 4 8 10 11-6 7-10-3-3-7 1z" fill="#f4b7ca"/><path d="M5 12v6M2 15h6M36 4v6M33 7h6" stroke="#c6a17e"/>',
'<path d="M7 20l1 17 26 1 1-19" fill="#fff0d6"/><path d="M3 20L21 5l18 15-6 3L21 12 9 23z" fill="#f1b6cb"/><path d="M17 37V27q0-4 4-4t4 4v11" fill="#cfdfe9"/><path d="M12 27h2M29 27h2" stroke="#987d76"/><path d="M35 10q-3-5-6-2-2 4 6 8 8-4 6-8-3-3-6 2z" fill="#f1b6cb" stroke="#b9879b"/><path d="M3 34q2-3 4 0M35 36q3-4 6-1" stroke="#9fba9d"/>'
];
const title=(h,p,action='')=>'<div class="heading"><div><h1>'+h+'</h1><p>'+p+'</p></div>'+action+'</div>';
const section=(h,a='')=>'<div class="section"><h2>'+h+'</h2>'+a+'</div>';
const button=(s,fn,cls='ghost')=>'<button type="button" class="'+cls+'" onclick="'+fn+'">'+s+'</button>';
let hiddenHome=false,hiddenAssets=false,hiddenSavings=false;
try{hiddenSavings=localStorage.getItem('xjk-hide-savings')==='1';hiddenHome=localStorage.getItem('xjk-hide-home')==='1';hiddenAssets=localStorage.getItem('xjk-hide-assets')==='1'}catch{}
function togglePrivacy(which){if(which==='savings'){hiddenSavings=!hiddenSavings;localStorage.setItem('xjk-hide-savings',hiddenSavings?'1':'0')}else if(which==='home'){hiddenHome=!hiddenHome;localStorage.setItem('xjk-hide-home',hiddenHome?'1':'0')}else{hiddenAssets=!hiddenAssets;localStorage.setItem('xjk-hide-assets',hiddenAssets?'1':'0')}render()}
function eye(which,hidden){return '<button type="button" class="eye-button" aria-label="'+(hidden?'显示金额':'隐藏金额')+'" aria-pressed="'+hidden+'" onclick="togglePrivacy(\''+which+'\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12q10-13 20 0Q12 25 2 12z"/><circle cx="12" cy="12" r="3"/>'+(hidden?'<path d="M3 3l18 18" stroke-width="2.3"/>':'')+'</svg></button>'}
const privateMoney=(value,hidden,c)=>hidden?'••••••':money(value,c);
function render(){if(cloud&&!session)return renderLogin();if(cloud&&!homeId)return renderJoin();const tabs=['记账','金库','攒钱','我们'].map((label,i)=>'<button class="nav-tab '+(page===i?'active':'')+'" '+(page===i?'aria-current="page"':'')+' onclick="go('+i+')"><svg viewBox="0 0 44 44" aria-hidden="true">'+navIcons[i]+'</svg>'+label+'</button>');const nav='<nav class="nav" aria-label="底部导航">'+tabs.join('')+'</nav>';
$('#app').className='';$('#app').innerHTML='<header class="'+(page===0?'home-header':'')+'"><div class="brand"><div class="logo">🎀</div><div><b>小金库</b><div class="tiny">'+E(settings().nickname)+'</div></div></div><div class="avatar"><span>🐰</span><span>🐻</span><div>'+(cloud?'<button type="button" id="sync-state" class="sync-state '+(syncError?'sync-failed':'')+'" onclick="syncNow()">'+E(syncText())+'</button>':'体验模式')+'</div></div></header>'+[home,assets,goals,setting][page]()+nav+(page===0?'<button class="floating" aria-label="新增记账" onclick="editTx()">＋</button>':'')}
function go(p){page=p;render();window.scrollTo({top:0,behavior:'instant'})}
function monthSelect(val,fn){return '<select aria-label="选择月份" onchange="'+fn+'(this.value)">'+months().map(m=>opt(m,m.replace('-','年')+'月',val)).join('')+'</select>'}
function dayNet(ts){return ts.reduce((sum,t)=>sum+(t.type==='收入'?convert(t):t.type==='支出'?-convert(t):0),0)}
function signedMoney(v,c){return (v>0?'+':v<0?'−':'')+money(Math.abs(v),c)}
function monthArrows(){const available=months();let idx=available.indexOf(recordMonth);if(idx<0){recordMonth=available[0];idx=0}const [year,mo]=recordMonth.split('-'),label=(year===String(new Date().getFullYear())?'':year+'年')+Number(mo)+'月';return '<div class="month-arrow-row"><div class="month-arrows" aria-label="切换月份"><button type="button" aria-label="上一个月" onclick="shiftRecordMonth(1)" '+(idx>=available.length-1?'disabled':'')+'>‹</button><span aria-live="polite">'+E(label)+'</span><button type="button" aria-label="下一个月" onclick="shiftRecordMonth(-1)" '+(idx<=0?'disabled':'')+'>›</button></div></div>'}
function shiftRecordMonth(delta){const available=months(),idx=Math.max(0,available.indexOf(recordMonth)),next=Math.max(0,Math.min(available.length-1,idx+delta));recordMonth=available[next];render()}
function home(){if(!months().includes(recordMonth))recordMonth=month();const s=stats(recordMonth),f=txs().filter(t=>t.datetime?.slice(0,7)===recordMonth).sort((a,b)=>b.datetime.localeCompare(a.datetime));
let groups={};f.forEach(t=>(groups[t.datetime.slice(0,10)]??=[]).push(t));
const mo=recordMonth===month()?'本月':'当月';
return title('记账 ☁','把每一个小日子，好好存起来。')+
'<div class="card hero home-overview"><div class="row"><span class="mini">'+mo+'收支结余 · '+E(recordMonth)+'</span>'+eye('home',hiddenHome)+'</div><div class="amount">'+privateMoney(s.inc-s.out,hiddenHome,base())+'</div><div class="metrics"><div class="metric"><span class="tiny">↗ '+mo+'收入</span><b class="income">'+privateMoney(s.inc,hiddenHome,base())+'</b></div><div class="metric"><span class="tiny">↘ '+mo+'支出</span><b class="expense">'+privateMoney(s.out,hiddenHome,base())+'</b></div></div></div>'+
monthArrows()+
(Object.entries(groups).map(([date,ts])=>{const net=dayNet(ts);const d=new Date(date+'T12:00:00');return '<div class="day ledger-day"><span><b>'+E(date.slice(5).replace('-','月'))+'日</b> · '+['周日','周一','周二','周三','周四','周五','周六'][d.getDay()]+'</span><span>当日结余 <strong class="'+(net>=0?'income':'expense')+'">'+signedMoney(net,base())+'</strong></span></div><div class="card transactions">'+ts.map(txRow).join('')+'</div>'}).join('')||'<div class="card empty">这个月还没有流水 ♡</div>')}
function txRow(t){const c=resolveCat(t.type,t.category), transfer=t.type==='转账',adj=t.type==='调整',label=canonicalSub(c,t.sub)||c?.name||t.category;return '<button class="transaction" onclick="editTx(\''+t.id+'\')"><div class="ico">'+iconSVG(transfer||adj?'transfer':iconFor(c,t.sub))+'</div><div class="detail"><b>'+E(transfer?(wallet(t.wallet)?.savingsJar&&!wallet(t.to)?.savingsJar?'转回钱包':!wallet(t.wallet)?.savingsJar&&wallet(t.to)?.savingsJar?'攒一笔':'钱包转账'):adj?'余额调整':label)+'</b><span class="sub">'+E(t.datetime.slice(11,16))+'</span></div><div class="tx-right"><div class="money '+(transfer||adj?'muted':t.type==='收入'?'income':'expense')+'">'+(adj?signedMoney(t.amount,t.currency):(transfer?'↔ ':t.type==='收入'?'+':'−')+money(t.amount,t.currency))+'</div><span class="sub">'+E(name(t.wallet))+(transfer?' → '+E(name(t.to)):'')+'</span></div></button>'}
let analysisSource='all';
function setAssetMonth(m){selectedMonth=m;render()}
function setAnalysisSource(v){analysisSource=v;render()}
function analysisTx(){return stats(selectedMonth).ts.filter(t=>t.type==='支出'&&(analysisSource==='all'||(analysisSource==='daily'&&!wallet(t.wallet)?.savingsJar)||(analysisSource==='jars'&&wallet(t.wallet)?.savingsJar)||analysisSource===t.wallet))}
function analysisPicker(){return '<select aria-label="消费分析付款来源" onchange="setAnalysisSource(this.value)">'+opt('all','全部消费',analysisSource)+opt('daily','日常钱包',analysisSource)+(jars().length?opt('jars','存钱罐',analysisSource):'')+dailyWallets().map(w=>opt(w.id,w.name,analysisSource)).join('')+'</select>'}
function assets(){if(analysisSource==='jars'&&!jars().length||!['all','daily','jars'].includes(analysisSource)&&!dailyWallets().some(w=>w.id===analysisSource))analysisSource='all';const s=stats(selectedMonth), budgets=dat('budget').filter(b=>b.month===selectedMonth).sort((a,b)=>canonicalCat('支出',a.category).localeCompare(canonicalCat('支出',b.category))||Number(!!a.sub)-Number(!!b.sub)), analysis=analysisTx(),analysisOut=analysis.reduce((a,t)=>a+convert(t),0),analysisGroups=Object.create(null);for(const t of analysis){const k=canonicalCat('支出',t.category);analysisGroups[k]=(analysisGroups[k]||0)+convert(t)}const sorted=Object.entries(analysisGroups).sort((a,b)=>b[1]-a[1]),highest=sorted[0];return title('小金库 ♡','一起努力，钱钱慢慢长大。')+'<div class="card hero"><div class="row"><span class="mini">我们的总资产 · '+E(base())+'</span>'+eye('assets',hiddenAssets)+'</div><div class="amount">'+privateMoney(total(),hiddenAssets,base())+'</div><div class="row"><span class="tag">♡ '+dailyWallets().length+' 个共享钱包</span><small class="muted">钱包与存钱罐合计</small></div></div>'+
section('钱包',button('＋ 新钱包','editWallet()'))+'<div class="card">'+(dailyWallets().map(w=>'<button class="wallet-row" style="width:100%;text-align:left" onclick="editWallet(\''+w.id+'\')"><div class="ico">'+E(w.emoji)+'</div><div><b>'+E(w.name)+'</b><span class="sub">'+E(w.currency)+' · 共享钱包</span></div><strong>'+privateMoney(balance(w),hiddenAssets,w.currency)+'</strong></button>').join('')||'<div class="empty">添加你的第一个钱包</div>')+'</div>'+
(jars().length?'<div class="card row"><span>'+iconSVG('piggy')+' 存钱罐资产</span><b>'+privateMoney(jarTotal(),hiddenAssets,base())+'</b></div>':'')+section('月度收支','<div class="month-picker">'+monthSelect(selectedMonth,'setAssetMonth')+'</div>')+'<div class="metrics"><div class="card metric"><span class="tiny">收入</span><b class="income">'+money(s.inc,base())+'</b></div><div class="card metric"><span class="tiny">支出</span><b class="expense">'+money(s.out,base())+'</b></div></div>'+
section('预算小管家',button('＋ 设置预算','editBudget()'))+'<div class="card">'+(budgets.map(b=>{const spent=budgetSpent(b,s), limit=n(b.limit)*n(b.sgdRate||1)/rateBase(), percent=limit?spent/limit*100:0;return '<button class="budget-entry '+(b.sub?'sub-budget':'')+'" onclick="editBudget(\''+b.id+'\')"><div class="bar-label"><b>'+E(budgetLabel(b))+'</b><span class="'+(percent>100?'expense':'muted')+'">'+money(spent,base())+' / '+money(limit,base())+'</span></div><div class="progress '+(percent>100?'over':'')+'"><i style="width:'+Math.min(100,percent)+'%"></i></div><div class="row mini"><span class="muted">'+Math.round(percent)+'% 已用</span><span class="'+(percent>100?'expense':'income')+'">'+(percent>100?'超出 ':'剩余 ')+money(Math.abs(limit-spent),base())+'</span></div></button>'}).join('')||'<div class="empty">给每个小愿望留一点预算吧</div>')+'</div>'+
section('消费分析','<div class="month-picker">'+analysisPicker()+'</div>')+'<div class="card">'+(highest?'<div class="notice">🌷 本月支出最多：<b>'+E(highest[0])+'</b> · '+Math.round(highest[1]/analysisOut*100)+'%</div>':'')+(sorted.map(([k,v])=>'<button type="button" class="stat-line drill-row" data-cat="'+E(k)+'" onclick="openSpending(this.dataset.cat)"><div class="bar-label"><span>'+iconSVG(catIcon(resolveCat('支出',k)))+' '+E(k)+'</span><b>'+money(v,base())+' · '+Math.round(v/analysisOut*100)+'% ›</b></div><div class="progress"><i style="width:'+(v/analysisOut*100)+'%"></i></div></button>').join('')||'<div class="empty">暂无支出数据</div>')+'</div>'+section('近六个月趋势')+'<div class="card">'+trendMonths().reverse().map(m=>{const a=stats(m),max=Math.max(1,...trendMonths().map(m=>Math.max(stats(m).inc,stats(m).out)));return '<div class="stat-line"><div class="row mini"><b>'+m+'</b><span class="muted">收入 '+money(a.inc,base())+' · 支出 '+money(a.out,base())+'</span></div><div class="progress green" style="margin-bottom:3px"><i style="width:'+a.inc/max*100+'%"></i></div><div class="progress" style="margin-top:3px"><i style="width:'+a.out/max*100+'%"></i></div></div>'}).join('')+'</div>'}
function remainingMonths(due){const now=new Date(), end=new Date(due+'T23:59:59');if(end<now)return 0;let m=(end.getFullYear()-now.getFullYear())*12+end.getMonth()-now.getMonth();if(end.getDate()>now.getDate())m++;return Math.max(1,m)}
function goalInfo(g){const percent=n(g.target)?n(g.saved)/n(g.target)*100:0,rem=remainingMonths(g.due),gap=Math.max(0,n(g.target)-n(g.saved));return {percent,rem,gap,monthly:rem?Math.ceil(gap/rem*100)/100:gap}}
function goals(){return title('攒钱 ✨','未来的小愿望，我们一点点实现。',button('＋ 计划','editGoal()','primary'))+jarCard()+section('我们的愿望清单')+(dat('goal').length?'<div class="goal-grid">'+dat('goal').map((g,i)=>{const {percent,gap}=goalInfo(g);return '<button class="goal-tile" onclick="openGoal(\''+g.id+'\')"><div class="goal-top"><span class="goal-art">'+E(g.emoji)+'</span><span class="goal-arrow">›</span></div><b>'+E(g.name)+'</b><div class="goal-percent">'+Math.round(percent)+'<span>%</span></div><div class="progress"><i style="width:'+Math.min(100,percent)+'%"></i></div><div class="goal-caption">'+privateMoney(g.saved,hiddenSavings,g.currency)+' / '+privateMoney(g.target,hiddenSavings,g.currency)+'</div><div class="goal-card-footer">'+(gap===0?'愿望实现啦 ♡':'查看计划 ›')+'</div></button>'}).join('')+'</div>':'<div class="card empty">创建旅行、买房或存钱计划吧 ♡</div>')+'<div class="notice">计划进度手动更新，不自动增加实际钱包余额，避免重复记账。实际存款请使用上方存钱罐，计划进度独立记录。</div>'}
function openGoal(id){const g=dat('goal').find(x=>x.id===id);if(!g)return;const {percent,rem,gap,monthly}=goalInfo(g);modal('小愿望详情','<div class="card goal"><div class="row"><div class="ico">'+E(g.emoji)+'</div><div style="flex:1"><b>'+E(g.name)+'</b><p>目标日 '+E(g.due)+'</p></div><span class="pill">'+(gap===0?'已完成':rem?rem+' 个月':'已到期')+'</span></div><div class="row" style="margin-top:15px"><strong>'+money(g.saved,g.currency)+'</strong><span class="muted">/ '+money(g.target,g.currency)+'</span></div><div class="progress green"><i style="width:'+Math.min(100,percent)+'%"></i></div><div class="row mini"><span class="muted">已完成 '+Math.round(percent)+'%</span><span class="muted">还差 '+money(gap,g.currency)+'</span></div><div class="plan-stats" style="margin-top:14px"><div><span class="tiny">'+(rem?'每月需存':'剩余需存')+'</span><b>'+money(monthly,g.currency)+'</b></div><div><span class="tiny">目标金额</span><b>'+money(g.target,g.currency)+'</b></div></div><p>开始日 '+E(g.start)+' · 目标日 '+E(g.due)+'</p><div class="row" style="margin-top:13px"><button type="button" class="primary" onclick="progressGoal(\''+g.id+'\')">＋ 更新进度</button><button type="button" class="ghost" onclick="editGoal(\''+g.id+'\')">编辑</button></div></div>')}
function relationshipDays(date){if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;const start=Date.parse(date+'T00:00:00Z'),today=Date.parse(day()+'T00:00:00Z');if(!Number.isFinite(start)||start>today)return null;return Math.floor((today-start)/86400000)}
function portrait(girl){return '<svg viewBox="0 0 100 100" class="portrait" aria-hidden="true" fill="none" stroke="#93747a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(girl?'<path d="M25 51Q11 19 36 12q21-12 38 5 16 13 0 45l-1 15-49 0z" fill="#a97d72"/><path d="M12 96q3-29 38-29t38 29" fill="#f5b9d0"/><path d="M43 67l-1 9 8 6 8-6-1-9" fill="#ffe5d0"/><ellipse cx="50" cy="44" rx="26" ry="28" fill="#ffe5d0"/><path d="M24 42q-3-27 23-28q25-2 30 28-16-5-26-18-3 12-27 18z" fill="#ae8378"/><path d="M71 17q-9-12-13-5-4 6 13 9 12 7 14 0 1-7-14-4z" fill="#f3b9d1"/><path d="M26 78l12 13M74 78L62 91" stroke="#d78eab"/>':'<path d="M12 96q3-29 38-29t38 29" fill="#c6dfdf"/><path d="M43 67l-1 9 8 6 8-6-1-9" fill="#ffe4cf"/><ellipse cx="50" cy="44" rx="27" ry="28" fill="#ffe4cf"/><path d="M24 42Q12 11 44 9q11-8 21 4 23 1 12 29l-7-14q-18 4-26-8-5 13-18 18z" fill="#7c665e"/><path d="M34 78l16 8 16-8" stroke="#90b8bb"/>')+'<path d="M32 42q4-4 8 0M60 42q4-4 8 0" stroke="#775d61"/><circle cx="37" cy="45" r="2" fill="#775d61"/><circle cx="63" cy="45" r="2" fill="#775d61"/><ellipse cx="30" cy="53" rx="5" ry="3" fill="#f3b6b7" stroke="none"/><ellipse cx="70" cy="53" rx="5" ry="3" fill="#f3b6b7" stroke="none"/><path d="M45 56q5 5 10 0" stroke="#b8777e"/></svg>'}
// Settings-only pastel illustrations, matching the category icon stroke and palette.
const settingsArt={
 logout:'<path d="M13 19v-6q0-9 9-9t9 9v6" fill="none" stroke="#98777b" stroke-width="2.5"/><rect x="8" y="17" width="28" height="22" rx="6" fill="#e5d8f4"/><path d="M22 25q-4-4-6 0q-1 4 6 8q7-4 6-8q-2-4-6 0z" fill="#f6c2d8"/><path d="M37 6v6M34 9h6" stroke="#c69cb5"/>',
 bell:'<path d="M12 18q0-10 10-10t10 10v9l4 5H8l4-5z" fill="#f4c2d8"/><path d="M19 8V5q3-3 6 0v3M18 34q0 6 4 6t4-6" fill="#ffe4b1"/><path d="M8 13l-3-3M35 13l4-3M5 21H2M39 21h3"/><path d="M19 20q-3-4-5-1q-1 3 5 7q6-4 5-7q-2-3-5 1z" fill="#fff2ca"/>',
 importbox:'<path d="M6 18h13l4 4h15v16H6z" fill="#c9e4d8"/><path d="M9 18V5h16l8 8v9H23l-4-4z" fill="#fff1d5"/><path d="M25 5v8h8M13 10h8M13 14h8"/><path d="M22 23v9m-5-5 5 5 5-5" stroke="#8caa9a" stroke-width="2.4"/><path d="M7 38h30M36 6v6M33 9h6" stroke="#bd92b1"/>'
};
function settingsIcon(key){return '<svg class="drawn-icon" viewBox="0 0 44 44" aria-hidden="true" fill="none" stroke="#98777b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+settingsArt[key]+'</svg>'}

function setting(){const s=settings(),days=relationshipDays(s.anniversary);return title('我们 ♡','每一个平凡的今天，都是我们的纪念日。')+'<div class="card couple-card"><div class="row"><span class="eyebrow">我们的故事</span><button class="ghost profile-edit" onclick="editProfile()">编辑资料</button></div><div class="couple-portraits"><div class="couple-person">'+portrait(true)+'<b>'+E(s.girl||'女孩')+'</b></div><div class="couple-heart">♡</div><div class="couple-person">'+portrait(false)+'<b>'+E(s.boy||'男孩')+'</b></div></div><div class="love-days"><span>我们在一起</span><strong>'+(days===null?'—':days.toLocaleString('en-US'))+'<small> 天了</small></strong><p>'+(days===null?'设置属于我们的纪念日 ♡':'从 '+E(s.anniversary)+' 开始的故事'+(s.anniversaryExample?' · 示例':''))+'</p></div><div class="couple-ledger">共享账本 · '+E(s.nickname)+'</div></div>'+memoList()+section('账号设置')+'<div class="card">'+settingRow(iconSVG('globe')+' 多货币','editSettings()',base())+settingRow(iconSVG('book')+' 分类管理','manageCats()','收入 / 支出')+settingRow(iconSVG('wallet')+' 钱包管理','go(1)',dailyWallets().length+' 个钱包')+settingRow(iconSVG('heart')+' 共享成员','showShare()',cloud?'共同记账':'预览')+(cloud?settingRow(settingsIcon('bell')+' 情侣消息提醒','notifySettings()',pushEnabled()?'已开启':'未开启'):'')+'</div>'+section('数据与安全')+'<div class="card">'+settingRow(iconSVG('book')+' 流水修改记录','openChangeHistory()','对账排查')+settingRow(iconSVG('book')+' 导出到','exportCSV()','CSV 文件')+settingRow(iconSVG('gift')+' 备份到','exportJSON()','JSON 文件')+(cloud?settingRow(settingsIcon('importbox')+' 导入备份','startImport()','JSON 文件'):'')+(cloud?settingRow(iconSVG('refund')+' 同步数据','syncNow()','刷新')+settingRow(settingsIcon('logout')+' 退出登录','logout()','退出'):settingRow('🌱  体验模式','showDemoInfo()','本机储存'))+'</div><p style="text-align:center;margin:24px 0">小金库 · 版本 1.5.0 ♡</p>'}
function editProfile(){const s=settings();modal('编辑我们的资料',input('女孩的名字','girl',s.girl||'女孩','text','required maxlength="24"')+input('男孩的名字','boy',s.boy||'男孩','text','required maxlength="24"')+input('在一起的日期','anniversary',s.anniversary||'','date','max="'+day()+'" required')+input('共享账本名称','nickname',s.nickname,'text','required maxlength="30"'),async f=>{if(relationshipDays(f.anniversary)===null)throw Error('请选择今天或过去的日期');if(!f.girl.trim()||!f.boy.trim()||!f.nickname.trim())throw Error('请填写名字和账本名称');await save('settings',{...s,girl:f.girl.trim(),boy:f.boy.trim(),anniversary:f.anniversary,nickname:f.nickname.trim(),anniversaryExample:false},s.id)})}
function settingRow(name,fn,v){return '<button class="settings-row" onclick="'+fn+'"><b>'+name+'</b><span>'+E(v)+'　›</span></button>'}
function modal(title,body,submit,del,after){$('#sheet').innerHTML='<div class="row"><h2>'+title+'</h2><button class="close" onclick="closeModal()" aria-label="关闭">×</button></div><form id="form">'+body+(submit?'<div class="form-actions">'+(del?'<button type="button" class="danger" id="delete">删除</button>':'')+'<button type="submit" class="primary">保存 ♡</button></div>':'')+'</form>';$('#modal').classList.add('open');if(submit)$('#form').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const btn=$('#form button[type=submit]');btn.disabled=true;try{await submit(Object.fromEntries(new FormData(e.target)));if(after)after();else closeModal();toast(syncError?'已保存 · 同步待重试':'已保存 ♡')}catch(e){toast(formatError(e))}finally{busy=false;btn.disabled=false}};if(del)$('#delete').onclick=async()=>{if(busy||!confirm('确定删除吗？'))return;busy=true;try{await del();if(after)after();else closeModal();toast(syncError?'已删除 · 同步待重试':'已删除')}catch(e){toast(formatError(e))}finally{busy=false}}}
function closeModal(){closeCalculator();$('#modal').classList.remove('open')}
$('#modal').onclick=e=>{if(e.target===$('#modal'))closeModal()};document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#calculator-overlay')?.classList.contains('open'))closeCalculator();else if($('#icon-picker')?.classList.contains('open'))closeIconPicker();else closeModal()}});
const input=(label,name,v='',type='text',extra='')=>'<label for="f_'+name+'">'+label+'</label><input id="f_'+name+'" name="'+name+'" type="'+type+'" value="'+E(v)+'" '+extra+'>';
const select=(label,name,opts)=>'<label for="f_'+name+'">'+label+'</label><select id="f_'+name+'" name="'+name+'">'+opts+'</select>';
function lastWallet(){let id='';try{id=localStorage.getItem('xjk-last-wallet-'+(cloud?userId:'demo'))||''}catch{}return dailyWallets().some(w=>w.id===id)?id:dailyWallets()[0]?.id}
function rememberWallet(id){try{localStorage.setItem('xjk-last-wallet-'+(cloud?userId:'demo'),id)}catch{}}
// Arithmetic parser, no eval; allows decimal numbers and normal operator precedence.
function calculate(text){const x=String(text??'').replace(/\s/g,'').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');if(!x||x.length>80||!/^[0-9.+*/-]+$/.test(x))throw Error('请输入正确的算式');let i=0;function num(){const m=x.slice(i).match(/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)/);if(!m)throw Error('算式尚未完成');i+=m[0].length;return Number(m[0])}function term(){let v=num();while(x[i]==='*'||x[i]==='/'){const op=x[i++],b=num();v=op==='*'?v*b:v/b}return v}let v=term();while(x[i]==='+'||x[i]==='-'){const op=x[i++],b=term();v=op==='+'?v+b:v-b}if(i!==x.length||!Number.isFinite(v)||Math.abs(v)>1e12)throw Error('算式无效或金额太大');return v}
let calcTarget=null,calcExpression='';
function calcInput(label,name,value){return '<label for="f_'+name+'">'+label+'</label><div class="calc-field"><input id="f_'+name+'" name="'+name+'" type="text" readonly inputmode="none" autocomplete="off" placeholder="点击输入金额" value="'+E(value??'')+'" onclick="openCalculator(\''+name+'\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openCalculator(\''+name+'\')}"><button type="button" aria-label="打开金额计算器" onclick="openCalculator(\''+name+'\')">⌗</button></div>'}
function openCalculator(name){const target=$('#f_'+name);if(!target)return;calcTarget=target;calcExpression=target.value||'';let el=$('#calculator-overlay');if(!el){el=document.createElement('div');el.id='calculator-overlay';el.className='calculator-overlay';document.body.append(el)}
el.innerHTML='<div class="calculator-sheet" role="dialog" aria-modal="true" aria-label="金额计算器"><div class="row"><h2>金额计算器</h2><button type="button" class="close" onclick="closeCalculator()">×</button></div><div class="calc-display" id="calc-display"></div><div class="calc-result" id="calc-result"></div><div class="calc-pad">'+['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','⌫','+','清空','='].map(k=>'<button type="button" class="'+('÷×−+=清空⌫'.includes(k)?'calc-op':'')+'" onclick="calcKey(\''+k+'\')">'+k+'</button>').join('')+'</div><div class="form-actions"><button type="button" class="ghost" onclick="closeCalculator()">取消</button><button type="button" class="primary" onclick="confirmCalculator()">确定 ♡</button></div><div id="calc-error" class="error" aria-live="polite"></div></div>';el.onclick=e=>{if(e.target===el)closeCalculator()};el.classList.add('open');paintCalculator()}
function paintCalculator(){if(!$('#calc-display'))return;$('#calc-display').textContent=calcExpression||'0';let result='';try{if(calcExpression)result='= '+round(calculate(calcExpression)).toFixed(2)}catch{}$('#calc-result').textContent=result;$('#calc-error').textContent=''}
function calcKey(key){if(key==='清空')calcExpression='';else if(key==='⌫')calcExpression=calcExpression.slice(0,-1);else if(key==='='){try{calcExpression=String(round(calculate(calcExpression)))}catch(e){$('#calc-error').textContent=formatError(e);return}}else if(calcExpression.length<80)calcExpression+=key;paintCalculator()}
function closeCalculator(){$('#calculator-overlay')?.classList.remove('open');calcTarget=null;calcExpression=''}
function confirmCalculator(){try{if(!calcTarget||!calcTarget.isConnected)throw Error('请重新打开金额');const value=round(calculate(calcExpression));calcTarget.value=String(value);calcTarget.dispatchEvent(new Event('input',{bubbles:true}));closeCalculator()}catch(e){$('#calc-error').textContent=formatError(e)}}
function adjustWallet(id){const adjustmentId=uid();const w=wallet(id);if(!w)return;const shown=balance(w);modal('调整钱包余额','<div class="card hero"><span class="tiny">'+E(w.name)+' · 当前余额</span><div class="amount">'+money(shown,w.currency)+'</div></div>'+input('实际余额（'+E(w.currency)+'）','actual',shown,'number','required step="0.01"')+'<div id="adjustDiff" class="notice"></div>'+input('调整原因（可选）','note','','text','maxlength="160"')+'<div class="hint">新增一条独立的余额调整流水，不修改已有账单，不计入收入、支出或预算。</div>',async f=>{const actual=Number(f.actual);if(!Number.isFinite(actual))throw Error('请输入有效余额');if(cloud)await pull(true);const current=wallet(id);if(!current)throw Error('钱包已不存在');if(balance(current)!==shown)throw Error('另一台设备刚修改了余额，请关闭此页面重新调整');const amount=round(actual-shown);if(!amount)throw Error('余额没有变化');await saveTransaction({type:'调整',wallet:id,amount,currency:w.currency,sgdRate:n(w.rate),note:f.note,datetime:localDT(),actorId:cloud?userId:'demo',createdAt:new Date().toISOString()},adjustmentId)});function diff(){const v=Number($('#f_actual').value);$('#adjustDiff').textContent=Number.isFinite(v)?'将记录调整金额：'+signedMoney(round(v-shown),w.currency):'请输入实际余额'}$('#f_actual').oninput=diff;diff()}
function editAdjustment(id){const expected=txSnapshot(id),t=txs().find(x=>x.id===id);if(!t)return;modal('余额调整记录','<div class="notice">此记录只影响钱包余额，不计入收支与预算。若需校正当前实际余额，请在钱包编辑中选择调整余额。</div>'+input('调整金额（可正可负）','amount',t.amount,'number','required step="0.01"')+input('日期与时间','datetime',t.datetime,'datetime-local','required')+input('备注','note',t.note,'text','maxlength="160"'),async f=>{const amount=Number(f.amount);if(!Number.isFinite(amount)||!amount)throw Error('请输入非零金额');await saveTransaction({...t,amount:round(amount),datetime:f.datetime,note:f.note},id,expected)},()=>remove(id))}
let completedExpanded=false;
function memoList(){
 const memos=dat('memo').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))),open=memos.filter(m=>!m.done),done=memos.filter(m=>m.done);
 const line=m=>'<div class="todo-line '+(m.done?'done':'')+'"><button type="button" role="checkbox" aria-checked="'+!!m.done+'" aria-label="'+E((m.done?'取消完成：':'完成：')+m.text)+'" class="todo-check" onclick="checkMemo(\''+m.id+'\')">'+(m.done?'✓':'')+'</button><button type="button" class="todo-text" onclick="editMemo(\''+m.id+'\')">'+E(m.text)+'</button><button type="button" class="todo-edit" aria-label="编辑待办" onclick="editMemo(\''+m.id+'\')">···</button></div>';
 return section('我们的待办清单',button('＋ 新增','editMemo()','primary'))+'<div class="card todo-card"><div class="row todo-summary"><b>待完成 '+open.length+' 项</b><span>'+done.length+' / '+memos.length+' 已完成</span></div><div class="todo-progress"><div style="width:'+(memos.length?done.length/memos.length*100:0)+'%"></div></div>'+(open.map(line).join('')||'<div class="empty">'+(memos.length?'今天的待办都完成啦 ♡':'一起记下要做的小事吧 ♡')+'</div>')+(done.length?'<details class="todo-completed" '+(completedExpanded?'open':'')+' ontoggle="completedExpanded=this.open"><summary>已完成（'+done.length+'）</summary>'+done.map(line).join('')+'</details>':'')+'</div>'
}
function editMemo(id){const m=dat('memo').find(x=>x.id===id)||{text:'',done:false};modal(id?'编辑待办':'新增待办 ♡',input('要做的事','text',m.text,'text','required maxlength="160" placeholder="记得洗衣 ♡"'),async f=>{if(!f.text.trim())throw Error('请输入待办内容');await save('memo',{...m,text:f.text.trim(),actorId:m.actorId||(cloud?userId:'demo'),createdAt:m.createdAt||new Date().toISOString()},id)},id?()=>remove(id):null)}
async function checkMemo(id){if(busy)return;const m=dat('memo').find(x=>x.id===id);if(!m)return;busy=true;try{await save('memo',{...m,done:!m.done,completedAt:!m.done?new Date().toISOString():null},id);toast(m.done?'已取消完成':'完成啦 ♡')}catch(e){toast(formatError(e))}finally{busy=false}}
function editTx(id,preset={}){const txId=id||uid(),expected=txSnapshot(id);if(id&&!expected){toast('记录已不存在，请重新同步');return}if(id&&txs().find(x=>x.id===id)?.type==='调整')return editAdjustment(id);if(!wallets().length){editWallet();return}const t=txs().find(a=>a.id===id)||{type:'支出',wallet:lastWallet(),datetime:localDT(),person:cloud?userEmail:'我',...preset};modal(id?'编辑流水':'记下这一笔 ♡',select('类型','type',options(['支出','收入','转账'],t.type))+select('钱包 / 转出钱包','wallet',wallets().map(w=>opt(w.id,w.emoji+' '+(w.savingsJar?'存钱罐 · ':'')+w.name+' · '+w.currency,t.wallet)).join(''))+calcInput('金额','amount',t.amount)+'<div id="txCategory"></div>'+input('备注','note',t.note||'','text','placeholder="今天的小故事…" maxlength="160"')+input('日期与时间','datetime',t.datetime,'datetime-local','required')+'<div class="hint">另一位成员也能查看并编辑这笔记录。</div>',async f=>{const w=wallet(f.wallet);if(!w)throw Error('请选择钱包');if(f.type==='收入'&&w.savingsJar&&!(expected?.type==='收入'&&expected.wallet===w.id))throw Error('请先将收入记入日常钱包，再攒一笔');const d={type:f.type,wallet:w.id,amount:round(calculate(f.amount)),currency:w.currency,sgdRate:expected&&expected.wallet===w.id&&expected.currency===w.currency?(expected.sgdRate??n(w.rate)):n(w.rate),note:f.note,datetime:f.datetime,actorId:t.actorId||(cloud?userId:'demo'),createdAt:t.createdAt||new Date().toISOString()};if(!Number.isFinite(d.amount)||d.amount<=0)throw Error('请输入有效的正数金额');if(!id&&w.savingsJar&&(f.type==='支出'||f.type==='转账')&&d.amount>balance(w))throw Error('存钱罐余额不足，请先核对存款');if(f.type==='转账'){const dest=wallet(f.to);if(!dest||dest.id===w.id)throw Error('请选择不同的转入钱包');d.to=dest.id;d.toAmount=dest.currency===w.currency?d.amount:round(calculate(f.toAmount));if(!Number.isFinite(d.toAmount)||d.toAmount<=0)throw Error('请输入转入金额');}else{if(!cats().some(c=>c.name===f.category&&c.type===f.type))throw Error('请选择分类');d.category=f.category;d.sub=f.sub||'';}await saveTransaction(d,txId,expected);if(!id&&!w.savingsJar&&!preset.jarMode)rememberWallet(w.id)},id?()=>remove(id):null);
function dyn(){const typ=$('#f_type').value,source=$('#f_wallet'),chosen=source.value;const allowed=wallets().filter(w=>preset.jarMode==='deposit'?!w.savingsJar:preset.jarMode==='withdraw'||preset.jarMode==='reward'?!!w.savingsJar:typ!=='收入'||!w.savingsJar||(expected?.type==='收入'&&expected.wallet===w.id));source.innerHTML=allowed.map(w=>opt(w.id,w.emoji+' '+(w.savingsJar?'存钱罐 · ':'')+w.name+' · '+w.currency,chosen)).join('');const w=wallet(source.value);if(typ==='转账'){const dest=wallets().filter(x=>x.id!==w?.id&&(preset.jarMode==='deposit'?!!x.savingsJar:preset.jarMode==='withdraw'?!x.savingsJar:true));$('#txCategory').innerHTML=select('转入钱包','to',dest.map(x=>opt(x.id,x.emoji+' '+(x.savingsJar?'存钱罐 · ':'')+x.name+' · '+x.currency,t.to)).join(''))+'<div id="toAmount"></div><div class="hint">钱包之间的转账不计入总收入、总支出或预算。</div>';function updateDest(){const to=wallet($('#f_to').value);$('#toAmount').innerHTML=to&&to.currency!==w?.currency?calcInput('转入金额 ('+E(to.currency)+')','toAmount',t.toAmount||''):''}$('#f_to').onchange=updateDest;updateDest()}else{const choices=cats().filter(c=>c.type===typ);$('#txCategory').innerHTML=select('一级分类','category',choices.map(c=>opt(c.name,c.name,canonicalCat(typ,t.category))).join(''))+'<div id="subcat"></div>';function sub(){const c=choices.find(c=>c.name===$('#f_category').value);$('#subcat').innerHTML=select('子分类（选填）','sub',opt('','不选',t.sub||'')+options([...new Set([...(c?.subs||[]),...(t.sub&&canonicalCat(typ,t.category)===c?.name?[canonicalSub(c,t.sub)]:[])])],canonicalSub(c,t.sub)));inlineCategoryIcon($('#f_category'),c?catIcon(c):null);function preview(){const v=$('#f_sub').value;inlineCategoryIcon($('#f_sub'),v?iconFor(c,v):null)}$('#f_sub').onchange=preview;preview()}$('#f_category').onchange=sub;sub()}}
if(preset.jarMode){$('#f_type').disabled=true;const hidden=document.createElement('input');hidden.type='hidden';hidden.name='type';hidden.value=t.type;$('#f_type').after(hidden)}$('#f_type').onchange=dyn;$('#f_wallet').onchange=dyn;dyn()}
function openWalletAudit(id,date=day()){
 const w=wallet(id);if(!w)return;const a=walletAudit(w,date),adj=a.adjust,net=a.inc-a.out+a.trans+adj;const later=txs().filter(t=>String(t.datetime||'').slice(0,10)>date&&(t.wallet===id||(t.type==='转账'&&t.to===id)));const laterNet=later.reduce((sum,t)=>sum+cents(walletDelta(t,id)),0)/100;
 const label=t=>t.type==='调整'?'余额调整':t.type==='转账'?(t.to===id?'转入 · '+name(t.wallet):'转出 · '+name(t.to)):(canonicalSub(resolveCat(t.type,t.category),t.sub)||t.category||t.type);
 modal('逐笔对账 · '+E(w.name),'<div class="row"><button type="button" class="ghost" onclick="editWallet(\''+id+'\')">‹ 返回钱包</button><span class="tag">'+E(w.currency)+'</span></div>'+input('对账日期','auditDate',date,'date','max="'+day()+'"')+'<div class="notice">以下为账本推算金额，并非银行账单。历史调整保留，不会修改任何数据。跨钱包转账按本钱包的实际转入或转出金额计算。</div><div class="card"><div class="row"><span>当日开始余额</span><b>'+money(a.opening,w.currency)+'</b></div><div class="row"><span>收入</span><b class="income">'+signedMoney(a.inc,w.currency)+'</b></div><div class="row"><span>支出</span><b class="expense">'+signedMoney(-a.out,w.currency)+'</b></div><div class="row"><span>转账净额</span><b>'+signedMoney(a.trans,w.currency)+'</b></div><div class="row"><span>余额调整</span><b>'+signedMoney(adj,w.currency)+'</b></div><div class="row"><span>当日余额变动</span><b>'+signedMoney(net,w.currency)+'</b></div><hr><div class="row"><b>当日结束余额（账本）</b><strong>'+money(a.closing,w.currency)+'</strong></div></div>'+(later.length?'<div class="notice">所选日期之后还有 '+later.length+' 笔相关流水，净变动 '+signedMoney(laterNet,w.currency)+'；当前钱包余额 '+money(balance(w),w.currency)+'。如正在核对今天，请检查是否存在未来日期流水。</div>':'')+'<div class="section"><h2>逐笔余额</h2></div>'+ (a.entries.length?a.entries.map(({t,delta,balance:b})=>'<div class="wallet-row"><div style="flex:1"><b>'+E(label(t))+'</b><span class="sub">'+E(String(t.datetime).slice(11,16))+' · '+E(t.type)+'</span></div><div style="text-align:right"><b class="'+(delta<0?'expense':'income')+'">'+signedMoney(delta,w.currency)+'</b><span class="sub">余额 '+money(b,w.currency)+'</span></div></div>').join(''):'<p class="empty">当日无流水</p>')+'<div class="notice">同一分钟的记录以保存时间及记录编号排序。这里会保留过去所有调整，便于和银行流水逐笔比较。如果同步异常，请先刷新。</div>'+input('银行实际余额（选填，仅用于此页面比较）','actualAudit','','number','step="0.01" placeholder="输入当天结束余额"')+'<div id="auditDiff" class="hint">输入实际余额查看差额，不会保存。</div>');
 $('#f_auditDate').onchange=e=>{if(e.target.value)openWalletAudit(id,e.target.value)};
 $('#f_actualAudit').oninput=e=>{const raw=e.target.value;$('#auditDiff').textContent=raw&&Number.isFinite(Number(raw))?'银行余额 − 账本余额 = '+signedMoney(round(Number(raw)-a.closing),w.currency):'输入实际余额查看差额，不会保存。'};
}
function editWallet(id){const w=wallet(id)||{name:'',emoji:'🌷',currency:base(),opening:0,rate:currRate(base())||1};modal(id?'编辑钱包':'新增共享钱包',input('钱包名称','name',w.name,'text','required maxlength="24"')+input('钱包图标','emoji',w.emoji,'text','maxlength="12"')+select('货币','currency',options(currencies,w.currency))+(id?'<div class="balance-action"><span>当前钱包余额<br><b>'+money(balance(w),w.currency)+'</b></span><button type="button" class="ghost" onclick="adjustWallet(\''+id+'\')">调整余额</button></div><button type="button" class="ghost" style="width:100%;margin:8px 0" onclick="openWalletAudit(\''+id+'\')">逐笔对账明细 ›</button>':input('期初余额（非新增收入）','opening',w.opening,'number','required step="0.01"'))+input('换算成 SGD 的汇率：1 本币 = 多少 SGD','rate',w.rate,'number','required min="0.000001" step="any"')+'<p class="hint">不同币种以手动汇率折算。余额校正请使用「调整余额」，不会计入收入或支出。</p>',async f=>{const linked=!!id&&txs().some(t=>t.wallet===id||t.to===id);if(linked&&w.currency!==f.currency)throw Error('已有流水的钱包不能直接更换货币');if(!f.name.trim()||+f.rate<=0)throw Error('名称与汇率不能为空');await save('wallet',{...(id&&w.savingsJar?{savingsJar:true}:{}),name:f.name.trim(),emoji:f.emoji||'👛',currency:f.currency,opening:id?n(w.opening):round(+f.opening),rate:f.currency==='SGD'?1:+f.rate},id)},id?async()=>{if(txs().some(t=>t.wallet===id||t.to===id))throw Error('钱包存在流水，不能删除');await remove(id)}:null);$('#f_currency').onchange=()=>{$('#f_rate').value=currRate($('#f_currency').value)||''}}
function budgetLabel(b){const c=resolveCat('支出',b.category);return (c?.name||b.category)+(b.sub?' / '+canonicalSub(c,b.sub):'')}
function budgetSpent(b,s=stats(b.month)){const cat=canonicalCat('支出',b.category);if(cat==='全部支出')return s.out;if(!b.sub)return n(s.grouped[cat]);const c=resolveCat('支出',b.category),sub=canonicalSub(c,b.sub);return s.ts.filter(t=>t.type==='支出'&&canonicalCat('支出',t.category)===cat&&canonicalSub(c,t.sub)===sub).reduce((a,t)=>a+convert(t),0)}
function editBudget(id){const b=dat('budget').find(x=>x.id===id)||{month:selectedMonth,category:'全部支出',limit:''};modal('设置每月预算',select('月份','month',options(months(),b.month))+select('一级分类','category',options(['全部支出',...cats().filter(c=>c.type==='支出').map(c=>c.name)],canonicalCat('支出',b.category)))+'<div id="budgetSub"></div>'+input('预算金额 ('+E(base())+')','limit',b.limit?round(n(b.limit)*n(b.sgdRate||1)/rateBase()):'','number','required min="0.01" step="0.01"')+'<p class="hint">一级预算包含所有子分类支出；子预算只计算该子分类，互相独立，不重复扣减总预算。</p>',async f=>{const sub=f.sub||'',other=dat('budget').find(x=>x.month===f.month&&canonicalCat('支出',x.category)===f.category&&canonicalSub(resolveCat('支出',x.category),x.sub||'')===sub&&x.id!==id);if(id&&other)throw Error('该分类本月已有同级预算');await save('budget',{month:f.month,category:f.category,sub,limit:round(+f.limit),currency:base(),sgdRate:rateBase()},id||other?.id)},id?()=>remove(id):null);function subOptions(){const c=resolveCat('支出',$('#f_category').value);$('#budgetSub').innerHTML=c?select('子分类（可选）','sub',opt('','整个一级分类','')+options([...new Set([...(c.subs||[]),...(b.sub&&canonicalCat('支出',b.category)===c.name?[canonicalSub(c,b.sub)]:[])])],canonicalSub(c,b.sub))):''}$('#f_category').onchange=subOptions;subOptions()}
function editGoal(id){const g=dat('goal').find(x=>x.id===id)||{name:'',emoji:'🎀',target:'',saved:0,start:day(),due:day(new Date(new Date().setMonth(new Date().getMonth()+12))),currency:base()};modal(id?'编辑小计划':'新的小愿望',input('计划名称','name',g.name,'text','required maxlength="36"')+select('计划类型 / 图标','emoji',['🎀','✈️','🏡','🐷','💍','🎁'].map((v,i)=>opt(v,['🎀 存钱','✈️ 旅行','🏡 买房','🐷 应急储蓄','💍 婚礼','🎁 其他'][i],g.emoji)).join(''))+select('货币','currency',options(currencies,g.currency))+input('目标金额','target',g.target,'number','required min="0.01" step="0.01"')+input('已攒金额','saved',g.saved,'number','required min="0" step="0.01"')+input('计划开始日','start',g.start,'date','required')+input('目标完成日','due',g.due,'date','required')+'<div class="notice" id="planCalc" style="margin-top:12px"></div>',async f=>{if(!f.name.trim()||f.due<f.start)throw Error('请输入名称，目标日期不能早于开始日');const r=currRate(f.currency);if(!r)throw Error('请先在小家设置此币种汇率');await save('goal',{name:f.name.trim(),emoji:f.emoji,target:round(+f.target),saved:round(+f.saved),currency:f.currency,sgdRate:r,start:f.start,due:f.due},id)},id?()=>remove(id):null);function calc(){const m=remainingMonths($('#f_due').value), gap=Math.max(0,n($('#f_target').value)-n($('#f_saved').value));$('#planCalc').textContent=m?'每月需要存 '+money(Math.ceil(gap/m*100)/100,$('#f_currency').value)+'，剩余约 '+m+' 个月':'剩余需要存 '+money(gap,$('#f_currency').value)}$('#form').addEventListener('input',calc);calc()}
function progressGoal(id){const g=dat('goal').find(x=>x.id===id);if(!g)return;modal('更新「'+E(g.name)+'」进度',input('本次存入金额 ('+E(g.currency)+')','add','','number','required min="0.01" step="0.01"')+'<div class="hint">本次仅更新计划进度；实际资金移动请记一笔转账。</div>',f=>save('goal',{...g,saved:round(n(g.saved)+n(f.add))},id))}
function editSettings(){const s=settings();modal('多货币设置',select('默认货币','base',options(currencies,s.base))+'<div class="notice" style="margin-top:12px">手动汇率用于跨币种统计：1 单位外币 = 多少 SGD。留空表示尚未设置。</div>'+currencies.filter(c=>c!=='SGD').map(c=>input(c+' → SGD','rate_'+c,s.rates?.[c]||currRate(c)||'','number','min="0.000001" step="any"')).join(''),async f=>{const rates={SGD:1};currencies.filter(c=>c!=='SGD').forEach(c=>{if(+f['rate_'+c]>0)rates[c]=+f['rate_'+c]});if(!rates[f.base])throw Error('请先设置默认货币对应的汇率');await save('settings',{...s,base:f.base,rates},s.id)})}
let catTab='支出',pickerTarget=null,catScroll=0;
function manageCats(type=catTab){catTab=type==='收入'?'收入':'支出';modal('分类管理','<div class="cat-tabs"><button type="button" class="'+(catTab==='支出'?'active':'')+'" onclick="manageCats(\'支出\')">支出分类</button><button type="button" class="'+(catTab==='收入'?'active':'')+'" onclick="manageCats(\'收入\')">收入分类</button></div><div class="row cat-list-head"><span class="muted mini">一级分类及子分类</span><div class="cat-head-actions"><button type="button" class="ghost" onclick="sortCats(catTab)">调整顺序</button><button type="button" class="primary" onclick="editCat(null,catTab)">＋ 新增</button></div></div>'+cats().filter(c=>c.type===catTab).map(c=>'<button type="button" class="cat-list-row" onclick="editCat(\''+c.id+'\')"><div class="cat-main"><span class="cat-icon-box">'+iconSVG(catIcon(c))+'</span><b>'+E(c.name)+'</b><span class="muted mini">编辑 ›</span></div><div class="cat-sub-list">'+(c.subs||[]).map(sub=>'<span>'+iconSVG(iconFor(c,sub))+E(sub)+'</span>').join('')+'</div></button>').join('')+(!cats().some(c=>c.type===catTab)?'<div class="empty">还没有分类，添加第一个吧 ♡</div>':''))}
// Only the displayed order changes; existing category IDs, names and icons remain untouched.
function sortButtons(rowClass){return '<div class="sort-controls"><button type="button" class="sort-arrow" data-move="-1" aria-label="上移" onclick="moveSortRow(this,\''+rowClass+'\',-1)">↑</button><button type="button" class="sort-arrow" data-move="1" aria-label="下移" onclick="moveSortRow(this,\''+rowClass+'\',1)">↓</button></div>'}
function refreshSortControls(list){const children=Array.from(list.children);children.forEach((el,i)=>{const up=el.querySelector('[data-move="-1"]'),down=el.querySelector('[data-move="1"]');if(up)up.disabled=i===0;if(down)down.disabled=i===children.length-1})}
function moveSortRow(btn,rowClass,dir){const row=btn.closest('.'+rowClass);if(!row)return;const list=row.parentElement,sibling=dir<0?row.previousElementSibling:row.nextElementSibling;if(!sibling)return;if(dir<0)list.insertBefore(row,sibling);else list.insertBefore(sibling,row);refreshSortControls(list);row.scrollIntoView({block:'nearest'})}
function sortCats(type=catTab){catTab=type==='收入'?'收入':'支出';const original=cats().filter(c=>c.type===catTab).map(c=>c.id);const chosenType=catTab;const scroll=$('#sheet').scrollTop||0;modal('调整'+chosenType+'分类顺序','<div class="row"><button type="button" class="ghost" onclick="manageCats(catTab)">‹ 返回分类</button><span class="tag">'+E(chosenType)+'</span></div><div class="notice">点击 ↑ 或 ↓ 调整位置，保存后记账分类选单也会使用此顺序。收入和支出独立排序，两人共享。</div><div id="cat-sort-list">'+cats().filter(c=>c.type===chosenType).map(c=>'<div class="cat-sort-row" data-id="'+E(c.id)+'"><span class="cat-icon-box">'+iconSVG(catIcon(c))+'</span><b>'+E(c.name)+'</b>'+sortButtons('cat-sort-row')+'</div>').join('')+'</div>'+(!original.length?'<div class="empty">还没有分类</div>':''),async()=>{const ids=Array.from($('#cat-sort-list').children,el=>el.dataset.id);await saveCategoryOrder(chosenType,ids,original)},null,()=>{manageCats(chosenType);$('#sheet').scrollTop=scroll});refreshSortControls($('#cat-sort-list'))}
function categoryOrderUpdates(type,ids,original){
 const current=cats().filter(c=>c.type===type);
 if(JSON.stringify(current.map(c=>c.id))!==JSON.stringify(original))throw Error('另一半刚刚更新了分类，请返回分类管理后重新排序');
 if(ids.length!==current.length||new Set(ids).size!==ids.length||ids.some(id=>!current.some(c=>c.id===id)))throw Error('分类列表已变化，请重新排序');
 return ids.map((id,i)=>{const r=rows.find(x=>x.kind==='category'&&x.id===id);return {id,kind:'category',data:{...r.data,sortOrder:i}}}).filter(r=>rows.find(x=>x.id===r.id)?.data.sortOrder!==r.data.sortOrder)
}
async function saveCategoryOrder(type,ids,original){
 if(cloud){await serial(async()=>{await pullDirect(true);const updates=categoryOrderUpdates(type,ids,original);if(!updates.length)return;const result=await api('/rest/v1/xjk_items?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:updates.map(r=>({...r,household_id:homeId}))});if(!Array.isArray(result)||result.length!==updates.length)throw Error('云端未确认分类排序，请同步后再检查');const updated=new Map(result.map(r=>[r.id,{id:r.id,kind:'category',data:r.data}]));rows=rows.map(r=>updated.get(r.id)||r);revision=null;try{await pullDirect(true)}catch{render();toast('顺序已保存至云端，刷新待重试')}})}
 else{const updates=new Map(categoryOrderUpdates(type,ids,original).map(r=>[r.id,r]));rows=rows.map(r=>updates.get(r.id)||r);saveDemo();render()}
}
function iconControl(key,field){return '<div class="icon-control"><input type="hidden" name="'+field+'" value="'+E(key)+'"><button type="button" class="pick-icon" aria-label="更换图标" onclick="showIconPicker(this)">'+iconSVG(key)+'<span>更换</span></button></div>'}
function subEditorRow(name='',key='flower',original=''){return '<div class="sub-edit-row" data-original="'+E(original)+'">'+iconControl(key,'subIcon')+'<input name="subName" value="'+E(name)+'" placeholder="子分类名称" maxlength="24" aria-label="子分类名称">'+sortButtons('sub-edit-row')+'<button type="button" class="remove-sub" aria-label="删除此子分类" onclick="removeSubRow(this)">×</button></div>'}
function removeSubRow(btn){const row=btn.closest('.sub-edit-row'),list=row.parentElement;row.remove();refreshSortControls(list)}
function addSubRow(){const el=$('#sub-edit-list');el.insertAdjacentHTML('beforeend',subEditorRow());refreshSortControls(el);el.lastElementChild.querySelector('input[name=subName]').focus()}
function showIconPicker(btn){pickerTarget=btn;const selected=btn.parentElement.querySelector('input').value;let overlay=$('#icon-picker');if(!overlay){overlay=document.createElement('div');overlay.id='icon-picker';overlay.className='icon-picker-overlay';document.body.append(overlay)}overlay.innerHTML='<div class="icon-picker-sheet"><div class="row"><h2>挑一个小图标 ♡</h2><button type="button" class="close" onclick="closeIconPicker()" aria-label="关闭图标选择">×</button></div><p>一级分类和每个子分类都可以独立选择。</p><div class="icon-grid">'+Object.entries(art).map(([k,[label]])=>'<button type="button" class="icon-choice '+(k===selected?'chosen':'')+'" onclick="chooseIcon(\''+k+'\')">'+iconSVG(k)+'<span>'+E(label)+'</span></button>').join('')+'</div></div>';overlay.classList.add('open');overlay.onclick=e=>{if(e.target===overlay)closeIconPicker()}}
function chooseIcon(key){if(!pickerTarget||!Object.hasOwn(art,key))return;pickerTarget.parentElement.querySelector('input').value=key;pickerTarget.innerHTML=iconSVG(key)+'<span>更换</span>';closeIconPicker()}
function closeIconPicker(){$('#icon-picker')?.classList.remove('open');pickerTarget=null}
function editCat(id,type=catTab){catScroll=$('#sheet').scrollTop||0;const c=cats().find(x=>x.id===id)||{type,name:'',subs:[],icon:'flower'};catTab=c.type;modal(id?'编辑'+c.type+'分类':'新增'+c.type+'分类','<div class="row"><button type="button" class="ghost" onclick="manageCats(catTab)">‹ 返回分类</button><span class="tag">'+E(c.type)+'</span></div><label>一级分类</label><div class="cat-edit-main">'+iconControl(catIcon(c),'mainIcon')+'<input name="name" value="'+E(c.name)+'" required maxlength="24" placeholder="一级分类名称" aria-label="一级分类名称"></div><div class="section"><h2>子分类</h2><button type="button" class="ghost" onclick="addSubRow()">＋ 添加</button></div><div id="sub-edit-list">'+(c.subs||[]).map(sub=>subEditorRow(sub,iconFor(c,sub),sub)).join('')+'</div><div class="hint">点击 ↑ 或 ↓ 可调整子分类顺序，保存后同步。可更换任意图标及名称。已有账单的分类改名后，历史统计仍归入新名称；移除已用子分类时，旧记录保留原标签。</div>',async f=>{const name=f.name.trim();if(!name)throw Error('请输入分类名称');if(name==='全部支出'||cats().some(x=>x.type===c.type&&x.id!==id&&(x.name===name||(x.aliases||[]).includes(name))))throw Error('该分类名称已被使用，请换一个');const entries=[...document.querySelectorAll('.sub-edit-row')].map(el=>({name:el.querySelector('input[name=subName]').value.trim(),key:el.querySelector('input[name=subIcon]').value,original:el.dataset.original})).filter(x=>x.name);if(new Set(entries.map(x=>x.name)).size!==entries.length)throw Error('子分类名称不能重复');const subAliases=Object.assign(Object.create(null),c.subAliases||{}),subIcons=Object.assign(Object.create(null),c.subIcons||{});for(const e of entries){if(e.original&&e.original!==e.name){Object.keys(subAliases).forEach(k=>{if(subAliases[k]===e.original)subAliases[k]=e.name});subAliases[e.original]=e.name}delete subAliases[e.name];subIcons[e.name]=e.key}const aliases=[...new Set([...(c.aliases||[]),...(id&&c.name!==name?[c.name]:[])])].filter(x=>x!==name);await save('category',{...c,...(id&&cats().find(x=>x.id===id)?.sortOrder!==undefined?{sortOrder:cats().find(x=>x.id===id).sortOrder}:{}),name,type:c.type,icon:f.mainIcon,subs:entries.map(x=>x.name),subIcons,subAliases,aliases},id)},id?async()=>{if(txs().some(t=>t.type===c.type&&canonicalCat(t.type,t.category)===c.name)||dat('budget').some(b=>c.type==='支出'&&canonicalCat('支出',b.category)===c.name))throw Error('已有相关流水或预算，不能删除一级分类；可以改名或更换图标');await remove(id)}:null,()=>{manageCats(catTab);$('#sheet').scrollTop=catScroll});refreshSortControls($('#sub-edit-list'))}
function download(filename,content,mime){const blob=new Blob([content],{type:mime}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function exportCSV(){const esc=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';const fields=['日期时间','类型','钱包','转入钱包','一级分类','子分类','金额','币种','转入金额','备注'];const lines=txs().sort((a,b)=>a.datetime.localeCompare(b.datetime)).map(t=>[t.datetime,t.type,name(t.wallet),t.to?name(t.to):'',canonicalCat(t.type,t.category),canonicalSub(resolveCat(t.type,t.category),t.sub),t.amount,t.currency,t.toAmount,t.note].map(esc).join(','));download('小金库-流水-'+day()+'.csv','\ufeff'+[fields.join(','),...lines].join('\r\n'),'text/csv;charset=utf-8')}
function exportJSON(){download('小金库-备份-'+day()+'.json',JSON.stringify({version:1,mode:cloud?'cloud':'demo',exportedAt:new Date().toISOString(),items:rows},null,2),'application/json')}
// v1.4.1: explicit, non-destructive JSON backup merge.
const importKinds={wallet:'钱包',settings:'情侣资料与货币',category:'分类及图标',tx:'流水',budget:'预算',goal:'攒钱计划',memo:'备忘录'};
let importContext=null;
const isUuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const validNum=v=>typeof v==='number'&&Number.isFinite(v);
const textVal=v=>typeof v==='string';
const dateVal=v=>textVal(v)&&/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(v)&&Number.isFinite(Date.parse(v));
function validateBackup(obj){
 if(!obj||obj.version!==1||!Array.isArray(obj.items)||obj.items.length>10000)throw Error('请选择小金库导出的 JSON 备份（最多 10000 条）');
 const ids=new Set();
 for(const r of obj.items){
  if(!r||!isUuid(r.id)||ids.has(r.id)||!Object.hasOwn(importKinds,r.kind)||!r.data||typeof r.data!=='object'||Array.isArray(r.data))throw Error('备份含无效或重复的记录编号');
  ids.add(r.id);const d=r.data, str=(...keys)=>keys.every(k=>textVal(d[k])&&d[k].length<=2000),num=(...keys)=>keys.every(k=>validNum(d[k])),currency=c=>Object.hasOwn(signs,c);
  let ok=true;
  switch(r.kind){
   case 'wallet':ok=str('name')&&!!d.name.trim()&&currency(d.currency)&&num('opening','rate')&&d.rate>0;break;
   case 'settings':ok=(!d.base||currency(d.base))&&(!d.anniversary||dateVal(d.anniversary))&&(!d.rates||typeof d.rates==='object'&&!Array.isArray(d.rates));break;
   case 'category':ok=str('name')&&!!d.name.trim()&&['收入','支出'].includes(d.type)&&Array.isArray(d.subs)&&d.subs.every(textVal)&&(!d.aliases||Array.isArray(d.aliases)&&d.aliases.every(textVal));break;
   case 'tx':ok=['收入','支出','转账','调整'].includes(d.type)&&isUuid(d.wallet)&&currency(d.currency)&&dateVal(d.datetime)&&num('amount')&&(d.type==='调整'||d.amount>0)&&(!d.sgdRate||validNum(d.sgdRate)&&d.sgdRate>0)&&(d.type!=='转账'||isUuid(d.to)&&d.to!==d.wallet&&num('toAmount')&&d.toAmount>0);break;
   case 'budget':ok=str('month','category')&&/^\d{4}-\d{2}$/.test(d.month)&&num('limit')&&d.limit>0;break;
   case 'goal':ok=str('name')&&currency(d.currency)&&num('target','saved')&&d.target>0&&d.saved>=0&&dateVal(d.start)&&dateVal(d.due);break;
   case 'memo':ok=str('text')&&!!d.text.trim()&&typeof d.done==='boolean';break;
  }
  if(!ok)throw Error('备份中有无法识别的「'+importKinds[r.kind]+'」记录，请保留原文件，不要手动修改');
 }
 if(obj.items.filter(r=>r.kind==='settings').length>1)throw Error('备份含多个资料设置，需单独检查');
 return obj.items.map(r=>({id:r.id,kind:r.kind,data:r.data}));
}
function backupFingerprint(items){return JSON.stringify([...items].sort((a,b)=>a.id.localeCompare(b.id)))}
function backupLabel(r,source){
 const d=r.data, wn=id=>source.find(x=>x.id===id&&x.kind==='wallet')?.data.name||'未知钱包';
 switch(r.kind){
 case 'wallet':return d.name+' · '+d.currency+' · 期初 '+money(d.opening,d.currency);
 case 'settings':return (d.nickname||'共享账本')+' · '+(d.girl||'女孩')+' ♡ '+(d.boy||'男孩')+' · '+(d.anniversary||'未设纪念日')+(d.anniversaryExample?'（示例日期不导入）':'');
 case 'category':return d.type+' / '+d.name+' · '+d.subs.join('、');
 case 'tx':return d.datetime.replace('T',' ')+' · '+wn(d.wallet)+(d.type==='转账'?' → '+wn(d.to):'')+' · '+d.type+' '+money(d.amount,d.currency)+' · '+(d.sub||d.category||'')+(d.note?' · '+d.note:'');
 case 'budget':return d.month+' · '+d.category+(d.sub?' / '+d.sub:'')+' · '+money(d.limit,d.currency||'SGD');
 case 'goal':return d.name+' · '+money(d.saved,d.currency)+' / '+money(d.target,d.currency);
 case 'memo':return (d.done?'已完成 · ':'待办 · ')+d.text;
 }
}
function startImport(){
 if(!cloud||!session||!homeId){toast('请先登录云端共享账本再导入');return}
 modal('导入备份','<p>仅在当前云端账本合并你选中的数据，不会清空原账本。请先保留两台手机旧备份，并在导入之前另存一次当前云端备份。</p><button type="button" class="ghost" onclick="exportJSON()">备份当前云端账本</button><label for="backup-file">选择原来的 JSON 备份</label><input type="file" id="backup-file" accept=".json,application/json"><p class="hint">体验版示例与真实账单可能混在同一个文件里。请逐条勾选真实数据，任何项目都不会自动选中。</p><div id="import-message" class="error"></div>');
 $('#backup-file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{if(f.size>10*1024*1024)throw Error('备份文件过大，请保留原文件');const obj=JSON.parse(await f.text());const src=validateBackup(obj);await pull(true);importContext={source:src,snapshot:structuredClone(rows),home:homeId,user:userId};showImportPreview()}catch(e){const m=$('#import-message');if(m)m.textContent=formatError(e);else toast(formatError(e))}
 };
}
function suggestWallet(r,existing){return existing.find(x=>x.kind==='wallet'&&x.id===r.id&&x.data.currency===r.data.currency)?.id||existing.find(x=>x.kind==='wallet'&&x.data.name===r.data.name&&x.data.currency===r.data.currency)?.id||''}
function showImportPreview(){
 const {source,snapshot}=importContext;
 const groups=Object.entries(importKinds).map(([kind,label])=>{
  const items=source.filter(x=>x.kind===kind);if(!items.length)return '';
  return '<details class="import-group" '+(kind==='wallet'||kind==='tx'?'open':'')+'><summary>'+label+'（'+items.length+'）</summary>'+items.map(r=>{
   const old=snapshot.find(x=>x.id===r.id),locked=!!old&&['tx','goal','memo','budget'].includes(kind);
   const mapping=kind==='wallet'?'<label class="import-map">对应到云端钱包<select data-map="'+r.id+'">'+opt('','请选择对应钱包',suggestWallet(r,snapshot))+snapshot.filter(x=>x.kind==='wallet'&&x.data.currency===r.data.currency).map(x=>opt(x.id,x.data.name,suggestWallet(r,snapshot))).join('')+(!old?opt('new','新增钱包（须勾选本钱包）',''):'')+'</select></label><label class="import-check" style="margin-left:29px"><input type="checkbox" data-opening="'+r.id+'"><span>同时恢复期初余额（'+money(r.data.opening,r.data.currency)+'）</span></label>':'';
   return '<div class="import-item"><label class="import-check"><input type="checkbox" data-import="'+r.id+'" '+(locked?'disabled':'')+'><span>'+E(backupLabel(r,source))+(locked?'<small>已存在相同记录编号，将跳过</small>':kind==='wallet'?'<small>勾选才恢复钱包名称、图标和汇率；期初余额另选</small>':kind==='settings'||kind==='category'?'<small>勾选将合并或更新对应云端设置</small>':'')+'</span></label>'+mapping+'</div>';
  }).join('')+'</details>';
 }).join('');
 modal('预览备份 · 逐项勾选','<div class="notice">先匹配旧钱包与云端钱包。同名只是建议，请确认。不要随意勾选钱包期初余额（体验版包含示例余额）。已存在相同编号的流水不覆盖；姓名、纪念日和分类设置只在勾选后更新。</div>'+groups+'<p class="hint">建议两人暂时停止记账；一次导入一个人的文件，再导入另一人的。每批确认前会重新检查云端状态。</p><button class="primary" type="button" id="import-review">检查选中项目</button><div id="import-message" class="error"></div>');
 $('#import-review').onclick=reviewImport;
}
function makeImportPlan(source,existing,selected,mapping,opening=new Set()){
 const current=new Map(existing.map(r=>[r.id,r])), pending=new Map(), mapped=new Map(), skipped=[];
 const lookup=id=>pending.get(id)||current.get(id);
 const put=(kind,id,data)=>{if(lookup(id)&&lookup(id).kind!==kind)throw Error('存在跨类型编号冲突，请联系管理员');pending.set(id,{id,kind,data})};
 const walletUsed=new Set();
 for(const r of source.filter(r=>r.kind==='wallet')){
  const target=mapping[r.id];if(!target)continue;
  if(target==='new'){
   if(!selected.has(r.id))continue;
   if(current.has(r.id))throw Error('钱包已存在，请对应到原钱包');
   mapped.set(r.id,r.id);put('wallet',r.id,{...r.data,opening:opening.has(r.id)?r.data.opening:0});continue;
  }
  const w=lookup(target);if(!w||w.kind!=='wallet'||w.data.currency!==r.data.currency)throw Error('钱包币种不一致');
  if(walletUsed.has(target))throw Error('同一份备份的两个旧钱包不能对应到同一个云端钱包');
  walletUsed.add(target);mapped.set(r.id,target);
  if(selected.has(r.id))put('wallet',target,{...w.data,...r.data,opening:opening.has(r.id)?r.data.opening:w.data.opening});
 }
 const keyCat=d=>d.type+'\u0000'+d.name;
 for(const r of source.filter(r=>r.kind==='category'&&selected.has(r.id))){
  const d=r.data,old=lookup(r.id)||[...current.values(),...pending.values()].find(x=>x.kind==='category'&&keyCat(x.data)===keyCat(d));
  if(old&&old.kind!=='category')throw Error('分类编号冲突');
  put('category',old?.id||r.id,{...old?.data,...d});
 }
 const refs=id=>{const target=mapped.get(id)||(current.get(id)?.kind==='wallet'?id:null);if(!target)throw Error('请先为所有选中流水涉及的钱包指定对应关系');return target};
 const txSignature=d=>JSON.stringify([d.type,d.wallet,d.to||'',d.datetime,d.currency,n(d.amount),n(d.toAmount),d.category||'',d.sub||'',d.note||'']);
 const signatures=new Set(existing.filter(r=>r.kind==='tx').map(r=>txSignature(r.data)));
 for(const r of source.filter(r=>selected.has(r.id)&&r.kind!=='wallet'&&r.kind!=='category')){
  const d={...r.data},old=lookup(r.id);
  if(r.kind==='settings'){
   const s=existing.find(r=>r.kind==='settings');if(d.anniversaryExample){delete d.anniversary;delete d.anniversaryExample}put('settings',s?.id||r.id,{...s?.data,...d});continue;
  }
  if(old){skipped.push('已存在编号：'+backupLabel(r,source));continue}
  if(r.kind==='tx'){
   d.wallet=refs(d.wallet);if(d.type==='转账')d.to=refs(d.to);
   if(d.type==='转账'&&d.to===d.wallet)throw Error('转账的两个钱包不能对应到同一个钱包');
   if(lookup(d.wallet)?.data.currency!==d.currency)throw Error('流水与对应钱包币种不同');
   const sig=txSignature(d);if(signatures.has(sig)){skipped.push('疑似重复流水：'+backupLabel(r,source));continue}signatures.add(sig);
  }
  if(r.kind==='budget'){
   const b=[...current.values(),...pending.values()].find(x=>x.kind==='budget'&&x.data.month===d.month&&x.data.category===d.category&&(x.data.sub||'')===(d.sub||''));
   if(b){skipped.push('本月已有同项预算：'+backupLabel(r,source));continue}
  }
  put(r.kind,r.id,d);
 }
 for(const id of selected){const r=source.find(x=>x.id===id);if(r?.kind==='wallet'&&!mapped.has(id))throw Error('请为选中的钱包选择对应钱包或新增钱包')}
 return {items:[...pending.values()].filter(r=>JSON.stringify(current.get(r.id)?.data)!==JSON.stringify(r.data)),skipped};
}
function reviewImport(){
 try{
  const context=importContext;
  const selected=new Set([...document.querySelectorAll('[data-import]:checked')].map(el=>el.dataset.import));
  const mapping=Object.fromEntries([...document.querySelectorAll('[data-map]')].map(el=>[el.dataset.map,el.value]));
  if(!selected.size)throw Error('请至少勾选一项');
  const opening=new Set([...document.querySelectorAll('[data-opening]:checked')].map(el=>el.dataset.opening));
  const plan=makeImportPlan(context.source,context.snapshot,selected,mapping,opening);
  if(!plan.items.length)throw Error('没有需要导入的新内容。'+(plan.skipped.length?' 已跳过 '+plan.skipped.length+' 条重复项目。':''));
  const currentIds=new Set(context.snapshot.map(r=>r.id));
  const summary=Object.entries(importKinds).map(([k,label])=>{const items=plan.items.filter(r=>r.kind===k);return items.length?'<li>'+label+'：新增 '+items.filter(r=>!currentIds.has(r.id)).length+'，更新 '+items.filter(r=>currentIds.has(r.id)).length+'</li>':''}).join('');
  modal('确认导入云端','<div class="notice">本次只写入所列记录，不删除任何云端数据。钱包期初余额、资料和分类如果被选中，可能修改现有余额或显示内容。</div><ul>'+summary+'</ul>'+(plan.skipped.length?'<details><summary>跳过 '+plan.skipped.length+' 项</summary><ul>'+plan.skipped.map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></details>':'')+'<p class="hint">确认已保留旧备份，并核对上面的内容。</p><button type="button" class="ghost" id="import-back">重新选择（清空勾选）</button> <button type="button" class="primary" id="import-commit">确认合并到共享账本</button><div id="import-message" class="error"></div>');
  $('#import-back').onclick=showImportPreview;
  $('#import-commit').onclick=()=>commitImport(context,plan);
 }catch(e){$('#import-message').textContent=formatError(e)}
}
async function commitImport(context,plan){
 if(busy)return;busy=true;const btn=$('#import-commit');btn.disabled=true;
 try{
  await serial(async()=>{
   if(homeId!==context.home||userId!==context.user)throw Error('登录账号已改变，请重新导入');
   await pullDirect(true);
   if(backupFingerprint(rows)!==backupFingerprint(context.snapshot))throw Error('云端账本刚刚有变化。请关闭窗口，重新选择备份，避免覆盖其他人的新数据。');
   const result=await api('/rest/v1/xjk_items?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:plan.items.map(r=>({...r,household_id:homeId}))});
   if(!Array.isArray(result)||result.length!==plan.items.length)throw Error('服务器没有确认完整结果，请同步检查后再导入');
   revision=null;void sendPartnerPush('backup','update');
   try{await pullDirect(true)}catch{toast('云端已确认导入，请手动同步');}
  });
  importContext=null;modal('导入完成 ♡','<p>已写入云端 '+plan.items.length+' 项，跳过 '+plan.skipped.length+' 项。请核对钱包余额、流水和资料，并让另一半刷新。保留原备份。</p>');
 }catch(e){const msg=$('#import-message');if(msg)msg.textContent=formatError(e)}
 finally{busy=false;btn.disabled=false}
}

// Push is optional, only a confirmed cloud save sends a generic event to the other member.
const pushPath='/functions/v1/xjk-notify';
const pushCapable=()=>('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&window.isSecureContext);
const pushKey=()=> 'xjk-push-'+userId;
function pushEnabled(){try{return pushCapable()&&Notification.permission==='granted'&&localStorage.getItem(pushKey())==='on'}catch{return false}}
let pushUnavailable=false;
async function pushCall(action,data={}){return api(pushPath,{method:'POST',body:{action,...data},keepalive:action==='notify'})}
async function sendPartnerPush(kind,operation,data,old){
 if(!cloud||!session||!homeId||pushUnavailable)return;
 let event=kind+'_'+operation;
 if(kind==='memo'&&operation==='update'&&!!data?.done!==!!old?.done)event=data.done?'memo_done':'memo_undone';
 const item=data||old||{},candidate=kind==='tx'?(item.type==='调整'||item.type==='转账'?'transfer':iconFor(resolveCat(item.type,item.category),item.sub)):({memo:'book',wallet:'wallet',category:'flower',budget:'coin',goal:'gift',settings:'heart',backup:'book'}[kind]||'flower');
 const icon=Object.hasOwn(art,candidate)?candidate:'flower';
 try{await pushCall('notify',{event,icon})}catch(e){if(/404|not found|function not found/i.test(formatError(e)))pushUnavailable=true;console.warn('通知未发送',formatError(e))}
}
function notifySettings(){
 modal('情侣消息提醒','<p>开启后，另一半保存或删除记账、完成待办等操作会发送手机通知。提醒使用所选分类图案，不含金额、钱包名称和待办文字。</p><p class="hint">iPhone 请使用 iOS 16.4 或更新版本，并从主屏幕上的小金库图标打开。安卓建议使用 Chrome 安装 App，并允许 Chrome 后台运行。</p><div id="push-state" class="notice">正在检查通知服务…</div><p class="hint" id="push-diagnostic">正在检查最近接收时间…</p><div class="form-actions"><button type="button" class="ghost" onclick="disablePush()">关闭此设备提醒</button><button type="button" class="primary" id="push-enable" disabled>开启手机通知</button></div><button type="button" class="ghost" id="push-test" disabled onclick="testPush()">发送测试通知到本机</button><button type="button" class="ghost" id="push-background" disabled onclick="testPush(true)">15 秒后测试后台通知</button>');
 preparePush();readPushDiagnostic();
}
let preparedPush=null;
async function preparePush(){
 preparedPush=null;const status=$('#push-state');if(!status)return;
 if(!pushCapable()){status.textContent='当前环境不支持推送，请从手机桌面的 App 图标打开。';return}
 if(Notification.permission==='denied'){status.textContent='通知权限已关闭，请先在系统或浏览器的通知设置中允许小金库。';return}
 try{
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('通知组件尚未准备好，请刷新 App')),8000))]);
  const {publicKey}=await pushCall('key');if(!publicKey)throw Error('通知服务尚未配置');
  pushUnavailable=false;const bytes=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(publicKey.length/4)*4,'=')),c=>c.charCodeAt(0));
  const sub=await reg.pushManager.getSubscription();preparedPush={reg,bytes,sub};
  const registered=sub&&pushEnabled()?await pushCall('status',{endpoint:sub.endpoint}):null;
  if(!status.isConnected)return;status.textContent=pushEnabled()&&sub&&registered?.registered?'此设备已登记，可发送测试通知。':'点击开启，允许系统通知或重新登记此设备。';
  $('#push-enable').disabled=false;$('#push-enable').onclick=enablePush;$('#push-test').disabled=!(pushEnabled()&&sub&&registered?.registered);$('#push-background').disabled=$('#push-test').disabled;
 }catch(e){if(status.isConnected)status.textContent='通知服务暂未连接：'+formatError(e)+'。不影响其他功能。'}
}
async function enablePush(){
 const status=$('#push-state'),btn=$('#push-enable'),p=preparedPush;if(!p||!status)return;btn.disabled=true;
 try{
  // subscribe is called directly from the click event so iOS can display permission.
  let sub=p.sub;
  if(!sub)sub=await p.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:p.bytes});
  if(Notification.permission!=='granted')throw Error('需要允许通知权限');
  try{await pushCall('subscribe',{subscription:sub.toJSON()})}catch(e){try{await sub.unsubscribe()}catch{}throw e}
  localStorage.setItem(pushKey(),'on');preparedPush.sub=sub;status.textContent='已开启此设备提醒 ♡';$('#push-test').disabled=false;$('#push-background').disabled=false;render();
 }catch(e){status.textContent='开启失败：'+formatError(e)}
 finally{btn.disabled=false}
}
async function disablePush(silent=false){
 try{
  if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager?.getSubscription();if(sub){try{if(cloud&&session)await pushCall('unsubscribe',{endpoint:sub.endpoint})}catch{}await sub.unsubscribe()}}
  localStorage.removeItem(pushKey());if(preparedPush)preparedPush.sub=null;
  if(!silent){if($('#push-state'))$('#push-state').textContent='此设备已关闭提醒。';if($('#push-test'))$('#push-test').disabled=true;if($('#push-background'))$('#push-background').disabled=true;render()}
 }catch(e){if(!silent)toast('关闭提醒失败：'+formatError(e))}
}
async function readPushDiagnostic(){const el=$('#push-diagnostic');if(!el)return;try{const c=await caches.open('xjk-push-diagnostic'),r=await c.match(new URL('push-received',location.href).href),data=r?await r.json():null;const mode=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone?'桌面 App':'浏览器';el.textContent=mode+' · 最近系统推送：'+(data?new Date(data.at).toLocaleString('zh-CN')+(data.shown?'（系统通知已提交'+(data.icon?' · '+(art[data.icon]?.[0]||'默认图案'):'')+'）':'（显示失败）'):'尚无接收记录')}catch{el.textContent='当前环境无法读取系统推送诊断。'}}
async function testPush(background=false){const s=$('#push-state');if(!s)return;try{const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager?.getSubscription();if(!sub)throw Error('请先开启通知');const result=await pushCall(background?'test_background':'test',{endpoint:sub.endpoint});if(background){if(!result.scheduled)throw Error('后台测试未安排，请更新通知服务');s.textContent='已安排 15 秒后发送。现在返回桌面或锁屏，等待约 30 秒再查看。'}else{if(!result.sent)throw Error('推送服务未接受，请重新开启通知');s.textContent='推送服务已接受请求，请查看手机通知中心（不代表手机一定收到）。'}await readPushDiagnostic()}catch(e){s.textContent='测试失败：'+formatError(e)}}


function showDemoInfo(){modal('体验模式','<p>当前使用示例数据，操作只保存在这台浏览器，不会同步到伴侣手机。完成 Supabase 配置后才开启独立登录及共享账本。</p>')}
function showShare(){modal('情侣共同记账','<div class="card hero"><h2>🐰 ♡ 🐻</h2><p>你们各自使用自己的账户，共同管理钱包、流水、预算及计划。</p></div>'+(cloud?'<p>当前登录：'+E(userEmail)+'</p><p>账本识别码：'+E(homeId.slice(0,8))+'</p><p>两台设备的识别码应相同。</p><p>此版本由账本管理员在 Supabase 中将两位用户加入同一个小家；未加入的用户不能读取任何账本。</p>':'<p>目前是单机体验。云端版本完成账号及成员配置后，两台设备可互相查看和编辑。</p>'))}
let manualSyncPending=false;
function refreshAllowed(){return cloud&&session&&homeId&&!busy&&!document.querySelector('.modal.open, #calculator-overlay.open, #icon-picker.open')}
function refreshIndicator(text='',loading=false){const el=$('#pull-refresh');if(!el)return;el.querySelector('span').textContent=text;el.classList.toggle('visible',!!text);el.classList.toggle('loading',loading)}
async function syncNow(fromGesture=false){
 if(manualSyncPending||busy)return;
 if(!cloud||!session||!homeId){toast('尚未连接云端账本');return}
 if(fromGesture&&!refreshAllowed())return;
 manualSyncPending=true;refreshIndicator('正在同步…',true);
 try{await pull(true);toast('已同步 ♡')}catch(e){toast('同步失败：'+formatError(e))}
 finally{manualSyncPending=false;refreshIndicator()}
}
function installPullRefresh(){
 let gesture=null;const threshold=75;
 const reset=()=>{gesture=null;if(!manualSyncPending)refreshIndicator()};
 const atTop=()=>window.scrollY<=1&&(document.scrollingElement?.scrollTop||0)<=1;
 document.addEventListener('touchstart',e=>{
  reset();if(manualSyncPending||!refreshAllowed()||!atTop()||e.touches.length!==1||!e.target.closest('#app')||e.target.closest('input,select,textarea,button,a,nav,[contenteditable]'))return;
  const t=e.touches[0];gesture={x:t.clientX,y:t.clientY,id:t.identifier,armed:false,page};
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!gesture)return;
  if(e.touches.length!==1||!refreshAllowed()||gesture.page!==page||!atTop()){reset();return}
  const t=e.touches[0],dy=t.clientY-gesture.y,dx=t.clientX-gesture.x;
  if(t.identifier!==gesture.id||dy< -8||(Math.abs(dx)>16&&Math.abs(dx)>Math.abs(dy))){reset();return}
  if(dy<12){gesture.armed=false;refreshIndicator();return}
  if(e.cancelable)e.preventDefault();
  gesture.armed=dy>=threshold;refreshIndicator(gesture.armed?'松开刷新':'下拉刷新');
 },{passive:false});
 document.addEventListener('touchend',e=>{if(!gesture)return;const fire=gesture.armed&&e.touches.length===0&&refreshAllowed()&&atTop()&&gesture.page===page;reset();if(fire)void syncNow(true)},{passive:true});
 document.addEventListener('touchcancel',reset,{passive:true});
}
installPullRefresh();
function renderLogin(){ $('#app').className='';$('#app').innerHTML='<div class="login"><div class="logo">🎀</div><h1>欢迎来到小金库</h1><p>我们的小日子，从这里开始。</p><div class="card"><h2>登录 / 注册</h2><form id="loginForm">'+input('电子邮箱','email','','email','required autocomplete="email"')+input('密码','password','','password','required minlength="8" autocomplete="current-password"')+'<div class="form-actions"><button class="primary" type="submit">登录</button><button class="ghost" type="button" id="signup">注册</button></div><div id="loginError" class="error" style="margin-top:10px"></div></form></div><p>独立账号 · 共享小家 · 私密数据</p></div>';const login=async signup=>{const f=$('#loginForm');if(!f.reportValidity()||busy)return;busy=true;const d=Object.fromEntries(new FormData(f));try{const s=await api(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:d,auth:false});if(!s.access_token){$('#loginError').textContent='注册申请已提交，请确认邮箱后再登录。';return}setSession(s);await loadHouse()}catch(e){if($('#loginError'))$('#loginError').textContent=formatError(e);else toast(formatError(e))}finally{busy=false}};$('#loginForm').onsubmit=e=>{e.preventDefault();login(false)};$('#signup').onclick=()=>login(true)}
function renderJoin(){ $('#app').className='';$('#app').innerHTML='<div class="login"><div class="logo">🏡</div><h1>等待加入小家</h1><p>'+E(userEmail)+'</p><div class="card"><h2>账号已登录</h2><p style="text-align:left">请按设置指南将两位已注册的邮箱加入同一个 Supabase 小家，然后刷新。只有小家成员可访问记账数据。</p><div class="form-actions">'+button('刷新','joinRefresh()','primary')+button('退出','logout()')+'</div></div></div>'}
async function joinRefresh(){try{await loadHouse();if(!homeId)toast('尚未加入小家')}catch(e){toast(formatError(e))}}
async function logout(){if(cloud&&session)await disablePush(true);if(cloud&&session)try{await api('/auth/v1/logout',{method:'POST'})}catch{}session=null;homeId='';userId='';revision=null;loadedOnce=false;syncAt=null;syncError='';rows=[];localStorage.removeItem('xjk-session');renderLogin()}
async function boot(){if(!cloud){loadDemo();render()}else{try{session=JSON.parse(localStorage.getItem('xjk-session')||'null');if(!session){renderLogin();return}await loadHouse()}catch(e){$('#app').innerHTML='<div class="card"><h2>连接失败</h2><p>'+E(formatError(e))+'</p><div class="form-actions">'+button('重试','boot()','primary')+button('重新登录','logout()')+'</div></div>'}}}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
document.addEventListener('visibilitychange',()=>{backgroundSync();if(!document.hidden)readPushDiagnostic()});window.addEventListener('focus',backgroundSync);window.addEventListener('pageshow',backgroundSync);window.addEventListener('online',backgroundSync);window.addEventListener('offline',()=>{if(cloud&&session&&homeId)syncMark('设备未连接网络')});setInterval(backgroundSync,5000);
boot();


function inlineCategoryIcon(el,key){if(!el)return;let wrap=el.parentElement;if(!wrap.classList.contains('inline-cat')){wrap=document.createElement('div');wrap.className='inline-cat';el.before(wrap);wrap.append(el);const art=document.createElement('span');art.className='inline-cat-art';art.setAttribute('aria-hidden','true');wrap.prepend(art)}wrap.querySelector('.inline-cat-art').innerHTML=key?iconSVG(key):'';wrap.classList.toggle('has-art',!!key)}
function openSpending(cat,sub=null){const ts=analysisTx().filter(t=>canonicalCat('支出',t.category)===cat);const c=resolveCat('支出',cat), groups=new Map();for(const t of ts){const k=canonicalSub(c,t.sub)||'';groups.set(k,(groups.get(k)||0)+convert(t))}const sum=ts.reduce((a,t)=>a+convert(t),0);const filtered=sub===null?ts:ts.filter(t=>(canonicalSub(c,t.sub)||'')===sub);const amount=filtered.reduce((a,t)=>a+convert(t),0);modal(E(cat)+(sub===null?' · 消费分析':' · '+E(sub||'未设子分类')), '<div class="row"><span class="tag">'+E(selectedMonth)+'</span>'+(sub!==null?'<button type="button" class="ghost" data-cat="'+E(cat)+'" onclick="openSpending(this.dataset.cat)">‹ 返回分类</button>':'')+'</div><div class="card hero"><span class="mini">当月支出</span><div class="amount">'+money(amount,base())+'</div></div>'+(sub===null?[...groups].sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<button type="button" class="stat-line drill-row" data-cat="'+E(cat)+'" data-sub="'+E(k)+'" onclick="openSpending(this.dataset.cat,this.dataset.sub)"><div class="bar-label"><span>'+iconSVG(iconFor(c,k))+' '+E(k||'未设子分类')+'</span><b>'+money(v,base())+' · '+(sum?Math.round(v/sum*100):0)+'% ›</b></div><div class="progress"><i style="width:'+(sum?v/sum*100:0)+'%"></i></div></button>').join(''): '<div class="card transactions">'+filtered.sort((a,b)=>b.datetime.localeCompare(a.datetime)).map(t=>'<div class="tiny" style="padding:8px 12px 0">'+E(t.datetime.slice(0,10))+'</div>'+txRow(t)).join('')+'</div>') );}
function jarCard(){const js=jars();return '<div class="card hero"><div class="row"><span class="mini">我们的存钱罐 · '+E(base())+'</span>'+eye('savings',hiddenSavings)+'</div><div class="row"><div><div class="amount">'+privateMoney(jarTotal(),hiddenSavings,base())+'</div><span class="tiny">目前攒下的钱</span></div><svg class="jar-art" viewBox="0 0 44 44" aria-hidden="true">'+navIcons[2]+'</svg></div>'+(js.length?'<div class="jar-actions">'+button(iconSVG('coin')+'<span>攒一笔</span>','jarAction(\'deposit\')','primary')+button(iconSVG('gift')+'<span>奖励自己</span>','jarAction(\'reward\')')+button(iconSVG('wallet')+'<span>转回钱包</span>','jarAction(\'withdraw\')')+'</div>':button('设置存钱罐','setupJar()','primary'))+'</div>'+(js.length?'<div class="card">'+js.map(w=>'<div class="row"><span>'+E(w.name)+' · '+E(w.currency)+'</span><b>'+privateMoney(balance(w),hiddenSavings,w.currency)+'</b>'+button('管理','editWallet(\''+w.id+'\')')+'</div>').join('')+button('存钱罐流水 ›','jarHistory()')+button('管理存钱罐','setupJar()')+'</div>':'')}
function setupJar(){modal('设置存钱罐','<div class="notice">迁移只改变钱包用途及显示位置，保留原钱包编号、余额和全部历史流水。不会增加收入或支出。请先让双方升级至 1.5.0。</div>'+(dailyWallets().length?dailyWallets().map(w=>'<div class="wallet-row"><span style="flex:1">'+E(w.name)+' · '+privateMoney(balance(w),hiddenSavings,w.currency)+'</span>'+button('迁移','migrateJar(\''+w.id+'\')')+'</div>').join(''):'')+(jars().length?jars().map(w=>'<div class="wallet-row"><span style="flex:1">'+E(w.name)+'</span>'+button('恢复为钱包','migrateJar(\''+w.id+'\',false)')+'</div>').join(''):button('新建空存钱罐','createJar()','primary')));}
async function migrateJar(id,flag=true){if(busy)return;if(!confirm(flag?'将这个钱包迁移到攒钱页？历史记录和总资产不变。':'恢复为日常钱包？余额和历史不变。'))return;busy=true;try{if(cloud)await pull(true);const r=rows.find(x=>x.id===id&&x.kind==='wallet');if(!r)throw Error('钱包不存在');if(!!r.data.savingsJar!==flag)await save('wallet',{...r.data,savingsJar:flag},id);closeModal();toast('已更新钱包用途，余额不变 ♡')}catch(e){toast(formatError(e))}finally{busy=false}}
async function createJar(){if(busy)return;busy=true;try{if(cloud)await pull(true);if(jars().length)throw Error('已有存钱罐，请直接使用');await save('wallet',{name:'我们的存钱罐',emoji:'🐷',currency:base(),opening:0,rate:rateBase(),savingsJar:true});closeModal()}catch(e){toast(formatError(e))}finally{busy=false}}
function jarHistory(){const ids=new Set(jars().map(w=>w.id));const ts=txs().filter(t=>ids.has(t.wallet)||ids.has(t.to)).sort((a,b)=>b.datetime.localeCompare(a.datetime));modal('存钱罐流水','<div class="notice">包含原钱包历史；转账不计入收支。</div>'+(hiddenSavings?'<div class="notice">余额已隐藏，请先打开攒钱页的小眼睛查看金额。</div>':ts.map(t=>'<div class="tiny" style="padding:8px 12px 0">'+E(t.datetime.slice(0,10))+'</div>'+txRow(t)).join('')||'<p>暂无流水</p>'));}
function jarAction(mode){const js=jars(), ds=dailyWallets();if(!js.length)return setupJar();if(mode!=='reward'&&!ds.length)return editWallet();const w=js[0];if(mode==='reward')return editTx(null,{type:'支出',wallet:w.id,jarMode:'reward'});if(mode==='deposit')return editTx(null,{type:'转账',wallet:ds[0].id,to:w.id,jarMode:'deposit'});editTx(null,{type:'转账',wallet:w.id,to:ds[0].id,amount:balance(w)>0?balance(w):'',jarMode:'withdraw'});const f=$('#f_amount');if(f){const btn=document.createElement('button');btn.type='button';btn.className='ghost';btn.textContent='全部转出';btn.onclick=()=>{const source=wallet($('#f_wallet').value);if(source?.savingsJar)f.value=String(Math.max(0,balance(source)));else toast('请选择存钱罐作为转出账户')};f.parentElement.after(btn)}}
