"use strict";
const CFG=window.LB_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const yen=n=>"¥"+n.toLocaleString("ja-JP");
const SHEET_URL="https://docs.google.com/spreadsheets/d/"+CFG.SHEET_ID+"/edit";
const RANGES={projects:"案件一覧!A1:M200",tasks:"タスク!A1:I500",leads:"リード!A1:L500",approvals:"承認!A1:L1000",stock:"在庫!A1:H2000",sales:"ろかぽり営業!A1:N1000",accounts:"アカウント!A1:F1000",presence:"在席!A1:F500",billing:"請求!A1:L1000",works:"制作物!A1:K1000",limits:"在庫下限!A1:D500",daily:"日報!A1:G3000",history:"履歴!A1:E3000"};
const STK_CAT=["チラシ","ポスター","NFCタグ・グッズ","その他"];
const ROWTABLES=["tasks","approvals","stock","sales","accounts","presence","billing","works","limits","daily","history"];
const WK_ST=["素材待ち","制作中","確認中","納品"],WK_KIND=["動画","ポスター","チラシ","SNS投稿","その他"];
const DROP={projects:[],tasks:["カレンダー予定ID"],leads:["担当者","メール","名刺枚数"]};
const S={view:"dashboard",data:null,user:"",token:"",exp:0,status:"login",msg:"",at:null,
 pj:{q:"",st:"all",kb:"all",sort:"期限",d:1},sl:{q:"",st:"all"},cal:null,sk:{q:""},ap:{who:"me"},jd:null,ld:{q:"",st:"all",pr:"all",sort:"優先度",d:1},tk:{st:"open",who:"all",q:""}};
const NAVG=[["案件・営業",[["dashboard","📊 ダッシュボード"],["projects","📁 案件一覧"],["leads","🤝 営業リード"],["sales","🗳️ ろかぽり営業"],["tasks","✅ タスク"],["alltasks","🏢 全社タスク"],["calendar","📅 カレンダー"]]],["業務",[["approvals","📝 承認"],["stock","📦 在庫管理"],["billing","💰 請求・入金"],["works","🎬 制作物"],["daily","📓 日報"]]]];
const ADMINNAV=["admin","👑 管理（admin）"],ADMINNAV2=["history","🕘 変更履歴"];
const TITLE={};NAVG.forEach(g=>g[1].forEach(([k,l])=>TITLE[k]=l));TITLE.admin=ADMINNAV[1];TITLE.history=ADMINNAV2[1];TITLE.search="🔎 検索結果";

S.al={st:"open",dept:"all",who:"all",q:""};S.bl={st:"unpaid"};S.dy={range:"7"};S.wk={who:"all"};S.hs={q:"",tab:"all"};S.gq="";
const D=()=>Object.assign({alltasks:[],projects:[],tasks:[],leads:[],approvals:[],stock:[],sales:[],accounts:[],presence:[],billing:[],works:[],limits:[],daily:[],history:[]},S.data||{});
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
  const k=Object.keys(RANGES).filter(x=>x!=="history"||isAdmin());
  const q=k.map(x=>"ranges="+encodeURIComponent(RANGES[x])).join("&");
  const r=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${CFG.SHEET_ID}/values:batchGet?${q}`,{headers:{Authorization:"Bearer "+S.token}});
  if(r.status===401){S.status="expired";S.msg="ログインの有効期限が切れました。";return render()}
  if(r.status===403||r.status===404){S.status="denied";S.data=null;return render()}
  if(!r.ok)throw new Error(r.status);
  const j=await r.json();
  const d={};k.forEach((key,i)=>d[key]=ROWTABLES.includes(key)?toRows((j.valueRanges[i]||{}).values):toObjs((j.valueRanges[i]||{}).values,DROP[key]));
  try{const r2=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${CFG.COMPANY_SHEET_ID}/values/${encodeURIComponent("タスク!A1:I600")}`,{headers:{Authorization:"Bearer "+S.token}});d.alltasks=r2.ok?toRows((await r2.json()).values):((S.data&&S.data.alltasks)||[]);S.allErr=!r2.ok}catch(_){d.alltasks=(S.data&&S.data.alltasks)||[];S.allErr=true}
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
 return adminAlert()+extraAlerts()+`<div class="grid kpis">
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
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>期限</th><th>案件</th><th>タスク</th><th>担当</th><th>状態</th><th></th></tr></thead><tbody>${rows.map(t=>`<tr><td>${dueP(dateOf(t["期限"]))||esc(t["期限"])}<div class="lock">${esc(t["時刻"])}</div></td><td><div class="clip">${esc(t["案件名"])}</div></td><td><div class="clip" style="min-width:260px">${esc(t["タスク"])}</div></td><td>${esc(t["担当"])}</td><td>${pill(t["状態"]||"—",sp(t["状態"]))}</td><td style="white-space:nowrap"><button class="btn o sm" data-tedit="main:${t._row}">編集</button>${isOpen(t)?` <button class="btn sm" data-tdone="main:${t._row}">完了</button>`:""}</td></tr>`).join("")||'<tr><td colspan="6" class="lock">該当するタスクがありません</td></tr>'}</tbody></table></div><p class="note">「編集」「完了」で更新できます（スプレッドシートにも反映されます）。</p>`;
}

function vAllTasks(){
 const f=S.al,T=D().alltasks;
 let rows=T.filter(t=>(f.st==="all"||(f.st==="open"?isOpen(t):t["状態"]===f.st))&&(f.dept==="all"||t["部署"]===f.dept)&&(f.who==="all"||(t["担当"]||"").includes(f.who))&&(!f.q||((t["部署"]||"")+(t["テーマ"]||"")+(t["タスク"]||"")+(t["メモ"]||"")).includes(f.q)));
 rows=[...rows].sort((a,b)=>(dateOf(a["期限"])||new Date(9e12))-(dateOf(b["期限"])||new Date(9e12)));
 const sp=s=>({"完了":"p-g","対応中":"p-b","未着手":"p-w","不要":"p-n"}[s]||"p-n");
 const who=[...new Set(T.flatMap(t=>(t["担当"]||"").split(/[・,、]/).map(x=>x.trim()).filter(Boolean)))];
 const warn=S.allErr?'<p class="note" style="color:#c0392b">全社タスク管理シートを読み込めませんでした（閲覧権限がない可能性があります）。管理者に確認してください。</p>':"";
 return warn+`<div class="sel"><input id="atq" placeholder="部署・テーマ・タスクで検索" value="${esc(f.q)}"><select id="atd"><option value="all">全部署</option>${uniq(T,"部署").map(s=>`<option ${f.dept===s?"selected":""}>${esc(s)}</option>`).join("")}</select><select id="ats"><option value="open" ${f.st==="open"?"selected":""}>未完了（未着手・対応中）</option><option value="all" ${f.st==="all"?"selected":""}>すべて</option>${["完了","不要"].map(s=>`<option ${f.st===s?"selected":""}>${s}</option>`).join("")}</select><select id="atw"><option value="all">全員</option>${who.map(s=>`<option ${f.who===s?"selected":""}>${esc(s)}</option>`).join("")}</select><span class="note" style="margin:0">${rows.length}件。期限の近い順。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>期限</th><th>部署</th><th>テーマ</th><th>タスク</th><th>担当</th><th>状態</th><th></th></tr></thead><tbody>${rows.map(t=>`<tr><td>${dueP(dateOf(t["期限"]))||esc(t["期限"])}</td><td><div class="clip">${esc(t["部署"])}</div></td><td><div class="clip">${esc(t["テーマ"])}</div></td><td><div class="clip" style="min-width:260px">${esc(t["タスク"])}</div></td><td>${esc(t["担当"])}</td><td>${pill(t["状態"]||"—",sp(t["状態"]))}</td><td style="white-space:nowrap"><button class="btn o sm" data-tedit="all:${t._row}">編集</button>${isOpen(t)?` <button class="btn sm" data-tdone="all:${t._row}">完了</button>`:""}</td></tr>`).join("")||'<tr><td colspan="7" class="lock">該当するタスクがありません</td></tr>'}</tbody></table></div><p class="note">全社タスク管理シートの内容です。「編集」「完了」で更新できます（編集権限が必要です）。</p>`;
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
const rawAppend=(tab,row)=>api(`/values/${enc(tab+"!A1")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:[row]})});
const rawPut=(a1,row)=>api(`/values/${enc(a1)}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[row]})});
const logSkip=["在席","履歴"];
function logw(tab,op,text){if(logSkip.includes(tab))return;rawAppend("履歴",[nowStr(),S.user,tab,op,cut(text,300)]).catch(()=>{})}
const appendRow=async(tab,row)=>{const r=await rawAppend(tab,row);logw(tab,"追加",row.filter(x=>x!=="").join(" / "));return r};
const putRow=async(a1,row)=>{const r=await rawPut(a1,row);logw(a1.split("!")[0],"更新",a1.split("!")[1]+" → "+row.filter(x=>x!=="").join(" / "));return r};
const todayStr=()=>{const d=today();return `${d.getFullYear()}/${p2(d.getMonth()+1)}/${p2(d.getDate())}`};
const getRow=a1=>api(`/values/${enc(a1)}`);
const failMsg=e=>e.message==="noedit-all"?"全社タスク管理シートの編集権限がありません。管理者に編集権限を依頼してください。":e.message==="noedit"?"書き込み権限がありません。管理者にスプレッドシートの編集権限を依頼してください。":e.message==="expired"?"ログインの有効期限が切れました。再ログインしてください。":"保存できませんでした。もう一度お試しください。";
const cut=(v,n)=>String(v==null?"":v).slice(0,n||1000);

const SL_ST=["新規","接触済","提案中","見積提出","受注","見送り"];
const WD="日月火水木金土";
const dowStr=v=>{const m=String(v||"").match(/(\d{4})-(\d{1,2})-(\d{1,2})/);if(!m)return String(v||"");const d=new Date(+m[1],m[2]-1,+m[3]);return `${m[1]}/${p2(+m[2])}/${p2(+m[3])}(${WD[d.getDay()]})`};
const TASKSHEET={main:{id:()=>CFG.SHEET_ID,label:"タスク"},all:{id:()=>CFG.COMPANY_SHEET_ID,label:"全社タスク"}};
async function tkApi(sk,path,opt){
 if(Date.now()>S.exp){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 const r=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+TASKSHEET[sk].id()+path,Object.assign({headers:{Authorization:"Bearer "+S.token,"Content-Type":"application/json"}},opt||{}));
 if(r.status===401){S.status="expired";render();throw new Error("expired")}
 if(r.status===403)throw new Error(sk==="all"?"noedit-all":"noedit");
 if(!r.ok)throw new Error("http"+r.status);return r.json();
}
const tkPut=(sk,a1,row)=>tkApi(sk,`/values/${enc("タスク!"+a1)}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[row]})});
const FORMS={
 taskEdit:{title:"タスクを更新する",btn:"保存する",req:["タスク"],
  fields:[["状態","select",["未着手","対応中","完了","不要"]],["期限","date"],["タスク","area"],["担当","text"],["メモ","area"]],
  save:async(v,ctx)=>{
   const cur=await tkApi(ctx.sk,`/values/${enc("タスク!A"+ctx.row+":I"+ctx.row)}`),c=(cur.values||[[]])[0];
   if((c[3]||"")!==ctx.task)throw new Error("stale");
   const nd=v["期限"]?dowStr(v["期限"]):(c[0]||"");
   await tkPut(ctx.sk,`A${ctx.row}`,[nd]);
   await tkPut(ctx.sk,`D${ctx.row}:F${ctx.row}`,[cut(v["タスク"],500),cut(v["担当"],100),v["状態"]]);
   await tkPut(ctx.sk,`I${ctx.row}`,[cut(v["メモ"],1000)]);
   logw(TASKSHEET[ctx.sk].label,"更新",`${cut(v["タスク"],60)} → ${v["状態"]}`);
  }},
 approval:{title:"承認を申請する",btn:"申請する",req:["件名"],
  fields:[["種別","select",["見積・請求書","経費・支払い","制作物の公開・納品","案件のステージ変更・受注"]],["件名","text"],["関連案件","pj"],["金額（税抜・円）","text"],["内容・リンク","area"]],
  save:v=>appendRow("承認",["AP-"+stamp(),nowStr(),v["種別"],cut(v["件名"],200),v["関連案件"],numOrEmpty(v["金額（税抜・円）"]),S.user,cut(v["内容・リンク"],2000)])},
 stock:{title:"在庫を記入する",btn:"記入する",req:["品目","数量"],
  fields:[["分類","select",STK_CAT],["品目","item"],["区分","select",["入庫","出庫","棚卸調整"]],["数量","text"],["案件・保管場所","text"],["メモ","text"]],
  check:v=>{const q=num(v["数量"]);if(isNaN(q)||q===0)return "数量は0以外の数字で入力してください。";if(v["区分"]!=="棚卸調整"&&q<0)return "入庫・出庫の数量はプラスで入力してください（棚卸調整のみマイナス可）。";return ""},
  save:v=>appendRow("在庫",[nowStr(),cut(v["品目"],100),v["区分"],num(v["数量"]),cut(v["案件・保管場所"],200),S.user,cut(v["メモ"],500),v["分類"]])},
 billing:{title:"請求を登録する",btn:"登録する",req:["請求先","金額（税抜・円）"],
  fields:[["案件名","pj"],["請求先","text"],["請求番号","text"],["金額（税抜・円）","text"],["発行日","date"],["入金予定日","date"],["メモ","area"]],
  check:v=>isNaN(num(v["金額（税抜・円）"]))?"金額は数字で入力してください。":"",
  save:v=>appendRow("請求",["BL-"+stamp(),nowStr(),v["案件名"],cut(v["請求先"],200),cut(v["請求番号"],50),num(v["金額（税抜・円）"]),slash(v["発行日"]),slash(v["入金予定日"]),"","未入金",S.user,cut(v["メモ"],1000)])},
 paid:{title:"入金を記録する",btn:"入金済みにする",req:["入金日"],
  fields:[["入金日","date"]],
  save:async(v,ctx)=>{const cur=await getRow(`請求!A${ctx.row}:J${ctx.row}`),c=(cur.values||[[]])[0];if((c[0]||"")!==ctx.id||(c[9]||"")==="入金済")throw new Error("stale");return putRow(`請求!I${ctx.row}:J${ctx.row}`,[slash(v["入金日"]),"入金済"])}},
 work:{title:"制作物を追加",btn:"追加する",req:["制作物名"],
  fields:[["案件名","pj"],["制作物名","text"],["種別","select",WK_KIND],["ステージ","select",WK_ST],["担当","text"],["期限","date"],["メモ","area"]],
  save:v=>appendRow("制作物",["WK-"+stamp(),nowStr(),v["案件名"],cut(v["制作物名"],200),v["種別"],v["ステージ"],cut(v["担当"],100),slash(v["期限"]),cut(v["メモ"],1000),S.user,nowStr()])},
 workEdit:{title:"制作物を更新",btn:"更新する",req:[],
  fields:[["ステージ","select",WK_ST],["担当","text"],["期限","date"],["メモ","area"]],
  save:async(v,ctx)=>{const cur=await getRow(`制作物!A${ctx.row}:A${ctx.row}`);if((((cur.values||[[]])[0])||[])[0]!==ctx.id)throw new Error("stale");return putRow(`制作物!F${ctx.row}:K${ctx.row}`,[v["ステージ"],cut(v["担当"],100),slash(v["期限"]),cut(v["メモ"],1000),ctx.by,nowStr()])}},
 limit:{title:"在庫の下限を設定",btn:"設定する",req:["品目","最低数"],
  fields:[["品目","item"],["最低数","text"]],
  check:v=>{const q=num(v["最低数"]);return isNaN(q)||q<0?"最低数は0以上の数字で入力してください。":""},
  save:v=>{const ex=D().limits.find(r=>r["品目"]===v["品目"]),row=[cut(v["品目"],100),num(v["最低数"]),nowStr(),S.user];return ex?putRow(`在庫下限!A${ex._row}:D${ex._row}`,row):appendRow("在庫下限",row)}},
 daily:{title:"日報を書く",btn:"保存する",req:["今日やったこと"],
  fields:[["今日やったこと","area"],["明日やること","area"],["困りごと","area"]],
  save:v=>{const d=todayStr(),ex=D().daily.find(r=>(r["メール"]||"").toLowerCase()===(S.user||"").toLowerCase()&&slash(r["日付"])===d),row=[d,S.user,(S.user||"").split("@")[0],cut(v["今日やったこと"],3000),cut(v["明日やること"],3000),cut(v["困りごと"],3000),nowStr()];return ex?putRow(`日報!A${ex._row}:G${ex._row}`,row):appendRow("日報",row)}},
 sales:{title:"ろかぽり営業を追加",btn:"追加する",req:["相手（氏名・陣営）"],
  fields:[["相手（氏名・陣営）","text"],["区分","select",["候補者・予定候補者","現職議員","後援会・陣営","政党・団体","その他"]],["地域・選挙","text"],["選挙日","date"],["立場","select",["不明","現職","新人","元職"]],["ステータス","select",SL_ST],["次のアクション","text"],["期限","date"],["見込み金額（税抜・円）","text"],["担当","text"],["メモ","area"]],
  save:v=>appendRow("ろかぽり営業",[nowStr(),cut(v["相手（氏名・陣営）"],200),v["区分"],cut(v["地域・選挙"],200),v["立場"],v["ステータス"],cut(v["次のアクション"],500),slash(v["期限"]),numOrEmpty(v["見込み金額（税抜・円）"]),cut(v["担当"],100),cut(v["メモ"],2000),S.user,nowStr(),slash(v["選挙日"])])},
 salesEdit:{title:"ろかぽり営業を更新",btn:"更新する",req:[],
  fields:[["ステータス","select",SL_ST],["選挙日","date"],["次のアクション","text"],["期限","date"],["見込み金額（税抜・円）","text"],["担当","text"],["メモ","area"]],
  save:async(v,ctx)=>{
   const cur=await getRow(`ろかぽり営業!A${ctx.row}:B${ctx.row}`),c=(cur.values||[[]])[0];
   if((c[0]||"")!==ctx.a||(c[1]||"")!==ctx.b)throw new Error("stale");
   await putRow(`ろかぽり営業!N${ctx.row}`,[slash(v["選挙日"])]);return putRow(`ろかぽり営業!F${ctx.row}:M${ctx.row}`,[v["ステータス"],cut(v["次のアクション"],500),slash(v["期限"]),numOrEmpty(v["見込み金額（税抜・円）"]),cut(v["担当"],100),cut(v["メモ"],2000),ctx.by,nowStr()]);
  }}
};
const limOf=k=>{const r=D().limits.find(x=>x["品目"]===k);return r?num(r["最低数"]):NaN};
const lowItems=()=>Object.entries(stockSum()).filter(([k,o])=>{const l=limOf(k);return !isNaN(l)&&o.n<l});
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
 return NAVG.map(([g,items])=>`<div class="grp">${g}</div>${items.map(btn).join("")}`).join("")+(isAdmin()?`<div class="grp">管理</div>${btn(ADMINNAV)}${btn(ADMINNAV2)}`:"")+presenceHtml();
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
 <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,3fr)"><div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>分類</th><th>品目</th><th>現在庫</th><th>下限</th><th>最終記入</th><th></th></tr></thead><tbody>${items.map(([k,o])=>`<tr><td>${pill(catOf(k),"p-b")}</td><td>${esc(k)}</td><td><b style="color:${o.n<0?"var(--crit)":"inherit"}">${o.n}</b></td><td>${(()=>{const l=limOf(k);return isNaN(l)?'<span class="lock">—</span>':o.n<l?pill("不足 "+l,"p-r"):l})()}</td><td>${esc(o.last)}</td><td><button class="btn o sm" style="white-space:nowrap" data-form="stock" data-item="${esc(k)}" data-cat="${esc(catOf(k))}">記入</button> <button class="btn o sm" style="white-space:nowrap" data-form="limit" data-item="${esc(k)}">下限</button></td></tr>`).join("")||'<tr><td colspan="6" class="lock">まだ記録がありません。最初の入庫を記入してください。</td></tr>'}</tbody></table></div>
 <div class="card wrap" style="padding:0;max-height:60vh"><table class="tbl"><thead><tr><th>日時</th><th>分類</th><th>品目</th><th>区分</th><th>数量</th><th>案件・場所</th><th>記入者</th></tr></thead><tbody>${hist.map(r=>`<tr><td style="white-space:nowrap">${esc(r["日時"])}</td><td style="white-space:nowrap">${esc(r["分類"]||catOf(r["品目"]))}</td><td style="white-space:nowrap">${esc(r["品目"])}</td><td>${pill(r["区分"]||"—",{"入庫":"p-g","出庫":"p-w","棚卸調整":"p-b"}[r["区分"]]||"p-n")}</td><td>${esc(r["数量"])}</td><td><div class="clip" style="min-width:120px">${esc(r["案件・保管場所"])}</div></td><td>${esc((r["記入者"]||"").split("@")[0])}</td></tr>`).join("")||'<tr><td colspan="7" class="lock">履歴はありません</td></tr>'}</tbody></table></div></div>`;
}
function vSales(){
 const f=S.sl,R=D().sales,sp=s=>({"新規":"p-n","接触済":"p-b","提案中":"p-w","見積提出":"p-w","受注":"p-g","見送り":"p-r"}[s]||"p-n");
 let rows=[...R].reverse().filter(r=>(f.st==="all"||r["ステータス"]===f.st)&&(!f.q||((r["相手（氏名・陣営）"]||"")+(r["地域・選挙"]||"")+(r["担当"]||"")).includes(f.q)));
 const elKey=r=>{const d=dateOf(r["選挙日"]);if(!d)return 9e15;const n=days(d);return n<0?8e15+(-n):n};
 const elP=r=>{const d=dateOf(r["選挙日"]);if(!d)return "—";const n=days(d);return n<0?pill(ymd(d)+"（終了）","p-n"):pill(ymd(d)+"（あと"+n+"日）",n<=30?"p-w":"p-b")};
 if(f.o==="el")rows=[...rows].sort((a,b)=>elKey(a)-elKey(b));
 const nxt=R.filter(r=>{const d=dateOf(r["選挙日"]);return d&&days(d)>=0}).sort((a,b)=>elKey(a)-elKey(b))[0];
 const open=R.filter(r=>!["受注","見送り"].includes(r["ステータス"]));
 return `<p class="note" style="margin:0 0 10px">${SL_ST.map(s=>`${s} ${R.filter(r=>r["ステータス"]===s).length}`).join("　／　")}　｜　進行中の見込み ${yen(open.reduce((t,r)=>t+(num(r["見込み金額（税抜・円）"])||0),0))}　｜　直近の選挙: ${nxt?esc(nxt["相手（氏名・陣営）"])+"（"+ymd(dateOf(nxt["選挙日"]))+"・あと"+days(dateOf(nxt["選挙日"]))+"日）":"—"}</p>
 <div class="sel"><button class="btn" data-form="sales">＋ 追加する</button><input id="slq" placeholder="相手・地域・担当で検索" value="${esc(f.q)}"><select id="sls"><option value="all">すべてのステータス</option>${SL_ST.map(s=>`<option ${f.st===s?"selected":""}>${s}</option>`).join("")}</select><select id="slo"><option value="new" ${f.o!=="el"?"selected":""}>登録が新しい順</option><option value="el" ${f.o==="el"?"selected":""}>選挙日が近い順</option></select><span class="note" style="margin:0">${rows.length}件。行を押すと更新できます。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>相手</th><th>区分</th><th>地域・選挙</th><th>ステータス</th><th>次のアクション</th><th>選挙日</th><th>期限</th><th>見込み金額</th><th>担当</th></tr></thead><tbody>${rows.map(r=>`<tr class="row" data-sales="${r._row}"><td><div class="clip">${esc(r["相手（氏名・陣営）"])}</div><div class="lock">${esc(r["立場"])}</div></td><td>${esc(r["区分"])}</td><td><div class="clip" style="min-width:120px">${esc(r["地域・選挙"])}</div></td><td>${pill(r["ステータス"]||"—",sp(r["ステータス"]))}</td><td><div class="clip">${esc(r["次のアクション"])}</div></td><td>${elP(r)}</td><td>${dueP(dateOf(r["期限"]))||"—"}</td><td>${num(r["見込み金額（税抜・円）"])?yen(num(r["見込み金額（税抜・円）"])):"—"}</td><td>${esc(r["担当"])}</td></tr>`).join("")||'<tr><td colspan="9" class="lock">まだありません。右上の「追加する」から記入してください。</td></tr>'}</tbody></table></div>`;
}
function openSales(row){
 const r=D().sales.find(x=>x._row===row);if(!r)return;
 openForm("salesEdit",{"選挙日":r["選挙日"],"ステータス":r["ステータス"],"次のアクション":r["次のアクション"],"期限":r["期限"],"見込み金額（税抜・円）":r["見込み金額（税抜・円）"],"担当":r["担当"],"メモ":r["メモ"]},{row,a:r["登録日時"],b:r["相手（氏名・陣営）"],by:r["記入者"]||S.user});
 const h=$("#layer h2");if(h)h.textContent=r["相手（氏名・陣営）"]+" を更新";
}

/* ---- カレンダー ---- */
const CAL_K={task:["✅","タスク","c-t"],pj:["📁","案件","c-p"],sl:["🗳️","ろかぽり営業","c-s"],el:["🗳️","選挙日","c-s"],wk:["🎬","制作物","c-t"],bl:["💰","入金予定","c-p"]};
function calItems(){
 const out=[],P=D();
 P.tasks.filter(isOpen).forEach(t=>{const d=dateOf(t["期限"]);if(d)out.push({d,k:"task",t:(t["案件名"]?"["+t["案件名"].slice(0,10)+"] ":"")+(t["タスク"]||""),who:t["担当"]})});
 P.projects.filter(p=>p["ステージ"]!=="完了").forEach(p=>{const d=dateOf(p["期限"]);if(d)out.push({d,k:"pj",t:p["案件名"],who:p["担当"],sub:p["次のアクション"]})});
 P.sales.filter(r=>!["受注","見送り"].includes(r["ステータス"])).forEach(r=>{const d=dateOf(r["期限"]);if(d)out.push({d,k:"sl",t:r["相手（氏名・陣営）"],who:r["担当"],sub:r["次のアクション"]})});
 P.sales.forEach(r=>{const d=dateOf(r["選挙日"]);if(d)out.push({d,k:"el",t:(r["相手（氏名・陣営）"]||"")+"（選挙）",who:r["担当"],sub:r["地域・選挙"]})});
 P.works.filter(r=>(r["ステージ"]||"")!=="納品").forEach(r=>{const d=dateOf(r["期限"]);if(d)out.push({d,k:"wk",t:r["制作物名"],who:r["担当"],sub:r["案件名"]})});
 P.billing.filter(r=>r["状態"]!=="入金済").forEach(r=>{const d=dateOf(r["入金予定日"]);if(d)out.push({d,k:"bl",t:(r["請求先"]||"")+" 入金予定",who:r["記入者"],sub:r["金額（税抜・円）"]?yen(num(r["金額（税抜・円）"])):""})});
 return out;
}
const dkey=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
function calState(){if(!S.cal){const n=today();S.cal={y:n.getFullYear(),m:n.getMonth(),show:{task:true,pj:true,sl:true,el:true,wk:true,bl:true}}}return S.cal}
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


function extraAlerts(){
 const out=[],td=today();
 const ov=D().billing.filter(r=>r["状態"]!=="入金済"&&(()=>{const d=dateOf(r["入金予定日"]);return d&&d<td})());
 if(ov.length)out.push([`入金期限を過ぎた請求が ${ov.length} 件あります（${yen(ov.reduce((t,r)=>t+(num(r["金額（税抜・円）"])||0),0))}）。`,"billing"]);
 const low=lowItems();
 if(low.length)out.push([`在庫が下限を下回っています: ${low.slice(0,4).map(([k])=>k).join("、")}${low.length>4?" ほか":""}`,"stock"]);
 return out.map(([t,v])=>`<div class="banner" style="background:#ffe9ee;color:var(--crit);border-color:#f6c4cf"><span>${esc(t)}</span><button class="btn sm" data-go="${v}">開く</button></div>`).join("");
}
function vBilling(){
 const f=S.bl,B=D().billing,td=today();
 const isPaid=r=>r["状態"]==="入金済",od=r=>!isPaid(r)&&(()=>{const d=dateOf(r["入金予定日"]);return d&&d<td})();
 const amt=r=>num(r["金額（税抜・円）"])||0,sum=l=>l.reduce((t,r)=>t+amt(r),0);
 const unp=B.filter(r=>!isPaid(r)),ov=unp.filter(od),m=td.getMonth(),y=td.getFullYear();
 const paidM=B.filter(r=>isPaid(r)&&(()=>{const d=dateOf(r["入金日"]);return d&&d.getMonth()===m&&d.getFullYear()===y})());
 let rows=B.filter(r=>f.st==="all"||(f.st==="unpaid"?!isPaid(r):isPaid(r)));
 rows=[...rows].sort((a,b)=>(dateOf(a["入金予定日"])||new Date(9e12))-(dateOf(b["入金予定日"])||new Date(9e12)));
 return `<div class="grid kpis"><div class="card kpi"><small>未入金</small><b>${unp.length}</b><span>${yen(sum(unp))}</span></div><div class="card kpi"><small>入金期限超過</small><b style="color:${ov.length?"var(--crit)":"inherit"}">${ov.length}</b><span>${yen(sum(ov))}</span></div><div class="card kpi"><small>今月の入金</small><b>${paidM.length}</b><span>${yen(sum(paidM))}</span></div><div class="card kpi"><small>登録した請求</small><b>${B.length}</b><span>全期間</span></div></div>
 <div class="sel"><button class="btn" data-form="billing">＋ 請求を登録</button><select id="bls"><option value="unpaid" ${f.st==="unpaid"?"selected":""}>未入金</option><option value="paid" ${f.st==="paid"?"selected":""}>入金済み</option><option value="all" ${f.st==="all"?"selected":""}>すべて</option></select><span class="note" style="margin:0">承認された請求書をここに登録して、入金まで追います。期限を過ぎると赤で出ます。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>請求先</th><th>案件</th><th>請求番号</th><th>金額（税抜）</th><th>発行日</th><th>入金予定</th><th>状態</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r["請求先"])}</td><td><div class="clip" style="min-width:100px">${esc(r["案件名"])}</div></td><td>${esc(r["請求番号"])}</td><td>${amt(r)?yen(amt(r)):"—"}</td><td>${esc(ymd(dateOf(r["発行日"])))||"—"}</td><td>${isPaid(r)?"—":(dueP(dateOf(r["入金予定日"]))||"—")}</td><td>${isPaid(r)?pill("入金済 "+ymd(dateOf(r["入金日"])),"p-g"):od(r)?pill("期限超過","p-r"):pill("未入金","p-w")}</td><td>${isPaid(r)?"":`<button class="btn o sm" style="white-space:nowrap" data-paid="${r._row}">入金済みに</button>`}</td></tr>`).join("")||'<tr><td colspan="8" class="lock">まだありません。「請求を登録」から追加してください。</td></tr>'}</tbody></table></div>`;
}
function vWorks(){
 const W=D().works,f=S.wk,list=W.filter(r=>f.who==="all"||(r["担当"]||"")===f.who);
 const idx=r=>WK_ST.indexOf(r["ステージ"]||"素材待ち");
 const card=r=>`<div class="kcard"><b>${esc(r["制作物名"])}</b><div class="lock">${esc(r["案件名"])}</div><div>${pill(r["種別"]||"その他","p-b")} ${dueP(dateOf(r["期限"]))}</div><div class="lock">${esc(r["担当"])}</div><div class="kact">${idx(r)>0?`<button class="btn o sm" data-wmove="${r._row}:-1">◀</button>`:""}<button class="btn o sm" data-wedit="${r._row}">編集</button>${idx(r)<3?`<button class="btn sm" data-wmove="${r._row}:1">▶</button>`:""}</div></div>`;
 const col=st=>{let it=list.filter(r=>(r["ステージ"]||"素材待ち")===st).sort((a,b)=>(dateOf(a["期限"])||new Date(9e12))-(dateOf(b["期限"])||new Date(9e12)));if(st==="納品")it=it.slice(-10).reverse();return `<div class="kcol"><h3>${{"素材待ち":"📥","制作中":"🎬","確認中":"👀","納品":"✅"}[st]} ${st} <span>${list.filter(r=>(r["ステージ"]||"素材待ち")===st).length}</span></h3>${it.map(card).join("")||'<p class="lock">なし</p>'}</div>`};
 return `<div class="sel"><button class="btn" data-form="work">＋ 制作物を追加</button><select id="wkw"><option value="all">全員の担当</option>${uniq(W,"担当").map(x=>`<option ${f.who===x?"selected":""}>${esc(x)}</option>`).join("")}</select><span class="note" style="margin:0">◀ ▶ でステージを進められます。納品は直近10件を表示します。</span></div><div class="kanban">${WK_ST.map(col).join("")}</div>`;
}
function openTask(sk,row){
 const r=D()[sk==="all"?"alltasks":"tasks"].find(x=>x._row===row);if(!r)return;
 openForm("taskEdit",{"状態":r["状態"]||"未着手","期限":(()=>{const d=dateOf(r["期限"]);return d?`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`:""})(),"タスク":r["タスク"],"担当":r["担当"],"メモ":r["メモ"]},{sk,row,task:r["タスク"]});
 const h=$("#layer h2");if(h)h.textContent=(sk==="all"?"全社タスクを更新":"タスクを更新");
}
async function doneTask(sk,row){
 const r=D()[sk==="all"?"alltasks":"tasks"].find(x=>x._row===row);if(!r)return;
 try{
  const cur=await tkApi(sk,`/values/${enc("タスク!D"+row+":D"+row)}`);
  if((((cur.values||[[]])[0])||[])[0]!==r["タスク"]){toast("他の人が先に変更しました。最新を読み込みます");return load()}
  await tkPut(sk,`F${row}`,["完了"]);logw(TASKSHEET[sk].label,"更新",cut(r["タスク"],60)+" → 完了");toast("完了にしました");await load();
 }catch(e){toast(failMsg(e))}
}
function openWork(row){
 const r=D().works.find(x=>x._row===row);if(!r)return;
 openForm("workEdit",{"ステージ":r["ステージ"],"担当":r["担当"],"期限":r["期限"],"メモ":r["メモ"]},{row,id:r["ID"],by:r["記入者"]||S.user});
 const h=$("#layer h2");if(h)h.textContent=r["制作物名"]+" を更新";
}
async function moveWork(row,dir){
 const r=D().works.find(x=>x._row===row);if(!r)return;
 const i=WK_ST.indexOf(r["ステージ"]||"素材待ち")+dir;if(i<0||i>=WK_ST.length)return;
 try{
  const cur=await getRow(`制作物!A${row}:A${row}`);
  if((((cur.values||[[]])[0])||[])[0]!==r["ID"]){toast("他の人が先に変更しました。最新を読み込みます");return load()}
  await putRow(`制作物!F${row}`,[WK_ST[i]]);await putRow(`制作物!K${row}`,[nowStr()]);
  toast(WK_ST[i]==="納品"?"「納品」に移しました。公開・納品の承認が必要なら申請してください":"「"+WK_ST[i]+"」に移しました");await load();
 }catch(e){toast(failMsg(e))}
}
function vDaily(){
 const R=D().daily,f=S.dy,td=todayStr(),lim=f.range==="today"?1:f.range==="all"?99999:7,t0=today();
 const from=new Date(t0.getFullYear(),t0.getMonth(),t0.getDate()-lim+1);
 const rows=[...R].filter(r=>{const d=dateOf(r["日付"]);return d&&(lim===99999||d>=from)}).sort((a,b)=>(dateOf(b["日付"])-dateOf(a["日付"]))||((b["記入日時"]||"")>(a["記入日時"]||"")?1:-1));
 const done=new Set(R.filter(r=>slash(r["日付"])===td).map(r=>(r["メール"]||"").toLowerCase()));
 const miss=D().accounts.filter(a=>a["状態"]==="承認"&&a["メール"]&&!done.has(a["メール"].toLowerCase()));
 const mine=done.has((S.user||"").toLowerCase());
 return `<div class="sel"><button class="btn" data-daily>${mine?"📝 今日の日報を更新":"📝 今日の日報を書く"}</button><select id="dyr"><option value="today" ${f.range==="today"?"selected":""}>今日</option><option value="7" ${f.range==="7"?"selected":""}>直近7日</option><option value="all" ${f.range==="all"?"selected":""}>すべて</option></select><span class="note" style="margin:0">今日の提出 ${done.size}人${miss.length?`／未提出 ${miss.length}人: ${esc(miss.slice(0,8).map(a=>a["メール"].split("@")[0]).join("、"))}${miss.length>8?" ほか":""}`:""}</span></div>
 ${rows.map(r=>`<div class="card" style="margin-bottom:10px"><h2>${esc(r["名前"]||r["メール"])} <span>${esc(slash(r["日付"]))}</span></h2><p class="lock" style="margin:0">今日やったこと</p><p style="margin:2px 0 8px;white-space:pre-wrap">${esc(r["今日やったこと"])}</p>${r["明日やること"]?`<p class="lock" style="margin:0">明日やること</p><p style="margin:2px 0 8px;white-space:pre-wrap">${esc(r["明日やること"])}</p>`:""}${r["困りごと"]?`<div class="banner" style="background:#fff3d6;color:var(--warn);border-color:#f1dca4;margin:0"><span>困りごと: ${esc(r["困りごと"])}</span></div>`:""}</div>`).join("")||'<div class="card"><p class="lock">この期間の日報はありません。</p></div>'}`;
}
function openDaily(){
 const td=todayStr(),mine=D().daily.find(r=>slash(r["日付"])===td&&(r["メール"]||"").toLowerCase()===(S.user||"").toLowerCase());
 openForm("daily",mine?{"今日やったこと":mine["今日やったこと"],"明日やること":mine["明日やること"],"困りごと":mine["困りごと"]}:{});
}
function vHistory(){
 if(!isAdmin())return '<div class="card">この画面は管理者のみ使えます。</div>';
 const f=S.hs,H=D().history,tabs=uniq(H,"タブ");
 const rows=[...H].reverse().filter(r=>(f.tab==="all"||r["タブ"]===f.tab)&&(!f.q||((r["ユーザー"]||"")+(r["内容"]||"")).includes(f.q))).slice(0,300);
 return `<div class="sel"><input id="hsq" placeholder="ユーザー・内容で検索" value="${esc(f.q)}"><select id="hst"><option value="all">すべてのタブ</option>${tabs.map(x=>`<option ${f.tab===x?"selected":""}>${esc(x)}</option>`).join("")}</select><span class="note" style="margin:0">このアプリから書き込んだ操作の記録です（新しい順・最大300件）。シートを直接書き換えた分は、Googleスプレッドシートの「変更履歴」で確認できます。</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr><th>日時</th><th>ユーザー</th><th>タブ</th><th>操作</th><th>内容</th></tr></thead><tbody>${rows.map(r=>`<tr><td style="white-space:nowrap">${esc(r["日時"])}</td><td>${esc((r["ユーザー"]||"").split("@")[0])}</td><td>${esc(r["タブ"])}</td><td>${pill(r["操作"]||"—",r["操作"]==="追加"?"p-g":"p-b")}</td><td><div class="clip" style="max-width:520px">${esc(r["内容"])}</div></td></tr>`).join("")||'<tr><td colspan="5" class="lock">記録はまだありません。</td></tr>'}</tbody></table></div>`;
}
function vSearch(){
 const q=(S.gq||"").trim();
 if(!q)return '<div class="card"><p class="lock">上の検索欄に入力すると、案件・リード・タスク・ろかぽり営業・請求・制作物をまとめて探せます。</p></div>';
 const X=D(),has=(r,ks)=>ks.some(k=>String(r[k]||"").includes(q));
 const secs=[
  ["📁 案件","projects",X.projects.filter(r=>has(r,["案件名","担当","次のアクション","区分","ステージ"])),r=>`${esc(r["案件名"])}　${pill(r["ステージ"]||"—",stP(r["ステージ"]))}`],
  ["🤝 営業リード","leads",X.leads.filter(r=>has(r,["自治体・団体","都道府県","ステータス"])),r=>`${esc(r["自治体・団体"])}　<span class="lock">${esc(r["都道府県"])}／${esc(r["ステータス"])}</span>`],
  ["✅ タスク","tasks",X.tasks.filter(r=>has(r,["案件名","タスク","担当"])),r=>`${esc(r["タスク"])}　<span class="lock">${esc(r["案件名"])}／${esc(r["担当"])}</span>`],
  ["🗳️ ろかぽり営業","sales",X.sales.filter(r=>has(r,["相手（氏名・陣営）","地域・選挙","担当","次のアクション"])),r=>`${esc(r["相手（氏名・陣営）"])}　<span class="lock">${esc(r["地域・選挙"])}／${esc(r["ステータス"])}</span>`],
  ["💰 請求","billing",X.billing.filter(r=>has(r,["請求先","案件名","請求番号"])),r=>`${esc(r["請求先"])}　<span class="lock">${esc(r["案件名"])}／${esc(r["状態"])}</span>`],
  ["🎬 制作物","works",X.works.filter(r=>has(r,["制作物名","案件名","担当"])),r=>`${esc(r["制作物名"])}　<span class="lock">${esc(r["案件名"])}／${esc(r["ステージ"])}</span>`]
 ];
 const total=secs.reduce((t,x)=>t+x[2].length,0);
 return `<p class="note" style="margin:0 0 10px">「${esc(q)}」の検索結果: ${total}件　<button class="btn o sm" data-go="dashboard">検索を閉じる</button></p>`+secs.filter(x=>x[2].length).map(([t,k,rows,fm])=>`<div class="card" style="margin-bottom:10px"><h2>${t} <span>${rows.length}件 <button class="btn o sm" data-sgo="${k}">一覧で見る</button></span></h2>${rows.slice(0,8).map(r=>`<div class="todo"><span>${fm(r)}</span></div>`).join("")}${rows.length>8?`<p class="lock">ほか ${rows.length-8}件</p>`:""}</div>`).join("")||'<div class="card"><p class="lock">見つかりませんでした。</p></div>';
}


const VIEWS={calendar:vCalendar,dashboard:vDashboard,projects:vProjects,leads:vLeads,tasks:vTasks,alltasks:vAllTasks,sales:vSales,approvals:vApprovals,stock:vStock,billing:vBilling,works:vWorks,daily:vDaily,history:vHistory,search:vSearch,admin:vAdmin};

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
 if((S.view==="admin"||S.view==="history")&&!isAdmin())S.view="dashboard";
 const ok=S.data;
 root.innerHTML=`<div class="app"><nav class="side"><div class="brand"><i>🌉</i><div><b>Local Bridge Works</b><small>社内統合システム（仮称）</small></div></div>${navHtml()}<div class="grp">データ</div><a class="nav" href="${SHEET_URL}" target="_blank" rel="noopener" style="text-decoration:none">スプレッドシートを開く</a></nav>
 <div class="main"><header class="top"><h1>${TITLE[S.view]}</h1><input id="gq" class="gq" placeholder="🔎 全体検索" value="${esc(S.gq)}" autocomplete="off"><span class="who">更新 ${esc(fmtAt())}${S.status==="busy"?"（読み込み中…）":""} <button class="btn o sm" id="reload">今すぐ更新</button></span><span class="who">${esc(S.user)} <button class="btn o sm" id="logoutBtn">ログアウト</button></span></header>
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
 if(m=q("[data-paid]")){const r=D().billing.find(x=>x._row===+m.dataset.paid);if(r){openForm("paid",{"入金日":todayStr()},{row:r._row,id:r["ID"]});const h=$("#layer h2");if(h)h.textContent=(r["請求先"]||"")+" "+yen(num(r["金額（税抜・円）"])||0)+" の入金"}return}
 if(m=q("[data-wmove]")){const [r,d]=m.dataset.wmove.split(":");moveWork(+r,+d);return}
 if(m=q("[data-tedit]")){const [k,r]=m.dataset.tedit.split(":");openTask(k,+r);return}
 if(m=q("[data-tdone]")){const [k,r]=m.dataset.tdone.split(":");doneTask(k,+r);return}
 if(m=q("[data-wedit]")){openWork(+m.dataset.wedit);return}
 if(q("[data-daily]")){openDaily();return}
 if(m=q("[data-sgo]")){const k=m.dataset.sgo,mp={projects:"pj",leads:"ld",tasks:"tk",sales:"sl"};if(mp[k])S[mp[k]].q=S.gq;go(k);return}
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
 if(t.id==="atq"){S.al.q=t.value;render();keep("atq")}
 if(t.id==="slq"){S.sl.q=t.value;render();keep("slq")}
 if(t.id==="skq"){S.sk.q=t.value;render();keep("skq")}
 if(t.id==="hsq"){S.hs.q=t.value;render();keep("hsq")}
 if(t.id==="gq"){S.gq=t.value;if(S.view!=="search"){S.view="search";location.hash="search"}render();keep("gq")}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.id==="pjs"){S.pj.st=t.value;render()}if(t.id==="pjk"){S.pj.kb=t.value;render()}
 if(t.id==="lds"){S.ld.st=t.value;render()}if(t.id==="ldp"){S.ld.pr=t.value;render()}
 if(t.dataset&&t.dataset.calk){calState().show[t.dataset.calk]=t.checked;render()}if(t.id==="sls"){S.sl.st=t.value;render()}if(t.id==="apw"){S.ap.who=t.value;render()}
 if(t.id==="bls"){S.bl.st=t.value;render()}if(t.id==="wkw"){S.wk.who=t.value;render()}if(t.id==="dyr"){S.dy.range=t.value;render()}if(t.id==="hst"){S.hs.tab=t.value;render()}if(t.id==="slo"){S.sl.o=t.value;render()}
 if(t.id==="ats"){S.al.st=t.value;render()}if(t.id==="atd"){S.al.dept=t.value;render()}if(t.id==="atw"){S.al.who=t.value;render()}
 if(t.id==="tks"){S.tk.st=t.value;render()}if(t.id==="tkw"){S.tk.who=t.value;render()}});
addEventListener("hashchange",()=>{const h=location.hash.slice(1);if(VIEWS[h]&&h!==S.view){S.view=h;render()}});
{const h=location.hash.slice(1);if(VIEWS[h])S.view=h}
render();initAuth();
