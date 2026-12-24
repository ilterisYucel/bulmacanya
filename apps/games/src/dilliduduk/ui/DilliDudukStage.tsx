/**
 * DilliDudukStage — DilliDüdük oyun sahnesi (SPEC K3/K5/K6/K11 + K14 UI).
 *
 * Kasa çerçevesi + LCD ipucu paneli + mandal; dil çarkları (dikey sürükle =
 * döndür, yaylanarak oturur; görünmez ▲▼ dokunma bölgeleri erişilebilirlik
 * için), megafon (bundle MP3) ve anlam butonu çark altı aksiyon satırında;
 * WebAudio tik/açılış akoru. GameScreen + HintSheet + LevelEndModal +
 * moda özel TutorialModal.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { levelCoinReward } from "@bulmacanya/shared";
import { GameScreen, type GameAction, type GameStat } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { TutorialModal } from "../../shared/TutorialModal";
import { useCoinBalance } from "../../shared/shopBridge";
import { GameIcon } from "../../shared/Icon";
import { HINT_COSTS } from "../model/hints";
import type { DilliApi, DilliSnapshot } from "../model/types";
import { playAudio } from "./audio";
import { playOpen, playTick, playWrong } from "./sfx";
import { LANG_LABEL, STR, TUTORIAL } from "./strings";
import "./dilliduduk.css";

const BG = "#0f172a";
const DRAG_ROWS = [-2, -1, 0, 1, 2] as const;

function modeHint(snapshot: DilliSnapshot): string {
  if (snapshot.mode === "dinle") return STR.dinleHint;
  if (snapshot.mode === "anlam") return STR.anlamHint;
  return STR.kasaHint;
}

function wordScale(word: string): number {
  if (word.length >= 10) return 0.66;
  if (word.length >= 8) return 0.78;
  if (word.length >= 6) return 0.9;
  return 1;
}

export function DilliDudukStage({ api }: { api: DilliApi }) {
  const [snapshot, setSnapshot] = useState<DilliSnapshot>(() => api.getSnapshot());
  const [hintOpen, setHintOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [meaningReel, setMeaningReel] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ reel: number; dy: number } | null>(null);
  const dragRef = useRef<{
    reel: number;
    startY: number;
    pointerId: number;
    moved: boolean;
    zoneDir: -1 | 1 | null;
  } | null>(null);
  const prevPhaseRef = useRef(snapshot.phase);
  const prevWrongRef = useRef(snapshot.wrongConfirms);
  const [wrong, setWrong] = useState(false);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  const showEnd = useEndDelay(snapshot.phase);

  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

  // İpucu ~2 sn görünür kalır.
  useEffect(() => {
    if (snapshot.hintReel === null) return;
    const id = setTimeout(() => api.clearHint(), 2000);
    return () => clearTimeout(id);
  }, [api, snapshot.hintReel, snapshot.hintDir]);

  // Dinle modu: yeni kilit açılışında hedef kelimeyi otomatik oynat.
  const clueAudioKey = snapshot.clue.kind === "audio" ? snapshot.clue.audioKey : null;
  useEffect(() => {
    if (snapshot.mode !== "dinle" || !clueAudioKey) return;
    if (snapshot.showTutorial || snapshot.phase !== "playing" || snapshot.moves > 0) return;
    playAudio(clueAudioKey);
  }, [
    snapshot.mode,
    clueAudioKey,
    snapshot.showTutorial,
    snapshot.phase,
    snapshot.moves,
    snapshot.levelNo,
    snapshot.par,
  ]);

  // Yanlış mandal onayı: sarsıntı + hata sesi + kısa mesaj (K16).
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

  // Yeni konumda anlam balonunu kapat.
  useEffect(() => {
    setMeaningReel(null);
  }, [snapshot.moves, snapshot.levelNo, snapshot.score]);

  const playing = snapshot.phase === "playing" && !snapshot.showTutorial;

  const stats: GameStat[] = [
    { label: STR.score, value: String(snapshot.score), icon: "star" },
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
    `${STR.score}: ${snapshot.score}`,
    `${STR.moves}: ${snapshot.moves} (${snapshot.par})`,
    `${STR.stars}: ${snapshot.stars}/3`,
  ];

  const spin = (reel: number, delta: -1 | 1) => {
    setMeaningReel(null);
    playTick();
    api.rotate(reel, delta);
  };

  const onDrumDown = (reel: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = snapshot.reels[reel]!;
    if (!playing || state.locked) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Dokunma bölgesi (üst/alt üçte bir) hedefteyse: kısa dokunuş = ±1 adım.
    const zone = (e.target as HTMLElement).closest(".dd-zone");
    const zoneDir: -1 | 1 | null = zone
      ? zone.classList.contains("dd-zone--up")
        ? -1
        : 1
      : null;
    dragRef.current = { reel, startY: e.clientY, pointerId: e.pointerId, moved: false, zoneDir };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // sentetik olaylarda capture başarısız olabilir
    }
    setDrag({ reel, dy: 0 });
  };

  const onDrumMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (Math.abs(dy) > 6) d.moved = true;
    setDrag({ reel: d.reel, dy });
  };

  const onDrumUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const dy = e.clientY - d.startY;
    setDrag(null);
    if (!d.moved) {
      // Sürüklemeden kalkan dokunuş: bölge yönünde 1 adım.
      if (d.zoneDir !== null) spin(d.reel, d.zoneDir);
      return;
    }
    const rowH = Math.max(24, e.currentTarget.clientHeight / 3);
    const steps = Math.round(-dy / rowH);
    if (steps === 0) return;
    const dir: -1 | 1 = steps > 0 ? 1 : -1;
    setMeaningReel(null);
    for (let i = 0; i < Math.abs(steps); i++) {
      playTick();
      api.rotate(d.reel, dir);
    }
  };

  const onDrumCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDrag(null);
  };

  const clueData = snapshot.clue;
  let clue: ReactNode;
  if (clueData.kind === "word") {
    clue = (
      <div className="dd-clue dd-clue--word" data-dd-clue="word">
        <span className="dd-clue__label">{STR.clueWordLabel}</span>
        <span className="dd-clue__word" data-dd-clue-word>
          {clueData.text}
        </span>
        <button
          type="button"
          className="dd-mega dd-mega--clue"
          data-dd-clue-audio
          aria-label={STR.wordAudio(clueData.text, LANG_LABEL[snapshot.playerLang])}
          onClick={() => playAudio(clueData.audioKey)}
        >
          <GameIcon name="sound-on" size={20} />
        </button>
      </div>
    );
  } else if (clueData.kind === "audio") {
    clue = (
      <div className="dd-clue dd-clue--audio" data-dd-clue="audio">
        <button
          type="button"
          className="dd-mega dd-mega--big"
          data-dd-clue-audio
          aria-label={STR.replay}
          onClick={() => playAudio(clueData.audioKey)}
        >
          <GameIcon name="sound-on" size={26} />
        </button>
        <span className="dd-clue__label">{STR.clueAudioLabel}</span>
      </div>
    );
  } else {
    clue = (
      <div className="dd-clue dd-clue--gloss" data-dd-clue="gloss">
        <span className="dd-clue__label">{STR.clueGlossLabel}</span>
        <span className="dd-clue__gloss" data-dd-clue-gloss>
          {clueData.text}
        </span>
      </div>
    );
  }

  const tutorial = TUTORIAL[snapshot.mode];
  const solvedNow = snapshot.phase === "victory";

  return (
    <GameScreen
      icon="whistle"
      title={STR.title}
      stats={stats}
      actions={actions}
      background={BG}
    >
      <div className="dd-stage" data-dd-stage data-dd-mode={snapshot.mode}>
        <div className="dd-case" data-dd-case>
          <div className="dd-case__top">
            {clue}
            <button
              type="button"
              className={`dd-latch${solvedNow ? " is-open" : ""}${wrong ? " is-wrong" : ""}`}
              data-dd-latch
              data-dd-confirm
              aria-label={STR.confirm}
              title={STR.confirm}
              disabled={!playing}
              onClick={() => {
                if (playing) api.confirm();
              }}
            >
              <span className="dd-latch__shackle" />
              <span className="dd-latch__body">
                <span className="dd-latch__keyhole" />
              </span>
            </button>
          </div>

          <div className="dd-reels" data-dd-reels data-dd-count={snapshot.reels.length}>
            {snapshot.reels.map((reel, r) => {
              const n = reel.words.length;
              const current = reel.words[reel.index]!;
              const hidden = snapshot.mode === "dinle" && reel.locked;
              const showHit = reel.matched && (snapshot.mode !== "anlam" || solvedNow);
              const isHint = snapshot.hintReel === r;
              const meaningOpen = meaningReel === r;
              const langLabel = LANG_LABEL[reel.lang];
              const dragging = drag !== null && drag.reel === r;
              const shift = dragging ? drag.dy : 0;
              const rows = DRAG_ROWS.map((k) => ({
                k,
                word: reel.words[(((reel.index + k) % n) + n) % n]!,
              }));
              return (
                <div
                  key={reel.lang}
                  className={`dd-reel${reel.locked ? " is-locked" : ""}${showHit ? " is-matched" : ""}${isHint ? " is-hint" : ""}`}
                  data-dd-reel={r}
                  data-dd-lang={reel.lang}
                  data-dd-matched={reel.matched ? "true" : "false"}
                  data-dd-locked={reel.locked ? "true" : "false"}
                  data-dd-index={reel.index}
                  data-dd-target-index={reel.targetIndex}
                  aria-label={STR.reelLabel(langLabel)}
                >
                  <span className="dd-reel__lang" lang={reel.lang}>
                    {langLabel}
                  </span>
                  <div
                    className={`dd-drum${dragging ? " is-dragging" : ""}${reel.locked ? " is-locked" : ""}`}
                    data-dd-drum={r}
                    onPointerDown={onDrumDown(r)}
                    onPointerMove={onDrumMove}
                    onPointerUp={onDrumUp}
                    onPointerCancel={onDrumCancel}
                  >
                    {hidden ? (
                      <button
                        type="button"
                        className="dd-word dd-word--hidden"
                        data-dd-clue-audio={r}
                        aria-label={STR.listenWord}
                        onClick={() => playAudio(reel.audioKeys[reel.index]!)}
                      >
                        <GameIcon name="sound-on" size={22} />
                      </button>
                    ) : (
                      <>
                        <div
                          className="dd-drum__stack"
                          style={{ "--dd-shift": `${shift}px` } as CSSProperties}
                        >
                          {rows.map(({ k, word }) => (
                            <span
                              key={k}
                              className={`dd-drum__row${k === 0 ? " is-current" : ""}`}
                              data-dd-word={k === 0 ? r : undefined}
                              style={
                                k === 0
                                  ? ({ "--dd-scale": wordScale(word) } as CSSProperties)
                                  : undefined
                              }
                            >
                              {word}
                            </span>
                          ))}
                        </div>
                        <div className="dd-drum__mask dd-drum__mask--top" />
                        <div className="dd-drum__mask dd-drum__mask--bottom" />
                        <div className="dd-drum__center" />
                      </>
                    )}
                    <button
                      type="button"
                      className="dd-zone dd-zone--up"
                      data-dd-spin-up={r}
                      aria-label={STR.spinUp(langLabel)}
                      disabled={!playing || reel.locked}
                      onClick={(e) => {
                        // Klavye aktivasyonu (Enter/Space) — pointer dokunuşu pointerup'ta işlenir.
                        if (e.detail === 0) spin(r, -1);
                      }}
                    />
                    <button
                      type="button"
                      className="dd-zone dd-zone--down"
                      data-dd-spin-down={r}
                      aria-label={STR.spinDown(langLabel)}
                      disabled={!playing || reel.locked}
                      onClick={(e) => {
                        if (e.detail === 0) spin(r, 1);
                      }}
                    />
                  </div>
                  <div className="dd-reel__actions">
                    {!hidden && (
                      <button
                        type="button"
                        className="dd-act dd-act--mega"
                        data-dd-audio={r}
                        aria-label={STR.wordAudio(current, langLabel)}
                        onClick={() => playAudio(reel.audioKeys[reel.index]!)}
                      >
                        <GameIcon name="sound-on" size={18} />
                      </button>
                    )}
                    <button
                      type="button"
                      className={`dd-act dd-act--meaning${meaningOpen ? " is-open" : ""}`}
                      data-dd-meaning={r}
                      aria-label={STR.wordMeaning(current)}
                      aria-expanded={meaningOpen}
                      disabled={hidden}
                      onClick={() => setMeaningReel(meaningOpen ? null : r)}
                    >
                      ?
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {meaningReel !== null &&
            (() => {
              const reel = snapshot.reels[meaningReel];
              if (!reel) return null;
              if (snapshot.mode === "dinle" && reel.locked) return null;
              const word = reel.words[reel.index]!;
              return (
                <div
                  className="dd-meaning"
                  data-dd-meaning-panel={meaningReel}
                  data-dd-meaning-text={meaningReel}
                >
                  <span className="dd-meaning__lang" data-dd-meaning-lang lang={reel.lang}>
                    {LANG_LABEL[reel.lang]}
                  </span>
                  <span className="dd-meaning__word">{word}</span>
                  <span className="dd-meaning__gloss">{reel.glosses[reel.index]}</span>
                  <button
                    type="button"
                    className="dd-meaning__close"
                    data-dd-meaning-close
                    aria-label={STR.close}
                    onClick={() => setMeaningReel(null)}
                  >
                    ×
                  </button>
                </div>
              );
            })()}
        </div>

        {wrong && (
          <div className="dd-wrong" data-dd-wrong role="status">
            {STR.wrongConfirm}
          </div>
        )}

        {snapshot.hintReel !== null && snapshot.hintDir !== null && (
          <div
            className="dd-hintline"
            data-dd-hint={snapshot.hintReel}
            data-dd-hint-dir={snapshot.hintDir}
          >
            {STR.hintLine(snapshot.hintDir)}
          </div>
        )}

        <span className="dd-guide">{modeHint(snapshot)}</span>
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
          title={STR.victory}
          lines={endLines}
          coinReward={coinReward}
        >
          <button
            type="button"
            className="game-btn"
            data-dd-next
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
