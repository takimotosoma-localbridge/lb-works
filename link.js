// ろかぽり営業と案件一覧の連結。金額と予算感をそろえる
RANGES.sales="ろかぽり営業!A1:O1000";
const SL_STAGE={"新規":"リード","接触済":"初回面談済","提案中":"提案中","見積提出":"見積・予算化待ち","受注":"準備中"};
const slAmt=r=>num(r["見込み金額（税抜・円）"])||0;
const linkedSales=name=>D().sales.filter(r=>r["案件名"]===name&&r["ステータス"]!=="見送り");
const salesSum=name=>linkedSales(name).reduce((t,r)=>t+slAmt(r),0);
// 営業に金額があればその合計、なければ案件一覧の想定金額
const pjAmt=p=>p._sales?p._amt:salesSum(p["案件名"])||amount(p);
const pjDiff=p=>{const s=p._sales?0:salesSum(p["案件名"]);return s&&amount(p)&&s!==amount(p)?amount(p):0};
function allPj(){
 const names=new Set(D().projects.map(p=>p["案件名"]));
 const extra=D().sales.filter(r=>!names.has(r["案件名"])&&r["ステータス"]!=="見送り").map(r=>({"案件名":r["相手（氏名・陣営）"]+"（営業）","ステージ":SL_STAGE[r["ステータス"]]||"リード","区分":"ろかぽり","相手先":r["相手（氏名・陣営）"],"担当":r["担当"],"期限":r["期限"],_sales:r._row,_amt:slAmt(r)}));
 return [...D().projects,...extra];
}
const budget=list=>list.filter(p=>p["ステージ"]!=="完了").reduce((t,p)=>t+pjAmt(p),0);
function budgetByKubun(){const m={};allPj().forEach(p=>{const k=p["区分"]||"区分なし";m[k]=(m[k]||0)+budget([p])});return Object.entries(m).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])}

const dashBase=VIEWS.dashboard;
VIEWS.dashboard=()=>dashBase().replace(/<small>想定金額（進行中）<\/small><b>[^<]*<\/b><span>[^<]*<\/span>/,()=>`<small>全体の予算感（進行中）</small><b>${yen(budget(allPj()))}</b><span>${budgetByKubun().map(([k,n])=>`${esc(k)} ${yen(n)}`).join("／")}（税抜・営業を含む）</span>`);

VIEWS.projects=()=>{
 const f=S.pj,P=allPj();
 let rows=P.filter(p=>(f.st==="all"||p["ステージ"]===f.st)&&(f.kb==="all"||p["区分"]===f.kb)&&(!f.q||((p["案件名"]||"")+(p["相手先"]||"")).includes(f.q)));
 rows=f.sort==="想定金額"?sortRows(rows,"",f.d,pjAmt):sortRows(rows,f.sort,f.d);
 const th=(k,l)=>`<th class="s" data-sp="${k}">${l}${f.sort===k?(f.d>0?" ▲":" ▼"):""}</th>`;
 const opt=(k,v)=>uniq(P,k).map(s=>`<option ${v===s?"selected":""}>${esc(s)}</option>`).join("");
 const tr=p=>`<tr class="row" ${p._sales?`data-sales="${p._sales}"`:`data-pj="${D().projects.indexOf(p)}"`}><td><div class="clip">${esc(p["案件名"])}</div></td><td>${pill(p["ステージ"]||"—",stP(p["ステージ"]))}</td><td>${esc(p["区分"])}</td><td><div class="clip">${esc(p["相手先"])}</div></td><td>${esc(p["担当"])}</td><td>${dueP(dateOf(p["期限"]))||"—"}</td><td>${pjAmt(p)?yen(pjAmt(p)):"—"}${pjDiff(p)?`<div class="lock">一覧の入力 ${yen(pjDiff(p))}</div>`:""}</td></tr>`;
 return `<div class="sel"><input id="pjq" placeholder="案件名・相手先で検索" value="${esc(f.q)}"><select id="pjs"><option value="all">すべてのステージ</option>${opt("ステージ",f.st)}</select><select id="pjk"><option value="all">すべての区分</option>${opt("区分",f.kb)}</select><span class="note" style="margin:0">${rows.length}件　｜　予算感（完了を除く） ${yen(budget(rows))}</span></div>
 <div class="card wrap" style="padding:0"><table class="tbl"><thead><tr>${th("案件名","案件名")}${th("ステージ","ステージ")}${th("区分","区分")}${th("相手先","相手先")}${th("担当","担当")}${th("期限","期限")}${th("想定金額","想定金額")}</tr></thead><tbody>${rows.map(tr).join("")||'<tr><td colspan="7" class="lock">該当する案件がありません</td></tr>'}</tbody></table></div>`;
};

const openPjBase=openPj;
openPj=function(i){
 openPjBase(i);const p=D().projects[i];if(!p)return;
 const L=linkedSales(p["案件名"]),sum=salesSum(p["案件名"]);
 const dt=[...document.querySelectorAll("#layer dt")].find(e=>e.textContent==="想定金額");
 if(dt)dt.nextElementSibling.textContent=(pjAmt(p)?yen(pjAmt(p)):"—")+(pjDiff(p)?`（一覧の入力 ${yen(pjDiff(p))}）`:"");
 const acts=$("#layer .acts");
 if(L.length)acts.insertAdjacentHTML("beforebegin",`<p class="lock">ひも付いた営業（押すと金額を編集）</p>${L.map(r=>`<p><button class="btn o sm" data-sales="${r._row}">${esc(r["相手（氏名・陣営）"])}　${slAmt(r)?yen(slAmt(r)):"金額未入力"}</button></p>`).join("")}`);
 if(!sum)acts.insertAdjacentHTML("afterbegin",`<button class="btn o" data-pjamt="${i}">金額を入力</button>`);
};
FORMS.pjAmount={title:"想定金額を入力",btn:"保存する",req:["想定金額（税抜・円）"],
 fields:[["想定金額（税抜・円）","text"]],
 check:v=>isNaN(num(v["想定金額（税抜・円）"]))?"金額は数字で入力してください。":"",
 save:(v,ctx)=>putPjAmount(ctx.name,num(v["想定金額（税抜・円）"]))};
async function putPjAmount(name,n){
 const vals=(await getRow("案件一覧!A1:G200")).values||[],i=vals.findIndex(r=>r[0]===name);
 if(i<1||!String(vals[0][6]||"").startsWith("想定金額"))throw new Error("stale");
 return putRow(`案件一覧!G${i+1}`,[n]);
}
document.addEventListener("click",e=>{
 const m=e.target.closest("[data-pjamt]");if(!m)return;const p=D().projects[+m.dataset.pjamt];if(!p)return;
 openForm("pjAmount",{"想定金額（税抜・円）":amount(p)||""},{name:p["案件名"]});$("#layer h2").textContent=p["案件名"];
});

// 営業の保存後、ひも付いた案件の想定金額を営業の合計に合わせる
async function syncPjAmount(name){
 if(!name)return;
 const rows=toRows((await getRow("ろかぽり営業!A1:O1000")).values);
 const sum=rows.filter(r=>r["案件名"]===name&&r["ステータス"]!=="見送り").reduce((t,r)=>t+slAmt(r),0);
 if(sum)await putPjAmount(name,sum);
}
const PJ_FIELD=["案件名","pj"];
FORMS.sales.fields.splice(1,0,PJ_FIELD);
FORMS.sales.save=async v=>{
 await appendRow("ろかぽり営業",[nowStr(),cut(v["相手（氏名・陣営）"],200),v["区分"],cut(v["地域・選挙"],200),v["立場"],v["ステータス"],cut(v["次のアクション"],500),slash(v["期限"]),numOrEmpty(v["見込み金額（税抜・円）"]),cut(v["担当"],100),cut(v["メモ"],2000),S.user,nowStr(),slash(v["選挙日"]),v["案件名"]]);
 await syncPjAmount(v["案件名"]);
};
FORMS.salesEdit.fields.unshift(PJ_FIELD);
const salesEditBase=FORMS.salesEdit.save;
FORMS.salesEdit.save=async(v,ctx)=>{
 await salesEditBase(v,ctx);
 await putRow(`ろかぽり営業!O${ctx.row}`,[v["案件名"]]);
 await syncPjAmount(v["案件名"]);
};
const openSalesBase=openSales;
openSales=function(row){
 openSalesBase(row);const r=D().sales.find(x=>x._row===row);if(!r)return;
 const i=FORMS.salesEdit.fields.indexOf(PJ_FIELD),e=$("#ff"+i);if(e)e.value=D().projects.some(p=>p["案件名"]===r["案件名"])?r["案件名"]:"";
 $("#fmsg").insertAdjacentHTML("beforebegin",'<p class="lock">案件を選ぶと、その案件の想定金額は、ひも付いた営業の見込み金額の合計になります。</p>');
};

const salesBase=VIEWS.sales;
VIEWS.sales=()=>{
 let h=salesBase().replace(/進行中の見込み ¥[\d,]+/,()=>`ろかぽりの予算感 ${yen(budget(allPj().filter(p=>p["区分"]==="ろかぽり")))}（案件一覧と同じ）`);
 D().sales.filter(r=>r["案件名"]).forEach(r=>{h=h.replace(`data-sales="${r._row}"><td>`,()=>`data-sales="${r._row}"><td><div class="lock">📁 ${esc(r["案件名"])}</div>`)});
 return h;
};

// 案件の編集。変えた項目のセルだけを書き換える
const PJ_EDIT=["ステージ","区分","担当","相手先","次のアクション","期限","実施時期","想定金額（税抜・円）","直近の動き","Slack","関連資料"];
const PJ_AREA=["相手先","次のアクション","直近の動き"],PJ_AMT="想定金額（税抜・円）";
// 入力欄に出る形にそろえる（開いたときと比べて、変えた項目を見分ける）
function pjInput(k,raw){
 const s=String(raw==null?"":raw).replace(/\r\n?/g,"\n").trim();
 if(k==="期限"){const d=dateOf(s);return d?`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`:""}
 if(k===PJ_AMT)return s.replace(/[^\d]/g,"");
 return s;
}
function openPjEdit(i){
 const p=D().projects[i];if(!p)return;
 const keys=PJ_EDIT.filter(k=>k in p),init={};keys.forEach(k=>init[k]=pjInput(k,p[k]));
 const sel=(k,base)=>[...new Set([init[k],...base,...uniq(D().projects,k)])];
 FORMS.pjEdit={title:p["案件名"],btn:"保存する",req:[],
  fields:keys.map(k=>k==="ステージ"?[k,"select",sel(k,["リード","初回面談済","提案中","見積・予算化待ち","準備中","実施中","完了"])]:k==="区分"?[k,"select",sel(k,[])]:[k,k==="期限"?"date":PJ_AREA.includes(k)?"area":"text"]),
  check:v=>v[PJ_AMT]&&v[PJ_AMT]!==init[PJ_AMT]&&isNaN(num(v[PJ_AMT]))?"金額は数字で入力してください。":["Slack","関連資料"].some(k=>v[k]&&v[k]!==init[k]&&!safeUrl(v[k]))?"リンクは https:// で始まるURLを入力してください。":"",
  save:v=>savePj(p["案件名"],init,v)};
 openForm("pjEdit",init);
}
async function savePj(name,init,v){
 const changed=Object.keys(init).filter(k=>v[k]!==init[k]);
 if(!changed.length)return;
 const vals=(await getRow("案件一覧!A1:M200")).values||[],h=(vals[0]||[]).map(x=>String(x).trim()),nameCol=h.indexOf("案件名");
 const hit=vals.map((r,i)=>String(r[nameCol]||"").trim()===name?i:-1).filter(i=>i>0);
 if(hit.length!==1)throw new Error("stale");
 const row=vals[hit[0]],data=[],log=[];
 const cell=(k,val)=>{const c=h.indexOf(k);if(c<0)throw new Error("stale");data.push({range:`案件一覧!${String.fromCharCode(65+c)}${hit[0]+1}`,values:[[val]]})};
 changed.forEach(k=>{
  // 開いた後に他の人が同じ項目を変えていたら、上書きしない
  if(pjInput(k,row[h.indexOf(k)])!==init[k])throw new Error("stale");
  const val=k==="期限"?slash(v[k]):k===PJ_AMT&&v[k]?num(v[k]):cut(v[k],45000);
  cell(k,val);log.push(`${k}: ${cut(row[h.indexOf(k)]||"（空欄）",40)} → ${cut(val===""?"（空欄）":val,40)}`);
 });
 if(h.includes("最終更新"))cell("最終更新",todayStr());
 await api("/values:batchUpdate",{method:"POST",body:JSON.stringify({valueInputOption:"RAW",data})});
 logw("案件一覧","更新",`${name}　${log.join(" / ")}`);
}
const openPjView=openPj;
openPj=function(i){
 openPjView(i);if(!D().projects[i])return;
 $("#layer .acts").insertAdjacentHTML("afterbegin",`<button class="btn" data-pjedit="${i}">編集する</button>`);
};
document.addEventListener("click",e=>{const m=e.target.closest("[data-pjedit]");if(m)openPjEdit(+m.dataset.pjedit)});
