document.addEventListener("DOMContentLoaded",function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const STORE="lpu-academic-hub-v2",pointsFromMarks=m=>m>=90?10:m>=80?9:m>=70?8:m>=60?7:m>=50?6:m>=45?5:m>=40?4:0;
let saveTimer;
const container=$("#semesters"),semesterTpl=$("#semester-template"),subjectTpl=$("#subject-template");
function field(label,key,placeholder){return '<label class="component-field"><span>'+label+'</span><div><input class="component-obtained" data-component="'+key+'" type="number" min="0" step=".01" placeholder="Obt." aria-label="'+label+' obtained"><span>/</span><input class="component-max" data-component="'+key+'" type="number" min=".01" step=".01" placeholder="Max" aria-label="'+label+' maximum"></div></label>'}
function renderFields(row,data){
 const type=$(".course-type",row).value,host=$(".component-fields",row),legacy=type==="legacy";
 if(legacy){host.innerHTML='<div class="evaluation"><select class="entry-mode" aria-label="Entry mode"><option value="marks">Marks</option><option value="grade">Grade</option></select><input class="subject-marks" type="number" min="0" max="100" placeholder="Overall marks (0–100)" aria-label="Overall marks"><select class="subject-grade hidden" aria-label="Grade"><option value="10">O · 10</option><option value="9">A+ · 9</option><option value="8">A · 8</option><option value="7">B+ · 7</option><option value="6">B · 6</option><option value="5">C · 5</option><option value="4">D · 4</option><option value="0">F · 0</option></select></div>';}
 else if(type==="theory")host.innerHTML=field("CA","ca")+field("MTE","mte")+field("Theory ETE","ete");
 else if(type==="theory-practical")host.innerHTML=field("CA","ca")+field("MTE","mte")+field("Theory ETE","ete")+field("Practical ETE","practical");
 else host.innerHTML=field("CA","ca")+field("Practical ETE","practical");
 if(data){
  if(legacy){$(".entry-mode",host).value=data.mode||"marks";$(".subject-marks",host).value=data.marks??"";$(".subject-grade",host).value=String(data.grade??10);syncLegacy(row)}
  else ["ca","mte","ete","practical"].forEach(k=>{const v=data.components&&data.components[k];if(v){const o=$('.component-obtained[data-component="'+k+'"]',host),m=$('.component-max[data-component="'+k+'"]',host);if(o)o.value=v.obtained??"";if(m)m.value=v.max??""}});
 }
}
function syncLegacy(row){const grade=$(".entry-mode",row).value==="grade";$(".subject-marks",row).classList.toggle("hidden",grade);$(".subject-grade",row).classList.toggle("hidden",!grade)}
function getComponent(row,key){const o=$('.component-obtained[data-component="'+key+'"]',row),m=$('.component-max[data-component="'+key+'"]',row);if(!o||!m||o.value===""||m.value==="")return null;const obtained=Number(o.value),max=Number(m.value);if(!Number.isFinite(obtained)||!Number.isFinite(max)||max<=0||obtained<0||obtained>max)return {invalid:true};return {obtained,max,pct:obtained/max*100}}
function evaluate(row){
 const type=$(".course-type",row).value;
 if(type==="legacy"){if($(".entry-mode",row).value==="grade"){const p=Number($(".subject-grade",row).value);return {complete:true,pass:p>0,points:p,percent:null,detail:p>0?"Grade entered":"F grade"}}
 const raw=$(".subject-marks",row).value;if(raw==="")return {complete:false};const m=Number(raw);if(!Number.isFinite(m)||m<0||m>100)return {complete:false,invalid:true};const p=pointsFromMarks(m);return {complete:true,pass:m>=40,points:p,percent:m,detail:m>=40?"Pass":"Below 40% overall"}}
 const keys=type==="theory"?["ca","mte","ete"]:type==="theory-practical"?["ca","mte","ete","practical"]:["ca","practical"];
 const comps={};for(const k of keys){comps[k]=getComponent(row,k);if(!comps[k])return {complete:false,invalid:keys.some(x=>comps[x]&&comps[x].invalid)};if(comps[k].invalid)return {complete:false,invalid:true}}
 let totalObt=0,totalMax=0;keys.forEach(k=>{totalObt+=comps[k].obtained;totalMax+=comps[k].max});
 const overallPct=totalObt/totalMax*100;
 let componentPass=true,reason="";
 if(type==="theory"||type==="theory-practical"){
  const etePass=comps.ete.pct>=30;
  const combinedPass=(comps.mte.obtained+comps.ete.obtained)/(comps.mte.max+comps.ete.max)*100>=30;
  if(!(etePass||combinedPass)){componentPass=false;reason="Theory ETE and combined MTE + ETE are both below 30%"}
 }
 if(type==="theory-practical"&&comps.practical.pct<30){componentPass=false;reason="Practical ETE is below 30%"}
 if(type==="practical"&&comps.practical.pct<30){componentPass=false;reason="Practical ETE is below 30%"}
 if(overallPct<40){componentPass=false;reason=reason?reason+"; overall marks are below 40%":"Overall marks are below 40%"}
 return {complete:true,pass:componentPass,points:componentPass?pointsFromMarks(overallPct):0,percent:overallPct,detail:componentPass?"Pass":reason};
}
function buildSubject(data){
 const node=subjectTpl.content.cloneNode(true),row=$(".subject-row",node);
 $(".subject-name",row).value=data.name||"";$(".subject-credits",row).value=data.credits??"";
 const oldSaved=data.mode!==undefined||data.marks!==undefined;
 $(".course-type",row).value=data.courseType||(oldSaved?"legacy":"theory");
 renderFields(row,data);
 $(".course-type",row).addEventListener("change",()=>{renderFields(row);refresh()});
 row.addEventListener("input",refresh);
 row.addEventListener("change",function(e){if(e.target.classList.contains("entry-mode"))syncLegacy(row);refresh()});
 $(".delete-subject",row).addEventListener("click",()=>{row.remove();refresh()});
 return row;
}
function addSubject(card,data){$(".subjects",card).appendChild(buildSubject(data||{}));refresh()}
function addSemester(data){const node=semesterTpl.content.cloneNode(true),card=$(".semester-card",node);$(".delete-semester",card).addEventListener("click",()=>{if($$(".semester-card").length===1&&!confirm("Delete the only semester?"))return;card.remove();refresh()});$(".add-subject",card).addEventListener("click",()=>addSubject(card,{name:"Subject "+($$(".subject-row",card).length+1)}));$(".quick-add",card).addEventListener("click",()=>{const n=Math.min(12,Math.max(1,Number($(".quick-count",card).value)||1));for(let i=0;i<n;i++)addSubject(card,{name:"Subject "+($$(".subject-row",card).length+1)})});container.appendChild(card);(data&&data.subjects?data.subjects:[{name:"Subject 1"}]).forEach(s=>addSubject(card,s));renumber()}
function renumber(){$$(".semester-card").forEach((card,i)=>{$(".semester-number",card).textContent=i+1;$(".semester-label",card).textContent="SEMESTER "+(i+1)})}
function calculate(){let totalCredits=0,totalWeighted=0,results=[];$$(".semester-card").forEach((card,i)=>{let credits=0,weighted=0;$$(".subject-row",card).forEach(row=>{const c=Number($(".subject-credits",row).value),ev=evaluate(row),status=$(".subject-status",row);if(!ev.complete){status.textContent=ev.invalid?"Check obtained/max marks":"Enter component marks";status.className="subject-status pending";return}status.textContent=(ev.pass?"PASS":"FAIL")+(ev.percent===null?"":" · "+ev.percent.toFixed(1)+"%")+(ev.detail?" · "+ev.detail:"");status.className="subject-status "+(ev.pass?"pass":"fail");if(c>0&&Number.isFinite(c)){credits+=c;weighted+=c*ev.points}});const sgpa=credits?weighted/credits:null;$(".sgpa-value",card).textContent=sgpa===null?"—":sgpa.toFixed(2);totalCredits+=credits;totalWeighted+=weighted;results.push({semester:i+1,credits,weighted,sgpa})});return {credits:totalCredits,weighted:totalWeighted,cgpa:totalCredits?totalWeighted/totalCredits:0,results}}
function refresh(){renumber();const r=calculate();$("#result-cgpa").innerHTML=r.cgpa.toFixed(2)+' <small>/ 10</small>';$("#result-credits").textContent=r.credits;$("#result-caption").textContent=r.credits?"Weighted grade points across "+r.results.filter(x=>x.credits>0).length+" semester(s).":"Enter complete subject component marks to calculate your CGPA.";$("#hero-cgpa").textContent=r.cgpa.toFixed(2);$("#hero-semesters").textContent=$$(".semester-card").length;$("#hero-credits").textContent=r.credits;$("#hero-progress").style.width=(r.cgpa*10)+"%";$("#metric-cgpa").textContent=r.cgpa.toFixed(2);$("#metric-credits").textContent=r.credits;$("#metric-semesters").textContent=$$(".semester-card").length;const latest=r.results.slice().reverse().find(x=>x.sgpa!==null);$("#metric-latest").textContent=latest?latest.sgpa.toFixed(2):"—";drawChart(r.results);scheduleSave()}
function drawChart(results){const host=$("#performance-chart"),valid=results.filter(x=>x.sgpa!==null);if(!valid.length){host.innerHTML='<div class="empty-state">Add semester results to see your performance chart.</div>';return}host.innerHTML=valid.map(x=>'<div class="chart-column"><span class="chart-value">'+x.sgpa.toFixed(2)+'</span><div class="chart-bar-wrap"><div class="chart-bar" style="height:'+Math.max(2,x.sgpa*10)+'%"></div></div><span class="chart-label">Sem '+x.semester+'</span></div>').join("")}
function serialize(){return {semesters:$$(".semester-card").map(card=>({subjects:$$(".subject-row",card).map(row=>{const type=$(".course-type",row).value,legacy=type==="legacy";const item={name:$(".subject-name",row).value,credits:$(".subject-credits",row).value,courseType:type};if(legacy){item.mode=$(".entry-mode",row).value;item.marks=$(".subject-marks",row).value;item.grade=$(".subject-grade",row).value}else{item.components={};$$(".component-obtained",row).forEach(o=>{const k=o.dataset.component,m=$('.component-max[data-component="'+k+'"]',row);item.components[k]={obtained:o.value,max:m?m.value:""}})}return item})})),theme:document.body.classList.contains("light-theme")?"light":"dark"}}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(STORE,JSON.stringify(serialize()));$("#save-status").innerHTML='<i class="fa-solid fa-cloud-check"></i> Saved locally'}catch(e){$("#save-status").innerHTML='<i class="fa-solid fa-triangle-exclamation"></i> Save unavailable'}},250)}
function load(){try{const raw=localStorage.getItem(STORE);if(!raw)return false;const data=JSON.parse(raw);if(data.theme==="light")document.body.classList.add("light-theme");if(Array.isArray(data.semesters)&&data.semesters.length){data.semesters.forEach(addSemester);return true}}catch(e){console.warn("Could not restore saved data",e)}return false}
$("#add-semester").addEventListener("click",()=>{addSemester();refresh()});
$("#reset-all").addEventListener("click",()=>{if(!confirm("Clear all semesters and saved calculator data?"))return;container.innerHTML="";addSemester();refresh()});
$("#theme-toggle").addEventListener("click",()=>{document.body.classList.toggle("light-theme");const light=document.body.classList.contains("light-theme");$("#theme-toggle").innerHTML=light?'<i class="fa-solid fa-moon"></i>':'<i class="fa-solid fa-sun"></i>';scheduleSave()});
$("#export-pdf").addEventListener("click",()=>window.print());
$("#predict-btn").addEventListener("click",()=>{const cg=Number($("#pred-current").value),done=Number($("#pred-completed").value),next=Number($("#pred-next").value),target=Number($("#pred-target").value),out=$("#predict-result");if([cg,done,next,target].some(x=>!Number.isFinite(x))||cg<0||cg>10||done<0||next<=0||target<0||target>10){out.textContent="Enter valid values. CGPA and target must be between 0 and 10; credits must be positive.";return}const req=(target*(done+next)-cg*done)/next;if(req>10){out.innerHTML="Target not reachable in one semester. Required SGPA: <strong>"+req.toFixed(2)+"</strong> (maximum 10.00).";return}out.innerHTML=req<=0?"Your current CGPA already meets the target.": "You need approximately <strong>"+req.toFixed(2)+" SGPA</strong> next semester.";});
$("#attendance-btn").addEventListener("click",()=>{const a=Number($("#attended").value),h=Number($("#held").value),t=Number($("#att-target").value),out=$("#attendance-result");if($("#attended").value===""||$("#held").value===""||a<0||h<=0||a>h||t<=0||t>100){out.textContent="Enter valid class counts and a target between 1% and 100%.";return}const pct=a/h*100;if(pct>=t){const can=t===100?0:Math.max(0,Math.floor((a*100/t)-h));out.innerHTML="Current attendance: <strong>"+pct.toFixed(2)+"%</strong>. You can miss approximately "+can+" future class(es)."}else if(t===100){out.innerHTML="Current attendance: <strong>"+pct.toFixed(2)+"%</strong>. Attend every future class; 100% cannot be recovered after an absence."}else{const n=Math.ceil((t*h-100*a)/(100-t));out.innerHTML="Current attendance: <strong>"+pct.toFixed(2)+"%</strong>. Attend the next "+n+" consecutive class(es) to reach "+t+"%."}});
$("#marks-btn").addEventListener("click",()=>{const io=Number($("#internal-obt").value),im=Number($("#internal-max").value),eo=Number($("#external-obt").value),em=Number($("#external-max").value),out=$("#marks-result");if([io,im,eo,em].some(x=>!Number.isFinite(x))||im<=0||em<=0||io<0||eo<0||io>im||eo>em){out.textContent="Enter valid marks. Obtained marks must not exceed their maximum.";return}const total=io+eo,max=im+em,pct=total/max*100;out.innerHTML="Total: <strong>"+total.toFixed(2)+" / "+max.toFixed(2)+" ("+pct.toFixed(2)+"%)</strong>."});
const restored=load();if(!restored)addSemester();refresh();$("#theme-toggle").innerHTML=document.body.classList.contains("light-theme")?'<i class="fa-solid fa-moon"></i>':'<i class="fa-solid fa-sun"></i>';
});