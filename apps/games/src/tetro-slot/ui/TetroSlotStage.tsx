/**
 * TetroSlotStage — TetroSlot oyun sahnesi (SPEC K1–K21 + K14 UI).
 *
 * Üstte sayım chip'leri; ortada hedef tahtası (siluet: yeşil hücreler,
 * sayim: satranç düzeni toplamlar — satır toplamı sol başında, sütun
 * toplamı üst başında); altta tek sırada 5 hücre: 4 kol makarası
 * (ortak SlotReel — sürükle/bölge = aday çevirme, siluet/sayim'de dokun =
 * kol seç, sira'da aktif kol otomatik) + tam slot boyutunda mod butonu:
 * siluet ONAYLA (hep açık, tiling kontrolü, yanlış → N/4 ışığı) ·
 * sayim ONAYLA (hep açık; siluet ile aynı Onayla-düz dalı, K24) ·
 * sira YERLEŞTİR (col-major feasibility-aware otomatik yerleşim, doomed →
 * şerit + Yeniden Başla). Hücre dokunuşu/undo yoktur (K24-rev).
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
import { playOpen, playTick, playWrong } from "./sfx";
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
  const showEnd = useEndDelay(snapshot.phase, 1300);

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
  const mode = snapshot.mode;

  // Yerleşik hücreler: "r,c" → parça kimliği (renk) + yerleşim sırası
  // (zaferde reel 0→3 stagger animasyonu için — tüm modlar, K24-rev).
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

  const boardRows = Array.from({ length: snapshot.boardSize }, (_, r) => r);
  const boardCols = Array.from({ length: snapshot.boardSize }, (_, c) => c);
  const showSiluet = snapshot.mode !== "sayim";
  // K26: sayim reveal kareleri — her makaranın çözüm parçasından 1 önceden görünür hücre.
  const revealKeys = new Set(
    snapshot.mode === "sayim"
      ? snapshot.revealCells.map(([r, c]) => `${r},${c}`)
      : [],
  );

  // Durum şeridi içeriği: yanlış onay mesajı (kısa süreli) ya da siluet/sayim
  // N/4 ışığı; yoksa mod anlatımı.
  const showWrong = wrong || (mode !== "sira" && snapshot.wrongMatch !== null);
  const wrongText =
    mode !== "sira" && snapshot.wrongMatch !== null
      ? STR.wrongMatch(snapshot.wrongMatch)
      : STR.wrongConfirm;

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
          {/* Tahta + sayım chip'leri (K24/K24-rev): sayim'de satranç düzeni —
              sol chip sütunu (satır toplamları) + üst chip satırı (sütun
              toplamları) tahtayla TEK ızgada: (boardSize+1) sütun,
              (boardSize+1) satır; (1,1) köşe Σ, (1, r+2) satır toplamı,
              (c+2, 1) sütun toplamı, (2..n, 2..n) tahta. Tahta her modda
              KENDİ sabit kuralıyla çizilir (min(72vw, 340px) + aspect-ratio
              1/1 — K24 rev: sayım wrap'ı tahtayı esnetmesin, 21px stage
              taşması biter); track'lar `auto` → chip track'i chip içeriğine,
              tahta track'i tahtanın kendi track'ine göre oturur (merkezler
              ±0.8px — gap 3px tahtayla eşit). Siluet/sira'da chip yok →
              flex, tahta ortalanır. */}
          <div
            className="ts-board-wrap"
            data-ts-sums
            style={
              snapshot.mode === "sayim"
                ? {
                    gridTemplateColumns: `auto repeat(${snapshot.boardSize}, auto)`,
                    gridTemplateRows: `auto repeat(${snapshot.boardSize}, auto)`,
                  }
                : undefined
            }
          >
            {snapshot.mode === "sayim" && (
              <>
                <span
                  className="ts-sum ts-sum--corner"
                  aria-hidden="true"
                  style={{ gridColumn: 1, gridRow: 1 }}
                >
                  Σ
                </span>
                {snapshot.colSums.map((sum, c) => (
                  <span
                    key={`c${c}`}
                    className="ts-sum"
                    data-ts-col-sum={c}
                    style={{ gridColumn: c + 2, gridRow: 1 }}
                  >
                    {sum}
                  </span>
                ))}
                {snapshot.rowSums.map((sum, r) => (
                  <span
                    key={`r${r}`}
                    className="ts-sum"
                    data-ts-row-sum={r}
                    style={{ gridColumn: 1, gridRow: r + 2 }}
                  >
                    {sum}
                  </span>
                ))}
              </>
            )}
            <div
              className="ts-board"
              data-ts-board
              style={{
                // K24 rev: her mod KENDİ n×n şablonunu kurar (siluet/sira
                // K24'te inline şablonunu kaybetmişti → 326×10 çubuklar;
                // sayım subgrid yerine aynı şablon → eşit kareler).
                gridColumn: snapshot.mode === "sayim" ? "2 / -1" : undefined,
                gridRow: snapshot.mode === "sayim" ? "2 / -1" : undefined,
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
                  // K26: sayim'de önceden görünür reveal hücresi (boşken; zaferde parça kapanır).
                  const isReveal = !showSiluet && !filled && revealKeys.has(key);
                  // Doom (K20): kaplanmamış hedef hücreler pulse ile işaretli.
                  const doomEmpty = snapshot.doomed && isTarget && !filled;
                  // K24-rev: zafer stagger'ı tüm modlarda (siluet'te solo değildi);
                  // sira'da oyun sırasında değil yalnız zaferde yeniden oynar.
                  const winIn = Boolean(filled) && snapshot.phase === "victory";
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`ts-cell${isTarget ? " is-target" : ""}${filled ? ` is-filled ts-cell--${filled.piece}` : ""}${isHint ? " is-hint" : ""}${isReveal ? " is-reveal" : ""}${doomEmpty ? " is-doom-empty" : ""}${winIn ? " ts-cell--in" : ""}`}
                      style={
                        winIn
                          ? { animationDelay: `${filled!.index * 140}ms` }
                          : undefined
                      }
                      data-ts-cell={key}
                      data-ts-cell-target={isTarget ? "true" : "false"}
                      data-ts-reveal={isReveal ? "true" : "false"}
                      aria-label={`${r + 1}. satır ${c + 1}. sütun`}
                    />
                  );
                }),
              )}
            </div>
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
            {/* 5. slot — mod-özel (K19/K20/K24): siluet+sayim ONAYLA hep açık
                (aynı Onayla-düz dalı) · sira YERLEŞTİR. */}
            <button
              type="button"
              className={`ts-confirm${wrong ? " is-wrong" : ""}`}
              data-ts-latch
              data-ts-confirm
              aria-label={mode === "sira" ? STR.place : STR.confirm}
              disabled={!playing}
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

          {/* Kasa içi durum şeridi (DilliDüdük K17.7 portu): mod anlatımı
              varsayılan; yanlış onayda kırmızı mesaja döner. */}
          <div
            className={`ts-status${showWrong ? " is-wrong" : ""}`}
            data-ts-status
          >
            {showWrong ? (
              <span className="ts-wrong" data-ts-wrong role="status">
                {wrongText}
              </span>
            ) : (
              <span className="ts-guide">{modeHint(mode)}</span>
            )}
          </div>
        </div>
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