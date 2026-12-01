import { useEffect, useRef, useState } from "react";
import { game, useGame, getState, setState, startRound, answerSign, guessWord, nextRound, closeModal, currentElapsed } from "./store";
import { Button } from "@/components/ui/button";
import { hud, input } from "./input";
import { formatTime, scoreGuess } from "./rules";
import { loadBoard, saveEntry, type Entry } from "./leaderboard";
import { struggles, type RunStats } from "./stats";
import { ACTIONS, binds, keyName, resetBinds, setBind, type Action } from "./keybinds";

function EyeIcon() {
  return (
    <svg viewBox="0 0 16 10" className="h-4 w-7" shapeRendering="crispEdges" aria-hidden>
      <path className="fill-eye" d="M4 1h8v1h2v1h2v4h-2v1h-2v1H4V8H2V7H0V3h2V2h2z" />
      <path className="fill-hud" d="M6 3h4v4H6z" />
    </svg>
  );
}

function Timer() {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t); }, []);
  return <div className="hud-panel left-6 top-6 text-2xl tracking-widest">{formatTime(currentElapsed())}</div>;
}

function Hand() {
  return (
    <svg viewBox="0 0 200 260" className="pointer-events-none absolute bottom-0 right-[18%] w-[15vw] min-w-28" shapeRendering="crispEdges" aria-hidden>
      <polygon points="0,62 52,20 160,86 200,260 26,260" className="fill-hand" />
      <polygon points="46,16 52,10 166,80 160,86 52,20" className="fill-hand-edge" />
    </svg>
  );
}

function Hotbar() {
  const eyes = useGame((s) => s.eyes);
  const blocks = useGame((s) => s.blocks), sel = useGame((s) => s.selected);
  return (
    <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5 rounded-sm bg-hud/40 p-0.5 sm:gap-1 sm:p-1">
      {Array.from({ length: 9 }, (_, i) => (
        <Button variant="ghost" key={i} onClick={() => setState({ selected: i })} aria-label={i === 1 ? `Eye of Ender: ${eyes}` : `Slot ${i + 1}`}
          className={`relative h-9 w-9 p-0 border-2 bg-hud/50 sm:h-14 sm:w-14 ${i === sel ? "border-foreground" : "border-hud/70"}`}>
          {i === 0 && blocks > 0 && (<>
            <span className="absolute inset-1.5 grid sm:inset-2 grid-cols-2 gap-px bg-hud/80 p-px">
              {[0, 1, 2, 3].map((k) => <span key={k} className={k % 3 ? "bg-stone-light" : "bg-stone"} />)}
            </span>
            <span className="absolute bottom-0 right-1 font-mono text-base text-foreground drop-shadow sm:text-xl">{blocks}</span>
          </>)}
          {i === 1 && eyes > 0 && <><span className="eye-item absolute inset-1.5" /><span className="absolute bottom-0 right-1 font-mono text-base text-foreground sm:text-xl">{eyes}</span></>}
        </Button>
      ))}
    </div>
  );
}

function LetterRack() {
  const letters = useGame((s) => s.letters);
  const lastGuess = useGame((s) => s.guesses[s.guesses.length - 1]);
  const result = lastGuess ? scoreGuess(game.layout.word, lastGuess) : null;
  return (
    <div className="absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 sm:bottom-[4.5rem]">
      {lastGuess && result && (
        <div className="flex gap-1" aria-label={`Last guess: ${lastGuess}`}>
          {lastGuess.split("").map((l, j) => (
            <span key={j} aria-label={`${l}: ${result[j]}`} className={`word-tile word-${result[j]} !h-6 !w-6 !text-sm sm:!h-8 sm:!w-8 sm:!text-lg`}>{l}</span>
          ))}
        </div>
      )}
      <div className="flex gap-1" aria-label="Letters found">
        {letters.map((l, i) => (
          <span key={i} className={`grid h-7 w-7 place-items-center border-2 bg-hud/60 font-pixel text-lg sm:h-9 sm:w-9 sm:text-2xl ${l ? "border-primary text-primary" : "border-hud/70 text-foreground/40"}`}>{l ?? "?"}</span>
        ))}
      </div>
    </div>
  );
}

function MenuModal() {
  const [, bump] = useState(0);
  const [waiting, setWaiting] = useState<Action | null>(null);
  useEffect(() => {
    if (!waiting) return;
    const done = (code: string) => { setBind(waiting, code); setWaiting(null); bump((n) => n + 1); };
    const kd = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code !== "Escape") done(e.code); else setWaiting(null); };
    const md = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); done(`Mouse${e.button}`); };
    const ctx = (e: Event) => e.preventDefault();
    const t = setTimeout(() => { addEventListener("mousedown", md, true); }, 0);
    addEventListener("keydown", kd, true); addEventListener("contextmenu", ctx, true);
    return () => { clearTimeout(t); removeEventListener("keydown", kd, true); removeEventListener("mousedown", md, true); removeEventListener("contextmenu", ctx, true); };
  }, [waiting]);
  return (
    <Modal>
      <h2 className="mb-1 font-pixel text-2xl">Paused · Controls</h2>
      <p className="mb-3 font-mono text-lg text-muted-foreground">Timer paused.</p>
      <div className="max-h-[50vh] space-y-1 overflow-y-auto">
        {ACTIONS.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-2 font-mono text-xl">
            <span>{a.label}</span>
            <Button variant="ghost" onClick={() => setWaiting(a.id)} className={`min-w-32 border-2 px-2 py-0.5 font-pixel text-base ${waiting === a.id ? "border-primary text-primary" : "border-panel-edge bg-hud/60"}`}>
              {waiting === a.id ? "Press a key…" : keyName(binds[a.id])}
            </Button>
          </div>
        ))}
      </div>
      <Button variant="ghost" onClick={() => { resetBinds(); bump((n) => n + 1); }} className="mt-3 w-full border-2 border-panel-edge py-1 font-pixel">Reset to defaults</Button>
      <Button variant="ghost" onClick={closeModal} className="mt-2 w-full bg-primary py-2 font-pixel text-primary-foreground">Resume</Button>
    </Modal>
  );
}

function Waypoint() {
  const solved = useGame((s) => s.wordSolved);
  if (!solved) return null;
  return (
    <div className="absolute left-1/2 top-5 flex -translate-x-1/2 flex-col items-center gap-2">
      <div className="grid h-10 w-10 place-items-center border-2 border-waypoint bg-hud/70 shadow-waypoint">
        <div ref={(el) => { hud.arrow = el; }} className="font-pixel text-3xl leading-none text-waypoint">↑</div>
      </div>
      <div ref={(el) => { hud.dist = el; }} className="font-mono text-xl text-waypoint-soft" />
    </div>
  );
}

function Toast() {
  const t = useGame((s) => s.toast);
  const [show, setShow] = useState(false);
  useEffect(() => { if (!t) return; setShow(true); const h = setTimeout(() => setShow(false), 2200); return () => clearTimeout(h); }, [t]);
  return show && t ? <div className="absolute left-1/2 top-[30%] -translate-x-1/2 bg-hud/80 px-4 py-2 font-mono text-2xl text-foreground">{t.text}</div> : null;
}

function Modal({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 grid place-items-center bg-hud/60 p-4"><div className="max-h-[92dvh] w-full max-w-md overflow-y-auto border-4 border-panel-edge bg-panel p-6 text-foreground">{children}</div></div>;
}

function SignModal({ id }: { id: number }) {
  const s = game.layout.signs[id];
  const letters = useGame((st) => st.letters);
  const revealedSlot = useGame((st) => st.solvedSigns[id]);
  const allFound = letters.every(Boolean);
  return (
    <Modal>
      <p className="font-mono text-lg text-muted-foreground">Sign #{id % 6 + 1}</p>
      <h2 className="mb-4 font-pixel text-3xl">{s.question}</h2>
      {revealedSlot !== undefined ? <p className="font-mono text-xl">Solved. Letter {revealedSlot + 1}: <b className="text-primary">{letters[revealedSlot]}</b></p>
        : allFound ? <p className="font-mono text-xl">All 6 letters found. Press G to guess the word.</p> : (
        <div className="grid grid-cols-2 gap-2">
          {s.choices.map((c) => (
            <Button variant="ghost" key={c.letter} onClick={() => answerSign(id, c.letter)} className="flex items-center gap-3 border-2 border-panel-edge bg-hud/60 px-3 py-2 text-left font-mono text-2xl hover:border-primary">
              <span className="text-primary">{c.letter}</span>{c.value}
            </Button>
          ))}
        </div>
      )}
      <Button variant="ghost" onClick={closeModal} className="mt-4 w-full bg-secondary py-2 font-pixel">Close</Button>
    </Modal>
  );
}

function GuessModal() {
  const letters = useGame((s) => s.letters), solved = useGame((s) => s.wordSolved), guesses = useGame((s) => s.guesses);
  const [g, setG] = useState("");
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => { history.current?.scrollTo({ top: history.current.scrollHeight }); }, [guesses]);
  return (
    <Modal>
      <h2 className="mb-3 font-pixel text-2xl">Guess the word</h2>
      <div className="mb-3 flex justify-center gap-1" aria-label="Clue letters">{letters.map((l, i) => <span key={i} className="grid h-8 w-8 place-items-center border border-panel-edge font-pixel text-primary">{l ?? "?"}</span>)}</div>
      <div ref={history} className="max-h-[32vh] space-y-1 overflow-y-auto" aria-label="Guess history">
        {guesses.map((word, i) => { const result = scoreGuess(game.layout.word, word); return <div key={i} className="flex justify-center gap-1" aria-label={`Guess ${i + 1}: ${word}`}>
          {word.split("").map((l, j) => <span key={j} aria-label={`${l}: ${result[j]}`} className={`word-tile word-${result[j]}`}>{l}</span>)}
        </div>; })}
      </div>
      {solved ? <p className="mt-3 text-center font-mono text-xl text-eye">Word solved · {game.layout.word}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); if (g.length === 6) { guessWord(g); setG(""); } }} className="mt-3 space-y-2">
          <div className="flex justify-center gap-1" aria-hidden>{Array.from({length: 6}, (_, i) => <span key={i} className="word-tile">{g[i] ?? ""}</span>)}</div>
          <input autoFocus maxLength={6} value={g} onChange={(e) => setG(e.target.value.replace(/[^a-z]/gi, "").toUpperCase())} className="h-10 w-full border-2 border-panel-edge bg-hud/60 px-3 font-pixel text-xl uppercase" aria-label="Your guess" />
          <div className="flex items-center justify-between gap-2"><span className="font-mono text-lg text-muted-foreground">Wrong guess: +30 s</span><Button type="submit" disabled={g.length !== 6} className="bg-primary font-pixel text-primary-foreground">Guess</Button></div>
        </form>
      )}
      <Button onClick={closeModal} className="mt-4 w-full bg-secondary py-2 font-pixel">Back to the maze</Button>
    </Modal>
  );
}

function EstimateScreen() {
  const round = useGame((s) => s.round), est = useGame((s) => s.estimates), times = useGame((s) => s.times);
  const [m, setM] = useState(5), [sec, setSec] = useState(0);
  const [board, setBoard] = useState<Entry[] | null>(null);
  return (
    <Screen>
      <h1 className="font-pixel text-4xl text-primary sm:text-5xl">Block Escape Room</h1>
      <p className="mt-1 font-mono text-xl text-muted-foreground">Round {round} of 2{round === 2 ? " · this run goes on the leaderboard" : " · practice run"}</p>
      <ul className="my-4 space-y-1 font-mono text-xl">
        <li>Find 12 eyes in chests and insert them into the original portal yourself. New rooms continue generating as you explore.</li>
        <li>Solve math signs to find the 6 letters. The answers' letters spell a word.</li>
        <li>Guess the word (G) to unlock escape and get a waypoint. Wrong guess: +30 s.</li>
        <li>Place stone (right-click) to mark your path. You run faster on it. Sprint (Shift) and sprint-jump to go even faster.</li>
      </ul>
      {round === 2 && <p className="mb-3 font-mono text-xl">Round 1: you guessed {formatTime(est[0])}, it took {formatTime(times[0])}.</p>}
      <p className="font-pixel text-lg">How long will it take you?</p>
      <div className="mt-2 flex items-center gap-2 font-pixel text-2xl">
        <input type="number" min={0} max={60} value={m} onChange={(e) => setM(Math.max(0, +e.target.value))} className="w-20 border-2 border-panel-edge bg-hud/60 px-2" aria-label="Minutes" /> min
        <input type="number" min={0} max={59} value={sec} onChange={(e) => setSec(Math.min(59, Math.max(0, +e.target.value)))} className="w-20 border-2 border-panel-edge bg-hud/60 px-2" aria-label="Seconds" /> sec
      </div>
      <Button variant="ghost" onClick={() => setBoard(board ? null : loadBoard())} className="mt-3 w-full border-2 border-panel-edge font-pixel">Leaderboard · this device</Button>
      {board && (board.length ? <Board list={board} /> : <p className="mt-2 font-mono text-xl">No completed runs yet.</p>)}
      <Button variant="ghost" disabled={m * 60 + sec === 0} onClick={() => startRound((m * 60 + sec) * 1000)} className="mt-5 w-full bg-primary py-3 font-pixel text-xl text-primary-foreground disabled:opacity-40">Start round {round}</Button>
    </Screen>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 overflow-y-auto bg-hud/75 p-4"><div className="mx-auto my-6 max-w-xl border-4 border-panel-edge bg-panel p-6 text-foreground">{children}</div></div>;
}

function Compare({ est, time }: { est: number; time: number }) {
  const off = time - est, pct = Math.round((Math.abs(off) / est) * 100);
  return (
    <div className="my-4 grid grid-cols-3 gap-2 text-center font-mono">
      <div className="bg-hud/60 p-2"><div className="text-muted-foreground">Estimate</div><div className="text-3xl">{formatTime(est)}</div></div>
      <div className="bg-hud/60 p-2"><div className="text-muted-foreground">Actual</div><div className="text-3xl">{formatTime(time)}</div></div>
      <div className="bg-hud/60 p-2"><div className="text-muted-foreground">{off > 0 ? "Over by" : "Under by"}</div><div className="text-3xl text-primary">{formatTime(Math.abs(off))}</div></div>
      <p className="col-span-3 text-xl">{pct <= 10 ? "Great planning: within 10%." : pct <= 30 ? `Close: ${pct}% off.` : `${pct}% off. Try to plan closer next time.`}</p>
    </div>
  );
}

function ResultScreen() {
  const est = useGame((s) => s.estimates), times = useGame((s) => s.times), pen = useGame((s) => s.wrongGuesses);
  return (
    <Screen>
      <h1 className="font-pixel text-3xl text-primary">You escaped! Round 1 done</h1>
      <Compare est={est[0]} time={times[0]} />
      {pen > 0 && <p className="font-mono text-xl text-muted-foreground">Includes {pen * 30}s of wrong-guess penalties.</p>}
      <p className="font-mono text-xl">Round 2 has new rooms and a new word, and counts for the leaderboard.</p>
      <RoundReport index={0} />
      <h2 className="mt-3 font-pixel text-lg">Your next-run plan</h2>
      <ul className="mt-2 list-inside list-disc space-y-1 font-mono text-xl">
        <li>Use {formatTime(times[0])} as your starting estimate, then adjust your budget using the parts that took longest.</li>
        <li>Mark junctions with stone so you avoid checking the same corridor twice.</li>
        <li>Collect nearby eyes and sign letters on one trip; follow the waypoint back to the original portal.</li>
        {pen > 0 && <li>Check the clue letters and guess feedback before submitting—each miss cost you 30 seconds.</li>}
      </ul>
      <Button variant="ghost" onClick={nextRound} className="mt-4 w-full bg-primary py-3 font-pixel text-xl text-primary-foreground">Plan round 2</Button>
    </Screen>
  );
}

function FinalScreen() {
  const est = useGame((s) => s.estimates), times = useGame((s) => s.times);
  const [name, setName] = useState(""), [board, setBoard] = useState<Entry[] | null>(null);
  return (
    <Screen>
      <h1 className="font-pixel text-3xl text-primary">Round 2 complete</h1>
      <Compare est={est[1]} time={times[1]} />
      <RoundReport index={1} />
      <p className="font-mono text-xl">vs round 1: {times[1] < times[0] ? `${formatTime(times[0] - times[1])} faster` : `${formatTime(times[1] - times[0])} slower`}</p>
      {!board ? (
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setBoard(saveEntry({ name: name.trim() || "Player", timeMs: times[1], estimateMs: est[1], at: Date.now() })); }}>
          <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="min-w-0 flex-1 border-2 border-panel-edge bg-hud/60 px-3 font-mono text-2xl" aria-label="Your name" />
          <Button variant="ghost" className="bg-primary px-4 font-pixel text-primary-foreground">Save</Button>
        </form>
      ) : <Board list={board} />}
      <Button variant="ghost" onClick={() => location.reload()} className="mt-4 w-full bg-secondary py-2 font-pixel">Play again</Button>
    </Screen>
  );
}

function RoundReport({ index }: { index: number }) {
  const report = useGame((s) => s.reports[index]);
  if (!report) return null;
  return <div className="my-4 border-y-2 border-panel-edge py-4">
    <h2 className="font-pixel text-lg">Round statistics</h2>
    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-xl">
      <dt>Distance traveled</dt><dd>{Math.round(report.distance)} blocks</dd>
      <dt>Rooms explored</dt><dd>{report.rooms}</dd>
      <dt>Chests opened</dt><dd>{report.chests}</dd>
      <dt>Markers placed</dt><dd>{report.blocksPlaced}</dd>
      <dt>Math mistakes</dt><dd>{report.mathErrors}</dd>
      <dt>Wrong word guesses</dt><dd>{report.wordErrors} (+{report.wordErrors * 30}s)</dd>
    </dl>
    <h3 className="mt-4 font-pixel text-base">Most time spent</h3>
    {struggles(report).map((part) => <div key={part.name} className="mt-3 font-mono text-xl">
      <p className="text-primary">{part.name} · {formatTime(part.ms)}</p>
      <p>{part.tip}</p>
    </div>)}
  </div>;
}

function Board({ list }: { list: Entry[] }) {
  return (
    <table className="mt-4 w-full font-mono text-xl">
      <thead className="text-muted-foreground"><tr><th className="text-left">#</th><th className="text-left">Name</th><th>Time</th><th>Estimate</th></tr></thead>
      <tbody>{list.map((e, i) => <tr key={e.at}><td>{i + 1}</td><td>{e.name}</td><td className="text-center">{formatTime(e.timeMs)}</td><td className="text-center text-muted-foreground">{formatTime(e.estimateMs)}</td></tr>)}</tbody>
    </table>
  );
}

function TouchControls() {
  const base = useRef<{ id: number; x: number; y: number } | null>(null);
  const lookT = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprint, setSprint] = useState(input.sprint);
  const btn = "pointer-events-auto grid h-14 w-14 place-items-center rounded-full border-2 border-panel-edge bg-hud/60 font-pixel text-xs text-foreground";
  return (
    <>
      <div className="absolute inset-y-0 right-0 w-1/2" onTouchStart={(e) => { const t = e.changedTouches[0]; lookT.current = { id: t.identifier, x: t.clientX, y: t.clientY }; }}
        onTouchMove={(e) => { for (const t of Array.from(e.changedTouches)) if (lookT.current && t.identifier === lookT.current.id) { input.lookDX += (t.clientX - lookT.current.x) * 1.6; input.lookDY += (t.clientY - lookT.current.y) * 1.6; lookT.current.x = t.clientX; lookT.current.y = t.clientY; } }}
        onTouchEnd={() => (lookT.current = null)} />
      <div className="absolute bottom-20 left-6 h-32 w-32 rounded-full border-2 border-panel-edge bg-hud/40"
        onTouchStart={(e) => { const t = e.changedTouches[0]; const r = e.currentTarget.getBoundingClientRect(); base.current = { id: t.identifier, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }}
        onTouchMove={(e) => { const b = base.current; if (!b) return; for (const t of Array.from(e.changedTouches)) if (t.identifier === b.id) { const dx = Math.max(-1, Math.min(1, (t.clientX - b.x) / 50)), dy = Math.max(-1, Math.min(1, (t.clientY - b.y) / 50)); input.moveX = dx; input.moveY = -dy; setKnob({ x: dx * 40, y: dy * 40 }); } }}
        onTouchEnd={() => { base.current = null; input.moveX = input.moveY = 0; setKnob({ x: 0, y: 0 }); }}>
        <div className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-foreground/40" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
      </div>
      <div className="pointer-events-none absolute bottom-20 right-4 grid grid-cols-2 gap-2">
        <Button variant="ghost" className={btn} onTouchStart={() => { input.use = true; input.actions.push("use"); }} onTouchEnd={() => { input.use = false; }} onTouchCancel={() => { input.use = false; }}>Use</Button>
        <Button variant="ghost" className={btn} onTouchStart={() => { input.place = true; input.actions.push("place"); }} onTouchEnd={() => { input.place = false; }} onTouchCancel={() => { input.place = false; }}>Place</Button>
        <Button variant="ghost" className={`${btn} ${sprint ? "border-primary text-primary" : ""}`} onClick={() => { input.sprint = !input.sprint; setSprint(input.sprint); }}>Sprint</Button>
        <Button variant="ghost" className={btn} onClick={() => setState({ modal: { kind: "menu" } })}>Menu</Button>
        <Button variant="ghost" className={btn} onTouchStart={() => (input.jump = true)} onTouchEnd={() => (input.jump = false)}>Jump</Button>
        <Button variant="ghost" className={btn} onClick={() => setState({ modal: { kind: "guess" } })}>Word</Button>
      </div>
    </>
  );
}

export function Hud() {
  const phase = useGame((s) => s.phase), modal = useGame((s) => s.modal), eyes = useGame((s) => s.eyes), locked = useGame((s) => s.locked);
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);
  return (
    <div className="pointer-events-none absolute inset-0 select-none font-mono [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_form]:pointer-events-auto">
      <div className="vignette absolute inset-0" />
      {phase === "playing" && (<>
        <Hand />
        <Timer />
        <div className="hud-panel right-6 top-6 flex items-center gap-2 text-2xl"><EyeIcon />{eyes}</div>
        <Waypoint />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl leading-none text-foreground/90">+</div>
        <div ref={(el) => { hud.prompt = el; }} className="absolute left-1/2 top-[56%] -translate-x-1/2 font-mono text-xl text-foreground drop-shadow" />
        <LetterRack />
        <Hotbar />
        <Toast />
        {!touch && !locked && !modal && <div className="absolute inset-x-0 top-[38%] text-center font-pixel text-lg text-foreground/90">Click to look around · {keyName(binds.forward)}{keyName(binds.left)}{keyName(binds.back)}{keyName(binds.right)} move · {keyName(binds.sprint)} sprint · {keyName(binds.jump)} jump · {keyName(binds.place)} place · Esc controls</div>}
        {touch && !modal && <TouchControls />}
        {modal?.kind === "sign" && <SignModal id={modal.id} />}
        {modal?.kind === "guess" && <GuessModal />}
        {modal?.kind === "menu" && <MenuModal />}
      </>)}
      {phase === "intro" && <EstimateScreen />}
      {phase === "result" && <ResultScreen />}
      {phase === "final" && <FinalScreen />}
    </div>
  );
}
