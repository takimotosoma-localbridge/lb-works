"use strict";
const CFG=window.LB_CONFIG||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const yen=n=>"¥"+n.toLocaleString("ja-JP");
const SHEET_URL="https://docs.google.com/spreadsheets/d/"+CFG.SHEET_ID+"/edit";
const RANGES={projects:"案件一覧!A1:M200",tasks:"タスク!A1:I500",leads:"リード!A1:L500"};
const DROP={projects:[],tasks:["カレンダー予定ID"],leads:["担当者","メール","名刺枚数"]};
const S={view:"dashboard",data:null,user:"",token:"",exp:0,status:"login",msg:"",at:null,
 pj:{q:"",st:"all",kb:"all",sort:"期限",d:1},ld:{q:"",st:"all",pr:"all",sort:"優先度",d:1},tk:{st:"open",who:"all",q:""}};
const NAV=[["dashboard","ダッシュボード"],["projects","案件一覧"],["leads","営業リード"],["tasks","タスク"]];
const TITLE=Object.fromEntries(NAV);

const D=()=>S.data||{projects:[],tasks:[],leads:[]};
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
  scope:"https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/userinfo.email",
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
  const d={};k.forEach((key,i)=>d[key]=toObjs((j.valueRanges[i]||{}).values,DROP[key]));
  S.data=d;S.at=new Date();S.status="ok";S.msg="";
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
 return `<div class="grid kpis">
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
const VIEWS={dashboard:vDashboard,projects:vProjects,leads:vLeads,tasks:vTasks};

function loginView(){
 const m={noconfig:"設定ファイル（config.js）に、GoogleのOAuthクライアントIDがまだ入っていません。README の手順で設定してください。",denied:"このアカウントには、スプレッドシートの閲覧権限がありません。管理者に、シートの共有を依頼してください。",error:S.msg,expired:S.msg,login:S.msg}[S.status]||"";
 return `<div class="login"><div class="card"><div class="brand" style="justify-content:center"><i>L</i><div style="text-align:left"><b>Local Bridge Works</b><small>社内統合システム（仮称）</small></div></div><p style="margin:12px 0">会社のGoogleアカウントでログインしてください。スプレッドシートを見られる人だけが使えます。</p>${m?`<p class="lock" style="color:var(--crit)">${esc(m)}</p>`:""}${S.status==="noconfig"?"":`<button class="btn" id="loginBtn">Googleでログイン</button>`}${S.status==="denied"?`<p class="note">ログイン中: ${esc(S.user)} <button class="btn o sm" id="logoutBtn">別のアカウントで入る</button></p>`:""}</div></div>`;
}
function render(){
 const root=$("#root");
 if(!S.token||S.status==="denied"||S.status==="noconfig"){root.innerHTML=loginView();return}
 const ok=S.data;
 root.innerHTML=`<div class="app"><nav class="side"><div class="brand"><i>L</i><div><b>Local Bridge Works</b><small>社内統合システム（仮称）</small></div></div><div class="grp">案件・営業</div>${NAV.map(([k,l])=>`<button class="nav ${S.view===k?"on":""}" data-go="${k}">${l}</button>`).join("")}<div class="grp">データ</div><a class="nav" href="${SHEET_URL}" target="_blank" rel="noopener" style="text-decoration:none">スプレッドシートを開く</a></nav>
 <div class="main"><header class="top"><h1>${TITLE[S.view]}</h1><span class="who">更新 ${esc(fmtAt())}${S.status==="busy"?"（読み込み中…）":""} <button class="btn o sm" id="reload">今すぐ更新</button></span><span class="who">${esc(S.user)} <button class="btn o sm" id="logoutBtn">ログアウト</button></span></header>
 <main class="body" id="view">${S.status==="expired"?`<div class="banner"><span>${esc(S.msg)}</span><button class="btn sm" id="loginBtn">再ログイン</button></div>`:""}${S.status==="error"&&S.msg?`<div class="banner"><span>${esc(S.msg)}</span></div>`:""}${ok?VIEWS[S.view]():'<div class="card">読み込み中…</div>'}</main></div></div>`;
}
function go(v){S.view=v;location.hash=v;render();const b=$("#view");if(b)b.scrollTop=0}
function keep(id){const e=$("#"+id);if(e){e.focus();try{e.setSelectionRange(e.value.length,e.value.length)}catch(_){}}}
function copy(t){try{navigator.clipboard.writeText(t).then(()=>toast("コピーしました。Slackに貼り付けてください"),()=>toast("コピーできませんでした"))}catch(_){toast("コピーできませんでした")}}

document.addEventListener("click",e=>{
 const t=e.target,q=s=>t.closest(s);let m;
 if(t.classList.contains("modal")||(t.dataset.close!==undefined&&t.tagName==="BUTTON")){$("#layer").innerHTML="";return}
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
 if(t.id==="tkq"){S.tk.q=t.value;render();keep("tkq")}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.id==="pjs"){S.pj.st=t.value;render()}if(t.id==="pjk"){S.pj.kb=t.value;render()}
 if(t.id==="lds"){S.ld.st=t.value;render()}if(t.id==="ldp"){S.ld.pr=t.value;render()}
 if(t.id==="tks"){S.tk.st=t.value;render()}if(t.id==="tkw"){S.tk.who=t.value;render()}});
addEventListener("hashchange",()=>{const h=location.hash.slice(1);if(VIEWS[h]&&h!==S.view){S.view=h;render()}});
{const h=location.hash.slice(1);if(VIEWS[h])S.view=h}
render();initAuth();
