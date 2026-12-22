"use strict";
/* 人事（採用・面談メモ・名簿・オンボーディング）。データは人事専用シートだけに置く。
   見られる人はそのシートの共有設定で決まる。メインのシートや変更履歴には書き込まない。 */
(()=>{
if(!CFG.HR_SHEET_ID)return;
const HR={ok:false,tab:"rec",st:"open",rec:[],mem:[],onb:[],note:[],who:"",ctx:null};
const ST=["応募","書類選考","カジュアル面談","面接","内定","承諾","見送り","辞退"],ENDED=["承諾","見送り","辞退"];
const ONB=["Googleアカウントの発行","Slackへの招待","ろかワークスの利用承認","契約書の締結","PC・備品の準備","初日の説明と顔合わせ"];
/* 評価の4項目と合否ラインは「採用・カジュアル面談 評価基準書（事業開発ver）」のとおり */
const SC=["自走力・仮説思考","カルチャー・GIVE精神","推しへの解像度・熱量","テキスト・リモート適性"];
const judge=v=>{const n=SC.map(k=>+v[k]||0);if(n.some(x=>!x))return["","未評価"];const t=n.reduce((a,b)=>a+b,0);
 return[t,t<15||n.some(x=>x<3)?"基準未達":n[0]<4||n[1]<4?"慎重判断":"通過"]};
const BASE="https://sheets.googleapis.com/v4/spreadsheets/"+CFG.HR_SHEET_ID;
const hapi=async(path,opt)=>{
 if(Date.now()>S.exp){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 const r=await fetch(BASE+path,Object.assign({headers:{Authorization:"Bearer "+S.token,"Content-Type":"application/json"}},opt||{}));
 if(r.status===401){S.status="expired";S.msg="ログインの有効期限が切れました。";render();throw new Error("expired")}
 if(r.status===403)throw new Error("noedit");
 if(!r.ok)throw new Error("http"+r.status);
 return r.json();
};
const add=(tab,rows)=>hapi(`/values/${enc(tab+"!A1")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:rows})});
const put=(a1,row)=>hapi(`/values/${enc(a1)}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[row]})});
/* 行の先頭2列が読み込み時と同じか確かめてから上書きする */
const same=async(tab,row,a,b)=>{const c=((await hapi(`/values/${enc(`${tab}!A${row}:B${row}`)}`)).values||[[]])[0];if((c[0]||"")!==a||(c[1]||"")!==b)throw new Error("stale")};

function showNav(on){
 const i=NAVG.findIndex(g=>g[0]==="人事");
 if(on&&i<0){NAVG.push(["人事",[["hr","🧑‍🤝‍🧑 人事"]]])}
 if(!on&&i>=0)NAVG.splice(i,1);
}
TITLE.hr="🧑‍🤝‍🧑 人事";
async function hrLoad(){
 if(!S.token||Date.now()>S.exp)return;
 const who=S.user;
 try{
  const q=["採用!A1:L1000","名簿!A1:G500","オンボーディング!A1:G3000","面談メモ!A1:Q1000"].map(x=>"ranges="+encodeURIComponent(x)).join("&");
  const r=await fetch(`${BASE}/values:batchGet?${q}`,{headers:{Authorization:"Bearer "+S.token}});
  if(who!==S.user||!S.token)return;
  if(r.status===403||r.status===404){Object.assign(HR,{ok:false,rec:[],mem:[],onb:[],note:[]})}
  else if(r.ok){const v=(await r.json()).valueRanges;Object.assign(HR,{ok:true,rec:toRows(v[0].values),mem:toRows(v[1].values),onb:toRows(v[2].values),note:toRows(v[3].values)})}
 }catch(_){}
 showNav(HR.ok&&S.status==="ok");
 if(S.status==="ok")render();
}
const baseLoad=load;load=async function(){await baseLoad();await hrLoad()};
const baseLogout=logout;logout=function(){Object.assign(HR,{ok:false,rec:[],mem:[],onb:[],note:[]});showNav(false);baseLogout()};

const stPill=s=>pill(s||"—",{"内定":"p-g","承諾":"p-g","見送り":"p-r","辞退":"p-r","カジュアル面談":"p-w","面接":"p-w"}[s]||"p-b");
const isLive=r=>!ENDED.includes(r["ステージ"]);
const table=(head,body)=>`<div class="card wrap" style="padding:0"><table class="tbl"><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${body||`<tr><td colspan="${head.length}" class="lock">まだ登録がありません。</td></tr>`}</tbody></table></div>`;
function recView(){
 const rows=HR.rec.filter(r=>HR.st==="all"||(HR.st==="open"?isLive(r):r["ステージ"]===HR.st));
 const count=ST.map(s=>`${s} ${HR.rec.filter(r=>r["ステージ"]===s).length}`).join("　／　");
 return `<p class="note" style="margin:0 0 10px">${count}</p><div class="sel"><button class="btn" data-hr="new:hrRec">＋ 候補者を追加</button><select id="hrst"><option value="open" ${HR.st==="open"?"selected":""}>選考中</option><option value="all" ${HR.st==="all"?"selected":""}>すべて</option>${ST.map(s=>`<option ${HR.st===s?"selected":""}>${s}</option>`).join("")}</select><span class="note" style="margin:0">応募書類はHERPで管理し、ここには進み具合を書きます。</span></div>`+
 table(["氏名","職種","ステージ","面談担当","面談日","次のアクション","期限","HERP",""],rows.map(r=>`<tr><td>${esc(r["氏名"])}</td><td>${esc(r["職種"])}</td><td>${stPill(r["ステージ"])}</td><td>${esc(r["面談担当"])}</td><td>${esc(r["面談日"])}</td><td><div class="clip">${esc(r["次のアクション"])}</div></td><td>${isLive(r)?dueP(dateOf(r["期限"])):esc(r["期限"])}</td><td>${safeUrl(r["HERPリンク"])?`<a href="${esc(r["HERPリンク"])}" target="_blank" rel="noopener">開く</a>`:""}</td><td style="white-space:nowrap"><button class="btn sm" data-hr="note:${r._row}">面談メモ</button> ${notesOf(r["氏名"]).length?`<button class="btn o sm" data-hr="show:${r._row}">${notesOf(r["氏名"]).length}件</button> `:""}<button class="btn o sm" data-hr="edit:hrRec:${r._row}">編集</button></td></tr>`).join(""));
}
const notesOf=n=>HR.note.filter(r=>r["候補者"]===n);
const vPill=s=>pill(s||"未評価",{"通過":"p-g","慎重判断":"p-w","基準未達":"p-r"}[s]||"p-n");
function noteView(){
 const names=[...new Set(HR.note.map(r=>r["候補者"]))];
 const rows=HR.note.filter(r=>!HR.who||r["候補者"]===HR.who).sort((a,b)=>(b["面談日"]||"").localeCompare(a["面談日"]||"")||b._row-a._row);
 const part=(h,v)=>v?`<p style="margin:8px 0 0;white-space:pre-wrap"><b>${h}</b><br>${esc(v)}</p>`:"";
 return `<div class="sel"><button class="btn" data-hr="new:hrNote">＋ 面談メモを書く</button><select id="hrwho"><option value="">すべての候補者</option>${names.map(n=>`<option ${HR.who===n?"selected":""}>${esc(n)}</option>`).join("")}</select><a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://docs.google.com/document/d/13zNmVHI0s_YBoBS6OmOx8Y9C28PLsdMVsmF_zyWClqo/edit">評価基準書を開く</a></div>`+
 (rows.map(r=>`<div class="card" style="margin-bottom:10px"><h2>${esc(r["候補者"])} <span>${esc(r["面談日"])}　${esc(r["種別"])}　${esc(r["面談担当"])}</span></h2><p style="margin:0">${vPill(r["判定"])} ${r["合計"]?`<b>${esc(r["合計"])}/20</b>　`:""}<span class="lock">${SC.map(k=>`${k} ${esc(r[k]||"—")}`).join("　／　")}</span></p>${part("良かった点",r["良かった点"])}${part("懸念点",r["懸念点"])}${part("メモ",r["メモ"])}${part("次のアクション",r["次のアクション"])}<p style="margin:8px 0 0"><button class="btn o sm" data-hr="edit:hrNote:${r._row}">編集</button></p></div>`).join("")||'<div class="card lock">まだ面談メモがありません。</div>');
}
function memView(){
 return `<div class="sel"><button class="btn" data-hr="new:hrMem">＋ メンバーを追加</button></div>`+
 table(["氏名","部署","担当","入社日","メール","状態",""],HR.mem.map(r=>`<tr><td>${esc(r["氏名"])}</td><td>${esc(r["部署"])}</td><td>${esc(r["担当"])}${r["メモ"]?`<div class="lock">${esc(r["メモ"])}</div>`:""}</td><td>${esc(r["入社日"])}</td><td>${esc(r["メール"])}</td><td>${pill(r["状態"]||"在籍",r["状態"]==="退職"?"p-n":"p-g")}</td><td><button class="btn o sm" data-hr="edit:hrMem:${r._row}">編集</button></td></tr>`).join(""));
}
function onbView(){
 const g={};HR.onb.forEach(r=>(g[r["氏名"]]=g[r["氏名"]]||[]).push(r));
 return `<div class="sel"><button class="btn" data-hr="new:hrStart">＋ 入社する人のチェックリストを作る</button><button class="btn o" data-hr="new:hrTask">＋ 項目を追加</button></div>`+
 (Object.entries(g).map(([n,l])=>{const d=l.filter(r=>r["状態"]==="完了").length;return `<div class="card" style="margin-bottom:10px"><h2>${esc(n)} <span>${d}/${l.length} 完了</span></h2>${l.map(r=>`<div class="todo"><span>${r["状態"]==="完了"?"✅":"⬜"} ${esc(r["項目"])} <span class="lock">${esc(r["担当"])}</span> ${r["状態"]==="完了"?"":dueP(dateOf(r["期限"]))}</span><span><button class="btn o sm" data-hr="done:${r._row}">${r["状態"]==="完了"?"戻す":"完了"}</button> <button class="btn o sm" data-hr="edit:hrTask:${r._row}">編集</button></span></div>`).join("")}</div>`}).join("")||'<div class="card lock">入社する人がいたら、上のボタンでチェックリストを作れます。</div>');
}
VIEWS.hr=()=>{
 if(!HR.ok)return '<div class="card">この画面は、代表と人事・広報部だけが使えます。</div>';
 const tabs=[["rec","採用管理"],["note","面談メモ"],["mem","メンバー名簿"],["onb","オンボーディング"]].map(([k,l])=>`<button class="btn sm ${HR.tab===k?"":"o"}" data-hr="tab:${k}">${l}</button>`).join("");
 return `<div class="sel">${tabs}<a class="btn o sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/${esc(CFG.HR_SHEET_ID)}/edit">人事シートを開く</a></div>`+{rec:recView,note:noteView,mem:memView,onb:onbView}[HR.tab]();
};

const d=k=>slash(k);
const recRow=(v,id)=>[id,cut(v["氏名"],100),cut(v["職種"],100),v["ステージ"],cut(v["面談担当"],100),d(v["面談日"]),cut(v["次のアクション"],500),d(v["期限"]),cut(v["HERPリンク"],500),cut(v["メモ"],2000),S.user,nowStr()];
const memRow=v=>[cut(v["氏名"],100),cut(v["部署"],100),cut(v["担当"],500),d(v["入社日"]),cut(v["メール"],200),v["状態"],cut(v["メモ"],1000)];
const taskRow=(v,id,st)=>[id,cut(v["氏名"],100),cut(v["項目"],200),cut(v["担当"],100),d(v["期限"]),st,nowStr()];
Object.assign(FORMS,{
 hrRec:{title:"候補者",btn:"保存する",req:["氏名"],
  fields:[["氏名","text"],["職種","text"],["ステージ","select",ST],["面談担当","text"],["面談日","date"],["次のアクション","text"],["期限","date"],["HERPリンク","text"],["メモ","area"]],
  check:v=>v["HERPリンク"]&&!safeUrl(v["HERPリンク"])?"HERPリンクは https:// で始まるURLを入れてください。":"",
  save:async(v,c)=>{if(!c.row)return add("採用",[recRow(v,"HR-"+stamp())]);await same("採用",c.row,c.a,c.b);return put(`採用!A${c.row}:L${c.row}`,recRow(v,c.a))}},
 hrMem:{title:"メンバー",btn:"保存する",req:["氏名"],
  fields:[["氏名","text"],["部署","text"],["担当","area"],["入社日","date"],["メール","text"],["状態","select",["在籍","入社予定","休職","退職"]],["メモ","area"]],
  save:async(v,c)=>{if(!c.row)return add("名簿",[memRow(v)]);await same("名簿",c.row,c.a,c.b);return put(`名簿!A${c.row}:G${c.row}`,memRow(v))}},
 hrStart:{title:"チェックリストを作る",btn:"作成する",req:["氏名"],
  fields:[["氏名","text"],["担当","text"],["期限","date"]],
  save:v=>add("オンボーディング",ONB.map((t,i)=>taskRow({...v,"項目":t},"ON-"+stamp()+"-"+(i+1),"未完了")))},
 hrTask:{title:"オンボーディングの項目",btn:"保存する",req:["氏名","項目"],
  fields:[["氏名","text"],["項目","text"],["担当","text"],["期限","date"]],
  save:async(v,c)=>{if(!c.row)return add("オンボーディング",[taskRow(v,"ON-"+stamp(),"未完了")]);await same("オンボーディング",c.row,c.a,c.b);return put(`オンボーディング!A${c.row}:G${c.row}`,taskRow(v,c.a,c.st))}}
});
const noteRow=(v,id)=>{const c=HR.rec.find(r=>r["氏名"]===v["候補者"]),[t,j]=judge(v);
 return [id,cut(v["候補者"],100),d(v["面談日"]),v["種別"],cut(v["面談担当"],100),...SC.map(k=>v[k]),t,j,cut(v["良かった点"],3000),cut(v["懸念点"],3000),cut(v["メモ"],10000),cut(v["次のアクション"],500),S.user,nowStr()]};
FORMS.hrNote={title:"面談メモ",btn:"保存する",req:["候補者","面談日"],
 get fields(){const names=[...new Set([...HR.rec.filter(isLive),...HR.rec,...HR.note].map(r=>r["氏名"]||r["候補者"]))];
  return [["候補者","select",["",...names]],["面談日","date"],["種別","select",["カジュアル面談","一次面接","最終面接","その他"]],["面談担当","text"],
  ...SC.map(k=>[k,"select",["","5","4","3","2","1"]]),["良かった点","area"],["懸念点","area"],["メモ","area"],["次のアクション","text"]]},
 save:async(v,c)=>{if(!c.row)return add("面談メモ",[noteRow(v,"MN-"+stamp())]);await same("面談メモ",c.row,c.a,c.b);return put(`面談メモ!A${c.row}:Q${c.row}`,noteRow(v,c.a))}};
const listOf={hrRec:()=>HR.rec,hrMem:()=>HR.mem,hrTask:()=>HR.onb,hrNote:()=>HR.note};
const keyOf={hrRec:["ID","氏名"],hrMem:["氏名","部署"],hrTask:["ID","氏名"],hrNote:["ID","候補者"]};
async function toggle(row){
 const r=HR.onb.find(x=>x._row===row);if(!r)return;
 try{await same("オンボーディング",row,r["ID"],r["氏名"]);await put(`オンボーディング!F${row}:G${row}`,[r["状態"]==="完了"?"未完了":"完了",nowStr()]);await load()}
 catch(e){toast(e.message==="stale"?"他の人が先に変更しました。更新してからやり直してください。":failMsg(e))}
}
document.addEventListener("click",e=>{
 const m=e.target.closest("[data-hr]");if(!m)return;
 const [act,a,b]=m.dataset.hr.split(":");
 if(act==="tab"){HR.tab=a;HR.who="";render()}
 else if(act==="done")toggle(+a);

 else if(act==="note"){const r=HR.rec.find(x=>x._row===+a);if(r)openForm("hrNote",{"候補者":r["氏名"],"面談日":todayStr(),"面談担当":r["面談担当"]},{})}
 else if(act==="show"){const r=HR.rec.find(x=>x._row===+a);if(r){HR.who=r["氏名"];HR.tab="note";render()}}
 else if(act==="new")openForm(a,a==="hrNote"?{"候補者":HR.who,"面談日":todayStr()}:{},{});
 else if(act==="edit"){const r=listOf[a]().find(x=>x._row===+b);if(!r)return;const [k1,k2]=keyOf[a];openForm(a,r,{row:r._row,a:r[k1]||"",b:r[k2]||"",st:r["状態"]})}
});
document.addEventListener("change",e=>{if(e.target.id==="hrst"){HR.st=e.target.value;render()}if(e.target.id==="hrwho"){HR.who=e.target.value;render()}});
if(location.hash==="#hr"){S.view="hr";render()}
if(S.token&&S.data)hrLoad();
})();
