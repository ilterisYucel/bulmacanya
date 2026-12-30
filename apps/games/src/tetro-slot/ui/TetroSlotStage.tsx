/**
 * TetroSlotStage — TetroSlot oyun sahnesi (SPEC K1–K21 + K14 UI).
 *
 * Üstte sayım chip'leri; ortada hedef tahtası (siluet: yeşil hücreler,
 * sayim: satır/sütun toplamları); altta tek sırada 5 hücre: 4 kol makarası
 * (ortak SlotReel — sürükle/bölge = aday çevirme, siluet/sayim'de dokun =
 * kol seç, sira'da aktif kol otomatik) + tam slot boyutunda mod butonu:
 * siluet ONAYLA (hep açık, tiling kontrolü, yanlış → N/4 ışığı) ·
 * sira YERLEŞTİR (feasibility-aware otomatik yerleşim, doomed → şerit +
 * Yeniden Başla) · sayim mandal (4 parça dolunca). Parça tahtaya yalnız
 * sayim'de dokunarak bırakılır; undo yalnız sayim'de.
 * GameScreen + HintSheet + LevelEndModal + moda özel TutorialModal.
 */
import { useEffect, useRef, useState } from "react";
import { levelCoinReward } from "@bulmacanya/shared";
import { GameScreen, type GameAction, type GameStat } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { TutorialModal } from "../../shared/TutorialModal";
import { useCoinBalance } from "../../shared/shopBridge";
import { GameIcon } from "../../shared/Icon";
import { SlotReel } from "../../shared/SlotReel";
import { useHintSpin } from "../../shared/useHintSpin";
import { HINT_COSTS } from "../model/hints";
import { variantCells } from "../model/pieces";
import { levelScore, starsForMoves } from "../model/scoring";
import type { TetroApi, TetroSnapshot, TetroVariant } from "../model/types";
import { playOpen, playPlace, playTick, playWrong } from "./sfx";
import { STR, TUTORIAL, modeHint } from "./strings";
import "./tetro-slot.css";

const BG = "#0f172a";

/** Parça önizleme: normalize hücreler mini ızgarada. */
function PiecePreview({ variant }: { variant: TetroVariant }) {
  const cells = variantCells(variant);
  const maxR = Math.max(...cells.map((c) => c[0]));
  const maxC = Math.max(...cells.map((c) => c[1]));
  const filled = new Set(cells.map(([r, c]) => `${r},${c}`));
  const w = maxC + 1;
  const h = maxR + 1;
  return (
    <span
      className="ts-preview"
      style={{
        gridTemplateColumns: `repeat(${w}, var(--ts-prev-cell))`,
        gridTemplateRows: `repeat(${h}, var(--ts-prev-cell))`,
      }}
      aria-hidden="true"
    >
      {Array.from({ length: w * h }, (_, i) => {
        const r = Math.floor(i / w);
        const c = i % w;
        return (
          <span
            key={i}
            className={`ts-preview__cell${filled.has(`${r},${c}`) ? " is-on" : ""}`}
          />
        );
      })}
    </span>
  );
}

export function TetroSlotStage({ api }: { api: TetroApi }) {
  const [snapshot, setSnapshot] = useState<TetroSnapshot>(() => api.getSnapshot());
  const [hintOpen, setHintOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [wrong, setWrong] = useState(false);
  const prevPhaseRef = useRef(snapshot.phase);
  const prevWrongRef = useRef(snapshot.wrongConfirms);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  const showEnd = useEndDelay(snapshot.phase);

  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

  // Yanlış onay: sarsıntı + hata sesi + kısa mesaj (K16).
  useEffect(() => {
    if (snapshot.wrongConfirms <= prevWrongRef.current) {
      prevWrongRef.current = snapshot.wrongConfirms;
      return;
    }
    prevWrongRef.current = snapshot.wrongConfirms;
    if (snapshot.phase !== "playing") return;
    setWrong(true);
    playWrong();
    const id = setTimeout(() => setWrong(false), 1200);
    return () => clearTimeout(id);
  }, [snapshot.wrongConfirms, snapshot.phase]);

  // Zaferde açılış akoru (bir kez).
  useEffect(() => {
    if (snapshot.phase === "victory" && prevPhaseRef.current !== "victory") playOpen();
    prevPhaseRef.current = snapshot.phase;
  }, [snapshot.phase]);

  const playing = snapshot.phase === "playing" && !snapshot.showTutorial;
  const reelCount = snapshot.reels.length;
  const allPlaced = snapshot.placed.length >= reelCount;
  const mode = snapshot.mode;

  // Yerleşik hücreler: "r,c" → parça kimliği (renk) + yerleşim sırası
  // (siluet zaferinde reel 0→3 stagger animasyonu için).
  const filledCells = new Map<string, { piece: string; index: number }>();
  for (const [i, piece] of snapshot.placed.entries()) {
    for (const [r, c] of variantCells({ piece: piece.piece, rotation: piece.rotation })) {
      filledCells.set(`${piece.row + r},${piece.col + c}`, {
        piece: piece.piece,
        index: i,
      });
    }
  }

  // İpucu hücreleri: aday varyantın hintRow/hintCol konumundaki hücreleri.
  const hintCells = new Set<string>();
  if (
    snapshot.hintReel !== null &&
    snapshot.hintRow !== null &&
    snapshot.hintCol !== null &&
    snapshot.hintCandidateIndex !== null
  ) {
    const cand = snapshot.reels[snapshot.hintReel]!.candidates[snapshot.hintCandidateIndex]!;
    for (const [r, c] of variantCells(cand)) {
      hintCells.add(`${snapshot.hintRow + r},${snapshot.hintCol + c}`);
    }
  }

  const stars = starsForMoves(snapshot.moves, snapshot.par);
  const stats: GameStat[] = [
    { label: STR.score, value: String(levelScore(snapshot.moves)), icon: "star" },
    { label: STR.moves, value: String(snapshot.moves), icon: "timer" },
    { label: STR.level, value: String(snapshot.levelNo + 1), icon: "flag" },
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

  const coinReward = levelCoinReward(snapshot.tier, snapshot.levelNo + 1);
  const endLines = [
    `${STR.score}: ${levelScore(snapshot.moves)}`,
    `${STR.moves}: ${snapshot.moves} (${snapshot.par})`,
    `${STR.stars}: ${stars}/3`,
  ];

  const spin = (reel: number, delta: -1 | 1) => {
    playTick();
    api.rotateReel(reel, delta);
  };

  // Ortak ipucu mekanizması: işaretli makara hedef adaya döner, orada
  // kilitlenir (model rotateReel sabitler); vurgu kalıcı — chip yok.
  const hintReelIdx = snapshot.hintReel;
  const hintTarget = snapshot.hintCandidateIndex;
  const hintReelState =
    hintReelIdx !== null ? (snapshot.reels[hintReelIdx] ?? null) : null;
  useHintSpin({
    active:
      playing &&
      hintReelIdx !== null &&
      hintTarget !== null &&
      hintReelState !== null &&
      hintReelState.index !== hintTarget,
    index: hintReelState?.index ?? 0,
    target: hintTarget ?? 0,
    count: hintReelState?.candidates.length ?? 1,
    step: (dir) => {
      if (hintReelIdx !== null) spin(hintReelIdx, dir);
    },
  });

  // Hücre dokunuşu yalnız sayim'de (K21); siluet/sira otomatik yerleşir.
  const onCellTap = (row: number, col: number) => {
    if (!playing || mode !== "sayim") return;
    const error = api.place(row, col);
    if (!error) playPlace();
  };

  const boardRows = Array.from({ length: snapshot.boardSize }, (_, r) => r);
  const boardCols = Array.from({ length: snapshot.boardSize }, (_, c) => c);
  const showSiluet = snapshot.mode !== "sayim";

  const tutorial = TUTORIAL[snapshot.mode];

  return (
    <GameScreen
      icon="kasa-kolu"
      title={STR.title}
      stats={stats}
      actions={actions}
      background={BG}
    >
      <div className="ts-stage" data-ts-stage data-ts-mode={snapshot.mode}>
        <div className="ts-case" data-ts-case>
          {/* Tahta + sayım chip'leri */}
          <div className="ts-board-wrap">
            <div
              className={`ts-board${mode === "sayim" ? " ts-board--placeable" : ""}`}
              data-ts-board
              style={{
                gridTemplateColumns: `repeat(${snapshot.boardSize}, 1fr)`,
                gridTemplateRows: `repeat(${snapshot.boardSize}, 1fr)`,
              }}
            >
              {boardRows.map((r) =>
                boardCols.map((c) => {
                  const key = `${r},${c}`;
                  const filled = filledCells.get(key);
                  const isTarget = showSiluet && snapshot.target[r]![c] === 1;
                  const isHint = hintCells.has(key);
                  // Doom (K20): kaplanmamış hedef hücreler pulse ile işaretli.
                  const doomEmpty = snapshot.doomed && isTarget && !filled;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`ts-cell${isTarget ? " is-target" : ""}${filled ? ` is-filled ts-cell--${filled.piece}` : ""}${isHint ? " is-hint" : ""}${doomEmpty ? " is-doom-empty" : ""}${filled && mode === "siluet" ? " ts-cell--in" : ""}`}
                      style={
                        filled && mode === "siluet"
                          ? { animationDelay: `${filled.index * 140}ms` }
                          : undefined
                      }
                      data-ts-cell={key}
                      data-ts-cell-target={isTarget ? "true" : "false"}
                      aria-label={`${r + 1}. satır ${c + 1}. sütun`}
                      onClick={() => onCellTap(r, c)}
                    />
                  );
                }),
              )}
            </div>
            {snapshot.mode === "sayim" && (
              <div className="ts-sums" data-ts-sums>
                <div className="ts-sums__rows">
                  {snapshot.rowSums.map((sum, r) => (
                    <span key={r} className="ts-sum" data-ts-row-sum={r}>
                      {sum}
                    </span>
                  ))}
                </div>
                <div className="ts-sums__cols">
                  {snapshot.colSums.map((sum, c) => (
                    <span key={c} className="ts-sum" data-ts-col-sum={c}>
                      {sum}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Doom uyarı şeridi (K20): YERLEŞTİR tamamlanabilirliği bozdu. */}
          {snapshot.doomed && (
            <div className="ts-doomed" data-ts-doomed role="alert">
              <span className="ts-doomed__text">{STR.doomed}</span>
              <button
                type="button"
                className="ts-doomed__btn"
                data-ts-reset-board
                onClick={() => api.resetBoard()}
              >
                <GameIcon name="refresh" size={14} />
                {STR.doomedRestart}
              </button>
            </div>
          )}

          {/* Makaralar + onay (5. hücre, tam slot boyutunda) */}
          <div className="ts-reels" data-ts-reels>
            {snapshot.reels.map((reel, r) => {
              const used = snapshot.placed.some((p) => p.reel === r);
              const active = snapshot.activeReel === r;
              const isHint = snapshot.hintReel === r;
              const selectable = playing && !used && snapshot.mode !== "sira";
              const n = reel.candidates.length;
              return (
                <div
                  key={r}
                  className={`ts-reel${active ? " is-active" : ""}${used ? " is-used" : ""}${isHint ? " is-hint" : ""}`}
                  data-ts-reel={r}
                  data-ts-reel-used={used ? "true" : "false"}
                  data-ts-reel-index={reel.index}
                  aria-label={STR.reelLabel(r)}
                  onClick={() => {
                    if (selectable) api.selectReel(r);
                  }}
                >
                  <SlotReel
                    count={n}
                    index={reel.index}
                    rowHeight="var(--ts-row)"
                    rowClassName="ts-reel__row"
                    dataPrefix="ts"
                    reelIndex={r}
                    ariaUp={STR.spinUp(r)}
                    ariaDown={STR.spinDown(r)}
                    disabled={
                      !playing ||
                      used ||
                      snapshot.hintLockedReel === r ||
                      snapshot.doomed
                    }
                    onStep={(dir) => spin(r, dir)}
                    onDragSteps={(steps) => {
                      const dir: -1 | 1 = steps > 0 ? 1 : -1;
                      for (let i = 0; i < Math.abs(steps); i++) spin(r, dir);
                    }}
                    renderRow={(offset) => (
                      <PiecePreview
                        variant={reel.candidates[(((reel.index + offset) % n) + n) % n]!}
                      />
                    )}
                  />
                </div>
              );
            })}
            {/* 5. slot — mod-özel (K19/K20): siluet ONAYLA hep açık ·
                sira YERLEŞTİR · sayim mandal (4 parça doluluk kapısı). */}
            <button
              type="button"
              className={`ts-confirm${allPlaced ? " is-ready" : ""}${wrong ? " is-wrong" : ""}`}
              data-ts-latch
              data-ts-confirm
              aria-label={mode === "sira" ? STR.place : STR.confirm}
              title={
                mode === "sayim" && !allPlaced ? STR.confirmDisabled : undefined
              }
              disabled={!playing || (mode === "sayim" && !allPlaced)}
              onClick={() => {
                if (!playing) return;
                if (mode === "sira") api.placeNext();
                else api.confirm();
              }}
            >
              <GameIcon name={mode === "sira" ? "refresh" : "check"} size={22} />
              <span className="ts-confirm__label">
                {mode === "sira" ? STR.place : STR.confirm}
              </span>
            </button>
          </div>

          {/* Sahne-içi Geri Al (undo — yalnız sayim; K21) */}
          {mode === "sayim" && (
            <button
              type="button"
              className="ts-undo"
              data-ts-undo
              aria-label={STR.undo}
              title={STR.undo}
              disabled={!playing || snapshot.placed.length === 0}
              onClick={() => api.undo()}
            >
              <GameIcon name="undo" size={16} />
              {STR.undo}
            </button>
          )}
        </div>

        {(wrong || (mode === "siluet" && snapshot.wrongMatch !== null)) && (
          <div className="ts-wrong" data-ts-wrong role="status">
            {mode === "siluet" && snapshot.wrongMatch !== null
              ? STR.wrongMatch(snapshot.wrongMatch)
              : STR.wrongConfirm}
          </div>
        )}

        <span className="ts-guide">{modeHint(snapshot.mode)}</span>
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
          lines={endLines}
          coinReward={coinReward}
        >
          <button
            type="button"
            className="game-btn"
            data-ts-next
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