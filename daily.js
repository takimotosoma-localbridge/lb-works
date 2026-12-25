// 日報：日付を選んで提出できるようにする（app.js の日報フォームを置き換える）
const DAILY_KEYS=["今日やったこと","明日やること","困りごと"];
function myDaily(d){return D().daily.find(r=>slash(r["日付"])===d&&(r["メール"]||"").toLowerCase()===(S.user||"").toLowerCase())}
const dailyVals=d=>{const r=myDaily(d);return DAILY_KEYS.map(k=>r?String(r[k]||""):"")};
const dailyNote=d=>{$("#fmsg").textContent=myDaily(d)?`${d} は提出済みです。保存すると上書きします。`:""};

FORMS.daily={title:"日報を書く",btn:"保存する",req:["日付","今日やったこと"],
 fields:[["日付","date"],["今日やったこと","area"],["明日やること","area"],["困りごと","area"]],
 check:v=>slash(v["日付"])>todayStr()?"未来の日付の日報は出せません。":"",
 save:v=>{const d=slash(v["日付"]),ex=myDaily(d),row=[d,S.user,(S.user||"").split("@")[0],...DAILY_KEYS.map(k=>cut(v[k],3000)),nowStr()];return ex?putRow(`日報!A${ex._row}:G${ex._row}`,row):appendRow("日報",row)}};

function openDaily(){
 const d=todayStr(),vals=dailyVals(d),init={"日付":d};DAILY_KEYS.forEach((k,i)=>init[k]=vals[i]);
 openForm("daily",init,{date:d,loaded:vals,drafts:{}});
 $("#ff0").max=d.replace(/\//g,"-");dailyNote(d);
}
// 日付を変えたら、その日の提出内容を読み込む（書きかけは日付ごとに残す）
function changeDailyDate(){
 const c=FCTX.ctx,d=slash($("#ff0").value);if(!d||d===c.date)return;
 const els=[1,2,3].map(i=>$("#ff"+i)),now=els.map(e=>e.value),dirty=now.some((x,i)=>x!==c.loaded[i]);
 if(dirty)c.drafts[c.date]=now;else delete c.drafts[c.date];
 const saved=dailyVals(d),carry=dirty&&!myDaily(d)&&!c.drafts[d],next=c.drafts[d]||(carry?now:saved);
 if(carry)delete c.drafts[c.date];
 els.forEach((e,i)=>e.value=next[i]);
 c.date=d;c.loaded=saved;dailyNote(d);
}
document.addEventListener("change",e=>{if(e.target.id==="ff0"&&FCTX&&FCTX.kind==="daily")changeDailyDate()});
