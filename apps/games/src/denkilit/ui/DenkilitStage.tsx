/**
 * DenkilitStage — kadran kilit sahnesi (SPEC K2/K8/K9).
 *
 * - DOM kadran (Pixi yok): sürükle = mutlak açı eşleme + halkaya dokunma = 1
 *   yuva; köşe ⟲/⟳ ve halka seçici çipler (SözKilit/DesenÇarkı UX).
 * - HUD: denklem ifadesi (denklem) + okuyucu hedef/değer çipleri + yönerge.
 * - GameScreen + HintSheet + LevelEndModal + moda özel TutorialModal.
 */
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { levelCoinReward } from "@bulmacanya/shared";
import { GameScreen, type GameAction, type GameStat } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { TutorialModal } from "../../shared/TutorialModal";
import { useCoinBalance } from "../../shared/shopBridge";
import { HINT_COSTS } from "../model/hints";
import { calculateLayout, angleAt, ringAt } from "../model/layout";
import { readerSlot } from "../model/puzzle";
import { TIER_RULES } from "../model/tiers";
import type { DenkApi, DenkSnapshot } from "../model/types";
import { DenkDial, DIR_GLYPH } from "./Dial";
import { termColor, termIndexForRing } from "./termColors";
import { STR, TUTORIAL } from "./strings";
import "./denkilit.css";

const BG = "var(--bc-color-background)";

interface DragState {
  ring: number;
  startAngle: number;
  startRotation: number;
  lastTarget: number;
  stepped: boolean;
}

function readerLabel(snapshot: DenkSnapshot, index: number): string {
  const reader = snapshot.readers[index]!;
  if (snapshot.mode !== "isin") return STR.target;
  // K29: yalnız yön oku — işaret artık çip çerçevesi + renkle anlatılıyor.
  return DIR_GLYPH[reader.dir];
}

function modeHint(mode: DenkSnapshot["mode"]): string {
  if (mode === "denklem") return STR.denklemHint;
  if (mode === "cark") return STR.carkHint;
  return STR.isinHint;
}

export function DenkilitStage({ api }: { api: DenkApi }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const ringEls = useRef<(HTMLDivElement | null)[]>([]);
  const targetRotRef = useRef<number[]>([]);
  const slotsRef = useRef<number[]>([]);
  const renderRotRef = useRef<number[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [snapshot, setSnapshot] = useState<DenkSnapshot>(() => api.getSnapshot());
  const showEnd = useEndDelay(snapshot.phase);
  const [selected, setSelected] = useState(0);
  const [hintOpen, setHintOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

  targetRotRef.current = snapshot.rotations;
  slotsRef.current = snapshot.slots;

  useLayoutEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // DesenÇarkı deseni: hedef dönüşe yumuşak yaklaşan rAF döngüsü; halkalara
  // doğrudan `--denk-rot` yazar (kare başına React re-render yok).
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const cur = renderRotRef.current;
      const target = targetRotRef.current;
      const slots = slotsRef.current;
      let changed = false;
      if (cur.length !== target.length) {
        cur.length = 0;
        target.forEach((t) => cur.push(t));
        changed = true;
      }
      for (let i = 0; i < target.length; i++) {
        const n = slots[i];
        if (!n) continue;
        const t = target[i] ?? 0;
        let c = cur[i] ?? t;
        let delta = t - c;
        delta = ((delta + n / 2) % n + n) % n - n / 2;
        if (reduce || Math.abs(delta) < 0.01) {
          if (c !== t) {
            c = t;
            changed = true;
          }
        } else {
          c += delta * Math.min(1, dt / 16.7) * 0.35;
          changed = true;
        }
        cur[i] = c;
      }
      if (changed) {
        const els = ringEls.current;
        for (let i = 0; i < cur.length; i++) {
          const el = els[i];
          const n = slots[i];
          if (!el || !n) continue;
          el.style.setProperty("--denk-rot", `${(cur[i] ?? 0) * (360 / n)}deg`);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const layout = calculateLayout(size, snapshot.mode, snapshot.rings);
  const playing = snapshot.phase === "playing" && !snapshot.showTutorial;
  const selectedRing = Math.min(selected, snapshot.rings - 1);
  const selectedTerm =
    snapshot.mode === "isin" ? null : termIndexForRing(snapshot, selectedRing);

  const local = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const norm = (v: number, n: number) => ((v % n) + n) % n;

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!layout.valid || !playing) return;
    const { x, y } = local(e);
    const ring = ringAt(layout, x, y, snapshot.rings);
    if (ring === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(ring);
    dragRef.current = {
      ring,
      startAngle: angleAt(layout, x, y),
      startRotation: snapshot.rotations[ring] ?? 0,
      lastTarget: snapshot.rotations[ring] ?? 0,
      stepped: false,
    };
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !layout.valid || !playing) return;
    const n = snapshot.slots[drag.ring];
    if (!n) return;
    const step = (Math.PI * 2) / n;
    const { x, y } = local(e);
    const angle = angleAt(layout, x, y);
    const target = norm(
      Math.round(drag.startRotation - (angle - drag.startAngle) / step),
      n,
    );
    if (target !== drag.lastTarget) {
      api.setRotation(drag.ring, target);
      drag.lastTarget = target;
      drag.stepped = true;
    }
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!drag.stepped) api.rotate(drag.ring, -1);
  };

  const remaining = snapshot.matched.filter((done) => !done).length;
  const stats: GameStat[] = [
    { label: STR.level, value: String(snapshot.levelNo + 1), icon: "flag" },
    { label: STR.moves, value: String(snapshot.moves), icon: "refresh" },
    { label: STR.score, value: String(snapshot.score), icon: "star" },
    { label: STR.remaining, value: String(remaining), icon: "check" },
  ];

  const actions: GameAction[] = [
    {
      id: "hint",
      icon: "hint",
      label: STR.hint,
      disabled: !playing,
      onClick: () => setHintOpen(true),
    },
    {
      id: "restart",
      icon: "refresh",
      label: STR.restart,
      disabled: snapshot.showTutorial,
      onClick: () => api.restart(),
    },
    { id: "exit", icon: "close", label: STR.exit, onClick: () => api.exit() },
  ];

  const windowCells = snapshot.cells.map(
    (ring, r) =>
      ring[readerSlot(snapshot.mode, "kuzey", ring.length, snapshot.rotations[r] ?? 0)]!,
  );
  let exprNode: ReactNode = null;
  if (snapshot.mode === "denklem") {
    const opsEditable = TIER_RULES.denklem[snapshot.tier].ops !== "plus";
    exprNode = (
      <div
        className={`denk-expr${snapshot.matched[0] ? " is-hit" : ""}`}
        data-denk-expr
      >
        {windowCells.map((cell, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <button
                type="button"
                className={`denk-opbtn${snapshot.ops[i - 1] === "-" ? " is-minus" : ""}`}
                data-denk-op={i - 1}
                data-op={snapshot.ops[i - 1]}
                aria-label={STR.opLabel(
                  i - 1,
                  snapshot.ops[i - 1] ?? "+",
                  opsEditable && playing,
                )}
                disabled={!playing || !opsEditable}
                onClick={() => api.toggleOp(i - 1)}
              >
                {snapshot.ops[i - 1] === "-" ? "−" : "+"}
              </button>
            )}
            <span
              className={`denk-expr__num is-term${termIndexForRing(snapshot, i) === selectedTerm ? " is-selected" : ""}`}
              data-denk-num={i}
              data-denk-term={termIndexForRing(snapshot, i) ?? undefined}
              style={
                { "--term-color": termColor(termIndexForRing(snapshot, i) ?? i) } as CSSProperties
              }
            >
              {cell.kind === "number" ? cell.value : "?"}
            </span>
          </Fragment>
        ))}
        <span className="denk-expr__eq" aria-hidden="true">
          =
        </span>
        <span className="denk-expr__val" data-denk-expr-value={snapshot.values[0]}>
          {snapshot.values[0]}
        </span>
      </div>
    );
  } else if (snapshot.mode === "cark") {
    exprNode = (
      <div
        className={`denk-expr${snapshot.matched[0] ? " is-hit" : ""}`}
        data-denk-expr
      >
        {windowCells.map((cell, i) =>
          cell.kind === "number" ? (
            <span
              key={i}
              className={`denk-expr__num is-term${termIndexForRing(snapshot, i) === selectedTerm ? " is-selected" : ""}`}
              data-denk-num={i}
              data-denk-term={termIndexForRing(snapshot, i) ?? undefined}
              style={
                { "--term-color": termColor(termIndexForRing(snapshot, i) ?? i) } as CSSProperties
              }
            >
              {cell.value}
            </span>
          ) : (
            <span
              key={i}
              className={`denk-expr__op${cell.op === "-" ? " is-minus" : ""}`}
            >
              {cell.op === "-" ? "−" : "+"}
            </span>
          ),
        )}
        <span className="denk-expr__eq" aria-hidden="true">
          =
        </span>
        <span className="denk-expr__val" data-denk-expr-value={snapshot.values[0]}>
          {snapshot.values[0]}
        </span>
      </div>
    );
  }

  const hud: ReactNode = (
    <div className="denk-hud" data-denk-hud>
      {exprNode}
      <div className="denk-readers">
        {snapshot.readers.map((reader, i) => {
          const isIsin = snapshot.mode === "isin";
          const isMinus = reader.op === "-";
          return (
            <span
              key={i}
              className={`denk-reader${isIsin ? ` denk-reader--isin${isMinus ? " is-minus" : " is-plus"}` : ""}${snapshot.matched[i] ? " is-hit" : ""}`}
              data-denk-reader={i}
              data-matched={snapshot.matched[i] ? "true" : "false"}
              data-denk-target={reader.target}
              data-denk-value={snapshot.values[i]}
              data-denk-reader-op={isIsin ? reader.op : undefined}
              aria-label={
                isIsin
                  ? `${STR.readerDirLabel(reader.dir)}, ${isMinus ? "eksi" : "artı"}`
                  : undefined
              }
            >
              <span className={isIsin ? "denk-reader__dir" : "denk-reader__label"}>
                {readerLabel(snapshot, i)}
              </span>
              <span className="denk-reader__target">{reader.target}</span>
              <span className="denk-reader__eq" aria-hidden="true">
                {isIsin ? "=" : "←"}
              </span>
              <span className="denk-reader__value">{snapshot.values[i]}</span>
            </span>
          );
        })}
      </div>
      <span className="denk-hint">{modeHint(snapshot.mode)}</span>
    </div>
  );

  const tutorial = TUTORIAL[snapshot.mode];

  return (
    <GameScreen
      icon="dial"
      title={STR.title}
      stats={stats}
      actions={actions}
      background={BG}
    >
      <div className="denkilit-stage" ref={holderRef} data-denkilit data-denk-mode={snapshot.mode}>
        {layout.valid && (
          <>
            <DenkDial
              snapshot={snapshot}
              layout={layout}
              selectedRing={selectedRing}
              ringEls={ringEls}
            />
            <div
              className="denk-surface"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            />
            {hud}
            {playing && (
              <>
                <div className="denk-rot denk-rot--left">
                  <button
                    type="button"
                    className="denk-rotate"
                    aria-label={STR.reverseLabel}
                    onClick={() => api.rotate(selectedRing, 1)}
                  >
                    ⟲
                  </button>
                </div>
                <div className="denk-rot denk-rot--right">
                  <button
                    type="button"
                    className="denk-rotate"
                    aria-label={STR.forwardLabel}
                    onClick={() => api.rotate(selectedRing, -1)}
                  >
                    ⟳
                  </button>
                </div>
                <div className="denk-rings">
                  {snapshot.slots.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`denk-ring-btn${i === selectedRing ? " is-selected" : ""}`}
                      aria-label={STR.ringLabel(i)}
                      aria-pressed={i === selectedRing}
                      onClick={() => setSelected(i)}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {!layout.valid && size.width > 0 && (
          <div className="denk-toosmall">{STR.tooSmall}</div>
        )}
      </div>

      {snapshot.showTutorial && snapshot.phase === "playing" && (
        <TutorialModal
          step={tutorialStep}
          steps={tutorial.steps}
          title={`${tutorial.title} — ${STR.tutorialTitle}`}
          skipLabel={STR.skip}
          onNext={() =>
            setTutorialStep((s) => Math.min(s + 1, tutorial.steps.length - 1))
          }
          onDone={() => api.dismissTutorial()}
        />
      )}

      <HintSheet open={hintOpen && playing} onClose={() => setHintOpen(false)}>
        <HintSheetButton
          label={STR.hintName}
          cost={HINT_COSTS["ipucu"]}
          disabled={!snapshot.hintAvailable || coinBalance < HINT_COSTS["ipucu"]}
          onClick={() => {
            setHintOpen(false);
            void api.requestHint("ipucu");
          }}
        />
      </HintSheet>

      {showEnd && snapshot.phase === "victory" && (
        <LevelEndModal
          kind="success"
          title={STR.victory}
          lines={[STR.winLine(snapshot.moves, snapshot.lastGain)]}
          coinReward={levelCoinReward(snapshot.tier, snapshot.levelNo + 1)}
        >
          <button
            type="button"
            className="game-btn"
            data-denkilit-next
            onClick={() => api.nextLevel()}
          >
            {STR.next}
          </button>
          <button
            type="button"
            className="game-btn game-btn--ghost"
            onClick={() => api.exit()}
          >
            {STR.exit}
          </button>
        </LevelEndModal>
      )}
    </GameScreen>
  );
}
