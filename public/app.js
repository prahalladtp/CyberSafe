const $=id=>document.getElementById(id);
const API="";
let token=localStorage.getItem("cs_token")||"", currentUser=null, mode="login";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path, options={}) {
 const headers={"Content-Type":"application/json",...(options.headers||{})};
 if(token) headers.Authorization="Bearer "+token;
 const res=await fetch(API+"/api"+path,{...options,headers});
 const data=await res.json().catch(()=>({error:"The server returned an unreadable response."}));
 if(!res.ok) throw new Error(data.error||"Request failed.");
 return data;
}
function signedIn(){return Boolean(token&&currentUser)}
function openAuth(m="login"){$("authModal").classList.add("open");setMode(m)}
function closeAuth(){$("authModal").classList.remove("open")}
function setMode(m){mode=m;document.querySelectorAll(".auth-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.mode===m));$("nameWrap").hidden=m!=="register";$("authTitle").textContent=m==="login"?"Welcome back":"Create your account";$("authSubmit").textContent=m==="login"?"Sign in":"Create account";$("authPassword").autocomplete=m==="login"?"current-password":"new-password";$("authMessage").textContent=""}
document.querySelectorAll(".auth-tabs button").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$("accountBtn").onclick=()=>signedIn()?logout():openAuth();
$("profileAction").onclick=()=>signedIn()?logout():openAuth();
$("closeModal").onclick=closeAuth;
$("authModal").addEventListener("click",e=>{if(e.target===$("authModal"))closeAuth()});
$("menu").onclick=()=>$("nav").classList.toggle("open");
document.querySelectorAll("#nav a").forEach(a=>a.onclick=()=>$("nav").classList.remove("open"));
$("authForm").onsubmit=async e=>{
 e.preventDefault();$("authMessage").textContent="Please wait…";
 try{
  const payload={email:$("authEmail").value,password:$("authPassword").value};
  if(mode==="register")payload.name=$("authName").value;
  const data=await api(mode==="login"?"/auth/login":"/auth/register",{method:"POST",body:JSON.stringify(payload)});
  token=data.token;localStorage.setItem("cs_token",token);currentUser=data.user;closeAuth();await refreshDashboard();$("accountBtn").textContent="Sign out";
 }catch(err){$("authMessage").textContent=err.message}
};
async function logout(){token="";currentUser=null;localStorage.removeItem("cs_token");$("accountBtn").textContent="Sign in / Join";$("userName").textContent="Guest Guardian";$("userEmail").textContent="Sign in to sync your progress";$("score").innerHTML='—<small>/100</small>';$("scorePct").textContent="0%";$("scoreBar").style.width="0";$("lessonTotal").textContent="0";$("activityTotal").textContent="0";$("activityList").textContent="Sign in to view saved activity.";await Promise.resolve();$("profileAction").textContent="Sign in / Create account"}
async function refreshDashboard(){
 if(!signedIn())return;
 try{
  const [me,act]=await Promise.all([api("/me"),api("/activity")]);currentUser=me.user;
  $("userName").textContent=me.user.name;$("userEmail").textContent=me.user.email;$("score").innerHTML=me.securityScore+'<small>/100</small>';$("scorePct").textContent=me.securityScore+"%";$("scoreRing").style.background=`conic-gradient(var(--cyan) ${me.securityScore}%,#263b53 0)`;$("scoreBar").style.width=me.securityScore+"%";$("lessonTotal").textContent=me.user.lessons.length;$("activityTotal").textContent=act.activities.length;$("profileAction").textContent="Sign out";
  $("activityList").innerHTML=act.activities.length?act.activities.map(a=>`<div class="list-item"><span>${esc(a.message)}</span><small>${new Date(a.createdAt).toLocaleDateString()}</small></div>`).join(""):"No activity yet.";
 }catch(e){if(e.message.includes("sign in"))logout();else console.warn(e)}
}
async function completeLesson(name,btn){
 if(!signedIn()){openAuth("register");return}
 try{await api("/progress/lesson",{method:"POST",body:JSON.stringify({lesson:name})});btn.textContent="✓ Completed";btn.disabled=true;await refreshDashboard()}catch(e){alert(e.message)}
}
document.querySelectorAll(".lesson").forEach(btn=>btn.onclick=()=>completeLesson(btn.dataset.lesson,btn));
$("scanBtn").onclick=async()=>{
 const text=$("scanText").value.trim();if(text.length<3){$("scanText").focus();return}
 $("scanBtn").disabled=true;$("scanBtn").textContent="Checking…";
 try{const d=await api("/analyze",{method:"POST",body:JSON.stringify({text})});$("scanResult").classList.add("show");$("scanResult").innerHTML=`<strong>${esc(d.level)}</strong><ul>${d.flags.map(f=>`<li>${esc(f)}</li>`).join("")}</ul><p>${esc(d.disclaimer)}</p>`}
 catch(e){$("scanResult").classList.add("show");$("scanResult").textContent=e.message}
 finally{$("scanBtn").disabled=false;$("scanBtn").textContent="Analyse message ↗"}
};
const questions=[
 {q:"A caller asks for your OTP to prevent an account block. What should you do?",o:["Share it to avoid suspension","End the call and verify through the bank's official channel","Send your card photo"],a:1,why:"Correct. Never share an OTP, PIN or password with a caller."},
 {q:"Someone sends a QR code and says scan it to receive money. What is safest?",o:["Scan and enter your UPI PIN","Do not proceed until you verify the request and payment details","Forward it to friends"],a:1,why:"Correct. Read the payment screen; receiving money does not require entering your UPI PIN."},
 {q:"A job offer asks for a refundable registration deposit. What should you do?",o:["Pay quickly","Verify the employer independently and be wary of advance fees","Share your banking password"],a:1,why:"Correct. Unexpected upfront fees are a warning sign."},
 {q:"A message contains a link to unlock a prize. What is the safest first step?",o:["Click immediately","Check independently using the official website or app","Enter your email password"],a:1,why:"Correct. Do not use links in unexpected messages."}
];let qIndex=0,answered=false;
function renderQuiz(){answered=false;const q=questions[qIndex];$("question").textContent=q.q;$("quizFeedback").textContent="";$("nextQuiz").hidden=true;$("quizOptions").innerHTML=q.o.map((o,i)=>`<button data-i="${i}">${esc(o)}</button>`).join("");document.querySelectorAll("#quizOptions button").forEach(b=>b.onclick=async()=>{if(answered)return;answered=true;const correct=Number(b.dataset.i)===q.a;$("quizFeedback").textContent=(correct?"✓ ":"Not quite. ")+q.why;document.querySelectorAll("#quizOptions button").forEach((x,i)=>{x.disabled=true;if(i===q.a)x.style.borderColor="var(--cyan)"});if(signedIn()){try{await api("/progress/quiz",{method:"POST",body:JSON.stringify({correct})});await refreshDashboard()}catch(e){}}$("nextQuiz").hidden=false})}
$("nextQuiz").onclick=()=>{qIndex=(qIndex+1)%questions.length;renderQuiz()};renderQuiz();
document.querySelectorAll(".sim-choices button").forEach(b=>b.onclick=()=>{$("simFeedback").textContent=b.dataset.safe==="true"?"✓ Safe response. End the call and contact the bank using its official number.":"Risky choice. Never disclose an OTP. Contact the bank independently."; $("simFeedback").style.color=b.dataset.safe==="true"?"var(--cyan)":"var(--red)"});
$("reportDate").value=new Date().toISOString().slice(0,10);
$("reportForm").onsubmit=async e=>{
 e.preventDefault();if(!signedIn()){openAuth("register");$("reportFeedback").textContent="Create an account or sign in to save your preparation note.";return}
 const payload={type:$("reportType").value,date:$("reportDate").value,details:$("reportDetails").value};
 try{const d=await api("/reports",{method:"POST",body:JSON.stringify(payload)});$("reportFeedback").textContent=d.message+" Your note ID: "+d.report.id; e.target.reset();$("reportDate").value=new Date().toISOString().slice(0,10);await refreshDashboard()}
 catch(err){$("reportFeedback").textContent=err.message}
};
$("adminLoad").onclick=async()=>{
 $("adminMessage").textContent="Loading…";$("adminStats").innerHTML="";$("adminReports").innerHTML="";
 try{const key=$("adminKey").value;const res=await fetch("/api/admin/summary",{headers:{"x-admin-key":key}});const d=await res.json();if(!res.ok)throw new Error(d.error||"Unable to load admin summary.");
 $("adminMessage").textContent="Admin summary loaded."; $("adminStats").innerHTML=[["Users",d.users],["Saved incident notes",d.reports],["Message checks",d.scans]].map(x=>`<div><b>${x[1]}</b><small>${x[0]}</small></div>`).join("");
 $("adminReports").innerHTML=d.recentReports.length?d.recentReports.map(r=>`<div class="list-item"><span>${esc(r.type)} · ${esc(r.status)}</span><small>${new Date(r.createdAt).toLocaleDateString()}</small></div>`).join(""):"No saved incident notes.";
 }catch(e){$("adminMessage").textContent=e.message}
};
(async()=>{
 try{const h=await fetch("/api/health");if(!h.ok)throw new Error();if(token){const d=await api("/me");currentUser=d.user;$("accountBtn").textContent="Sign out";await refreshDashboard()}}
 catch(e){console.error("API connection issue",e)}
})();
