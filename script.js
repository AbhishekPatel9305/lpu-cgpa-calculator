document.addEventListener("DOMContentLoaded",function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const STORE="lpu-academic-hub-v2",pointsFromMarks=m=>m>=90?10:m>=80?9:m>=70?8:m>=60?7:m>=50?6:m>=45?5:m>=40?4:0;
let saveTimer;
const container=$("#semesters"),semesterTpl=$("#semester-template"),subjectTpl=$("#subject-template");
const componentLabels={ca:"Continuous Assessment (CA)",attendance:"Attendance",mte:"Mid-Term Exam (MTE)",ete:"End-Term Theory Exam",practical:"End-Term Practical Exam"};
function field(label,key){return '<label class="component-field"><span>'+label+'</span><div><input class="component-obtained" data-component="'+key+'" type="number" min="0" step=".01" placeholder="Obt." aria-label="'+label+' obtained"><span>/</span><input class="component-max" data-component="'+key+'" type="number" min=".01" step=".01" placeholder="Max" aria-label="'+label+' maximum"></div></label>'}
function renderFields(row,data){
 const host=$(".component-fields",row);
 host.innerHTML=["ca","attendance","mte","ete","practical"].map(k=>field(componentLabels[k],k)).join("");
 const toggles={mte:".mte-applicable",ete:".theory-applicable",practical:".practical-applicable"};
 Object.entries(toggles).forEach(([key,selector])=>{const toggle=$(selector,row);toggle.checked=data&&data.applicable&&data.applicable[key]!==undefined?!!data.applicable[key]:key!=="practical";toggle.addEventListener("change",()=>{const fields=$$('.component-field',host);fields.forEach(f=>{const input=$('[data-component="'+key+'"]',f);if(input)f.classList.toggle("component-disabled",!toggle.checked)});refresh()})});
 Object.entries(toggles).forEach(([key,selector])=>{$$('.component-field',host).forEach(f=>{const input=$('[data-component="'+key+'"]',f);if(input)f.classList.toggle("component-disabled",!$(selector,row).checked)})});
 if(data&&data.components)Object.keys(componentLabels).forEach(k=>{const v=data.components[k];if(v){const o=$('.component-obtained[data-component="'+k+'"]',host),m=$('.component-max[data-component="'+k+'"]',host);if(o)o.value=v.obtained??"";if(m)m.value=v.max??""}});
}
function getComponent(row,key){const o=$('.component-obtained[data-component="'+key+'"]',row),m=$('.component-max[data-component="'+key+'"]',row);if(!o||!m||o.value===""||m.value==="")return null;const obtained=Number(o.value),max=Number(m.value);if(!Number.isFinite(obtained)||!Number.isFinite(max)||max<=0||obtained<0||obtained>max)return {invalid:true};return {obtained,max,pct:obtained/max*100}}
function evaluate(row){
 const enabled={ca:true,attendance:true,mte:$(".mte-applicable",row).checked,ete:$(".theory-applicable",row).checked,practical:$(".practical-applicable",row).checked};
 const comps={};let totalObt=0,totalMax=0;
 for(const k of Object.keys(componentLabels)){if(!enabled[k])continue;comps[k]=getComponent(row,k);if(!comps[k])return {complete:false,invalid:Object.values(comps).some(v=>v&&v.invalid)};if(comps[k].invalid)return {complete:false,invalid:true};totalObt+=comps[k].obtained;totalMax+=comps[k].max}
 if(!enabled.ete&&!enabled.practical)return {complete:false,invalid:true,detail:"Enable Theory ETE or Practical ETE"};
 const overallPct=totalObt/totalMax*100;let pass=true,reason="";
 if(enabled.ete){const theoryPass=comps.ete.pct>=30||(enabled.mte&&(comps.mte.obtained+comps.ete.obtained)/(comps.mte.max+comps.ete.max)*100>=30);if(!theoryPass){pass=false;reason="Theory exam requirement below 30%"}}
 if(enabled.practical&&comps.practical.pct<30){pass=false;reason=reason?reason+"; practical below 30%":"Practical ETE below 30%"}
 if(overallPct<40){pass=false;reason=reason?reason+"; overall below 40%":"Overall marks below 40%"}
 return {complete:true,pass,points:pass?pointsFromMarks(overallPct):0,percent:overallPct,detail:pass?"Pass":reason}
}
function buildSubject(data){const node=subjectTpl.content.cloneNode(true),row=$(".subject-row",node);$(".subject-name",row).value=data.name||"";$(".subject-credits",row).value=data.credits??"";renderFields(row,data);row.addEventListener("input",refresh);row.addEventListener("change",refresh);$(".delete-subject",row).addEventListener("click",()=>{row.remove();refresh()});return row}
function addSubject(card,data){$(".subjects",card).appendChild(buildSubject(data||{}));refresh()}
function addSemester(data){const node=semesterTpl.content.cloneNode(true),card=$(".semester-card",node);$(".delete-semester",card).addEventListener("click",()=>{if($$(".semester-card").length===1&&!confirm("Delete the only semester?"))return;card.remove();refresh()});$(".add-subject",card).addEventListener("click",()=>addSubject(card,{name:"Subject "+($$(".subject-row",card).length+1)}));$(".quick-add",card).addEventListener("click",()=>{const n=Math.min(12,Math.max(1,Number($(".quick-count",card).value)||1));for(let i=0;i<n;i++)addSubject(card,{name:"Subject "+($$(".subject-row",card).length+1)})});container.appendChild(card);(data&&data.subjects?data.subjects:[{name:"Subject 1"}]).forEach(s=>addSubject(card,s));renumber()}
function renumber(){$$(".semester-card").forEach((card,i)=>{$(".semester-number",card).textContent=i+1;$(".semester-label",card).textContent="SEMESTER "+(i+1)})}
function calculate(){let totalCredits=0,totalWeighted=0;$$(".semester-card").forEach(card=>{let credits=0,weighted=0;$$(".subject-row",card).forEach(row=>{const c=Number($(".subject-credits",row).value),ev=evaluate(row),status=$(".subject-status",row);if(!ev.complete){status.textContent=ev.invalid?(ev.detail||"Check marks / enabled exams"):"Enter obtained and maximum marks";status.className="subject-status pending";return}status.textContent=(ev.pass?"PASS":"FAIL")+(ev.percent===null?"":" · "+ev.percent.toFixed(1)+"%")+(ev.detail?" · "+ev.detail:"");status.className="subject-status "+(ev.pass?"pass":"fail");if(c>0&&Number.isFinite(c)){credits+=c;weighted+=c*ev.points}});$(".sgpa-value",card).textContent=credits?(weighted/credits).toFixed(2):"—";totalCredits+=credits;totalWeighted+=weighted});return {credits:totalCredits,cgpa:totalCredits?totalWeighted/totalCredits:0}}
function serialize(){return {semesters:$$(".semester-card").map(card=>({subjects:$$(".subject-row",card).map(row=>{const item={name:$(".subject-name",row).value,credits:$(".subject-credits",row).value,applicable:{mte:$(".mte-applicable",row).checked,ete:$(".theory-applicable",row).checked,practical:$(".practical-applicable",row).checked},components:{}};$$(".component-obtained",row).forEach(o=>{const k=o.dataset.component,m=$('.component-max[data-component="'+k+'"]',row);item.components[k]={obtained:o.value,max:m?m.value:""}});return item})}))}}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(STORE,JSON.stringify(serialize()))}catch(e){}},250)}
function load(){try{const raw=localStorage.getItem(STORE);if(!raw)return false;const data=JSON.parse(raw);if(Array.isArray(data.semesters)&&data.semesters.length){data.semesters.forEach(addSemester);return true}}catch(e){console.warn("Could not restore saved calculator data",e)}return false}
$("#add-semester").addEventListener("click",()=>addSemester());
$("#reset-all").addEventListener("click",()=>{if(!confirm("Clear all semesters and saved calculator data?"))return;container.innerHTML="";addSemester();refresh()});
if(!load())addSemester();refresh();
});