"use strict";
const CFG=window.LB_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const yen=n=>"¥"+n.toLocaleString("ja-JP");
const SHEET_URL="https://docs.google.com/spreadsheets/d/"+CFG.SHEET_ID+"/edit";
const RANGES={projects:"案件一覧!A1:M200",tasks:"タスク!A1:I500",leads:"リード!A1:L500",approvals:"承認!A1:L1000",stock:"在庫!A1:H2000",sales:"ろかぽり営業!A1:M1000",accounts:"アカウント!A1:F1000",presence:"在席!A1:F500"};
const STK_CAT=["チラシ","ポスター","NFCタグ・グッズ","その他"];
const ROWTABLES=["approvals","stock","sales","accounts","presence"];
const DROP={projects:[],tasks:["カレンダー予定ID"],leads:["担当者","メール","名刺枚数"]};
const S={view:"dashboard",data:null,user:"",token:"",exp:0,status:"login",msg:"",at:null,
 pj:{q:"",st:"all",kb:"all",sort:"期限",d:1},sl:{q:"",st:"all"},cal:null,sk:{q:""},ap:{who:"me"},jd:null,ld:{q:"",st:"all",pr:"all",sort:"優先度",d:1},tk:{st:"open",who:"all",q:""}};
const NAVG=[["案件・営業",[["dashboard","📊 ダッシュボード"],["projects","📁 案件一覧"],["leads","🤝 営業リード"],["sales","🗳️ ろかぽり営業"],["tasks","✅ タスク"],["calendar","📅 カレンダー"]]],["業務",[["approvals","📝 承認"],["stock","📦 在庫管理"]]]];
const ADMINNAV=["admin","👑 管理（admin）"];
const TITLE={};NAVG.forEach(g=>g[1].forEach(([k,l])=>TITLE[k]=l));TITLE.admin=ADMINNAV[1];

const D=()=>Object.assign({projects:[],tasks:[],leads:[],approvals:[],stock:[],sales:[],accounts:[],presence:[]},S.data||{});
const amount=p=>Number(String(p["想定金額（税抜・円）"]||"").replace(/[^\d]/g,""))||0;
const dateOf=s=>{const m=String(s||"").match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);return m?new Date(+m[1],m[2]-1,+m[3]):null};
const ymd=d=>d?`${d.getMonth()+1}/${d.getDate()}`:"";
const today=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
const days=d=>d?Math.round((d-today())/864e5):null;
const isOpen=t=>t["状態"]==="未着手"||t["状態"]==="対応中";
const pill=(s,c)=>`<span class="pill ${c}">${esc(s)}</span>`;
const dueP=d=>{const n=days(d);if(n==null)return "";return n<0?pill(ymd(d)+"（"+(-n)+"日超過）","p-r"):n<=3?pill(ymd(d)+(n===0?"（今日）":"（あと"+n+"日）"),"p-w"):pill(ymd(d),"p-n")};
const stP=s=>({"実施中":"p-g","準備中":"p-b","提案中":"p-w","初回面談済":"p-w","完了":"p-n","リード":"p-n","見積・予算化待ち":"p-w"}[s]||"p-n");
const safeUrl=u=>/^https:\/\//.test(u||"")?u:"";
function toast(m){const t=document.createElement("div");t.className="toast";t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3000)}
function toObjs(values,drop){
 if(!Array.isArray(values)||values.length<2)return [];
 const h=values[0].map(x=>String(x||"").trim()),out=[];
 for(const r of values.slice(1)){const o={};h.forEach((k,i)=>{if(k&&!drop.includes(k))o[k]=String(r[i]==null?"":r[i]).trim()});if(Object.values(o).some(Boolean))out.push(o)}
 return out;
}
function toRows(values){
 if(!Array.isArray(values)||values.length<2)return [];
 const h=values[0].map(x=>String(x||"").trim()),out=[];
 values.slice(1).forEach((r,i)=>{const o={_row:i+2};h.forEach((k,j)=>{if(k)o[k]=String(r[j]==null?"":r[j]).trim()});if(Object.keys(o).some(k=>k!=="_row"&&o[k]))out.push(o)});
 return out;
}
const countBy=(a,k)=>{const m={};a.forEach(x=>{const v=x[k]||"（未設定）";m[v]=(m[v]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const uniq=(a,k)=>[...new Set(a.map(x=>x[k]).filter(Boolean))];
const hb=(rows,max)=>rows.map(([l,n])=>`<div class="hb"><span>${esc(l)}</span><div class="bar"><i style="width:${max?n/max*100:0}%"></i></div><span>${n}</span></div>`).join("");
const fmtAt=()=>{const d=S.at;return d?`${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`:"未取得"};

/* ---- ログインとデータ取得 ---- */
let tokenClient=null,timer=null;
function initAuth(){
 if(!CFG.CLIENT_ID){S.status="noconfig";return render()}
 if(!(window.google&&google.accounts&&google.accounts.oauth2)){setTimeout(initAuth,300);return}
 tokenClient=google.accounts.oauth2.initTokenClient({
  client_id:CFG.CLIENT_ID,
  scope:"https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email",
  callback:async r=>{
   if(r.error){S.status=S.token?"expired":"login";S.msg=r.error==="access_denied"?"ログインが許可されませんでした。":"ログインできませんでした。もう一度お試しください。";return render()}
   S.token=r.access_token;S.exp=Date.now()+(+r.expires_in||3600)*1000-60000;
   try{const u=await (await fetch("https://www.googleapis.com/oauth2/v3/userinfo",{headers:{Authorization:"Bearer "+S.token}})).json();S.user=u.email||""}catch(_){}
   try{localStorage.setItem("lb_login","1")}catch(_){}
   S.msg="";await load();startTimer();
  }});
 let was=false;try{was=localStorage.getItem("lb_login")==="1"}catch(_){}
 S.status="login";render();
 if(was)try{tokenClient.requestAccessToken({prompt:""})}catch(_){}
}
function login(){if(tokenClient)tokenClient.requestAccessToken({prompt:S.token?"":"select_account"})}
function logout(){
 try{beat(true,true)}catch(_){}
 try{if(S.token)google.accounts.oauth2.revoke(S.token,()=>{})}catch(_){}
 try{localStorage.removeItem("lb_login")}catch(_){}
 clearInterval(timer);S.token="";S.user="";S.data=null;S.status="login";S.msg="";render();
}
async function load(){
 if(Date.now()>S.exp){S.status="expired";S.msg="ログインの有効期限が切れました。";return render()}
 S.status="busy";render();
 try{
  const q=Object.values(RANGES).map(r=>"ranges="+encodeURIComponent(r)).join("&");
  const r=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${CFG.SHEET_ID}/values:batchGet?${q}`,{headers:{Authorization:"Bearer "+S.token}});
  if(r.status===401){S.status="expired";S.msg="ログインの有効期限が切れました。";return render()}
  if(r.status===403||r.status===404){S.status="denied";S.data=null;return render()}
  if(!r.ok)throw new Error(r.status);
  const j=await r.json(),k=Object.keys(RANGES);
  const d={};k.forEach((key,i)=>d[key]=ROWTABLES.includes(key)?toRows((j.valueRanges[i]||{}).values):toObjs((j.valueRanges[i]||{}).values,DROP[key]));
  S.data=d;S.at=new Date();S.status="ok";S.msg="";
  const ac=accessOf();
  if(ac==="none"&&!S.reqSent){S.reqSent=true;try{await appendRow("アカウント",[S.user,(S.user||"").split("@")[0],nowStr()])}catch(_){}S.status="pending"}
  else if(ac==="none"||ac==="pending")S.status="pending";
  else if(ac==="stopped")S.status="stopped";
  if(S.status==="ok")beat();
 }catch(e){S.status=S.data?"ok":"error";S.msg="読み込めませんでした。しばらくしてからもう一度お試しください。"}
 render();
}
function startTimer(){clearInterval(timer);timer=setInterval(()=>{if(!document.hidden&&S.token&&S.status!=="expired")load()},Math.max(30,CFG.REFRESH_SEC||60)*1000)}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&S.token&&Date.now()<S.exp)load()});

/* ---- 画面 ---- */
function summaryText(){
 const {projects:P,tasks:T}=D(),n=today(),open=T.filter(isOpen).filter(t=>{const k=days(dateOf(t["期限"]));return k!=null&&k<=3}).sort((a,b)=>dateOf(a["期限"])-dateOf(b["期限"]));
 const act=P.filter(p=>p["ステージ"]!=="完了");
 return `*Local Bridge 今日のまとめ（${n.getMonth()+1}/${n.getDate()}）*\n進行中の案件: ${act.length}件\n3日以内・期限超過のタスク: ${open.length}件\n`+open.slice(0,10).map(t=>`• ${ymd(dateOf(t["期限"]))} ${t["案件名"]?"["+t["案件名"].slice(0,20)+"] ":""}${t["タスク"].slice(0,60)}`).join("\n")+(open.length>10?"\nほか"+(open.length-10)+"件":"");
}
function vDashboard(){
 const {projects:P,tasks:T,leads:L}=D(),act=P.filter(p=>p["ステージ"]!=="完了");
 const sum=act.reduce((a,p)=>a+amount(p),0),open=T.filter(isOpen);
 const soon=open.filter(t=>{const n=days(dateOf(t["期限"]));return n!=null&&n<=7}).sort((a,b)=>dateOf(a["期限"])-dateOf(b["期限"]));
 const over=open.filter(t=>{const n=days(dateOf(t["期限"]));return n!=null&&n<0}).length;
 const stg=countBy(P,"ステージ"),kb=countBy(P,"区分");
 return adminAlert()+`<div class="grid kpis">
 <div class="card kpi"><small>進行中の案件</small><b>${act.length}</b><span>全${P.length}件中</span></div>
 <div class="card kpi"><small>想定金額（進行中）</small><b>${yen(sum)}</b><span>税抜・金額入力のある案件のみ</span></div>
 <div class="card kpi"><small>未完了のタスク</small><b>${open.length}</b><span style="color:${over?"var(--crit)":"inherit"}">期限超過 ${over}件</span></div>
 <div class="card kpi"><small>営業リード</small><b>${L.length}</b><span>アポ調整中 ${L.filter(l=>l["ステータス"]==="アポ調整中").length}／案件化済み ${L.filter(l=>l["ステータス"]==="案件化済み").length}</span></div></div>
 <div class="grid two">
  <div class="card"><h2>7日以内に期限のタスク <span><button class="btn o sm" data-copy>Slack用にコピー</button> <button class="btn o sm" data-go="tasks">すべて見る</button></span></h2>${soon.slice(0,10).map(t=>`<div class="todo"><span><b>${esc(t["案件名"]||"（案件なし）")}</b><br><span class="lock">${esc(t["タスク"])}</span></span>${dueP(dateOf(t["期限"]))}</div>`).join("")||'<p class="lock">期限が近いタスクはありません。</p>'}${soon.length>10?`<p class="note">ほか${soon.length-10}件</p>`:""}</div>
  <div class="card"><h2>案件のステージ</h2>${hb(stg,Math.max(1,...stg.map(x=>x[1])))}<h2 style="margin-top:16px">区分</h2>${hb(kb,Math.max(1,...kb.map(x=>x[1])))}</div></div>`;
}
function sortRows(rows,k,d,num){return [...rows].sort((a,b)=>{let x=num?num(a):a[k]||"",y=num?num(b):b[k]||"";if(k==="期限"){x=(dateOf(a[k])||new Date(9e12)).getTime();y=(dateOf(b[k])||new Date(9e12)).getTime()}return (x>y?1:x<y?-1:0)*d})}
function vProjects(){
 const f=S.pj,P=D().projects;
 let rows=P.filter(p=>(f.st==="all"||p["ステージ"]===f.st)&&(f.kb==="all"||p["区分"]===f.kb)&&(!f.q||(p["案件名"]+p["相手先"]).includes(f.q)));
 rows=f.sort==="想定金額"?sortRows(rows,"",f.d,amount):sortRows(rows,f.sort,f.d);
 const th=(k,l)=>`<th class="s" data-sp="${k}">${l}${f.sort===k?(f.d>0?" ▲":" ▼"):""}</th>`;
 return `<div class="sel"><input id="pjq" placeholder="案件名・相手先で検索" value="${esc(f.q)}"><select id="pjs"><option value="all">すべてのステージ</option>${uniq(P,"ステージ").map(s=>`<option ${f.st===s?"selected":""}>${esc(s)}</option>`).join("")}</select><select id="pjk"><option value="all">すべての区分</option>${uniq(P,"区分").map(s=>`<option ${f.kb===s?"selected":""}>${esc(s)}</option>`).join("")}</select><span class="note" style="margin:0">${rows.length}件。見出しで並べ替え、行で詳細。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr>${th("案件名","案件名")}${th("ステージ","ステージ")}${th("区分","区分")}${th("相手先","相手先")}${th("担当","担当")}${th("期限","期限")}${th("想定金額","想定金額")}</tr></thead><tbody>${rows.map(p=>`<tr class="row" data-pj="${P.indexOf(p)}"><td><div class="clip">${esc(p["案件名"])}</div></td><td>${pill(p["ステージ"]||"—",stP(p["ステージ"]))}</td><td>${esc(p["区分"])}</td><td><div class="clip">${esc(p["相手先"])}</div></td><td>${esc(p["担当"])}</td><td>${dueP(dateOf(p["期限"]))||"—"}</td><td>${amount(p)?yen(amount(p)):"—"}</td></tr>`).join("")||'<tr><td colspan="7" class="lock">該当する案件がありません</td></tr>'}</tbody></table></div>`;
}
function openPj(i){
 const p=D().projects[i];if(!p)return;
 const lk=k=>safeUrl(p[k])?`<a href="${esc(p[k])}" target="_blank" rel="noopener">開く</a>`:"—";
 $("#layer").innerHTML=`<div class="modal" data-close><div><h2>${esc(p["案件名"])}</h2><dl class="kv"><dt>ステージ</dt><dd>${pill(p["ステージ"]||"—",stP(p["ステージ"]))}</dd><dt>区分／担当</dt><dd>${esc(p["区分"])}／${esc(p["担当"])}</dd><dt>相手先</dt><dd>${esc(p["相手先"])}</dd><dt>次のアクション</dt><dd>${esc(p["次のアクション"])}</dd><dt>期限</dt><dd>${esc(p["期限"])||"—"}</dd><dt>実施時期</dt><dd>${esc(p["実施時期"])||"—"}</dd><dt>想定金額</dt><dd>${amount(p)?yen(amount(p)):"—"}</dd><dt>直近の動き</dt><dd>${esc(p["直近の動き"])}</dd><dt>最終更新</dt><dd>${esc(p["最終更新"])}</dd><dt>Slack</dt><dd>${lk("Slack")}</dd><dt>関連資料</dt><dd>${lk("関連資料")}</dd></dl><div class="acts"><button class="btn o" data-copypj="${i}">Slack用にコピー</button><button class="btn" data-close>閉じる</button></div></div></div>`;
}
function vLeads(){
 const f=S.ld,L=D().leads;
 let rows=sortRows(L.filter(l=>(f.st==="all"||l["ステータス"]===f.st)&&(f.pr==="all"||l["優先度"]===f.pr)&&(!f.q||(l["自治体・団体"]+l["都道府県"]).includes(f.q))),f.sort,f.d);
 const th=(k,l)=>`<th class="s" data-sl="${k}">${l}${f.sort===k?(f.d>0?" ▲":" ▼"):""}</th>`;
 const sp=s=>({"アポ調整中":"p-g","案件化済み":"p-b","メール送付済み":"p-w","配信停止":"p-r","見送り":"p-n"}[s]||"p-n");
 return `<p class="note" style="margin:0 0 10px">${countBy(L,"ステータス").map(([s,n])=>`${s} ${n}`).join("　／　")}</p>
 <div class="sel"><input id="ldq" placeholder="団体名・都道府県で検索" value="${esc(f.q)}"><select id="lds"><option value="all">すべてのステータス</option>${uniq(L,"ステータス").map(s=>`<option ${f.st===s?"selected":""}>${esc(s)}</option>`).join("")}</select><select id="ldp"><option value="all">すべての優先度</option>${["A","B","C","-"].map(s=>`<option ${f.pr===s?"selected":""}>${s}</option>`).join("")}</select><span class="note" style="margin:0">${rows.length}件</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr>${th("優先度","優先度")}${th("自治体・団体","自治体・団体")}${th("都道府県","都道府県")}${th("ステータス","ステータス")}<th>次のアクション</th>${th("分類","分類")}</tr></thead><tbody>${rows.map(l=>`<tr><td>${esc(l["優先度"])}</td><td>${esc(l["自治体・団体"])}<div class="lock">${esc(l["主な窓口部署"])}</div></td><td>${esc(l["都道府県"])}</td><td>${pill(l["ステータス"]||"—",sp(l["ステータス"]))}</td><td><div class="clip">${esc(l["次のアクション"])}</div></td><td>${esc(l["分類"])}</td></tr>`).join("")}</tbody></table></div>`;
}
function vTasks(){
 const f=S.tk,T=D().tasks;
 let rows=T.filter(t=>(f.st==="all"||(f.st==="open"?isOpen(t):t["状態"]===f.st))&&(f.who==="all"||t["担当"]===f.who)&&(!f.q||(t["案件名"]+t["タスク"]).includes(f.q)));
 rows=[...rows].sort((a,b)=>(dateOf(a["期限"])||new Date(9e12))-(dateOf(b["期限"])||new Date(9e12)));
 const sp=s=>({"完了":"p-g","対応中":"p-b","未着手":"p-w","不要":"p-n"}[s]||"p-n");
 return `<div class="sel"><input id="tkq" placeholder="案件名・タスクで検索" value="${esc(f.q)}"><select id="tks"><option value="open" ${f.st==="open"?"selected":""}>未完了（未着手・対応中）</option><option value="all" ${f.st==="all"?"selected":""}>すべて</option>${["完了","不要"].map(s=>`<option ${f.st===s?"selected":""}>${s}</option>`).join("")}</select><select id="tkw"><option value="all">全員</option>${uniq(T,"担当").map(s=>`<option ${f.who===s?"selected":""}>${esc(s)}</option>`).join("")}</select><span class="note" style="margin:0">${rows.length}件。期限の近い順。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>期限</th><th>案件</th><th>タスク</th><th>担当</th><th>状態</th></tr></thead><tbody>${rows.map(t=>`<tr><td>${dueP(dateOf(t["期限"]))||esc(t["期限"])}<div class="lock">${esc(t["時刻"])}</div></td><td><div class="clip">${esc(t["案件名"])}</div></td><td><div class="clip" style="min-width:260px">${esc(t["タスク"])}</div></td><td>${esc(t["担当"])}</td><td>${pill(t["状態"]||"—",sp(t["状態"]))}</td></tr>`).join("")||'<tr><td colspan="5" class="lock">該当するタスクがありません</td></tr>'}</tbody></table></div><p class="note">表示のみです。状態の更新はスプレッドシートで行ってください。</p>`;
}

/* ---- 書き込み（承認・在庫・ろかぽり営業） ---- */
const SHEETS="https://sheets.googleapis.com/v4/spreadsheets/"+CFG.SHEET_ID,enc=encodeURIComponent;
const p2=n=>String(n).padStart(2,"0");
const nowStr=()=>{const d=new Date();return `${d.getFullYear()}/${p2(d.getMonth()+1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`};
const stamp=()=>{const d=new Date();return `${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`};
const isAdmin=()=>(CFG.ADMIN_EMAILS||[]).map(x=>String(x).toLowerCase()).includes((S.user||"").toLowerCase());
const accRow=()=>D().accounts.find(a=>(a["メール"]||"").trim().toLowerCase()===(S.user||"").toLowerCase());
const accessOf=()=>{if(isAdmin())return "ok";const r=accRow();if(!r)return "none";const t=r["状態"]||"";return t==="承認"?"ok":t==="停止"?"stopped":"pending"};
const pendingAcc=()=>D().accounts.filter(a=>(a["状態"]||"")===""&&a["メール"]);
const num=s=>{const t=String(s==null?"":s).replace(/[,，¥円\s]/g,"");return t===""?NaN:Number(t)};
const numOrEmpty=s=>{const n=num(s);return isNaN(n)?"":n};
const slash=s=>String(s||"").replace(/-/g,"/");
const pendingOf=()=>D().approvals.filter(a=>(a["状態"]||"申請中")==="申請中");
async function api(path,opt){
 if(Date.now()>S.exp){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 const r=await fetch(SHEETS+path,Object.assign({headers:{Authorization:"Bearer "+S.token,"Content-Type":"application/json"}},opt||{}));
 if(r.status===401){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 if(r.status===403)throw new Error("noedit");
 if(!r.ok)throw new Error("http"+r.status);
 return r.json();
}
const appendRow=(tab,row)=>api(`/values/${enc(tab+"!A1")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:[row]})});
const putRow=(a1,row)=>api(`/values/${enc(a1)}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[row]})});
const getRow=a1=>api(`/values/${enc(a1)}`);
const failMsg=e=>e.message==="noedit"?"書き込み権限がありません。管理者にスプレッドシートの編集権限を依頼してください。":e.message==="expired"?"ログインの有効期限が切れました。再ログインしてください。":"保存できませんでした。もう一度お試しください。";
const cut=(v,n)=>String(v==null?"":v).slice(0,n||1000);

const SL_ST=["新規","接触済","提案中","見積提出","受注","見送り"];
const FORMS={
 approval:{title:"承認を申請する",btn:"申請する",req:["件名"],
  fields:[["種別","select",["見積・請求書","経費・支払い","制作物の公開・納品","案件のステージ変更・受注"]],["件名","text"],["関連案件","pj"],["金額（税抜・円）","text"],["内容・リンク","area"]],
  save:v=>appendRow("承認",["AP-"+stamp(),nowStr(),v["種別"],cut(v["件名"],200),v["関連案件"],numOrEmpty(v["金額（税抜・円）"]),S.user,cut(v["内容・リンク"],2000)])},
 stock:{title:"在庫を記入する",btn:"記入する",req:["品目","数量"],
  fields:[["分類","select",STK_CAT],["品目","item"],["区分","select",["入庫","出庫","棚卸調整"]],["数量","text"],["案件・保管場所","text"],["メモ","text"]],
  check:v=>{const q=num(v["数量"]);if(isNaN(q)||q===0)return "数量は0以外の数字で入力してください。";if(v["区分"]!=="棚卸調整"&&q<0)return "入庫・出庫の数量はプラスで入力してください（棚卸調整のみマイナス可）。";return ""},
  save:v=>appendRow("在庫",[nowStr(),cut(v["品目"],100),v["区分"],num(v["数量"]),cut(v["案件・保管場所"],200),S.user,cut(v["メモ"],500),v["分類"]])},
 sales:{title:"ろかぽり営業を追加",btn:"追加する",req:["相手（氏名・陣営）"],
  fields:[["相手（氏名・陣営）","text"],["区分","select",["候補者・予定候補者","現職議員","後援会・陣営","政党・団体","その他"]],["地域・選挙","text"],["立場","select",["不明","現職","新人","元職"]],["ステータス","select",SL_ST],["次のアクション","text"],["期限","date"],["見込み金額（税抜・円）","text"],["担当","text"],["メモ","area"]],
  save:v=>appendRow("ろかぽり営業",[nowStr(),cut(v["相手（氏名・陣営）"],200),v["区分"],cut(v["地域・選挙"],200),v["立場"],v["ステータス"],cut(v["次のアクション"],500),slash(v["期限"]),numOrEmpty(v["見込み金額（税抜・円）"]),cut(v["担当"],100),cut(v["メモ"],2000),S.user,nowStr()])},
 salesEdit:{title:"ろかぽり営業を更新",btn:"更新する",req:[],
  fields:[["ステータス","select",SL_ST],["次のアクション","text"],["期限","date"],["見込み金額（税抜・円）","text"],["担当","text"],["メモ","area"]],
  save:async(v,ctx)=>{
   const cur=await getRow(`ろかぽり営業!A${ctx.row}:B${ctx.row}`),c=(cur.values||[[]])[0];
   if((c[0]||"")!==ctx.a||(c[1]||"")!==ctx.b)throw new Error("stale");
   return putRow(`ろかぽり営業!F${ctx.row}:M${ctx.row}`,[v["ステータス"],cut(v["次のアクション"],500),slash(v["期限"]),numOrEmpty(v["見込み金額（税抜・円）"]),cut(v["担当"],100),cut(v["メモ"],2000),ctx.by,nowStr()]);
  }}
};
function stockSum(){const m={};D().stock.forEach(r=>{const q=num(r["数量"]);if(!r["品目"]||isNaN(q))return;const o=m[r["品目"]]||(m[r["品目"]]={n:0,last:"",cat:""});if(r["分類"])o.cat=r["分類"];o.n+=r["区分"]==="出庫"?-q:q;if((r["日時"]||"")>o.last)o.last=r["日時"]});return m}
function fieldHtml(f,i,v){
 const [label,type,opts]=f,id="ff"+i,lab=`<label for="${id}">${esc(label)}</label>`;let c;
 v=v==null?"":v;
 if(type==="select")c=`<select id="${id}">${opts.map(o=>`<option ${v===o?"selected":""}>${esc(o)}</option>`).join("")}</select>`;
 else if(type==="pj")c=`<select id="${id}"><option value="">（なし）</option>${D().projects.map(p=>`<option ${v===p["案件名"]?"selected":""}>${esc(p["案件名"])}</option>`).join("")}</select>`;
 else if(type==="area")c=`<textarea id="${id}" style="min-height:80px">${esc(v)}</textarea>`;
 else if(type==="date")c=`<input id="${id}" type="date" value="${esc(String(v).replace(/\//g,"-").replace(/-(\d)(?=-|$)/g,"-0$1"))}">`;
 else if(type==="item")c=`<input id="${id}" list="items" value="${esc(v)}" autocomplete="off"><datalist id="items">${Object.keys(stockSum()).map(k=>`<option value="${esc(k)}">`).join("")}</datalist>`;
 else c=`<input id="${id}" value="${esc(v)}" autocomplete="off">`;
 return `<div class="f">${lab}${c}</div>`;
}
let FCTX=null;
function openForm(kind,init,ctx){
 const F=FORMS[kind];if(!F)return;FCTX={kind,ctx};
 $("#layer").innerHTML=`<div class="modal"><div><h2>${esc(F.title)}</h2>${F.fields.map((f,i)=>fieldHtml(f,i,(init||{})[f[0]])).join("")}<p class="lock" id="fmsg" style="color:var(--crit);margin:0 0 8px"></p><div class="acts"><button class="btn" id="fsubmit">${esc(F.btn)}</button><button class="btn o" data-close>キャンセル</button></div></div></div>`;
}
async function submitForm(){
 if(!FCTX)return;const F=FORMS[FCTX.kind],v={};
 F.fields.forEach((f,i)=>{const e=$("#ff"+i);v[f[0]]=e?String(e.value).trim():""});
 const msg=$("#fmsg"),bad=F.req.find(k=>!v[k]);
 if(bad){msg.textContent=`「${bad}」を入力してください。`;return}
 const ck=F.check?F.check(v):"";if(ck){msg.textContent=ck;return}
 const b=$("#fsubmit");b.disabled=true;
 try{await F.save(v,FCTX.ctx);$("#layer").innerHTML="";FCTX=null;toast("保存しました");await load()}
 catch(e){b.disabled=false;msg.textContent=e.message==="stale"?"他の人が先に行を変更したようです。画面を閉じて最新を読み込み直してください。":failMsg(e)}
}
function adminAlert(){
 if(!isAdmin())return "";const n=pendingOf().length+pendingAcc().length;
 return n?`<div class="banner" style="background:#fff3d6;color:var(--warn);border-color:#f1dca4"><span>承認待ちが ${n} 件あります。</span><button class="btn sm" data-go="admin">開く</button></div>`:"";
}
S.act=Date.now();
["click","keydown","input","scroll","touchstart"].forEach(ev=>document.addEventListener(ev,()=>{S.act=Date.now()},{passive:true,capture:true}));
let _mv=0;document.addEventListener("mousemove",()=>{const n=Date.now();if(n-_mv>5000){_mv=n;S.act=n}},{passive:true});
let beatAt=0,beatBusy=false,beatNew=false;
async function beat(force,off){
 if(!S.token||!S.user||beatBusy)return;
 const n=Date.now();if(!force&&n-beatAt<25000)return;
 beatBusy=true;beatAt=n;
 try{
  const st=off?"オフライン":document.hidden?"離席":(n-S.act<120000?"作業中":"閲覧中");
  const v=[S.user,(S.user||"").split("@")[0],TITLE[S.view]||S.view,st,nowStr(),n];
  const me=D().presence.find(r=>(r["メール"]||"").toLowerCase()===S.user.toLowerCase());
  if(me)await putRow(`在席!A${me._row}:F${me._row}`,v);
  else if(!beatNew){beatNew=true;await appendRow("在席",v)}
 }catch(_){}
 beatBusy=false;
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)beat(true)});
setInterval(()=>{if(S.status==="ok")beat()},45000);
function presenceHtml(){
 const n=Date.now(),on=D().presence.filter(r=>r["メール"]&&r["状態"]!=="オフライン"&&n-(+r["最終確認(ms)"]||0)<210000);
 const col={"作業中":"#2fbf71","閲覧中":"#f5b83d","離席":"#b4c3d4"};
 on.sort((a,b)=>(a["状態"]==="作業中"?0:1)-(b["状態"]==="作業中"?0:1));
 return `<div class="grp">👥 いまログイン中（${on.length}）</div><div class="pres">${on.map(r=>`<div class="pr"><i style="background:${col[r["状態"]]||"#b4c3d4"}"></i><span><b>${esc(r["名前"]||r["メール"])}</b>${r["メール"].toLowerCase()===(S.user||"").toLowerCase()?"（あなた）":""}<small>${esc(r["状態"])}・${esc(r["見ているページ"]||"")}</small></span></div>`).join("")||'<div class="note" style="margin:6px 12px">いまは誰もいません</div>'}</div>`;
}
function navHtml(){
 const pend=pendingOf().length+pendingAcc().length,btn=([k,l])=>`<button class="nav ${S.view===k?"on":""}" data-go="${k}">${l}${k==="admin"&&pend?` <span class="pill p-w">${pend}</span>`:""}</button>`;
 return NAVG.map(([g,items])=>`<div class="grp">${g}</div>${items.map(btn).join("")}`).join("")+(isAdmin()?`<div class="grp">管理</div>${btn(ADMINNAV)}`:"")+presenceHtml();
}
const apSt=a=>a["状態"]||"申請中";
const apP=s=>pill(s,{"申請中":"p-w","承認":"p-g","却下":"p-r"}[s]||"p-n");
const apAmt=a=>{const n=num(a["金額（税抜・円）"]);return isNaN(n)?"—":yen(n)};
function vApprovals(){
 const A=D().approvals,f=S.ap;
 const rows=[...A].filter(a=>f.who==="all"||(a["申請者"]||"").toLowerCase()===(S.user||"").toLowerCase()).reverse();
 return `<div class="sel"><button class="btn" data-form="approval">＋ 承認を申請する</button><select id="apw"><option value="me" ${f.who==="me"?"selected":""}>自分の申請</option><option value="all" ${f.who==="all"?"selected":""}>すべての申請</option></select><span class="note" style="margin:0">${rows.length}件。承認・却下は代表が行います。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>申請日時</th><th>種別</th><th>件名</th><th>金額</th><th>申請者</th><th>状態</th><th>コメント</th></tr></thead><tbody>${rows.map(a=>`<tr class="row" data-ap="${a._row}"><td>${esc(a["申請日時"])}</td><td>${esc(a["種別"])}</td><td><div class="clip">${esc(a["件名"])}</div></td><td>${apAmt(a)}</td><td>${esc((a["申請者"]||"").split("@")[0])}</td><td>${apP(apSt(a))}</td><td><div class="clip">${esc(a["コメント"])}</div></td></tr>`).join("")||'<tr><td colspan="7" class="lock">申請はまだありません</td></tr>'}</tbody></table></div>`;
}
function openAp(row){
 const a=D().approvals.find(x=>x._row===row);if(!a)return;
 $("#layer").innerHTML=`<div class="modal" data-close><div><h2>${esc(a["件名"])}</h2><dl class="kv"><dt>状態</dt><dd>${apP(apSt(a))}</dd><dt>種別</dt><dd>${esc(a["種別"])}</dd><dt>関連案件</dt><dd>${esc(a["関連案件"])||"—"}</dd><dt>金額（税抜）</dt><dd>${apAmt(a)}</dd><dt>申請者</dt><dd>${esc(a["申請者"])}</dd><dt>申請日時</dt><dd>${esc(a["申請日時"])}</dd><dt>内容・リンク</dt><dd>${esc(a["内容・リンク"])||"—"}</dd><dt>承認者</dt><dd>${esc(a["承認者"])||"—"}</dd><dt>判断日時</dt><dd>${esc(a["判断日時"])||"—"}</dd><dt>コメント</dt><dd>${esc(a["コメント"])||"—"}</dd></dl><div class="acts"><button class="btn o" data-copyap="${row}">Slack用にコピー</button><button class="btn" data-close>閉じる</button></div></div></div>`;
}
function vAdmin(){
 if(!isAdmin())return '<div class="card">この画面は管理者のみ使えます。</div>';
 const A=D().approvals,pend=pendingOf(),m=today().getMonth(),y=today().getFullYear();
 const okM=A.filter(a=>a["状態"]==="承認"&&(()=>{const d=dateOf(a["判断日時"]);return d&&d.getMonth()===m&&d.getFullYear()===y})());
 const sum=l=>l.reduce((t,a)=>t+(num(a["金額（税抜・円）"])||0),0);
 const hist=A.filter(a=>apSt(a)!=="申請中").reverse().slice(0,30);
 return `<div class="grid kpis"><div class="card kpi"><small>承認待ち</small><b>${pend.length}</b><span>${yen(sum(pend))}</span></div><div class="card kpi"><small>今月の承認</small><b>${okM.length}</b><span>${yen(sum(okM))}</span></div><div class="card kpi"><small>却下（全期間）</small><b>${A.filter(a=>a["状態"]==="却下").length}</b><span>&nbsp;</span></div><div class="card kpi"><small>ろかぽり営業（進行中）</small><b>${D().sales.filter(r=>!["受注","見送り"].includes(r["ステータス"])).length}</b><span>見込み ${yen(sum(D().sales.filter(r=>!["受注","見送り"].includes(r["ステータス"])).map(r=>({"金額（税抜・円）":r["見込み金額（税抜・円）"]}))))}</span></div></div>
 <div class="card"><h2>承認待ち <span><a class="btn o sm" href="${SHEET_URL}#gid=7001" target="_blank" rel="noopener" style="text-decoration:none">承認タブを開く</a></span></h2>${pend.map(a=>`<div class="todo" style="align-items:flex-start;gap:12px;flex-wrap:wrap"><span style="flex:1;min-width:240px"><b>${esc(a["件名"])}</b> ${pill(a["種別"],"p-b")}<br><span class="lock">${esc(a["申請者"])}／${esc(a["申請日時"])}／${apAmt(a)}${a["関連案件"]?"／"+esc(a["関連案件"]):""}</span><br><span style="white-space:pre-wrap;word-break:break-word">${esc(a["内容・リンク"])}</span></span><span style="display:grid;gap:6px;min-width:220px"><input id="cm${a._row}" placeholder="コメント（却下は理由が必要）" style="border:1px solid var(--line);border-radius:8px;padding:6px 10px;font:inherit"><span><button class="btn sm" data-judge="ok" data-row="${a._row}">承認</button> <button class="btn o sm" data-judge="ng" data-row="${a._row}">却下</button></span></span></div>`).join("")||'<p class="lock">承認待ちはありません。</p>'}</div>
 <div class="card" style="margin-top:14px"><h2>直近の判断（30件）</h2><div class="wrap" style="max-height:40vh"><table class="tbl"><thead><tr><th>判断日時</th><th>件名</th><th>金額</th><th>申請者</th><th>状態</th><th>コメント</th></tr></thead><tbody>${hist.map(a=>`<tr class="row" data-ap="${a._row}"><td>${esc(a["判断日時"])}</td><td><div class="clip">${esc(a["件名"])}</div></td><td>${apAmt(a)}</td><td>${esc((a["申請者"]||"").split("@")[0])}</td><td>${apP(apSt(a))}</td><td><div class="clip">${esc(a["コメント"])}</div></td></tr>`).join("")||'<tr><td colspan="6" class="lock">まだありません</td></tr>'}</tbody></table></div></div>
${accCard()}
 <p class="note">承認・却下の書き込みは、スプレッドシート側の保護設定で代表のアカウントだけに許可しています。</p>`;
}
function accCard(){
 const A=D().accounts.filter(a=>a["メール"]),isA=a=>(CFG.ADMIN_EMAILS||[]).map(x=>x.toLowerCase()).includes((a["メール"]||"").toLowerCase());
 const stp=a=>a["状態"]||"申請中",pl=a=>pill(stp(a),{"申請中":"p-w","承認":"p-g","停止":"p-r"}[stp(a)]||"p-n");
 const act=a=>isA(a)?'<span class="note" style="margin:0">管理者</span>':stp(a)==="申請中"?`<button class="btn sm" data-acc="${a._row}:承認">承認</button> <button class="btn o sm" data-acc="${a._row}:停止">拒否</button>`:stp(a)==="承認"?`<button class="btn o sm" data-acc="${a._row}:停止">停止する</button>`:`<button class="btn sm" data-acc="${a._row}:承認">再承認</button>`;
 const nowMs=Date.now(),pr=a=>D().presence.find(r=>(r["メール"]||"").toLowerCase()===(a["メール"]||"").toLowerCase()),live=r=>r&&r["状態"]!=="オフライン"&&nowMs-(+r["最終確認(ms)"]||0)<210000;
 const dot=a=>{const r=pr(a);if(!live(r))return '<span class="note" style="margin:0">オフライン</span>';const c={"作業中":"#2fbf71","閲覧中":"#f5b83d","離席":"#b4c3d4"}[r["状態"]]||"#b4c3d4";return `<span style="display:inline-flex;gap:6px;align-items:center"><i style="width:9px;height:9px;border-radius:50%;background:${c};display:inline-block"></i>${esc(r["状態"])}</span>`};
 const ord=[...A].sort((a,b)=>(stp(a)==="申請中"?0:1)-(stp(b)==="申請中"?0:1));
 return `<div class="card" style="margin-top:14px"><h2>👥 アカウント承認 <span>申請中 ${pendingAcc().length}件／ログイン中 ${D().presence.filter(live).length}人</span></h2><div class="wrap" style="max-height:40vh"><table class="tbl"><thead><tr><th>メール</th><th>申請日時</th><th>状態</th><th>権限</th><th>いま</th><th>見ているページ</th><th>最終確認</th><th></th></tr></thead><tbody>${ord.map(a=>`<tr><td>${esc(a["メール"])}</td><td>${esc(a["申請日時"])}</td><td>${pl(a)}</td><td>${esc(a["権限"])||"—"}</td><td>${dot(a)}</td><td>${live(pr(a))?esc(pr(a)["見ているページ"]):"—"}</td><td>${pr(a)?esc(pr(a)["最終確認"]):"—"}</td><td>${act(a)}</td></tr>`).join("")}</tbody></table></div><p class="note">初めてログインした人が自動で「申請中」に並びます。承認するとその人が使えるようになります。</p></div>`;
}
async function doAcc(row,st){
 if(!isAdmin())return;
 try{
  const cur=await getRow(`アカウント!A${row}:F${row}`),v=(cur.values||[[]])[0],a=D().accounts.find(x=>x._row===row);
  if(!a||(v[0]||"")!==a["メール"]){toast("行が変わっています。最新を読み込みます");return load()}
  await putRow(`アカウント!D${row}:F${row}`,[st,a["権限"]||"メンバー",nowStr()]);
  toast(st==="承認"?"承認しました":"停止にしました");await load();
 }catch(e){toast(failMsg(e))}
}
function askJudge(row,ok){
 const a=D().approvals.find(x=>x._row===row);if(!a||!isAdmin())return;
 const c=(($("#cm"+row)||{}).value||"").trim();
 if(!ok&&!c){toast("却下の理由をコメントに入力してください");return}
 S.jd={row,ok,id:a["ID"],c};
 $("#layer").innerHTML=`<div class="modal" data-close><div><h2>${ok?"承認":"却下"}しますか？</h2><dl class="kv"><dt>件名</dt><dd>${esc(a["件名"])}</dd><dt>金額（税抜）</dt><dd>${apAmt(a)}</dd><dt>申請者</dt><dd>${esc(a["申請者"])}</dd><dt>コメント</dt><dd>${esc(c)||"—"}</dd></dl><div class="acts"><button class="btn ${ok?"":"o"}" data-judgeok>${ok?"承認する":"却下する"}</button><button class="btn o" data-close>戻る</button></div></div></div>`;
}
async function doJudge(){
 const j=S.jd;if(!j||!isAdmin())return;
 try{
  const cur=await getRow(`承認!A${j.row}:I${j.row}`),v=(cur.values||[[]])[0];
  if((v[0]||"")!==j.id||(v[8]||"申請中")!=="申請中"){$("#layer").innerHTML="";S.jd=null;toast("この申請はすでに更新されています。最新を読み込みます");return load()}
  await putRow(`承認!I${j.row}:L${j.row}`,[j.ok?"承認":"却下",S.user,nowStr(),j.c]);
  $("#layer").innerHTML="";S.jd=null;toast(j.ok?"承認しました":"却下しました");await load();
 }catch(e){toast(failMsg(e))}
}
function vStock(){
 const sum=stockSum(),q=S.sk.q,cat=S.sk.cat||"all",cc=r=>r["分類"]||"その他";
 const catOf=k=>(sum[k]&&sum[k].cat)||"その他";
 const items=Object.entries(sum).filter(([k])=>(!q||k.includes(q))&&(cat==="all"||catOf(k)===cat)).sort((a,b)=>a[0]>b[0]?1:-1);
 const hist=[...D().stock].reverse().filter(r=>(!q||(r["品目"]||"").includes(q))&&(cat==="all"||(r["分類"]||catOf(r["品目"]))===cat)).slice(0,60);
 const cnt=c=>Object.keys(sum).filter(k=>catOf(k)===c).length;
 const tabs=`<div class="sel" style="flex-wrap:wrap"><button class="btn ${cat==="all"?"":"o"} sm" data-skc="all">すべて ${Object.keys(sum).length}</button>${STK_CAT.map(c=>`<button class="btn ${cat===c?"":"o"} sm" data-skc="${esc(c)}">${c==="チラシ"?"📄 ":c==="ポスター"?"🖼️ ":c==="NFCタグ・グッズ"?"🏷️ ":"📦 "}${esc(c)} ${cnt(c)}</button>`).join("")}</div>`;
 return tabs+`<div class="sel"><button class="btn" data-form="stock" data-cat="${cat==="all"?"":esc(cat)}">＋ 入庫・出庫を記入</button><input id="skq" placeholder="品目で検索" value="${esc(q)}"><span class="note" style="margin:0">入庫・出庫・棚卸調整を記録すると、現在庫を自動で計算します。</span></div>
 <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,3fr)"><div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>分類</th><th>品目</th><th>現在庫</th><th>最終記入</th><th></th></tr></thead><tbody>${items.map(([k,o])=>`<tr><td>${pill(catOf(k),"p-b")}</td><td>${esc(k)}</td><td><b style="color:${o.n<0?"var(--crit)":"inherit"}">${o.n}</b></td><td>${esc(o.last)}</td><td><button class="btn o sm" style="white-space:nowrap" data-form="stock" data-item="${esc(k)}" data-cat="${esc(catOf(k))}">記入</button></td></tr>`).join("")||'<tr><td colspan="5" class="lock">まだ記録がありません。最初の入庫を記入してください。</td></tr>'}</tbody></table></div>
 <div class="card wrap" style="padding:0;max-height:60vh"><table class="tbl"><thead><tr><th>日時</th><th>分類</th><th>品目</th><th>区分</th><th>数量</th><th>案件・場所</th><th>記入者</th></tr></thead><tbody>${hist.map(r=>`<tr><td style="white-space:nowrap">${esc(r["日時"])}</td><td style="white-space:nowrap">${esc(r["分類"]||catOf(r["品目"]))}</td><td style="white-space:nowrap">${esc(r["品目"])}</td><td>${pill(r["区分"]||"—",{"入庫":"p-g","出庫":"p-w","棚卸調整":"p-b"}[r["区分"]]||"p-n")}</td><td>${esc(r["数量"])}</td><td><div class="clip" style="min-width:120px">${esc(r["案件・保管場所"])}</div></td><td>${esc((r["記入者"]||"").split("@")[0])}</td></tr>`).join("")||'<tr><td colspan="7" class="lock">履歴はありません</td></tr>'}</tbody></table></div></div>`;
}
function vSales(){
 const f=S.sl,R=D().sales,sp=s=>({"新規":"p-n","接触済":"p-b","提案中":"p-w","見積提出":"p-w","受注":"p-g","見送り":"p-r"}[s]||"p-n");
 const rows=[...R].reverse().filter(r=>(f.st==="all"||r["ステータス"]===f.st)&&(!f.q||((r["相手（氏名・陣営）"]||"")+(r["地域・選挙"]||"")+(r["担当"]||"")).includes(f.q)));
 const open=R.filter(r=>!["受注","見送り"].includes(r["ステータス"]));
 return `<p class="note" style="margin:0 0 10px">${SL_ST.map(s=>`${s} ${R.filter(r=>r["ステータス"]===s).length}`).join("　／　")}　｜　進行中の見込み ${yen(open.reduce((t,r)=>t+(num(r["見込み金額（税抜・円）"])||0),0))}</p>
 <div class="sel"><button class="btn" data-form="sales">＋ 追加する</button><input id="slq" placeholder="相手・地域・担当で検索" value="${esc(f.q)}"><select id="sls"><option value="all">すべてのステータス</option>${SL_ST.map(s=>`<option ${f.st===s?"selected":""}>${s}</option>`).join("")}</select><span class="note" style="margin:0">${rows.length}件。行を押すと更新できます。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>相手</th><th>区分</th><th>地域・選挙</th><th>ステータス</th><th>次のアクション</th><th>期限</th><th>見込み金額</th><th>担当</th></tr></thead><tbody>${rows.map(r=>`<tr class="row" data-sales="${r._row}"><td><div class="clip">${esc(r["相手（氏名・陣営）"])}</div><div class="lock">${esc(r["立場"])}</div></td><td>${esc(r["区分"])}</td><td><div class="clip" style="min-width:120px">${esc(r["地域・選挙"])}</div></td><td>${pill(r["ステータス"]||"—",sp(r["ステータス"]))}</td><td><div class="clip">${esc(r["次のアクション"])}</div></td><td>${dueP(dateOf(r["期限"]))||"—"}</td><td>${num(r["見込み金額（税抜・円）"])?yen(num(r["見込み金額（税抜・円）"])):"—"}</td><td>${esc(r["担当"])}</td></tr>`).join("")||'<tr><td colspan="8" class="lock">まだありません。右上の「追加する」から記入してください。</td></tr>'}</tbody></table></div>`;
}
function openSales(row){
 const r=D().sales.find(x=>x._row===row);if(!r)return;
 openForm("salesEdit",{"ステータス":r["ステータス"],"次のアクション":r["次のアクション"],"期限":r["期限"],"見込み金額（税抜・円）":r["見込み金額（税抜・円）"],"担当":r["担当"],"メモ":r["メモ"]},{row,a:r["登録日時"],b:r["相手（氏名・陣営）"],by:r["記入者"]||S.user});
 const h=$("#layer h2");if(h)h.textContent=r["相手（氏名・陣営）"]+" を更新";
}

/* ---- カレンダー ---- */
const CAL_K={task:["✅","タスク","c-t"],pj:["📁","案件","c-p"],sl:["🗳️","ろかぽり営業","c-s"]};
function calItems(){
 const out=[],P=D();
 P.tasks.filter(isOpen).forEach(t=>{const d=dateOf(t["期限"]);if(d)out.push({d,k:"task",t:(t["案件名"]?"["+t["案件名"].slice(0,10)+"] ":"")+(t["タスク"]||""),who:t["担当"]})});
 P.projects.filter(p=>p["ステージ"]!=="完了").forEach(p=>{const d=dateOf(p["期限"]);if(d)out.push({d,k:"pj",t:p["案件名"],who:p["担当"],sub:p["次のアクション"]})});
 P.sales.filter(r=>!["受注","見送り"].includes(r["ステータス"])).forEach(r=>{const d=dateOf(r["期限"]);if(d)out.push({d,k:"sl",t:r["相手（氏名・陣営）"],who:r["担当"],sub:r["次のアクション"]})});
 return out;
}
const dkey=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
function calState(){if(!S.cal){const n=today();S.cal={y:n.getFullYear(),m:n.getMonth(),show:{task:true,pj:true,sl:true}}}return S.cal}
function vCalendar(){
 const c=calState(),all=calItems().filter(x=>c.show[x.k]),by={};
 all.forEach(x=>{(by[dkey(x.d)]=by[dkey(x.d)]||[]).push(x)});
 const first=new Date(c.y,c.m,1),start=new Date(c.y,c.m,1-first.getDay()),tk=dkey(today());
 let cells="";
 for(let i=0;i<42;i++){
  const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),k=dkey(d),it=by[k]||[],out=d.getMonth()!==c.m;
  cells+=`<div class="cd ${out?"out":""} ${k===tk?"today":""} ${d.getDay()===0?"sun":""} ${d.getDay()===6?"sat":""}" data-day="${k}"><b>${d.getDate()}</b>${it.slice(0,3).map(x=>`<span class="chip ${CAL_K[x.k][2]}">${CAL_K[x.k][0]} ${esc(x.t)}</span>`).join("")}${it.length>3?`<small>ほか${it.length-3}件</small>`:""}</div>`;
 }
 return `<div class="sel"><button class="btn o" data-calnav="-1">◀ 前の月</button><b style="font-size:18px;min-width:120px;text-align:center">${c.y}年${c.m+1}月</b><button class="btn o" data-calnav="1">次の月 ▶</button><button class="btn" data-calnav="0">今日へ</button>${Object.entries(CAL_K).map(([k,v])=>`<label class="chk"><input type="checkbox" data-calk="${k}" ${c.show[k]?"checked":""}>${v[0]} ${v[1]}</label>`).join("")}</div>
 <div class="card cal"><div class="cw"><span class="sun">日</span><span>月</span><span>火</span><span>水</span><span>木</span><span>金</span><span class="sat">土</span></div><div class="cg">${cells}</div></div><p class="note">期限が入っている未完了のタスク・進行中の案件・ろかぽり営業を表示します。日付を押すと一覧が出ます。</p>`;
}
function openDay(k){
 const it=calItems().filter(x=>dkey(x.d)===k),d=dateOf(k);
 $("#layer").innerHTML=`<div class="modal" data-close><div><h2>📅 ${d.getMonth()+1}月${d.getDate()}日の予定</h2>${it.map(x=>`<div class="todo" style="align-items:flex-start"><span><span class="chip ${CAL_K[x.k][2]}">${CAL_K[x.k][0]} ${CAL_K[x.k][1]}</span><br><b>${esc(x.t)}</b><br><span class="lock">${esc(x.who||"")}${x.sub?"／"+esc(x.sub):""}</span></span></div>`).join("")||'<p class="lock">この日の予定はありません。</p>'}<div class="acts"><button class="btn" data-close>閉じる</button></div></div></div>`;
}

const VIEWS={calendar:vCalendar,dashboard:vDashboard,projects:vProjects,leads:vLeads,tasks:vTasks,sales:vSales,approvals:vApprovals,stock:vStock,admin:vAdmin};

function gateView(){
 const st=S.status==="stopped";
 return `<div class="login"><div class="card"><div class="brand" style="justify-content:center"><i>🌉</i><div style="text-align:left"><b>Local Bridge Works</b><small>社内統合システム（仮称）</small></div></div><h2 style="margin:12px 0">${st?"このアカウントは利用停止中です":"アカウントの承認待ちです"}</h2><p>${st?"利用したい場合は、代表の滝本に連絡してください。":"利用申請を送りました。代表が承認すると、自動で使えるようになります（この画面は1分ごとに確認します）。急ぐときは滝本に連絡してください。"}</p><p class="note">ログイン中: ${esc(S.user)}</p><button class="btn o" id="logoutBtn">ログアウト</button></div></div>`;
}
function loginView(){
 const m={noconfig:"設定ファイル（config.js）に、GoogleのOAuthクライアントIDがまだ入っていません。README の手順で設定してください。",denied:"このアカウントには、スプレッドシートの閲覧権限がありません。管理者に、シートの共有を依頼してください。",error:S.msg,expired:S.msg,login:S.msg}[S.status]||"";
 return `<div class="login"><div class="card"><div class="brand" style="justify-content:center"><i>🌉</i><div style="text-align:left"><b>Local Bridge Works</b><small>社内統合システム（仮称）</small></div></div><p style="margin:12px 0">会社のGoogleアカウントでログインしてください。スプレッドシートを見られる人だけが使えます。</p>${m?`<p class="lock" style="color:var(--crit)">${esc(m)}</p>`:""}${S.status==="noconfig"?"":`<button class="btn" id="loginBtn">Googleでログイン</button>`}${S.status==="denied"?`<p class="note">ログイン中: ${esc(S.user)} <button class="btn o sm" id="logoutBtn">別のアカウントで入る</button></p>`:""}</div></div>`;
}
function render(){
 const root=$("#root");
 if(!S.token||S.status==="denied"||S.status==="noconfig"){root.innerHTML=loginView();return}
 if(S.status==="pending"||S.status==="stopped"){root.innerHTML=gateView();return}
 if(S.view==="admin"&&!isAdmin())S.view="dashboard";
 const ok=S.data;
 root.innerHTML=`<div class="app"><nav class="side"><div class="brand"><i>🌉</i><div><b>Local Bridge Works</b><small>社内統合システム（仮称）</small></div></div>${navHtml()}<div class="grp">データ</div><a class="nav" href="${SHEET_URL}" target="_blank" rel="noopener" style="text-decoration:none">スプレッドシートを開く</a></nav>
 <div class="main"><header class="top"><h1>${TITLE[S.view]}</h1><span class="who">更新 ${esc(fmtAt())}${S.status==="busy"?"（読み込み中…）":""} <button class="btn o sm" id="reload">今すぐ更新</button></span><span class="who">${esc(S.user)} <button class="btn o sm" id="logoutBtn">ログアウト</button></span></header>
 <main class="body" id="view">${S.status==="expired"?`<div class="banner"><span>${esc(S.msg)}</span><button class="btn sm" id="loginBtn">再ログイン</button></div>`:""}${S.status==="error"&&S.msg?`<div class="banner"><span>${esc(S.msg)}</span></div>`:""}${ok?VIEWS[S.view]():'<div class="card">読み込み中…</div>'}</main></div></div>`;
}
function go(v){S.view=v;setTimeout(()=>beat(true),0);location.hash=v;render();const b=$("#view");if(b)b.scrollTop=0}
function keep(id){const e=$("#"+id);if(e){e.focus();try{e.setSelectionRange(e.value.length,e.value.length)}catch(_){}}}
function copy(t){try{navigator.clipboard.writeText(t).then(()=>toast("コピーしました。Slackに貼り付けてください"),()=>toast("コピーできませんでした"))}catch(_){toast("コピーできませんでした")}}

document.addEventListener("click",e=>{
 const t=e.target,q=s=>t.closest(s);let m;
 if(t.classList.contains("modal")||(t.dataset.close!==undefined&&t.tagName==="BUTTON")){$("#layer").innerHTML="";return}
 if(m=q("[data-calnav]")){const c=calState(),v=+m.dataset.calnav;if(v===0){const n=today();c.y=n.getFullYear();c.m=n.getMonth()}else{c.m+=v;if(c.m<0){c.m=11;c.y--}if(c.m>11){c.m=0;c.y++}}render();return}
 if(m=q("[data-day]")){openDay(m.dataset.day);return}
 if(m=q("[data-acc]")){const [r,st]=m.dataset.acc.split(":");doAcc(+r,st);return}
 if(t.id==="fsubmit"){submitForm();return}
 if(q("[data-judgeok]")){doJudge();return}
 if(m=q("[data-judge]")){askJudge(+m.dataset.row,m.dataset.judge==="ok");return}
 if(m=q("[data-skc]")){S.sk.cat=m.dataset.skc;render();return}
 if(m=q("[data-form]")){const it=m.dataset.item,ct=m.dataset.cat;openForm(m.dataset.form,it?{"品目":it,"分類":ct}:ct?{"分類":ct}:{"担当":(S.user||"").split("@")[0]});return}
 if(m=q("[data-sales]")){openSales(+m.dataset.sales);return}
 if(m=q("[data-copyap]")){const a=D().approvals.find(x=>x._row===+m.dataset.copyap);if(a)copy(`*承認依頼*（${a["種別"]}）\n件名: ${a["件名"]}\n金額: ${apAmt(a)}\n申請者: ${a["申請者"]}\n${SHEET_URL}#gid=7001`);return}
 if(m=q("[data-ap]")){openAp(+m.dataset.ap);return}
 if(t.id==="loginBtn"){login();return}
 if(t.id==="logoutBtn"){logout();return}
 if(t.id==="reload"){load();return}
 if(m=q("[data-go]")){go(m.dataset.go);return}
 if(m=q("[data-sp]")){const k=m.dataset.sp;S.pj.d=S.pj.sort===k?-S.pj.d:1;S.pj.sort=k;render();return}
 if(m=q("[data-sl]")){const k=m.dataset.sl;S.ld.d=S.ld.sort===k?-S.ld.d:1;S.ld.sort=k;render();return}
 if(m=q("[data-pj]")){openPj(+m.dataset.pj);return}
 if(q("[data-copy]")){copy(summaryText());return}
 if(m=q("[data-copypj]")){const p=D().projects[+m.dataset.copypj];copy(`*${p["案件名"]}*（${p["ステージ"]}）\n次のアクション: ${p["次のアクション"]}\n期限: ${p["期限"]||"なし"}`);return}
});
document.addEventListener("input",e=>{const t=e.target;
 if(t.id==="pjq"){S.pj.q=t.value;render();keep("pjq")}
 if(t.id==="ldq"){S.ld.q=t.value;render();keep("ldq")}
 if(t.id==="tkq"){S.tk.q=t.value;render();keep("tkq")}
 if(t.id==="slq"){S.sl.q=t.value;render();keep("slq")}
 if(t.id==="skq"){S.sk.q=t.value;render();keep("skq")}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.id==="pjs"){S.pj.st=t.value;render()}if(t.id==="pjk"){S.pj.kb=t.value;render()}
 if(t.id==="lds"){S.ld.st=t.value;render()}if(t.id==="ldp"){S.ld.pr=t.value;render()}
 if(t.dataset&&t.dataset.calk){calState().show[t.dataset.calk]=t.checked;render()}if(t.id==="sls"){S.sl.st=t.value;render()}if(t.id==="apw"){S.ap.who=t.value;render()}
 if(t.id==="tks"){S.tk.st=t.value;render()}if(t.id==="tkw"){S.tk.who=t.value;render()}});
addEventListener("hashchange",()=>{const h=location.hash.slice(1);if(VIEWS[h]&&h!==S.view){S.view=h;render()}});
{const h=location.hash.slice(1);if(VIEWS[h])S.view=h}
render();initAuth();
