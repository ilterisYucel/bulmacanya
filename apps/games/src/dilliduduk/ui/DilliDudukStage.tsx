/**
 * DilliDudukStage — DilliDüdük oyun sahnesi (SPEC K3/K5/K6/K11 + K14/K17 UI).
 *
 * K17: ekran daima 3 slot (1/3 genişlik sütunlar); dil seçimi her slotun
 * üstündeki seçicilerle oyun içinde yapılır (boşaltılabilir); kaynak dil LCD
 * panelinden değiştirilir. Kasa Kilidi'nde kaynak slot kelimeyi tekrar
 * göstermez (placeholder), Düdük Dinle mevcut megafon overlay'ini korur.
 * Anlatım/meta mesajları kasa içi durum şeridinde (düz ekranda metin yok).
 *
 * Kasa çerçevesi + LCD ipucu paneli + mandal; dikey sürükle = döndür;
 * megafon (bundle MP3) + anlam butonu çark altı aksiyon satırında.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { levelCoinReward, LANGUAGES, type Language } from "@bulmacanya/shared";
import { GameScreen, type GameAction, type GameStat } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { TutorialModal } from "../../shared/TutorialModal";
import { useCoinBalance } from "../../shared/shopBridge";
import { GameIcon } from "../../shared/Icon";
import { SlotReel } from "../../shared/SlotReel";
import { useHintSpin } from "../../shared/useHintSpin";
import { HINT_COSTS } from "../model/hints";
import type { DilliApi, DilliSnapshot } from "../model/types";
import { playAudio } from "./audio";
import { playOpen, playTick, playWrong } from "./sfx";
import { LANG_LABEL, STR, TUTORIAL } from "./strings";
import "./dilliduduk.css";

const BG = "#0f172a";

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
  const prevPhaseRef = useRef(snapshot.phase);
  const prevWrongRef = useRef(snapshot.wrongConfirms);
  const [wrong, setWrong] = useState(false);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  const showEnd = useEndDelay(snapshot.phase);

  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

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

  // Yanlış mandal onayı: sarsıntı + hata sesi + kısa mesaj (K16, kasa içi şerit K17.7).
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

  const spin = (slot: number, delta: -1 | 1) => {
    setMeaningReel(null);
    playTick();
    api.rotate(slot, delta);
  };

  const dragSpin = (slot: number, steps: number) => {
    setMeaningReel(null);
    const dir: -1 | 1 = steps > 0 ? 1 : -1;
    for (let i = 0; i < Math.abs(steps); i++) {
      playTick();
      api.rotate(slot, dir);
    }
  };

  // Ortak ipucu mekanizması: işaretli slot hedef kelimeye döner, orada
  // kilitlenir (model rotate'da sabitler); çark yanar.
  const hintSlotIdx = snapshot.hintReel;
  const hintReelState =
    hintSlotIdx !== null ? (snapshot.slots[hintSlotIdx]?.reel ?? null) : null;
  useHintSpin({
    active:
      playing &&
      hintReelState !== null &&
      hintReelState.index !== hintReelState.targetIndex,
    index: hintReelState?.index ?? 0,
    target: hintReelState?.targetIndex ?? 0,
    count: hintReelState?.words.length ?? 1,
    dir: snapshot.hintDir,
    step: (dir) => {
      if (hintSlotIdx !== null) spin(hintSlotIdx, dir);
    },
  });

  // Slot dil seçicisi seçenekleri: Boş + bu slotun dili + diğer slotlarda
  // kullanılmayan diller (K17.2).
  const usedLangs = new Set(
    snapshot.slots.map((s) => s.lang).filter((l): l is Language => l !== null),
  );
  const activeCount = snapshot.slots.filter((s) => s.reel !== null).length;

  // Kaynak (oynanan) dil seçici — LCD panel içinde (K17.4).
  const sourceSelect = (
    <select
      className="dd-source"
      data-dd-source-lang
      aria-label={STR.sourceLangLabel}
      value={snapshot.playerLang}
      disabled={!playing}
      onChange={(e) => api.setPlayerLang(e.target.value as Language)}
    >
      {LANGUAGES.map((lang) => (
        <option key={lang} value={lang} lang={lang}>
          {LANG_LABEL[lang]}
        </option>
      ))}
    </select>
  );

  const clueData = snapshot.clue;
  let clue: ReactNode;
  if (clueData.kind === "word") {
    clue = (
      <div className="dd-clue dd-clue--word" data-dd-clue="word">
        {sourceSelect}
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
        {sourceSelect}
      </div>
    );
  } else {
    clue = (
      <div className="dd-clue dd-clue--gloss" data-dd-clue="gloss">
        {sourceSelect}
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

          {/* K17.1: daima 3 sütun — aktif sayısından bağımsız. */}
          <div className="dd-reels" data-dd-reels data-dd-count={activeCount}>
            {snapshot.slots.map((slot, s) => {
              const reel = slot.reel;
              const isSourceCard = reel !== null && reel.source && snapshot.mode === "kasa";
              const langLabel = reel ? LANG_LABEL[reel.lang] : "";
              return (
                <div className="dd-slot" data-dd-slot={s} key={s}>
                  <select
                    className="dd-slot__lang"
                    data-dd-slot-lang={s}
                    aria-label={STR.slotLang(s)}
                    value={slot.lang ?? ""}
                    disabled={!playing}
                    onChange={(e) =>
                      api.setSlotLang(
                        s,
                        e.target.value === "" ? null : (e.target.value as Language),
                      )
                    }
                  >
                    <option value="">{STR.empty}</option>
                    {LANGUAGES.filter(
                      (l) => slot.lang === l || !usedLangs.has(l),
                    ).map((l) => (
                      <option key={l} value={l} lang={l}>
                        {LANG_LABEL[l]}
                      </option>
                    ))}
                  </select>

                  {reel === null ? (
                    <div className="dd-slot__empty" data-dd-empty={s}>
                      <span>{STR.emptySlot}</span>
                    </div>
                  ) : isSourceCard ? (
                    /* K17.5 kasa: kaynak kelime LCD'de — yuvada tekrar etmez. */
                    <div
                      className="dd-reel dd-reel--source"
                      data-dd-reel={s}
                      data-dd-lang={reel.lang}
                      data-dd-source-slot="true"
                      aria-label={STR.sourceSlot(langLabel)}
                    >
                      <GameIcon name="lock" size={20} />
                      <span className="dd-reel__lang">{STR.source}</span>
                    </div>
                  ) : (
                    (() => {
                      const n = reel.words.length;
                      const current = reel.words[reel.index]!;
                      const hidden = snapshot.mode === "dinle" && reel.locked;
                      const showHit =
                        reel.matched && (snapshot.mode !== "anlam" || solvedNow);
                      const isHint = snapshot.hintReel === s;
                      const meaningOpen = meaningReel === s;
                      return (
                        <div
                          className={`dd-reel${reel.locked ? " is-locked" : ""}${showHit ? " is-matched" : ""}${isHint ? " is-hint" : ""}`}
                          data-dd-reel={s}
                          data-dd-lang={reel.lang}
                          data-dd-matched={reel.matched ? "true" : "false"}
                          data-dd-locked={reel.locked ? "true" : "false"}
                          data-dd-index={reel.index}
                          data-dd-target-index={reel.targetIndex}
                          aria-label={STR.reelLabel(langLabel)}
                        >
                          <SlotReel
                            count={n}
                            index={reel.index}
                            rowHeight="var(--dd-row)"
                            rowClassName="dd-row"
                            currentStyle={
                              { "--dd-scale": wordScale(current) } as CSSProperties
                            }
                            dataPrefix="dd"
                            reelIndex={s}
                            ariaUp={STR.spinUp(langLabel)}
                            ariaDown={STR.spinDown(langLabel)}
                            disabled={!playing || reel.locked}
                            onStep={(dir) => spin(s, dir)}
                            onDragSteps={(steps) => dragSpin(s, steps)}
                            overlay={
                              hidden ? (
                                <button
                                  type="button"
                                  className="dd-word dd-word--hidden"
                                  data-dd-clue-audio={s}
                                  aria-label={STR.listenWord}
                                  onClick={() => playAudio(reel.audioKeys[reel.index]!)}
                                >
                                  <GameIcon name="sound-on" size={22} />
                                </button>
                              ) : undefined
                            }
                            renderRow={(offset) => (
                              <span className="dd-word">
                                {reel.words[(((reel.index + offset) % n) + n) % n]}
                              </span>
                            )}
                          />
                          <div className="dd-reel__actions">
                            {!hidden && (
                              <button
                                type="button"
                                className="dd-act dd-act--mega"
                                data-dd-audio={s}
                                aria-label={STR.wordAudio(current, langLabel)}
                                onClick={() => playAudio(reel.audioKeys[reel.index]!)}
                              >
                                <GameIcon name="sound-on" size={18} />
                              </button>
                            )}
                            <button
                              type="button"
                              className={`dd-act dd-act--meaning${meaningOpen ? " is-open" : ""}`}
                              data-dd-meaning={s}
                              aria-label={STR.wordMeaning(current)}
                              aria-expanded={meaningOpen}
                              disabled={hidden}
                              onClick={() => setMeaningReel(meaningOpen ? null : s)}
                            >
                              ?
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              );
            })}
          </div>

          {meaningReel !== null &&
            (() => {
              const slot = snapshot.slots[meaningReel];
              const reel = slot?.reel;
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

          {/* K17.7: kasa içi durum şeridi — anlatım + yanlış onay mesajı. */}
          <div className={`dd-status${wrong ? " is-wrong" : ""}`} data-dd-status>
            {wrong ? (
              <span className="dd-wrong" data-dd-wrong role="status">
                {STR.wrongConfirm}
              </span>
            ) : (
              <span className="dd-guide">{modeHint(snapshot)}</span>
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