/**
 * DenklemKurduStage — DenklemKurdu oyun sahnesi (SPEC K1–K13).
 * Kelime Avı (gizli kelime + denklem + seçenekler), İşlem Serisi (sonuç
 * merdiveni) ve Günlük Denklem (tek denklem). GameScreen + HintSheet +
 * LevelEndModal + moda özel TutorialModal.
 */
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { CATEGORY_LABELS, levelCoinReward } from "@bulmacanya/shared";
import { GameScreen, type GameAction, type GameStat } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { TutorialModal } from "../../shared/TutorialModal";
import { useCoinBalance } from "../../shared/shopBridge";
import { opSymbol } from "../model/expr";
import { HINT_COSTS } from "../model/hints";
import type { KurduApi, KurduOp, KurduSnapshot } from "../model/types";
import { STR, TUTORIAL } from "./strings";
import "./denklem-kurdu.css";

const BG = "#0f172a";

function opClass(op: KurduOp): string {
  if (op === "-") return " is-sub";
  if (op === "*" || op === "/") return " is-mul";
  return "";
}

export function DenklemKurduStage({ api }: { api: KurduApi }) {
  const [snapshot, setSnapshot] = useState<KurduSnapshot>(() => api.getSnapshot());
  const [hintOpen, setHintOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  const showEnd = useEndDelay(snapshot.phase);

  const activeHint =
    snapshot.mode === "kelime-avi"
      ? snapshot.hintOption !== null
      : snapshot.hintOp !== null;
  useEffect(() => {
    if (!activeHint) return;
    const id = setTimeout(() => api.clearHint(), 1500);
    return () => clearTimeout(id);
  }, [api, activeHint]);

  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

  const playing = snapshot.phase === "playing" && !snapshot.showTutorial;
  const deadEnd = snapshot.mode === "kelime-avi" ? false : snapshot.deadEnd;

  const stats: GameStat[] =
    snapshot.mode === "kelime-avi"
      ? [
          { label: STR.score, value: String(snapshot.score), icon: "star" },
          { label: STR.rights, value: String(snapshot.wrongsLeft), icon: "heart" },
          {
            label: STR.letters,
            value: `${snapshot.revealed.filter(Boolean).length}/${snapshot.word.length}`,
            icon: "flag",
          },
        ]
      : [
          { label: STR.score, value: String(snapshot.score), icon: "star" },
          {
            label: STR.clicks,
            value: `${snapshot.clicks}/${snapshot.clickLimit}`,
            icon: "timer",
          },
          { label: STR.target, value: String(snapshot.target), icon: "flag" },
        ];

  const actions: GameAction[] = [
    {
      id: "hint",
      icon: "hint",
      label: STR.hint,
      disabled: !playing,
      onClick: () => setHintOpen(true),
    },
    ...(snapshot.mode === "kelime-avi"
      ? []
      : [
          {
            id: "undo",
            icon: "back" as const,
            label: STR.undo,
            disabled: !snapshot.canUndo,
            active: deadEnd && snapshot.canUndo,
            onClick: () => api.undo(),
          },
        ]),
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
    snapshot.mode === "kelime-avi"
      ? STR.victoryKelime
      : snapshot.mode === "gunluk"
        ? STR.victoryGunluk
        : STR.victorySerisi;
  const gameOverTitle =
    snapshot.mode === "kelime-avi" ? STR.gameOverRights : STR.gameOverClicks;
  const endLines =
    snapshot.mode === "kelime-avi"
      ? [
          `${STR.score}: ${snapshot.score}`,
          `${STR.rights}: ${snapshot.wrongsLeft}`,
          `${STR.stars}: ${snapshot.stars}/3`,
        ]
      : [
          `${STR.score}: ${snapshot.score}`,
          `${STR.clicks}: ${snapshot.clicks}/${snapshot.clickLimit}`,
          `${STR.stars}: ${snapshot.stars}/3`,
        ];

  const hintLabel =
    snapshot.mode === "kelime-avi" ? STR.hintNameKelime : STR.hintNameSerisi;

  let content: ReactNode = null;

  if (snapshot.mode === "kelime-avi") {
    const { word, revealed, current, equation, wrongsLeft, hintOption, category, lang } =
      snapshot;
    const categoryLabel = category
      ? (CATEGORY_LABELS[category]?.[lang] ?? category)
      : null;
    content = (
      <div className="dk-kelime" data-dk-kelime>
        <div className="dk-word" data-dk-word>
          {word.map((letter, i) => (
            <span
              key={`${i}-${letter}`}
              className={`dk-letter${revealed[i] ? " is-open" : ""}${i === current ? " is-current" : ""}`}
              data-dk-letter={i}
              data-letter-open={revealed[i] ? "true" : "false"}
              aria-label={
                revealed[i] ? STR.letterOpenLabel(letter, i) : STR.letterHiddenLabel(i)
              }
            >
              {revealed[i] ? letter : "?"}
            </span>
          ))}
        </div>
        <div className="dk-meta">
          {categoryLabel && (
            <span className="dk-category" data-dk-category>
              {categoryLabel}
            </span>
          )}
          <span
            className="dk-hearts"
            data-dk-wrongs={wrongsLeft}
            aria-label={`${STR.rights}: ${wrongsLeft}`}
          >
            {Array.from({ length: 3 }, (_, i) => (
              <span key={i} className={`dk-heart${i < wrongsLeft ? "" : " is-lost"}`} />
            ))}
          </span>
        </div>
        {equation && (
          <>
            <div className="dk-equation" data-dk-equation data-result={equation.result}>
              {equation.terms.map((term, i) => (
                <Fragment key={i}>
                  {i > 0 && (
                    <span
                      className={`dk-equation__op${opClass(equation.ops[i - 1]!)}`}
                      data-op={equation.ops[i - 1]}
                    >
                      {opSymbol(equation.ops[i - 1]!)}
                    </span>
                  )}
                  <span className="dk-equation__term">{term}</span>
                </Fragment>
              ))}
              <span className="dk-equation__eq">=</span>
              <span className="dk-equation__q">?</span>
            </div>
            <div className="dk-options" data-dk-options>
              {equation.options.map((value, i) => (
                <button
                  key={i}
                  type="button"
                  className={`dk-option${hintOption === i ? " is-hint" : ""}`}
                  data-dk-option={i}
                  data-option-value={value}
                  data-hint={hintOption === i ? "true" : undefined}
                  aria-label={STR.optionLabel(value)}
                  disabled={!playing}
                  onClick={() => api.answerOption(i)}
                >
                  {value}
                </button>
              ))}
            </div>
          </>
        )}
        <span className="dk-hint">{STR.kelimeHint}</span>
      </div>
    );
  } else {
    const { start, steps, ops, paren, results, target, hintOp, skippedDiv } = snapshot;
    const rawLast = results.length > 0 ? results[results.length - 1]! : start;
    const lastResult = rawLast ?? null;
    const isHit = lastResult !== null && lastResult === target;
    const modeHint = snapshot.mode === "gunluk" ? STR.gunlukHint : STR.serisiHint;
    const renderOp = (i: number): ReactNode => (
      <button
        type="button"
        className={`dk-op dk-op--inline${opClass(ops[i]!)}${hintOp === i ? " is-hint" : ""}`}
        data-dk-op={i}
        data-op={ops[i]}
        data-hint={hintOp === i ? "true" : undefined}
        aria-label={STR.opLabel(i, ops[i]!)}
        disabled={!playing}
        onClick={() => api.flipOp(i)}
      >
        {opSymbol(ops[i]!)}
      </button>
    );
    content = (
      <div className="dk-serisi" data-dk-serisi data-dk-mode={snapshot.mode}>
        <div className="dk-panel">
          {snapshot.dailyHour !== null && (
            <span className="dk-slot" data-dk-slot={snapshot.dailyHour}>
              {STR.slotLabel(snapshot.dailyHour)}
            </span>
          )}
          <span className="dk-panel__label">{STR.target}</span>
          <span className="dk-panel__value is-target" data-dk-target={target}>
            {target}
          </span>
          <span className="dk-panel__eq" aria-hidden="true">
            {isHit ? "=" : "?"}
          </span>
          <span className="dk-panel__label">{STR.current}</span>
          <span
            className={`dk-panel__value${isHit ? " is-hit" : ""}${lastResult === null ? " is-invalid" : ""}`}
            data-dk-current={lastResult ?? ""}
          >
            {lastResult === null ? "?" : lastResult}
          </span>
        </div>
        {skippedDiv && (
          <span className="dk-note" data-dk-skipped-div>
            {STR.divSkipped}
          </span>
        )}

        {snapshot.mode === "gunluk" ? (
          <div
            className="dk-equation dk-equation--live"
            data-dk-ladder
            data-dk-paren={paren ? "true" : undefined}
          >
            {paren ? (
              <>
                <span className="dk-equation__paren">(</span>
                <span className="dk-equation__term">{start}</span>
                {renderOp(0)}
                <span className="dk-equation__term">{steps[0]}</span>
                <span className="dk-equation__paren">)</span>
                {steps.slice(1).map((step, j) => (
                  <Fragment key={j + 1}>
                    {renderOp(j + 1)}
                    <span className="dk-equation__term">{step}</span>
                  </Fragment>
                ))}
              </>
            ) : (
              <>
                <span className="dk-equation__term">{start}</span>
                {steps.map((step, i) => (
                  <Fragment key={i}>
                    {renderOp(i)}
                    <span className="dk-equation__term">{step}</span>
                  </Fragment>
                ))}
              </>
            )}
            <span className="dk-equation__eq">=</span>
            <span
              className={`dk-equation__res${isHit ? " is-hit" : ""}${lastResult === null ? " is-invalid" : ""}`}
              data-dk-result={lastResult ?? ""}
            >
              {lastResult === null ? "?" : lastResult}
            </span>
          </div>
        ) : (
          <div className="dk-ladder" data-dk-ladder>
            {steps.map((step, i) => {
              const before = i === 0 ? start : results[i - 1]!;
              const after = results[i]!;
              const rowHit = i === steps.length - 1 && isHit;
              return (
                <div key={i} className={`dk-row${rowHit ? " is-hit" : ""}`}>
                  <span className={`dk-row__num${before === null ? " is-invalid" : ""}`}>
                    {before === null ? "?" : before}
                  </span>
                  {renderOp(i)}
                  <span className="dk-row__num">{step}</span>
                  <span className="dk-row__eq">=</span>
                  <span
                    className={`dk-row__res${rowHit ? " is-hit" : ""}${after === null ? " is-invalid" : ""}`}
                  >
                    {after === null ? "?" : after}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {deadEnd && snapshot.phase === "playing" && (
          <div className="dk-deadend" role="alert" data-dk-deadend>
            {snapshot.canUndo ? STR.deadEndUndo : STR.deadEndRestart}
          </div>
        )}
        <span className="dk-hint">{modeHint}</span>
      </div>
    );
  }

  const tutorial = TUTORIAL[snapshot.mode];

  return (
    <GameScreen
      icon="wolf"
      title={STR.title}
      stats={stats}
      actions={actions}
      background={BG}
    >
      <div className="dk-stage" data-dk-stage data-dk-mode={snapshot.mode}>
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
          {snapshot.hasNext && (
            <button
              type="button"
              className="game-btn"
              data-dk-next
              onClick={() => api.nextLevel()}
            >
              {STR.next}
            </button>
          )}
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
            data-dk-restart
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
