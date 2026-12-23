"use strict";
/* 会社の業務（受付箱・制作ボード・出張・発注・台帳・議事録・ラリー数字・サイト認証・契約・支払い）。
   データは非公開の別シートに置き、見られる人はそのシートの共有設定で決まる。
   メインのシートと変更履歴には書き込まない（メインは閲覧範囲が広いため）。 */
(()=>{
const SID={ops:CFG.OPS_SHEET_ID,lim:CFG.LIMITED_SHEET_ID};
if(!SID.ops&&!SID.lim)return;
const sheetUrl=k=>"https://docs.google.com/spreadsheets/d/"+SID[k]+"/edit";

const HPST=["未整理","ヒアリング","デザイン","ドメイン","公開","請求","完了"];
const INST=["未対応","対応中","完了","対応不要"];
const ODST=["申請","承認","発注済み","納品済み","却下"];
/* 日当と宿泊料の金額は公開コードに書かず、非公開シートの「日当表」タブから読む */
const KUBUN=["代表社員・業務執行社員","従業員"];
let RATE={};
/* f は入力欄。列のうち入力欄に無いものは、元の値を引き継ぐ */
const T={
 inbox:{s:"ops",tab:"受付",p:"IN",title:"受付",cols:["ID","受付日時","種別","相手","内容","担当","状態","メモ","更新者","更新日時"],req:["内容"],
  f:[["種別","select",["電話","対面","メール","SNS","その他"]],["相手","text"],["内容","area"],["担当","text"],["状態","select",INST],["メモ","area"]]},
 hplp:{s:"ops",tab:"HPLP",p:"WB",title:"HP・LP制作",cols:["ID","案件","依頼者","ステージ","担当","期限","ドメイン","金額（税抜・円）","リンク","メモ","更新者","更新日時"],req:["案件"],
  f:[["案件","text"],["依頼者","text"],["ステージ","select",HPST],["担当","text"],["期限","date"],["ドメイン","text"],["金額（税抜・円）","text"],["リンク","text"],["メモ","area"]]},
 trips:{s:"ops",tab:"出張",p:"TR",title:"出張",cols:["ID","出張者","区分","出張区分","出張先","出発日","帰着日","目的","日当日数","宿泊数","日当","宿泊料","交通費","合計","状態","成果・報告","更新者","更新日時"],req:["出張者","出張先","出発日"],
  f:[["出張者","text"],["区分","select",KUBUN],["出張区分","select",["日帰り","宿泊","海外"]],["出張先","text"],["出発日","date"],["帰着日","date"],["目的","area"],["日当日数","text"],["宿泊数","text"],["交通費","text"],["状態","select",["申請","報告済み","精算済み"]],["成果・報告","area"]],
  calc:v=>{const r=RATE[v["区分"]];if(!r)throw new Error("norate");const k=v["出張区分"],d=num(v["日当日数"])||0,n=num(v["宿泊数"])||0;
   const day=d*r[k==="日帰り"?0:k==="宿泊"?1:2],stay=n*r[k==="海外"?4:3];v["日当"]=day;v["宿泊料"]=stay;v["合計"]=day+stay+(num(v["交通費"])||0)}},
 orders:{s:"ops",tab:"発注",p:"OD",title:"発注",cols:["ID","申請日","分類","品目","数量","発注先","金額（税込・円）","理由","状態","申請者","メモ","更新者","更新日時"],req:["品目","数量"],
  f:[["分類","select",["名刺","備品","印刷","グッズ","その他"]],["品目","text"],["数量","text"],["発注先","text"],["金額（税込・円）","text"],["理由","text"],["状態","select",ODST],["メモ","area"]]},
 assets:{s:"ops",tab:"台帳",p:"AS",title:"ドメイン・アカウント",cols:["ID","種別","名称","提供元","管理者","次回更新日","費用（年・円）","用途","状態","メモ","更新者","更新日時"],req:["名称"],
  f:[["種別","select",["ドメイン","サービス","アカウント","その他"]],["名称","text"],["提供元","text"],["管理者","text"],["次回更新日","date"],["費用（年・円）","text"],["用途","text"],["状態","select",["利用中","解約予定","解約済み"]],["メモ","area"]]},
 minutes:{s:"ops",tab:"議事録",p:"GJ",title:"議事録",cols:["ID","日付","タイトル","URL","案件名","更新者","更新日時"],req:["タイトル","URL"],
  f:[["日付","date"],["タイトル","text"],["URL","text"],["案件名","pj"]]},
 rally:{s:"ops",tab:"ラリー数値",p:"RS",title:"ラリーの数字",cols:["ID","ラリー名","取得日","参加者数","スタンプ取得数","達成者数","期間","メモ","更新者","更新日時"],req:["ラリー名","取得日"],
  f:[["ラリー名","text"],["取得日","date"],["参加者数","text"],["スタンプ取得数","text"],["達成者数","text"],["期間","text"],["メモ","area"]]},
 goals:{s:"ops",tab:"ラリー目標",p:"GL",title:"ラリーの目標",cols:["ID","ラリー名","目標参加者数","目標チェックイン数","メモ","更新者","更新日時"],req:["ラリー名"],
  f:[["ラリー名","text"],["目標参加者数","text"],["目標チェックイン数","text"],["メモ","area"]]},
 locaid:{s:"ops",tab:"ろかID属性",p:"LA",title:"ろかID属性の人数",cols:["ID","取得日","区分","項目","人数","更新者","更新日時"],req:["取得日","区分","項目","人数"],
  f:[["取得日","date"],["区分","select",["登録","ログイン方法","年代","性別","都道府県"]],["項目","text"],["人数","text"]]},
 seal:{s:"ops",tab:"認証件数",p:"SL",title:"サイト認証の件数",cols:["ID","取得日","申請中","確認・承認待ち","有効","メモ","更新者","更新日時"],req:["取得日"],
  f:[["取得日","date"],["申請中","text"],["確認・承認待ち","text"],["有効","text"],["メモ","area"]]},
 contracts:{s:"lim",tab:"契約",p:"CT",title:"契約",cols:["ID","相手先","種類","締結日","開始日","終了日","自動更新","状態","金額（円）","担当","リンク","メモ","更新者","更新日時"],req:["相手先","種類"],
  f:[["相手先","text"],["種類","text"],["締結日","date"],["開始日","date"],["終了日","date"],["自動更新","select",["","あり","なし"]],["状態","select",["有効","更新確認中","終了"]],["金額（円）","text"],["担当","text"],["リンク","text"],["メモ","area"]]},
 payments:{s:"lim",tab:"支払い",p:"PY",title:"支払い予定",cols:["ID","支払先","内容","金額（円）","期限","状態","支払日","メモ","更新者","更新日時"],req:["支払先","金額（円）"],
  f:[["支払先","text"],["内容","text"],["金額（円）","text"],["期限","date"],["状態","select",["未払い","確認中","支払い済み"]],["支払日","date"],["メモ","area"]]}
};
const DATEF=new Set(["期限","出発日","帰着日","次回更新日","日付","取得日","締結日","開始日","終了日","支払日","申請日"]);
const NUMF=["金額（税抜・円）","金額（税込・円）","金額（円）","費用（年・円）","日当日数","宿泊数","交通費","数量","参加者数","スタンプ取得数","達成者数","申請中","確認・承認待ち","有効","人数","目標参加者数","目標チェックイン数"];

/* 受付箱に取り込むフォーム回答。元の回答シートは読むだけで書き換えない */
const SRC=[
 {k:"hp",label:"HP問い合わせ",id:"1_s5XSplyOZZacn0LFizMn4iE1dQIdpihV7KSafp4TB0",range:"'フォームの回答 1'!A1:H2000",
  map:r=>({at:r[0],who:[r[1],r[2]].filter(Boolean).join("／"),body:`【${r[5]||"問い合わせ"}】${r[6]||""}\n${r[3]||r[7]||""} ${r[4]||""}`})},
 {k:"rally",label:"ろからりーLP",id:"1W13Hw1shMkhEth7ojYdYN2I_DenjHOOphqcmFneUdJM",range:"お問い合わせ!A1:H2000",
  map:r=>({at:r[0],who:[r[2],r[3]].filter(Boolean).join("／"),body:`【${r[1]||"問い合わせ"}】${r[7]||""}\n${r[4]||""} ${r[5]||""}`})},
 {k:"video",label:"動画編集の依頼",id:"1YySPWYz-TVeieR8_7L2nbXD9X3OjjDvY6IiEnMdcqQE",range:"'フォームの回答 1'!A1:P2000",
  map:r=>({at:r[0],who:[r[2],r[3]].filter(Boolean).join("／"),body:`【${r[4]||"動画"}】${r[11]||r[8]||""}${r[10]?"\n投稿予定 "+r[10]:""}`,st:r[14]})},
 {k:"survey",label:"ろかぽりアンケート",id:"17RuNhOP-zUNmnQwk5KPo4WQZ8P5ARyuOLu20rObEo7A",range:"'フォームの回答 1'!A1:J2000",
  map:r=>({at:r[0],who:r[8]||r[2]||"（匿名）",body:[r[7]&&"制作の相談: "+r[7],r[4],r[5]&&"ほしいツール: "+r[5]].filter(Boolean).join("\n")})}
];

const O={ok:{ops:false,lim:false},d:{},src:[],srcErr:[],loaded:false,st:{inbox:"open",contracts:"todo",payments:"unpaid",orders:"open"},q:""};
Object.keys(T).forEach(k=>O.d[k]=[]);

const api=async(s,path,opt)=>{
 if(Date.now()>S.exp){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 const r=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+SID[s]+path,Object.assign({headers:{Authorization:"Bearer "+S.token,"Content-Type":"application/json"}},opt||{}));
 if(r.status===401){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 if(r.status===403)throw new Error("noedit");
 if(!r.ok)throw new Error("http"+r.status);
 return r.json();
};
const rowOf=(c,v)=>c.cols.map(h=>v[h]==null?"":String(v[h]).slice(0,3000));
/* 行が無ければ追加。あれば先頭列（ID）が変わっていないことを確かめて上書き */
async function save(key,v,rec){
 const c=T[key];v["更新者"]=S.user;v["更新日時"]=nowStr();
 c.cols.forEach(h=>{if(DATEF.has(h)&&v[h])v[h]=slash(v[h])});
 if(rec&&rec._row){
  const cur=((await api(c.s,`/values/${enc(`${c.tab}!A${rec._row}`)}`)).values||[[]])[0][0];
  if(cur!==rec.ID)throw new Error("stale");
  return api(c.s,`/values/${enc(`${c.tab}!A${rec._row}`)}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[rowOf(c,v)]})});
 }
 return api(c.s,`/values/${enc(c.tab+"!A1")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:[rowOf(c,v)]})});
}
function openRec(key,rec,init){
 const c=T[key],cur=Object.assign({},rec||{},init||{});
 /* いまの値が選択肢に無いときは、勝手に変わらないよう選択肢に足す */
 const fields=c.f.map(([n,t,o])=>t==="select"&&cur[n]&&!o.includes(cur[n])?[n,t,[cur[n],...o]]:[n,t,o]);
 FORMS["of_"+key]={title:c.title+(rec&&rec._row?"を更新":"を追加"),btn:"保存する",req:c.req,fields,
  check:v=>{if(key==="trips"&&!RATE[v["区分"]])return "日当表が読み込めていません。シートの「日当表」タブを確認してください。";const bad=NUMF.find(n=>v[n]&&isNaN(num(v[n])));if(bad)return `「${bad}」は数字で入力してください。`;
   const u=["URL","リンク"].find(n=>v[n]&&!safeUrl(v[n]));return u?`「${u}」は https:// で始まるURLを入れてください。`:""},
  save:v=>{const x=Object.assign({},cur,v);NUMF.forEach(n=>{if(v[n])x[n]=num(v[n])});
   if(!x.ID)x.ID=c.p+"-"+stamp();if(c.calc)c.calc(x);
   if(key==="orders"){x["申請日"]=x["申請日"]||todayStr();x["申請者"]=x["申請者"]||(S.user||"").split("@")[0]}
   if(key==="inbox")x["受付日時"]=x["受付日時"]||nowStr();
   return save(key,x,rec)}};
 openForm("of_"+key,cur,{});
}

/* ---- 読み込み ---- */
async function loadSheet(s){
 const keys=Object.keys(T).filter(k=>T[k].s===s);
 if(!SID[s])return;
 try{
  const rg=keys.map(k=>T[k].tab+"!A1:R3000");if(s==="ops")rg.push("日当表!A2:F10");
  const q=rg.map(x=>"ranges="+encodeURIComponent(x)).join("&");
  const r=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SID[s]}/values:batchGet?${q}`,{headers:{Authorization:"Bearer "+S.token}});
  if(r.status===403||r.status===404){O.ok[s]=false;keys.forEach(k=>O.d[k]=[]);return}
  if(!r.ok)return;
  const v=(await r.json()).valueRanges;keys.forEach((k,i)=>O.d[k]=toRows(v[i].values));O.ok[s]=true;
  if(s==="ops"){RATE={};((v[keys.length]||{}).values||[]).forEach(r=>{if(r[0])RATE[r[0]]=r.slice(1,6).map(x=>num(x)||0)})}
 }catch(_){}
}
async function loadSources(){
 const items=[],err=[];
 await Promise.all(SRC.map(async s=>{
  try{const r=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${s.id}/values/${encodeURIComponent(s.range)}`,{headers:{Authorization:"Bearer "+S.token}});
   if(!r.ok){err.push(s.label);return}
   ((await r.json()).values||[]).slice(1).forEach(row=>{if(!row[0])return;const m=s.map(row);
    items.push({key:`${s.k}|${row[0]}|${String(m.who).slice(0,60)}`,"受付日時":m.at,"種別":s.label,"相手":m.who,"内容":m.body,
     "状態":m.st?(/完|済/.test(m.st)?"完了":"対応中"):"未対応"})});
  }catch(_){err.push(s.label)}
 }));
 O.src=items;O.srcErr=err;
}
const NAV=()=>[
 ...(O.ok.ops?[["inbox","📮 受付箱"],["hplp","🌐 HP・LP制作"],["trips","🚄 出張"],["orders","🛒 発注"],["assets","🔑 ドメイン・アカウント"],["minutes","🗒️ 議事録"],["rally","📍 ラリーの数字"],["locaid","👤 ろかID属性"],["seal","✅ サイト認証"]]:[]),
 ...(O.ok.lim?[["contracts","📄 契約台帳"],["payments","💸 支払い予定"]]:[])];
const ALL={inbox:"📮 受付箱",hplp:"🌐 HP・LP制作",trips:"🚄 出張",orders:"🛒 発注",assets:"🔑 ドメイン・アカウント",minutes:"🗒️ 議事録",rally:"📍 ラリーの数字",locaid:"👤 ろかID属性",seal:"✅ サイト認証",contracts:"📄 契約台帳",payments:"💸 支払い予定"};
Object.assign(TITLE,ALL);
function showNav(on){
 const i=NAVG.findIndex(g=>g[0]==="会社");if(i>=0)NAVG.splice(i,1);
 if(on&&NAV().length){const h=NAVG.findIndex(g=>g[0]==="人事");NAVG.splice(h<0?NAVG.length:h,0,["会社",NAV()])}
}
async function officeLoad(){
 if(!S.token||Date.now()>S.exp)return;
 const who=S.user;
 await Promise.all([loadSheet("ops"),loadSheet("lim")]);
 if(O.ok.ops)await loadSources();
 if(who!==S.user||!S.token)return;
 O.loaded=true;showNav(S.status==="ok");
 /* 入力中の画面は描き直さない */
 if(S.status==="ok"&&!(document.activeElement&&document.activeElement.id==="ofq"))render();
}
function clear(){RATE={};Object.keys(T).forEach(k=>O.d[k]=[]);O.src=[];O.ok={ops:false,lim:false};O.loaded=false}
const baseLoad=load;load=async function(){await baseLoad();await officeLoad()};
const baseLogout=logout;logout=function(){clear();showNav(false);baseLogout()};

/* ---- 共通の表示 ---- */
const me=()=>(S.user||"").split("@")[0];
const within=(d,n)=>{const x=days(dateOf(d));return x!=null&&x<=n};
const link=(u,l)=>safeUrl(u)?`<a href="${esc(u)}" target="_blank" rel="noopener">${l||"開く"}</a>`:"";
const money=v=>{const n=num(v);return v===""||v==null||isNaN(n)?"—":yen(n)};
const tbl=(head,body,empty)=>`<div class="card wrap" style="padding:0"><table class="tbl"><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${body||`<tr><td colspan="${head.length}" class="lock">${empty||"まだ登録がありません。"}</td></tr>`}</tbody></table></div>`;
const kpi=(l,v,s)=>`<div class="card kpi"><small>${l}</small><b>${v}</b><span>${s||""}</span></div>`;
const editB=(k,r)=>`<button class="btn o sm" style="white-space:nowrap" data-of="edit:${k}:${r._row}">編集</button>`;
const bar=(k,extra,note)=>`<div class="sel"><button class="btn" data-of="new:${k}">＋ 追加する</button>${extra||""}<a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="${sheetUrl(T[k].s)}">シートを開く</a>${note?`<span class="note" style="margin:0">${note}</span>`:""}</div>`;
const sel=(k,opts)=>`<select data-offilter="${k}">${opts.map(([v,l])=>`<option value="${v}" ${O.st[k]===v?"selected":""}>${l}</option>`).join("")}</select>`;
const has=r=>!O.q||Object.values(r).join(" ").includes(O.q);
const search=()=>`<input id="ofq" placeholder="絞り込み" value="${esc(O.q)}">`;

/* 受付箱: フォーム回答に、担当と状態の記録を重ねる */
function inboxItems(){
 const over=new Map(O.d.inbox.map(r=>[r.ID,r]));
 const list=O.src.map(s=>{const o=over.get(s.key);return Object.assign({},s,o?{"担当":o["担当"],"状態":o["状態"],"メモ":o["メモ"],rec:o}:{})});
 O.d.inbox.filter(r=>!String(r.ID).includes("|")).forEach(r=>list.push(Object.assign({key:r.ID,rec:r},r)));
 return list.sort((a,b)=>((dateOf(b["受付日時"])||0)-(dateOf(a["受付日時"])||0)));
}
const inP=s=>pill(s||"未対応",{"未対応":"p-r","対応中":"p-w","完了":"p-g"}[s||"未対応"]||"p-n");
const isWaiting=x=>!["完了","対応不要"].includes(x["状態"]);
function vInbox(){
 const all=inboxItems(),rows=all.filter(x=>(O.st.inbox==="all"||(O.st.inbox==="open"?isWaiting(x):x["状態"]===O.st.inbox))&&has(x));
 return `<div class="grid kpis">${kpi("未対応",all.filter(x=>x["状態"]==="未対応").length)}${kpi("対応中",all.filter(x=>x["状態"]==="対応中").length)}${kpi("完了",all.filter(x=>x["状態"]==="完了").length)}${kpi("受付の合計",all.length,"フォーム回答＋手入力")}</div>`+
 (O.srcErr.length?`<div class="banner"><span>次のフォーム回答は閲覧権限がないため表示できません: ${esc(O.srcErr.join("、"))}</span></div>`:"")+
 bar("inbox",sel("inbox",[["open","未完了"],["all","すべて"],...INST.map(s=>[s,s])])+search(),"電話や対面の相談もここに足せます。")+
 tbl(["受付","種別","相手","内容","担当","状態",""],rows.map(x=>`<tr><td style="white-space:nowrap">${esc(x["受付日時"])}</td><td>${pill(x["種別"]||"—","p-b")}</td><td>${esc(x["相手"])}</td><td><div class="clip" title="${esc(x["内容"])}">${esc(x["内容"])}</div>${x["メモ"]?`<div class="lock">メモ: ${esc(x["メモ"])}</div>`:""}</td><td>${esc(x["担当"])}</td><td>${inP(x["状態"])}</td><td style="white-space:nowrap">${isWaiting(x)?`<button class="btn sm" data-of="inbox:${esc(x.key)}:mine">担当する</button> <button class="btn o sm" data-of="inbox:${esc(x.key)}:done">完了</button> `:""}<button class="btn o sm" data-of="inbox:${esc(x.key)}:edit">開く</button></td></tr>`).join(""),"該当する受付はありません。");
}
async function inboxAct(key,act){
 const x=inboxItems().find(i=>i.key===key);if(!x)return;
 const external=key.includes("|");
 const rec=x.rec||null,base=rec?Object.assign({},rec):{ID:key,"受付日時":x["受付日時"],"種別":x["種別"],"相手":x["相手"],"内容":x["内容"],"担当":"","状態":x["状態"],"メモ":""};
 if(act==="edit"){
  if(!external)return openRec("inbox",rec);
  FORMS.of_in={title:x["種別"]+"　"+(x["相手"]||""),btn:"保存する",req:[],fields:[["内容","area"],["担当","text"],["状態","select",INST],["メモ","area"]],
   save:v=>save("inbox",Object.assign(base,{"担当":v["担当"],"状態":v["状態"],"メモ":v["メモ"]}),rec)};
  openForm("of_in",base,{});const t=$("#ff0");if(t)t.readOnly=true;return;
 }
 if(act==="mine"){base["担当"]=me();base["状態"]="対応中"}else base["状態"]="完了";
 await quick(()=>save("inbox",base,rec));
}
async function quick(fn){
 try{await fn();toast("保存しました");await load()}
 catch(e){toast(e.message==="stale"?"他の人が先に変更しました。更新してからやり直してください。":failMsg(e))}
}

function vHplp(){
 const R=O.d.hplp.filter(has);
 const card=r=>{const i=Math.max(0,HPST.indexOf(r["ステージ"]));return `<div class="kcard"><b>${esc(r["案件"])}</b><div class="lock">${esc(r["依頼者"])}${r["担当"]?"／"+esc(r["担当"]):""}</div>${r["ドメイン"]?`<div class="lock">${esc(r["ドメイン"])}</div>`:""}<div>${dueP(dateOf(r["期限"]))} ${link(r["リンク"])}</div>${r["メモ"]?`<div class="lock">${esc(r["メモ"])}</div>`:""}<div class="kact">${i>0?`<button class="btn o sm" data-of="move:${r._row}:-1">◀</button>`:""}${editB("hplp",r)}${i<HPST.length-1?`<button class="btn sm" data-of="move:${r._row}:1">▶</button>`:""}</div></div>`};
 return bar("hplp",search(),"ヒアリングから請求まで ◀▶ で進めます。「未整理」は今の段階を選んでください。")+
 `<div class="kanban" style="grid-template-columns:repeat(${HPST.length},minmax(190px,1fr));overflow-x:auto">${HPST.map(st=>{const l=R.filter(r=>(HPST.includes(r["ステージ"])?r["ステージ"]:"未整理")===st);return `<div class="kcol"><h3>${st} <span>${l.length}</span></h3>${l.map(card).join("")||'<p class="lock">なし</p>'}</div>`}).join("")}</div>`;
}
function vTrips(){
 const R=[...O.d.trips].filter(has).sort((a,b)=>(dateOf(b["出発日"])||0)-(dateOf(a["出発日"])||0));
 const open=O.d.trips.filter(r=>r["状態"]!=="精算済み"),sum=l=>l.reduce((t,r)=>t+(num(r["合計"])||0),0);
 return `<div class="banner" style="background:#fff3d6;color:var(--warn);border-color:#f1dca4"><span>出張旅費規程は決定前です。金額は規程（案）の値なので、決定書の作成と税理士の確認がすむまで精算しないでください。</span></div>
 <div class="grid kpis">${kpi("未精算の出張",open.length,yen(sum(open)))}${kpi("登録した出張",O.d.trips.length)}</div>`+
 bar("trips",search(),"日当と宿泊料は、区分と日数・泊数から自動で計算します。会社が宿を払った場合は宿泊数を0にします。")+
 tbl(["出張者","期間","出張先","日当","宿泊料","交通費","合計","状態",""],R.map(r=>`<tr><td>${esc(r["出張者"])}</td><td style="white-space:nowrap">${esc(ymd(dateOf(r["出発日"])))}〜${esc(ymd(dateOf(r["帰着日"])))}<div class="lock">${esc(r["出張区分"])}</div></td><td><div class="clip" style="min-width:160px">${esc(r["出張先"])}</div><div class="lock">${esc(r["目的"])}</div></td><td>${money(r["日当"])}<div class="lock">${esc(r["日当日数"])}日</div></td><td>${money(r["宿泊料"])}<div class="lock">${esc(r["宿泊数"])}泊</div></td><td>${money(r["交通費"])}</td><td><b>${money(r["合計"])}</b></td><td>${pill(r["状態"]||"申請",{"精算済み":"p-g","報告済み":"p-b"}[r["状態"]]||"p-w")}${r["状態"]==="申請"&&within(r["帰着日"],-7)?"<div>"+pill("報告期限超過","p-r")+"</div>":""}</td><td>${editB("trips",r)}</td></tr>`).join(""));
}
const odNext={"申請":"承認","承認":"発注済み","発注済み":"納品済み"};
function vOrders(){
 const low=lowItems();
 const R=O.d.orders.filter(r=>(O.st.orders==="all"||!["納品済み","却下"].includes(r["状態"]))&&has(r)).reverse();
 return (low.length?`<div class="card" style="margin-bottom:12px"><h2>在庫が下限を下回っている品目</h2>${low.map(([k,o])=>`<div class="todo"><span><b>${esc(k)}</b> <span class="lock">現在 ${o.n}／下限 ${limOf(k)}</span></span>${O.d.orders.some(r=>r["品目"]===k&&!["納品済み","却下"].includes(r["状態"]))?pill("発注の手配中","p-b"):`<button class="btn sm" data-of="order:${esc(k)}">発注を申請</button>`}</div>`).join("")}</div>`:"")+
 bar("orders",sel("orders",[["open","進行中"],["all","すべて"]])+search(),"申請 → 承認（代表）→ 発注済み → 納品済み の順で進めます。")+
 tbl(["申請日","分類","品目","数量","発注先","金額","状態","申請者",""],R.map(r=>{const n=odNext[r["状態"]],can=n&&(n!=="承認"||isAdmin());return `<tr><td style="white-space:nowrap">${esc(r["申請日"])}</td><td>${esc(r["分類"])}</td><td>${esc(r["品目"])}<div class="lock">${esc(r["理由"])}${r["メモ"]?"　"+esc(r["メモ"]):""}</div></td><td>${esc(r["数量"])}</td><td>${esc(r["発注先"])}</td><td>${money(r["金額（税込・円）"])}</td><td>${pill(r["状態"],{"申請":"p-w","承認":"p-b","発注済み":"p-b","納品済み":"p-g","却下":"p-r"}[r["状態"]]||"p-n")}</td><td>${esc(r["申請者"])}</td><td style="white-space:nowrap">${can?`<button class="btn sm" data-of="step:${r._row}">${n==="承認"?"承認する":n+"にする"}</button> `:""}${editB("orders",r)}</td></tr>`}).join(""));
}
function vAssets(){
 const R=O.d.assets.filter(has).sort((a,b)=>(dateOf(a["次回更新日"])||new Date(9e12))-(dateOf(b["次回更新日"])||new Date(9e12)));
 const dom=O.d.assets.filter(r=>r["種別"]==="ドメイン");
 return `<div class="grid kpis">${kpi("ドメイン",dom.length,"更新日が未入力 "+dom.filter(r=>!r["次回更新日"]).length+"件")}${kpi("サービス・アカウント",O.d.assets.length-dom.length)}</div>`+
 bar("assets",search(),"パスワードやキーはここに書かないでください。新しいメンバーへの発行は、この一覧を見て行います。")+
 tbl(["種別","名称","提供元","管理者","次回更新日","費用（年）","用途","状態",""],R.map(r=>`<tr><td>${pill(r["種別"],"p-b")}</td><td>${esc(r["名称"])}${r["メモ"]?`<div class="lock">${esc(r["メモ"])}</div>`:""}</td><td>${esc(r["提供元"])}</td><td>${esc(r["管理者"])}</td><td>${dueP(dateOf(r["次回更新日"]))||'<span class="lock">未入力</span>'}</td><td>${money(r["費用（年・円）"])}</td><td>${esc(r["用途"])}</td><td>${esc(r["状態"])}</td><td>${editB("assets",r)}</td></tr>`).join(""));
}
function vMinutes(){
 const R=O.d.minutes.filter(has).sort((a,b)=>(dateOf(b["日付"])||0)-(dateOf(a["日付"])||0));
 return bar("minutes",search(),"案件名を付けると、案件の詳細画面にも出ます。")+
 tbl(["日付","打合せ","案件","議事録",""],R.map(r=>`<tr><td style="white-space:nowrap">${esc(r["日付"])}</td><td>${esc(r["タイトル"])}</td><td><div class="clip" style="min-width:140px">${esc(r["案件名"])||'<span class="lock">未設定</span>'}</div></td><td>${link(r["URL"])}</td><td>${editB("minutes",r)}</td></tr>`).join(""));
}
function vRally(){
 const g={};O.d.rally.forEach(r=>(g[r["ラリー名"]]=g[r["ラリー名"]]||[]).push(r));
 const names=Object.keys(g);
 D().projects.filter(p=>p["区分"]==="ろからりー"&&p["ステージ"]==="実施中").forEach(p=>{if(!g[p["案件名"]]){g[p["案件名"]]=[];names.push(p["案件名"])}});
 const n=v=>v===""||v==null?"—":esc(v);
 const goal=(name,r)=>{const t=O.d.goals.find(x=>x["ラリー名"]===name);
  const line=(label,now,target)=>{const g=num(target),v=num(now);if(!(g>0))return "";const p=isNaN(v)?0:Math.round(v/g*100);
   return `<div class="hb"><span>${label} 目標${g.toLocaleString()}</span><div class="bar"><i style="width:${Math.min(100,p)}%"></i></div><span>${p}%</span></div>`};
  const body=t?line("参加",r&&r["参加者数"],t["目標参加者数"])+line("チェックイン",r&&r["スタンプ取得数"],t["目標チェックイン数"]):"";
  return (body||'<p class="lock">目標は未設定です。</p>')+(t&&t["メモ"]?`<p class="note">目標：${esc(t["メモ"])}</p>`:"")+`<p style="margin:6px 0 0"><button class="btn o sm" data-of="${t?"edit:goals:"+t._row:"goalnew:"+esc(name)}">${t?"目標を変更":"目標を設定"}</button></p>`};
 return bar("rally",`<a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://locamap.localbridge.jp/admin/">ろかべーすを開く</a>`,"ろかべーすの集計値を記録します。個人情報は入れません。自動取り込みはまだありません。")+
 `<div class="grid eq">${names.map(name=>{const l=g[name].sort((a,b)=>(dateOf(b["取得日"])||0)-(dateOf(a["取得日"])||0)),r=l[0];
  return `<div class="card"><h2>${esc(name)} <span>${r?editB("rally",r):""}</span></h2>${r?`<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));text-align:center">${[["参加者","参加者数"],["チェックイン","スタンプ取得数"],["達成者","達成者数"]].map(([a,k])=>`<div class="kpi"><small>${a}</small><b>${n(r[k])}</b></div>`).join("")}</div><p class="note">${esc(r["取得日"])} 時点${r["メモ"]?"　"+esc(r["メモ"]):""}</p>`:'<p class="lock">数字はまだ記録されていません。</p>'}${goal(name,r)}<p style="margin:8px 0 0"><button class="btn o sm" data-of="rallynew:${esc(name)}">今日の数字を記録</button></p>${l.length>1?`<p class="note">過去: ${l.slice(1,5).map(x=>`${esc(x["取得日"])} 参加${n(x["参加者数"])}`).join("／")}</p>`:""}</div>`}).join("")||'<div class="card lock">まだ記録がありません。</div>'}</div>`;
}
function vLocaid(){
 const all=O.d.locaid,t=r=>+(dateOf(r["取得日"])||0),last=Math.max(0,...all.map(t)),R=all.filter(r=>t(r)===last);
 const days=[...new Set(all.map(t).filter(Boolean))].sort((a,b)=>a-b),prev=days.length>1?days[days.length-2]:0;
 const val=(d,k,item)=>all.filter(r=>t(r)===d&&r["区分"]===k&&(item===null||r["項目"]===item)).reduce((a,r)=>a+(num(r["人数"])||0),0);
 const dl=d=>{const x=new Date(d);return (x.getMonth()+1)+"/"+x.getDate()},sign=v=>v>0?"+"+v:v<0?String(v):"±0";
 const recent=days.slice(-30),peak=Math.max(1,...recent.map(d=>val(d,"登録",null)));
 const trend=recent.length?`<div class="card wrap" style="margin-bottom:14px"><h2>登録者の推移</h2><table class="tbl"><thead><tr><th>取得日</th><th>登録者</th><th>前回比</th><th>プロフィール入力済み</th><th style="width:45%"></th></tr></thead><tbody>${recent.map((d,i)=>{const v=val(d,"登録",null);return `<tr><td>${dl(d)}</td><td>${v}名</td><td>${i?sign(v-val(recent[i-1],"登録",null)):"—"}</td><td>${val(d,"登録","プロフィール入力済み")}名</td><td><div class="bar"><i style="width:${Math.round(v/peak*100)}%"></i></div></td></tr>`}).reverse().join("")}</tbody></table></div>`:"";
 const diff=(k,rows)=>{if(!prev)return "";const c=rows.map(([item,v])=>[item,v-val(prev,k,item)]).filter(x=>x[1]);return `<p class="note">${dl(prev)}から：${c.length?c.map(([item,v])=>`${esc(item)} ${sign(v)}`).join("／"):"増減なし"}</p>`};
 const of=k=>R.filter(r=>r["区分"]===k).map(r=>[r["項目"],num(r["人数"])||0]);
 const total=of("登録").reduce((a,[,n])=>a+n,0),none=l=>l==="未回答"||l==="回答しない";
 const card=(k,rows)=>`<div class="card"><h2>${k}</h2>${rows.length?hb(rows,Math.max(1,...rows.map(x=>x[1])))+diff(k==="登録の状態"?"登録":k,rows):'<p class="lock">記録がありません。</p>'}</div>`;
 const age=["10代","20代","30代","40代","50代","60代","70代","80代以上","未回答"];
 return bar("locaid",`<a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://locamap.localbridge.jp/admin/loca-users">ろかべーすを開く</a>`,"人数の集計だけを記録します。名前や連絡先は入れません。自動取り込みはまだありません。")+
 (R.length?`<p class="note">${esc(R[0]["取得日"])} 時点　登録者 ${total}名（社内・テスト用の登録を含む可能性があります）</p>`:"")+trend+
 `<div class="grid eq">${card("登録の状態",of("登録"))}${card("ログイン方法",of("ログイン方法"))}${card("年代",of("年代").sort((a,b)=>age.indexOf(a[0])-age.indexOf(b[0])))}${card("性別",of("性別"))}${card("都道府県",of("都道府県").sort((a,b)=>none(a[0])-none(b[0])||b[1]-a[1]))}</div>`;
}
function vSeal(){
 const R=[...O.d.seal].sort((a,b)=>(dateOf(b["取得日"])||0)-(dateOf(a["取得日"])||0)),r=R[0]||{},n=k=>r[k]===""||r[k]==null?"—":esc(r[k]);
 return `<div class="grid kpis">${kpi("申請中",n("申請中"))}${kpi("確認・承認待ち",n("確認・承認待ち"))}${kpi("有効な認証",n("有効"))}${kpi("記録した日",r["取得日"]?esc(r["取得日"]):"—")}</div>`+
 bar("seal",`<a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://admin.seal.locapoli.jp/">認証の管理画面を開く</a><a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://seal.locapoli.jp/">紹介ページ</a>`,"申請の確認と承認は管理画面で行います。ここには件数だけを記録します。")+
 tbl(["取得日","申請中","確認・承認待ち","有効","メモ",""],R.map(x=>`<tr><td>${esc(x["取得日"])}</td><td>${esc(x["申請中"])}</td><td>${esc(x["確認・承認待ち"])}</td><td>${esc(x["有効"])}</td><td>${esc(x["メモ"])}</td><td>${editB("seal",x)}</td></tr>`).join(""));
}
const ctTodo=r=>r["状態"]!=="終了"&&(r["状態"]==="更新確認中"||within(r["終了日"],30));
function vContracts(){
 const C=O.d.contracts;
 const R=C.filter(r=>(O.st.contracts==="all"||(O.st.contracts==="todo"?ctTodo(r):O.st.contracts==="active"?r["状態"]!=="終了":r["状態"]==="終了"))&&has(r)).sort((a,b)=>(dateOf(a["終了日"])||new Date(9e12))-(dateOf(b["終了日"])||new Date(9e12)));
 return `<div class="grid kpis">${kpi("確認が必要",C.filter(ctTodo).length,"更新確認中・30日以内に終了")}${kpi("有効",C.filter(r=>r["状態"]!=="終了").length)}${kpi("終了日が未記入",C.filter(r=>r["状態"]!=="終了"&&!r["終了日"]).length)}${kpi("登録数",C.length)}</div>`+
 bar("contracts",sel("contracts",[["todo","確認が必要"],["active","終了していない"],["ended","終了"],["all","すべて"]])+search(),"締結は GMOサイン。ここは期限の管理用です。")+
 tbl(["相手先","種類","締結日","開始日","終了日","自動更新","状態","",""],R.map(r=>`<tr><td>${esc(r["相手先"])}${r["メモ"]?`<div class="lock">${esc(r["メモ"])}</div>`:""}</td><td>${esc(r["種類"])}${r["金額（円）"]?`<div class="lock">${money(r["金額（円）"])}</div>`:""}</td><td>${esc(r["締結日"])}</td><td>${esc(r["開始日"])}</td><td>${r["状態"]==="終了"?esc(r["終了日"]):dueP(dateOf(r["終了日"]))||"—"}</td><td>${esc(r["自動更新"])}</td><td>${pill(r["状態"],{"有効":"p-g","更新確認中":"p-w"}[r["状態"]]||"p-n")}</td><td>${link(r["リンク"])}</td><td>${editB("contracts",r)}</td></tr>`).join(""),"該当する契約はありません。");
}
const unpaid=r=>r["状態"]!=="支払い済み";
const overdue=r=>unpaid(r)&&(x=>x!=null&&x<0)(days(dateOf(r["期限"])));
function vPayments(){
 const P=O.d.payments,sum=l=>l.reduce((t,r)=>t+(num(r["金額（円）"])||0),0),un=P.filter(unpaid),od=P.filter(overdue);
 const R=P.filter(r=>(O.st.payments==="all"||(O.st.payments==="unpaid"?unpaid(r):!unpaid(r)))&&has(r)).sort((a,b)=>(dateOf(a["期限"])||new Date(9e12))-(dateOf(b["期限"])||new Date(9e12)));
 return `<div class="grid kpis">${kpi("未払い",un.length,yen(sum(un)))}${kpi("期限超過",od.length,yen(sum(od)))}</div>`+
 bar("payments",sel("payments",[["unpaid","未払い"],["paid","支払い済み"],["all","すべて"]])+search(),"振込はここでは行いません。口座番号は書かないでください。")+
 tbl(["支払先","内容","金額","期限","状態",""],R.map(r=>`<tr><td>${esc(r["支払先"])}</td><td>${esc(r["内容"])}${r["メモ"]?`<div class="lock">${esc(r["メモ"])}</div>`:""}</td><td>${money(r["金額（円）"])}</td><td>${unpaid(r)?dueP(dateOf(r["期限"]))||"—":esc(r["期限"])}</td><td>${unpaid(r)?pill(r["状態"]||"未払い",overdue(r)?"p-r":"p-w"):pill("支払い済み "+ymd(dateOf(r["支払日"])),"p-g")}</td><td style="white-space:nowrap">${unpaid(r)?`<button class="btn sm" data-of="pay:${r._row}">支払い済みに</button> `:""}${editB("payments",r)}</td></tr>`).join(""),"該当する支払いはありません。");
}
const V={inbox:vInbox,hplp:vHplp,trips:vTrips,orders:vOrders,assets:vAssets,minutes:vMinutes,rally:vRally,locaid:vLocaid,seal:vSeal,contracts:vContracts,payments:vPayments};
Object.entries(V).forEach(([k,f])=>VIEWS[k]=()=>{
 if(!O.loaded)return '<div class="card">読み込み中…</div>';
 if(!O.ok[T[k].s])return '<div class="card">この画面のデータを見る権限がありません。代表に、シートの共有を依頼してください。</div>';
 return f();
});

/* ---- 既存の画面とのつなぎ込み ---- */
const jump=(k,l)=>`<div class="sel"><button class="btn o sm" data-go="${k}">${l} →</button></div>`;
const bv=VIEWS.billing;VIEWS.billing=()=>(O.ok.lim?jump("payments","支払い予定（出ていくお金）"):"")+bv();
const wv=VIEWS.works;VIEWS.works=()=>(O.ok.ops?jump("hplp","HP・LP制作ボード"):"")+wv();
const sv=VIEWS.stock;VIEWS.stock=()=>(O.ok.ops&&lowItems().length?jump("orders","不足品の発注を申請する"):"")+sv();
const baseAlerts=extraAlerts;
extraAlerts=function(){
 const out=[],add=(t,v)=>out.push(`<div class="banner" style="background:#fff3d6;color:var(--warn);border-color:#f1dca4"><span>${esc(t)}</span><button class="btn sm" data-go="${v}">開く</button></div>`);
 if(O.ok.ops){
  const w=inboxItems().filter(x=>x["状態"]==="未対応").length;if(w)add(`未対応の受付が ${w} 件あります。`,"inbox");
  const a=O.d.assets.filter(r=>r["状態"]!=="解約済み"&&within(r["次回更新日"],30)).length;if(a)add(`30日以内に更新日を迎えるドメイン・サービスが ${a} 件あります。`,"assets");
 }
 if(O.ok.lim){
  const p=O.d.payments.filter(r=>unpaid(r)&&within(r["期限"],7));if(p.length)add(`期限が7日以内・超過の支払いが ${p.length} 件あります。`,"payments");
  const c=O.d.contracts.filter(ctTodo).length;if(c)add(`確認が必要な契約が ${c} 件あります。`,"contracts");
 }
 return baseAlerts()+out.join("");
};
const basePj=openPj;
openPj=function(i){
 basePj(i);const p=D().projects[i],box=$("#layer .modal>div");if(!p||!box||!O.ok.ops)return;
 const l=O.d.minutes.filter(r=>r["案件名"]===p["案件名"]).sort((a,b)=>(dateOf(b["日付"])||0)-(dateOf(a["日付"])||0));
 const d=document.createElement("div");
 d.innerHTML=`<h2 style="margin:16px 0 6px">議事録</h2>${l.map(r=>`<div class="todo"><span>${esc(r["日付"])}　${esc(r["タイトル"])}</span>${link(r["URL"])}</div>`).join("")||'<p class="lock">紐付いた議事録はありません。「議事録」の画面で案件名を付けると、ここに出ます。</p>'}`;
 box.insertBefore(d,box.querySelector(".acts"));
};

/* ---- 操作 ---- */
const find=(k,row)=>O.d[k].find(r=>r._row===+row);
document.addEventListener("click",e=>{
 const m=e.target.closest("[data-of]");if(!m)return;
 const s=m.dataset.of,act=s.slice(0,s.indexOf(":")),rest=s.slice(s.indexOf(":")+1);
 const [a,b]=rest.split(":");
 if(act==="new")openRec(a,null,{inbox:{"状態":"未対応","担当":me()},hplp:{"ステージ":"ヒアリング"},trips:{"出張者":me(),"出張区分":"宿泊","出発日":todayStr(),"帰着日":todayStr(),"状態":"申請"},orders:{"状態":"申請"},assets:{"状態":"利用中"},minutes:{"日付":todayStr()},rally:{"取得日":todayStr()},locaid:{"取得日":todayStr()},seal:{"取得日":todayStr()},contracts:{"状態":"有効"},payments:{"状態":"未払い"}}[a]);
 else if(act==="edit"){const r=find(a,b);if(r)openRec(a,r)}
 else if(act==="inbox"){const i=rest.lastIndexOf(":");inboxAct(rest.slice(0,i),rest.slice(i+1))}
 else if(act==="move"){const r=find("hplp",a);if(!r)return;const i=Math.max(0,HPST.indexOf(r["ステージ"]))+ +b;if(HPST[i])quick(()=>save("hplp",Object.assign({},r,{"ステージ":HPST[i]}),r))}
 else if(act==="step"){const r=find("orders",a);if(r&&odNext[r["状態"]])quick(()=>save("orders",Object.assign({},r,{"状態":odNext[r["状態"]]}),r))}
 else if(act==="order")openRec("orders",null,{"分類":"印刷","品目":rest,"数量":String(Math.max(1,Math.ceil(limOf(rest)-(stockSum()[rest]||{n:0}).n))),"理由":"在庫が下限を下回ったため","状態":"申請"});
 else if(act==="pay"){const r=find("payments",a);if(r)openRec("payments",r,{"状態":"支払い済み","支払日":todayStr()})}
 else if(act==="goalnew")openRec("goals",null,{"ラリー名":rest});
 else if(act==="rallynew")openRec("rally",null,{"ラリー名":rest,"取得日":todayStr()});
});
document.addEventListener("change",e=>{const k=e.target.dataset&&e.target.dataset.offilter;if(k){O.st[k]=e.target.value;render()}});
document.addEventListener("input",e=>{if(e.target.id==="ofq"){O.q=e.target.value;render();keep("ofq")}});
addEventListener("hashchange",()=>{O.q=""});

{const h=location.hash.slice(1);if(V[h]){S.view=h;render()}}
if(S.token&&S.data)officeLoad();
})();
