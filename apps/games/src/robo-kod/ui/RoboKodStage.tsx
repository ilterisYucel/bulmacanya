/**
 * RoboKodStage — RoboKod oyun sahnesi (SPEC K1–K14 UI).
 *
 * Üstte tahta (Pixi: bg-board + floor/wall + robot/chip/flag sprite'ları);
 * altta program ray'ı (karolar + pointer rozet + hint vurgusu) + palet
 * (İLERİ/GERİ/SOL/SAĞ + TEKRAR/KOŞUL blokları). DOM çizim (tahta sprite
 * URL'leri CSS background) — Pixi yalnız tahta arka planı + tween (250ms).
 * GameScreen + HintSheet + LevelEndModal + moda özel TutorialModal.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { levelCoinReward } from "@bulmacanya/shared";
import { GameScreen, type GameAction, type GameStat } from "../../shared/GameScreen";
import { LevelEndModal, useEndDelay } from "../../shared/LevelEndModal";
import { HintSheet, HintSheetButton } from "../../shared/HintSheet";
import { TutorialModal } from "../../shared/TutorialModal";
import { useCoinBalance } from "../../shared/shopBridge";
import { GameIcon } from "../../shared/Icon";
import { assetUrl, type RoboAtlas } from "./atlas";
import { HINT_COSTS } from "../model/hints";
import { levelScore, starsForTiles } from "../model/scoring";
import type { RoboApi, RoboSnapshot, Tile } from "../model/types";
import { playOpen, playStep, playTick } from "./sfx";
import { STR, TUTORIAL } from "./strings";
import "./robo-kod.css";

const BG = "#0f172a";

/** Karo palet tanımı (UI-sabiti; model Tile üretir). */
type PalItem =
  | { id: string; tile: Tile; label: string; img: "repeat" | "when" | null }
  | { id: string; tile: Tile; label: string; img: null };

function palette(): PalItem[] {
  const items: PalItem[] = [
    { id: "fwd", tile: { kind: "move", dir: "fwd" }, label: STR.move, img: null },
    { id: "back", tile: { kind: "move", dir: "back" }, label: STR.back, img: null },
    { id: "turnL", tile: { kind: "turn", dir: "left" }, label: STR.turnL, img: null },
    { id: "turnR", tile: { kind: "turn", dir: "right" }, label: STR.turnR, img: null },
    {
      id: "repeat",
      tile: { kind: "repeat", count: 3, body: [{ kind: "move", dir: "fwd" }] },
      label: STR.repeat,
      img: "repeat",
    },
    {
      id: "when",
      tile: { kind: "when", sensor: "path", body: [{ kind: "move", dir: "fwd" }] },
      label: STR.when,
      img: "when",
    },
  ];
  return items;
}

const PAL = palette();

/** Karo etiketi (ray'da). */
function tileLabel(tile: Tile): string {
  if (tile.kind === "move") return tile.dir === "fwd" ? STR.move : STR.back;
  if (tile.kind === "turn") return tile.dir === "left" ? STR.turnL : STR.turnR;
  if (tile.kind === "repeat") return `${STR.repeat} ${tile.count}×`;
  return `${STR.when} ${STR.sensor[tile.sensor]}`;
}

export function RoboKodStage({ api, atlas }: { api: RoboApi; atlas: RoboAtlas }) {
  const [snapshot, setSnapshot] = useState<RoboSnapshot>(() => api.getSnapshot());
  const [hintOpen, setHintOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const prevPhaseRef = useRef(snapshot.phase);
  const coinBalance = useCoinBalance();

  useEffect(() => api.subscribe(() => setSnapshot(api.getSnapshot())), [api]);
  const showEnd = useEndDelay(snapshot.phase, 1300);

  useEffect(() => {
    if (!snapshot.showTutorial) setTutorialStep(0);
  }, [snapshot.showTutorial]);

  // Zafer açılış akoru (bir kez).
  useEffect(() => {
    if (snapshot.phase === "victory" && prevPhaseRef.current !== "victory") playOpen();
    prevPhaseRef.current = snapshot.phase;
  }, [snapshot.phase]);

  // Yürütme sesi: robot her hücrede/dönüşte yumuşak tıklama.
  const robotKey = `${snapshot.robot.row},${snapshot.robot.col},${snapshot.robot.facing}`;
  const prevRobotRef = useRef(robotKey);
  useEffect(() => {
    if (prevRobotRef.current !== robotKey) playStep();
    prevRobotRef.current = robotKey;
  }, [robotKey]);

  const editing = snapshot.phase === "editing" && !snapshot.showTutorial;

  const addTile = useCallback(
    (item: PalItem) => {
      playTick();
      api.appendTile(item.tile);
    },
    [api],
  );

  const stars = starsForTiles(snapshot.tilesUsed, snapshot.par);
  const coinReward = levelCoinReward(snapshot.tier, snapshot.levelNo + 1);

  const stats: GameStat[] = [
    { label: STR.level, value: String(snapshot.levelNo + 1), icon: "flag" },
    { label: STR.par, value: String(snapshot.par), icon: "brain" },
    { label: STR.collected, value: String(snapshot.collectedCount), icon: "star" },
  ];

  const actions: GameAction[] = [
    {
      id: "hint",
      icon: "hint",
      label: STR.hint,
      disabled: !editing,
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

  const endLines = [
    `${STR.par}: ${snapshot.par} (${STR.budget}: ${snapshot.budget})`,
    `${STR.stars}: ${stars}/3`,
    `${STR.collected}: ${snapshot.collectedCount}`,
  ];

  const n = snapshot.gridN;
  const cells = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => ({ r, c })),
  ).flat();

  const tutorial = TUTORIAL[snapshot.mode];
  const parOver = snapshot.tilesUsed > snapshot.budget;

  return (
    <GameScreen
      icon="brain"
      title={STR.title}
      stats={stats}
      actions={actions}
      background={BG}
    >
      <div className="rk-stage" data-rk-stage data-rk-mode={snapshot.mode}>
        <div className="rk-case" data-rk-case>
          {/* Tahta (Pixi bg-board + CSS sprite hücreler) */}
          <div className="rk-board-wrap" data-rk-board-wrap>
            <div
              className="rk-board"
              data-rk-board
              style={
                {
                  "--rk-n": n,
                  "--rk-floor": `url(${assetUrl("floor")})`,
                  "--rk-wall": `url(${assetUrl("wall")})`,
                } as React.CSSProperties
              }
            >
              <img
                className="rk-board__bg"
                src={assetUrl("bgBoard")}
                alt=""
                aria-hidden="true"
              />
              <div className="rk-grid">
                {cells.map(({ r, c }) => {
                  const wall = snapshot.walls[r]![c] === 1;
                  const chip = snapshot.chips.some(([cr, cc]) => cr === r && cc === c);
                  const flag = snapshot.flag !== null && snapshot.flag[0] === r && snapshot.flag[1] === c;
                  return (
                    <div
                      key={`${r},${c}`}
                      className={`rk-cell ${wall ? "rk-cell--wall" : "rk-cell--floor"}`}
                      data-rk-cell={`${r},${c}`}
                      data-rk-wall={wall ? "true" : "false"}
                    >
                      {chip ? (
                        <img
                          className="rk-chip"
                          src={assetUrl("chip")}
                          alt=""
                          aria-hidden="true"
                          data-rk-chip={`${r},${c}`}
                        />
                      ) : null}
                      {flag ? (
                        <img
                          className="rk-flag"
                          src={assetUrl("flag")}
                          alt=""
                          aria-hidden="true"
                          data-rk-flag="true"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {/* Robot: grid üstünde absolute — hücreden hücreye kayar (transition). */}
              <img
                className="rk-robot"
                src={assetUrl("robot")}
                alt=""
                aria-hidden="true"
                data-rk-robot="true"
                style={{
                  left: `calc(${snapshot.robot.col} * 100% / ${n})`,
                  top: `calc(${snapshot.robot.row} * 100% / ${n})`,
                  width: `calc(100% / ${n})`,
                  height: `calc(100% / ${n})`,
                  transform: `rotate(${snapshot.robot.facing * 90}deg) scale(0.86)`,
                }}
              />
            </div>
          </div>

          {/* Program ray'ı */}
          <div className="rk-rail" data-rk-rail>
            {snapshot.program.length === 0 ? (
              <span className="rk-rail__empty">{STR.emptyProgram}</span>
            ) : (
              snapshot.program.map((tile, i) => {
                const pointer = snapshot.run !== null && snapshot.pointer === i;
                const hint = snapshot.hintTile !== null && tile === snapshot.hintTile;
                const badge = snapshot.badges.find((b) => b.index === i);
                return (
                  <button
                    key={i}
                    type="button"
                    className={`rk-tile${pointer ? " is-pointer" : ""}${hint ? " is-hint" : ""}`}
                    data-rk-tile={i}
                    aria-label={`${tileLabel(tile)} — sil`}
                    onClick={() => {
                      playTick();
                      api.removeTile(i);
                    }}
                  >
                    {tile.kind === "repeat" ? (
                      <img className="rk-tile__img" src={assetUrl("tileRepeat")} alt="" aria-hidden="true" />
                    ) : tile.kind === "when" ? (
                      <img className="rk-tile__img" src={assetUrl("tileWhen")} alt="" aria-hidden="true" />
                    ) : null}
                    <span className="rk-tile__label">{tileLabel(tile)}</span>
                    {tile.kind === "repeat" && badge !== undefined ? (
                      <span className="rk-tile__badge" data-rk-badge={i}>
                        {STR.repeatCount(badge.current)}
                      </span>
                    ) : null}
                    {editing ? (
                      <span className="rk-tile__del" aria-hidden="true">
                        ×
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {/* Palet */}
          <div className="rk-palette" data-rk-palette>
            {PAL.map((item) => (
              <button
                key={item.id}
                type="button"
                className="rk-pal-btn"
                data-rk-pal={item.id}
                disabled={!editing}
                aria-label={item.label}
                onClick={() => addTile(item)}
              >
                {item.img === "repeat" ? (
                  <img className="rk-pal-btn__img" src={assetUrl("tileRepeat")} alt="" aria-hidden="true" />
                ) : item.img === "when" ? (
                  <img className="rk-pal-btn__img" src={assetUrl("tileWhen")} alt="" aria-hidden="true" />
                ) : (
                  <GameIcon name={item.id === "fwd" ? "person" : item.id === "back" ? "back" : item.id === "turnL" ? "undo" : "refresh"} size={20} />
                )}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Çalıştır — program ray'ı/palet altı, sahne içi birincil aksiyon */}
          <button
            type="button"
            className="game-btn rk-run"
            data-rk-run
            disabled={!editing || snapshot.program.length === 0}
            onClick={() => api.play()}
          >
            <GameIcon name="play" size={18} />
            <span>{STR.run}</span>
          </button>

          {/* Durum şeridi */}
          <div className={`rk-status${parOver ? " is-parover" : ""}`} data-rk-status>
            {parOver ? STR.parOver : STR.modeHint}
          </div>
        </div>
      </div>

      {snapshot.showTutorial && snapshot.phase === "editing" && (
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

      <HintSheet
        open={hintOpen && editing}
        onClose={() => setHintOpen(false)}
      >
        <HintSheetButton
          label={STR.hintName}
          cost={HINT_COSTS["adim"]}
          disabled={!snapshot.hintAvailable || coinBalance < HINT_COSTS["adim"]}
          onClick={() => {
            setHintOpen(false);
            void api.requestHint("adim");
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
          <button type="button" className="game-btn" data-rk-next onClick={() => api.nextLevel()}>
            {STR.next}
          </button>
          <button type="button" className="game-btn game-btn--ghost" onClick={() => api.exit()}>
            {STR.exit}
          </button>
        </LevelEndModal>
      )}
    </GameScreen>
  );
}