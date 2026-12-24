/**
 * TasUstasiStage — Denktaş oyun sahnesi (SPEC K16–K27).
 * İşlem Zinciri (matris labirenti), Kırık Taş (kırık tablet), Aç Taş (gezgin
 * bulmaca: komşu yeme + tam hedef + tuzak). Taş boyutu `calculateTasLayout`
 * ile ekrana göre hesaplanır (K25).
 * GameScreen + HintSheet + LevelEndModal + moda özel TutorialModal.
 */
import {
  useEffect,
  useMemo,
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
import { calculateTasLayout, type TasLayout } from "../model/layout";
import type { TasApi, TasOperator, TasSnapshot } from "../model/types";
import { Pips, StoneTile } from "./Stone";
import { STR, TUTORIAL } from "./strings";
import "./tas-ustasi.css";

/** K27.6: koyu tuval kalkar — sahne uygulama temasının arka planına oturur. */
const BG = "var(--bc-color-background)";

function opSymbol(op: TasOperator): string {
  return op === "add" ? "+" : "−";
}

/** Konteyneri ölçer ve ızgara taş boyutunu (step) hesaplar (K25). */
function useTasStep(spec: { cols: number; rows: number; gutters: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const { cols, rows, gutters } = spec;
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox((prev) =>
        prev.width === r.width && prev.height === r.height
          ? prev
          : { width: r.width, height: r.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [cols, rows, gutters]);
  const layout = useMemo(
    () => calculateTasLayout({ width: box.width, height: box.height, cols, rows, gutters }),
    [box.width, box.height, cols, rows, gutters],
  );
  return { wrapRef, layout };
}

function layoutStyle(layout: TasLayout): CSSProperties {
  return {
    "--tas-tile": `${layout.step}px`,
    "--tas-gap": `${layout.gap}px`,
    "--tas-pad": `${layout.pad}px`,
    "--tas-gutter": `${layout.gutter}px`,
  } as CSSProperties;
}

function ValueTile({
  value,
  selected,
  hinted,
  current,
  onClick,
  label,
  dataAttr,
}: {
  value: number;
  selected?: boolean;
  hinted?: boolean;
  current?: boolean;
  onClick?: () => void;
  label?: string;
  dataAttr?: Record<string, string | number>;
}) {
  const classes = [
    "tas-stone",
    selected ? "is-selected" : "",
    hinted ? "is-hint" : "",
    current ? "is-current" : "",
    value >= 10 ? "is-ten" : "",
    onClick ? "" : "is-static",
  ]
    .filter(Boolean)
    .join(" ");
  const inner = (
    <>
      <Pips value={value} />
      <span className="tas-stone__num" aria-hidden="true">
        {value}
      </span>
    </>
  );
  if (!onClick) {
    return (
      <span
        className={classes}
        aria-label={label ?? STR.stoneLabel(value)}
        data-hint={hinted ? "true" : undefined}
        {...dataAttr}
      >
        {inner}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      aria-label={label ?? STR.stoneLabel(value)}
      aria-pressed={Boolean(selected)}
      data-hint={hinted ? "true" : undefined}
      {...dataAttr}
      onClick={onClick}
    >
      {inner}
    </button>
  );
}

export function TasUstasiStage({ api }: { api: TasApi }) {
  const [snapshot, setSnapshot] = useState<TasSnapshot>(() => api.getSnapshot());
  const [hintOpen, setHintOpen] = useState(false);
  const [shake, setShake] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);

  const showEnd = useEndDelay(snapshot.phase);

  useEffect(() => {
    if (snapshot.wrongFlash === 0) return;
    setShake(true);
    const id = setTimeout(() => setShake(false), 240);
    return () => clearTimeout(id);
  }, [snapshot.wrongFlash]);

  const activeHint =
    snapshot.mode === "kirik-tas"
      ? snapshot.hintOp !== null
      : snapshot.mode === "zincir"
        ? snapshot.hintPath !== null
        : snapshot.hintIndex !== null;
  useEffect(() => {
    if (!activeHint) return;
    const id = setTimeout(() => api.clearHint(), 1500);
    return () => clearTimeout(id);
  }, [api, activeHint]);

  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

  const { wrapRef, layout } = useTasStep({
    cols: snapshot.cols,
    rows: snapshot.rows,
    gutters: snapshot.mode === "kirik-tas",
  });

  const playing = snapshot.phase === "playing" && !snapshot.showTutorial;
  const deadEnd = snapshot.mode === "ac-tas" ? false : snapshot.deadEnd;

  const matchedChains =
    snapshot.mode === "kirik-tas"
      ? snapshot.rowResults.filter((v, i) => v === snapshot.rowTargets[i]).length +
        snapshot.colResults.filter((v, i) => v === snapshot.colTargets[i]).length
      : 0;

  const stats: GameStat[] =
    snapshot.mode === "zincir"
      ? [
          { label: STR.score, value: String(snapshot.score), icon: "star" },
          {
            label: STR.clicks,
            value: `${snapshot.clicks}/${snapshot.clickLimit}`,
            icon: "timer",
          },
          { label: STR.target, value: String(snapshot.target), icon: "flag" },
        ]
      : snapshot.mode === "kirik-tas"
        ? [
            { label: STR.score, value: String(snapshot.score), icon: "star" },
            {
              label: STR.clicks,
              value: `${snapshot.clicks}/${snapshot.clickLimit}`,
              icon: "timer",
            },
            {
              label: STR.target,
              value: `${matchedChains}/${snapshot.rowTargets.length + snapshot.colTargets.length}`,
              icon: "flag",
            },
          ]
        : [
            { label: STR.score, value: String(snapshot.score), icon: "star" },
            {
              label: STR.hunger,
              value: `%${snapshot.hunger}`,
              icon: "heart",
            },
            {
              label: STR.stage,
              value: `${snapshot.stage + 1}/${snapshot.stages.length} · ${snapshot.hungryGoal}`,
              icon: "flag",
            },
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
      id: "undo",
      icon: "back" as const,
      label: STR.undo,
      disabled: !snapshot.canUndo,
      active: deadEnd && snapshot.canUndo,
      onClick: () => api.undo(),
    },
    {
      id: "restart",
      icon: "refresh",
      label: STR.restart,
      disabled: snapshot.showTutorial,
      onClick: () => api.restart(),
    },
    {
      id: "exit",
      icon: "close",
      label: STR.exit,
      onClick: () => api.exit(),
    },
  ];

  const coinReward = levelCoinReward(snapshot.tier, snapshot.levelNo + 1);
  const victoryTitle =
    snapshot.mode === "zincir"
      ? STR.victoryZincir
      : snapshot.mode === "kirik-tas"
        ? STR.victoryKirik
        : STR.victoryAc;
  const gameOverTitle =
    snapshot.mode === "ac-tas" ? STR.gameOverHunger : STR.gameOverClicks;
  const endLines =
    snapshot.mode === "ac-tas"
      ? [
          `${STR.score}: ${snapshot.score}`,
          `${STR.stage}: ${snapshot.stages.length}/${snapshot.stages.length}`,
          `${STR.stars}: ${snapshot.stars}/3`,
        ]
      : [
          `${STR.score}: ${snapshot.score}`,
          `${STR.clicks}: ${snapshot.clicks}/${snapshot.clickLimit}`,
          `${STR.stars}: ${snapshot.stars}/3`,
        ];

  const hintLabel =
    snapshot.mode === "zincir"
      ? STR.hintName
      : snapshot.mode === "kirik-tas"
        ? STR.hintNameKirik
        : STR.hintNameAc;

  let content: ReactNode = null;

  if (snapshot.mode === "zincir") {
    const { cells, cols, target, accumulator, path, hintPath } = snapshot;
    const current = path.length > 0 ? path[path.length - 1]! : -1;
    content = (
      <div className="tas-maze" data-tas-maze style={layoutStyle(layout)}>
        <div className="tas-panel">
          <span className="tas-panel__label">{STR.target}</span>
          <span className="tas-panel__value is-target" data-tas-target={target}>
            {target}
          </span>
          <span className="tas-panel__eq" aria-hidden="true">
            ←
          </span>
          <span className="tas-panel__label">{STR.current}</span>
          <span
            className={`tas-panel__value${accumulator === target ? " is-hit" : ""}`}
            data-tas-accumulator={accumulator ?? ""}
          >
            {accumulator ?? "—"}
          </span>
        </div>
        <div className="tas-boardwrap" ref={wrapRef}>
          {layout.valid && (
            <div
              className="tas-maze__grid"
              data-tas-maze-grid
              style={{ "--tas-mcols": cols } as CSSProperties}
            >
              {cells.map((cell, idx) => {
                const r = Math.floor(idx / cols);
                const c = idx % cols;
                const inPath = path.includes(idx);
                const isCurrent = idx === current;
                const hinted = hintPath?.includes(idx) ?? false;
                if (cell.kind === "number") {
                  return (
                    <ValueTile
                      key={idx}
                      value={cell.value}
                      selected={inPath}
                      hinted={hinted}
                      current={isCurrent}
                      onClick={() => api.selectStone(idx)}
                      label={STR.cellLabel(cell.value, r, c)}
                      dataAttr={{
                        "data-maze-cell": idx,
                        "data-cell-kind": "number",
                        "data-stone-value": cell.value,
                      }}
                    />
                  );
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`tas-maze__op tas-opbtn${cell.op === "sub" ? " is-sub" : ""}${inPath ? " is-path" : ""}${isCurrent ? " is-current" : ""}${hinted ? " is-hint" : ""}`}
                    data-maze-cell={idx}
                    data-cell-kind="operator"
                    data-op={cell.op}
                    aria-label={STR.mazeOpLabel(cell.op, r, c)}
                    aria-pressed={inPath}
                    disabled={!playing}
                    onClick={() => api.selectStone(idx)}
                  >
                    {opSymbol(cell.op)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {deadEnd && snapshot.phase === "playing" && (
          <div className="tas-deadend" role="alert" data-tas-deadend>
            {snapshot.canUndo ? STR.deadEndUndo : STR.deadEndRestart}
          </div>
        )}
        <span className="tas-hud__hint">{STR.mazeHint}</span>
      </div>
    );
  } else if (snapshot.mode === "kirik-tas") {
    const {
      cells,
      cols,
      rows,
      rowTargets,
      colTargets,
      rowResults,
      colResults,
      rowSide,
      colSide,
      deadCells,
      hintOp,
    } = snapshot;
    const deadSet = new Set(deadCells);
    const compact = layout.step > 0 && layout.step < 48;
    // K26: uçlar oyun başına tek yön — tüm satırlar aynı yanda, tüm sütunlar aynı uçta.
    const rowSideNow = rowSide[0] ?? "left";
    const colSideNow = colSide[0] ?? "top";
    const colOffset = rowSideNow === "left" ? 1 : 0;
    const rowOffset = colSideNow === "top" ? 1 : 0;
    const gridStyle: CSSProperties = {
      gridTemplateColumns: `${rowSideNow === "left" ? "var(--tas-gutter) " : ""}repeat(${cols}, var(--tas-tile))${rowSideNow === "right" ? " var(--tas-gutter)" : ""}`,
      gridTemplateRows: `${colSideNow === "top" ? "var(--tas-gutter) " : ""}repeat(${rows}, var(--tas-tile))${colSideNow === "bottom" ? " var(--tas-gutter)" : ""}`,
    };
    const gridItems: ReactNode[] = [];
    for (let r = 0; r < rows + 1; r++) {
      for (let c = 0; c < cols + 1; c++) {
        const isColTargetRow = colSideNow === "top" ? r === 0 : r === rows + rowOffset;
        const isRowTargetCol = rowSideNow === "left" ? c === 0 : c === cols + colOffset;
        if (isColTargetRow && isRowTargetCol) {
          gridItems.push(<span key={`k-${r}-${c}`} className="tas-side tas-side--empty" />);
          continue;
        }
        if (isColTargetRow) {
          const cc = c - colOffset;
          gridItems.push(
            <span
              key={`ct-${cc}`}
              className={`tas-side${colResults[cc] === colTargets[cc] ? " is-hit" : ""}`}
              data-col-target={cc}
              data-side-target={colTargets[cc]}
              aria-label={STR.colTargetLabel(cc, colTargets[cc]!)}
            >
              {colTargets[cc]}
            </span>,
          );
          continue;
        }
        if (isRowTargetCol) {
          const rr = r - rowOffset;
          gridItems.push(
            <span
              key={`rt-${rr}`}
              className={`tas-side${rowResults[rr] === rowTargets[rr] ? " is-hit" : ""}`}
              data-row-target={rr}
              data-side-target={rowTargets[rr]}
              aria-label={STR.rowTargetLabel(rr, rowTargets[rr]!)}
            >
              {rowTargets[rr]}
            </span>,
          );
          continue;
        }
        const rr = r - rowOffset;
        const cc = c - colOffset;
        const idx = rr * cols + cc;
        const cell = cells[idx]!;
        if (cell.kind === "number") {
          gridItems.push(
            <ValueTile
              key={idx}
              value={cell.value}
              label={STR.cellLabel(cell.value, rr, cc)}
              dataAttr={{
                "data-kirik-cell": idx,
                "data-cell-kind": "number",
                "data-stone-value": cell.value,
              }}
            />,
          );
          continue;
        }
        if (deadSet.has(idx)) {
          gridItems.push(
            <span
              key={idx}
              className="tas-kt__dead"
              data-kirik-cell={idx}
              data-cell-kind="operator"
              data-dead="true"
            />,
          );
          continue;
        }
        gridItems.push(
          <button
            key={idx}
            type="button"
            className={`tas-kt__op tas-opbtn${cell.op === "sub" ? " is-sub" : ""}${hintOp === idx ? " is-hint" : ""}`}
            data-kirik-cell={idx}
            data-cell-kind="operator"
            data-op={cell.op}
            aria-label={STR.mazeOpLabel(cell.op, rr, cc)}
            disabled={!playing}
            onClick={() => api.flipOperator(idx)}
          >
            {opSymbol(cell.op)}
          </button>,
        );
      }
    }
    content = (
      <div className="tas-kirik" data-tas-kirik style={layoutStyle(layout)}>
        <div className="tas-boardwrap" ref={wrapRef}>
          {layout.valid && (
            <div
              className={`tas-kt__grid${compact ? " is-compact" : ""}`}
              data-tas-kirik-grid
              data-row-side={rowSideNow}
              data-col-side={colSideNow}
              style={gridStyle}
            >
              {gridItems}
            </div>
          )}
        </div>
        {deadEnd && snapshot.phase === "playing" && (
          <div className="tas-deadend" role="alert" data-tas-deadend>
            {snapshot.canUndo ? STR.deadEndUndo : STR.deadEndRestart}
          </div>
        )}
        <span className="tas-hud__hint">{STR.kirikHint}</span>
      </div>
    );
  } else if (snapshot.mode === "ac-tas") {
    const reachable = new Set(snapshot.reachable);
    content = (
      <div className="tas-ac" data-tas-ac style={layoutStyle(layout)}>
        <div className="tas-hud" data-tas-ac-hud>
          <div className="tas-panel">
            <span className="tas-panel__label">{STR.target}</span>
            <span
              className="tas-panel__value is-target"
              data-tas-ac-target={snapshot.hungryGoal}
            >
              {snapshot.hungryGoal}
            </span>
            <span className="tas-panel__eq" aria-hidden="true">
              ←
            </span>
            <span className="tas-panel__label">{STR.hungry}</span>
            <span
              className={`tas-panel__value${snapshot.hungryValue === snapshot.hungryGoal ? " is-hit" : ""}`}
              data-tas-hungry-value={snapshot.hungryValue}
            >
              {snapshot.hungryValue}
            </span>
          </div>
          <div className="tas-stages" data-tas-stages>
            {snapshot.stages.map((goal, i) => (
              <span
                key={goal}
                className={`tas-stage-pill${i < snapshot.stage ? " is-done" : ""}${i === snapshot.stage ? " is-current" : ""}`}
              >
                {goal}
              </span>
            ))}
          </div>
          <span className="tas-hud__hint">{STR.feedHint}</span>
        </div>
        <div className="tas-boardwrap" ref={wrapRef}>
          {layout.valid && (
            <div
              className="tas-board"
              data-tas-board
              style={{ "--tas-cols": snapshot.cols } as CSSProperties}
            >
              {snapshot.board.map((stone, i) =>
                stone ? (
                  <StoneTile
                    key={stone.id}
                    stone={stone}
                    index={i}
                    reachable={reachable.has(i)}
                    hinted={snapshot.hintIndex === i}
                    disabled={!playing}
                    onClick={() => api.selectStone(i)}
                  />
                ) : (
                  <span key={`empty-${i}`} className="tas-cell tas-cell--empty" />
                ),
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const tutorial = TUTORIAL[snapshot.mode];

  return (
    <GameScreen
      icon="merge"
      title={STR.title}
      stats={stats}
      actions={actions}
      background={BG}
    >
      <div
        className={`tas-stage${shake ? " is-shaking" : ""}`}
        data-tas-ustasi
        data-tas-mode={snapshot.mode}
      >
        {content}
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
          label={hintLabel}
          cost={HINT_COSTS["ipucu"]}
          disabled={
            !snapshot.hintAvailable || coinBalance < HINT_COSTS["ipucu"]
          }
          onClick={() => {
            setHintOpen(false);
            void api.requestHint("ipucu");
          }}
        />
      </HintSheet>

      {showEnd && snapshot.phase === "victory" && (
        <LevelEndModal
          kind="success"
          title={victoryTitle}
          lines={endLines}
          coinReward={coinReward}
        >
          <button
            type="button"
            className="game-btn"
            data-tas-next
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

      {showEnd && snapshot.phase === "gameover" && (
        <LevelEndModal kind="failure" title={gameOverTitle} lines={endLines}>
          <button
            type="button"
            className="game-btn"
            data-tas-restart
            onClick={() => api.restart()}
          >
            {STR.restart}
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
