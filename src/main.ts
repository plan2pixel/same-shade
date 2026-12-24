import { makeGame, type Round, type Answer } from "./illusions";
import { store } from "./store";
import { sfx, unlockAudio, isMuted, setMuted } from "./sound";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $("cv") as HTMLCanvasElement;
const g = cv.getContext("2d")!;
const slider = $("slider") as HTMLInputElement;
const answersBox = $("answers");
const ansBtns = [...answersBox.querySelectorAll<HTMLButtonElement>(".ans")];

let rounds: Round[] = [];
let idx = 0;
let results: { round: Round; picked: Answer; right: boolean; fooled: boolean }[] = [];
let reveal = 0; // 0 to 1
let revealTarget = 0;
let answered = false;
let paused = false;

function show(id: "start" | "game" | "end") {
  for (const s of ["start", "game", "end"]) $(s).hidden = s !== id;
}

function startGame() {
  unlockAudio();
  rounds = makeGame(Math.random);
  idx = 0;
  results = [];
  show("game");
  setPaused(false);
  loadRound();
}

function loadRound() {
  const r = rounds[idx];
  answered = false;
  reveal = 0;
  revealTarget = 0;
  slider.value = "0";
  $("room").textContent = `Room ${idx + 1} of ${rounds.length}`;
  $("title").textContent = r.name;
  $("question").textContent = r.question;
  ansBtns.forEach((b, i) => { b.textContent = r.labels[i]; b.className = "ans"; });
  answersBox.classList.remove("locked");
  $("result").hidden = true;
  paintDots();
  draw();
}

function paintDots() {
  const box = $("dots");
  box.innerHTML = "";
  rounds.forEach((_, i) => {
    const d = document.createElement("i");
    const res = results[i];
    if (res) d.className = res.right ? "ok" : "no";
    else if (i === idx) d.className = "now";
    box.appendChild(d);
  });
}

function answer(a: Answer) {
  if (answered || paused) return;
  answered = true;
  const r = rounds[idx];
  const right = a === r.answer;
  const fooled = !right && a === r.illusionPull;
  results.push({ round: r, picked: a, right, fooled });
  ansBtns.forEach((b, i) => { if (i === r.answer) b.classList.add("correct"); if (i === a) b.classList.add("picked"); });
  answersBox.classList.add("locked");
  const truth = r.labels[r.answer];
  const v = $("verdict");
  v.className = "verdict" + (right ? "" : " fooled");
  const isSame = r.labels[1] === "Same" && r.answer === 1;
  v.textContent = right
    ? isSame ? "Sharp eyes. They really are the same." : `Correct: ${truth.toLowerCase()}. You saw through it.`
    : isSame ? "Fooled! They're exactly the same." : `Fooled! The answer is ${truth.toLowerCase()}.`;
  $("why").textContent = r.why;
  $("btn-next").textContent = idx === rounds.length - 1 ? "See your report" : "Next room";
  $("result").hidden = false;
  if (right) sfx.right(); else sfx.fooled();
  setTimeout(() => { if (answered && revealTarget === 0) { revealTarget = 1; sfx.reveal(); } }, 650);
  paintDots();
}

ansBtns.forEach((b) => b.addEventListener("click", () => { sfx.tap(); answer(Number(b.dataset.a) as Answer); }));
addEventListener("keydown", (e) => {
  if ($("game").hidden) return;
  if (e.key === "p" || e.key === "P" || e.key === "Escape") { setPaused(!paused); e.preventDefault(); return; }
  if (paused) return;
  if (!answered && ["1", "2", "3"].includes(e.key)) answer((Number(e.key) - 1) as Answer);
  else if (answered && (e.key === "Enter" || e.key === " ")) { next(); e.preventDefault(); }
});
slider.addEventListener("input", () => { revealTarget = Number(slider.value) / 100; reveal = revealTarget; draw(); });

function next() {
  idx++;
  if (idx >= rounds.length) finish();
  else loadRound();
}
$("btn-next").addEventListener("click", () => { sfx.tap(); next(); });

function finish() {
  const right = results.filter((r) => r.right).length;
  const fooled = results.length - right;
  const rating =
    fooled === 0 ? "Eagle eyes" :
    fooled <= 2 ? "Hard to fool" :
    fooled <= 5 ? "Nicely fooled" :
    fooled <= 8 ? "Thoroughly bamboozled" : "Your eyes are liars";
  $("rating").textContent = rating;
  $("score").textContent = `Your eyes fooled you ${fooled} time${fooled === 1 ? "" : "s"} out of ${results.length}. Everyone gets fooled by these: they show how your brain guesses.`;
  const best = store.get<number>("best", -1);
  if (best < 0 || right > best) store.set("best", right);
  const seen = new Set<string>();
  $("list").innerHTML = results
    .filter((r) => { if (seen.has(r.round.id)) return false; seen.add(r.round.id); return true; })
    .map((r) => `<li class="${r.right ? "ok" : "no"}"><b>${r.round.name}</b> ${r.right ? "✓" : "✗ fooled"}<span>${r.round.why}</span></li>`)
    .join("");
  show("end");
  sfx.end();
}

function draw() {
  if (!rounds.length) return;
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.clearRect(0, 0, 400, 300);
  rounds[idx].draw(g, reveal);
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!$("game").hidden && !paused && Math.abs(reveal - revealTarget) > 0.001) {
    const before = reveal;
    reveal += Math.sign(revealTarget - reveal) * Math.min(Math.abs(revealTarget - reveal), dt / 1.6);
    if (before !== reveal) { slider.value = String(Math.round(reveal * 100)); draw(); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function setPaused(p: boolean) {
  if ($("game").hidden) return;
  paused = p;
  $("pause").hidden = !p;
}
$("btn-pause").addEventListener("click", () => setPaused(!paused));
$("btn-resume").addEventListener("click", () => setPaused(false));
$("btn-restart").addEventListener("click", startGame);
$("btn-quit").addEventListener("click", () => { setPaused(false); home(); });
addEventListener("blur", () => setPaused(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); });

function home() {
  const best = store.get<number>("best", -1);
  $("best").textContent = best >= 0 ? `Your best: ${best} of 12 seen through` : "";
  show("start");
}
$("btn-start").addEventListener("click", startGame);
$("btn-again").addEventListener("click", startGame);
$("btn-home").addEventListener("click", home);

const muteBtns = document.querySelectorAll<HTMLButtonElement>(".mute");
const paintMute = () => muteBtns.forEach((b) => { b.textContent = isMuted() ? "🔇" : "🔊"; b.setAttribute("aria-label", isMuted() ? "Sound off" : "Sound on"); });
muteBtns.forEach((b) => b.addEventListener("click", () => { unlockAudio(); setMuted(!isMuted()); paintMute(); }));
paintMute();
home();

declare global { interface Window { __game: unknown } }
window.__game = {
  get round() { return rounds[idx]; },
  get idx() { return idx; },
  answer,
  next,
  setReveal(k: number) { reveal = revealTarget = k; draw(); },
  startWith(id: string) { startGame(); const i = rounds.findIndex((r) => r.id === id); if (i > 0) { [rounds[0], rounds[i]] = [rounds[i], rounds[0]]; loadRound(); } },
};
