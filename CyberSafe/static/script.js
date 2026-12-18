const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");
menuToggle.addEventListener("click", () => navLinks.classList.toggle("open"));
navLinks.querySelectorAll("a").forEach(a => a.addEventListener("click", () => navLinks.classList.remove("open")));

document.getElementById("checkButton").addEventListener("click", async () => {
  const button = document.getElementById("checkButton");
  const result = document.getElementById("checkResult");
  const message = document.getElementById("messageInput").value.trim();
  result.className = "result show";
  if (!message) { result.textContent = "Please paste a message or link text first."; return; }
  button.disabled = true; button.textContent = "Checking...";
  try {
    const response = await fetch("/api/check-message", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({message})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not check this text.");
    result.replaceChildren();
    const heading = document.createElement("strong"); heading.textContent = data.level;
    const advice = document.createElement("p"); advice.textContent = data.advice;
    result.append(heading, advice);
    if (data.findings.length) {
      const list = document.createElement("ul");
      data.findings.forEach(item => { const li = document.createElement("li"); li.textContent = item; list.append(li); });
      result.append(list);
    }
  } catch (error) { result.textContent = error.message; }
  finally { button.disabled = false; button.innerHTML = 'Check warning signs <span>→</span>'; }
});

const questions = [
  {q:"A caller says they are from your bank and asks for your OTP. What should you do?", options:["Share it to verify your account","End the call and contact your bank using an official number","Send it by text message"], answer:1, why:"Correct. Never disclose an OTP. Contact the bank independently using its official channel."},
  {q:"Someone sends a UPI collect request saying it will give you a refund. What is safest?", options:["Approve it quickly","Enter your UPI PIN to receive the money","Verify independently and do not approve an unexpected request"], answer:2, why:"Correct. A UPI PIN is used to authorise a payment, not to receive money."},
  {q:"You receive a message with an unexpected prize link. What should you do?", options:["Avoid the link and verify the offer through an official source","Open it and enter your details","Forward it to friends"], answer:0, why:"Correct. Unexpected prize links can be used to collect personal or payment information."}
];
let questionIndex = 0, score = 0, answered = false;
function renderQuestion() {
  const q = questions[questionIndex]; answered = false;
  document.getElementById("progressText").textContent = `Question ${questionIndex + 1} of ${questions.length}`;
  document.getElementById("progressBar").style.width = `${((questionIndex + 1) / questions.length) * 100}%`;
  document.getElementById("quizQuestion").textContent = q.q;
  document.getElementById("quizFeedback").textContent = "";
  const options = document.getElementById("quizOptions"); options.replaceChildren();
  q.options.forEach((option, i) => {
    const button = document.createElement("button"); button.className = "quiz-option"; button.textContent = option;
    button.addEventListener("click", () => chooseAnswer(i)); options.append(button);
  });
  const next = document.getElementById("nextQuestion"); next.disabled = true;
  next.textContent = questionIndex === questions.length - 1 ? "See my result →" : "Next question →";
}
function chooseAnswer(selected) {
  if (answered) return; answered = true;
  const q = questions[questionIndex], buttons = [...document.querySelectorAll(".quiz-option")];
  buttons.forEach((button, i) => { button.disabled = true; if (i === q.answer) button.classList.add("correct"); if (i === selected && i !== q.answer) button.classList.add("wrong"); });
  if (selected === q.answer) score++;
  document.getElementById("quizFeedback").textContent = (selected === q.answer ? "✓ " : "Not quite. ") + q.why;
  document.getElementById("nextQuestion").disabled = false;
}
document.getElementById("nextQuestion").addEventListener("click", () => {
  if (!answered) return;
  if (questionIndex < questions.length - 1) { questionIndex++; renderQuestion(); }
  else {
    document.getElementById("quizQuestion").textContent = `You scored ${score} out of ${questions.length}!`;
    document.getElementById("quizOptions").replaceChildren();
    document.getElementById("quizFeedback").textContent = score === 3 ? "Excellent work. Keep practising safe online habits." : "Good effort. Review the safety tips and try again.";
    const next = document.getElementById("nextQuestion"); next.textContent = "Try again"; next.disabled = false;
    next.onclick = () => { questionIndex = 0; score = 0; next.onclick = null; renderQuestion(); };
  }
});
renderQuestion();

document.getElementById("feedbackForm").addEventListener("submit", async event => {
  event.preventDefault();
  const status = document.getElementById("feedbackStatus");
  const name = document.getElementById("name").value.trim();
  const message = document.getElementById("feedbackMessage").value.trim();
  try {
    const response = await fetch("/api/feedback", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({name, message})});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to submit feedback.");
    status.textContent = data.message; event.target.reset();
  } catch (error) { status.textContent = error.message; }
});
