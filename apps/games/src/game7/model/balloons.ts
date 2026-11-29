/**
 * balloons — balon alanı: durum makinesi + spawn/respawn + kapasite (UC-2, K20/K21/K25/K26). SAF.
 *
 * Sözleşme:
 * - Ekranda SABİT 14 balon (K20); aynı harften 2+ balon eşzamanlı olabilir (havuz multiset).
 * - FREE balon düz dikey yukarı süzülür (K26); tepeden çıkınca havuz dağılımından
 *   yeniden doğar (harfi DEĞİŞEBİLİR — FR-1.3).
 * - TEK aktif sürükleme: bir balon DRAG'dayken diğerlerinin drag'ı reddedilir (K25).
 * - SET balon yuvadan çıkınca FREE döner; HARFİ KORUNUR (K21 — yalnız tepeden çıkış yeniler).
 * - Hız parametresi oyun tarafından geçilir (K18 — Klasik'te tier çarpanı, diğer modlarda sabit).
 * - Çakışma önleme (2026-11-29): `spacing > 0` ise spawn/respawn en fazla 12 rastgele
 *   aday dener; hiçbiri boş değilse en az çakışan adayı kullanır (ucuz red-detme).
 */
import { pickLetter } from "./letter-pool";
import type { LetterPool } from "./letter-pool";

export type BalloonStateName = "FREE" | "DRAG" | "SET";

export interface Balloon {
  readonly id: number;
  letter: string;
  state: BalloonStateName;
  x: number;
  y: number;
  slotIndex: number | null;
}

export interface BalloonBounds {
  width: number;
  height: number;
}

/** Ekran kapasitesi — başlangıç değeri (K20, tune edilir). */
export const BALLOON_CAPACITY = 14;

export class BalloonField {
  private nextId = 1;
  private readonly balloons: Balloon[] = [];
  private draggingId: number | null = null;

  constructor(
    private readonly pool: LetterPool,
    private readonly rng: () => number,
    private bounds: BalloonBounds,
    /** Balon merkezleri arası minimum mesafe (px); 0 = çakışma kontrolü kapalı. */
    private spacing = 0,
  ) {
    for (let i = 0; i < BALLOON_CAPACITY; i++) {
      this.balloons.push(this.spawn());
    }
  }

  /** Konteyner yeniden ölçüldüğünde saha sınırlarını (ve istenirse aralığı) günceller. */
  setBounds(bounds: BalloonBounds, spacing?: number): void {
    this.bounds = bounds;
    if (spacing !== undefined) this.spacing = spacing;
    const margin = this.edgeMargin();
    for (const b of this.balloons) {
      b.x = Math.min(Math.max(b.x, margin), Math.max(margin, bounds.width - margin));
    }
  }

  all(): readonly Balloon[] {
    return this.balloons;
  }

  find(id: number): Balloon | undefined {
    return this.balloons.find((b) => b.id === id);
  }

  get dragging(): Balloon | null {
    return this.draggingId === null ? null : this.find(this.draggingId) ?? null;
  }

  /** Tek aktif sürükleme (K25): biri DRAG'dayken false döner. */
  beginDrag(id: number): boolean {
    if (this.draggingId !== null) return false;
    const b = this.find(id);
    if (b === undefined || b.state !== "FREE") return false;
    b.state = "DRAG";
    this.draggingId = id;
    return true;
  }

  moveDrag(id: number, x: number, y: number): void {
    if (this.draggingId !== id) return;
    const b = this.find(id);
    if (b !== undefined) {
      b.x = x;
      b.y = y;
    }
  }

  endDrag(): void {
    if (this.draggingId === null) return;
    const b = this.find(this.draggingId);
    if (b !== undefined && b.state === "DRAG") b.state = "FREE";
    this.draggingId = null;
  }

  setToSlot(id: number, slotIndex: number): void {
    const b = this.find(id);
    if (b === undefined) return;
    b.state = "SET";
    b.slotIndex = slotIndex;
    if (this.draggingId === id) this.draggingId = null;
  }

  /** Yuvadan çıkarma: FREE döner, harf KORUNUR (K21). */
  freeFromSlot(id: number): void {
    const b = this.find(id);
    if (b === undefined) return;
    b.state = "FREE";
    b.slotIndex = null;
  }

  /** FREE balonlar yukarı süzülür; tepeyi geçen havuzdan yeniden doğar (FR-2.3). */
  tick(dtMs: number, speedPxPerS: number, topMargin: number): void {
    if (dtMs <= 0) return;
    const dy = (speedPxPerS * dtMs) / 1000;
    for (const b of this.balloons) {
      if (b.state !== "FREE") continue;
      b.y -= dy;
      if (b.y < -topMargin) this.respawn(b, topMargin);
    }
  }

  private edgeMargin(): number {
    return this.spacing > 0 ? this.spacing * 0.7 : 0;
  }

  /**
   * Çakışmasız nokta: ≤12 rastgele aday; ilk boş olan kazanır, yoksa en az
   * çakışan aday (maks. min-uzaklık) döner — asla sonsuz döngü/takılma yok.
   */
  private place(
    xMin: number,
    xMax: number,
    yMin: number,
    yMax: number,
    exclude?: Balloon,
  ): { x: number; y: number } {
    const randomPoint = () => ({
      x: xMin + this.rng() * Math.max(0, xMax - xMin),
      y: yMin + this.rng() * Math.max(0, yMax - yMin),
    });
    if (this.spacing <= 0) return randomPoint();

    let best = randomPoint();
    let bestDist = -1;
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidate = attempt === 0 ? best : randomPoint();
      let minDist = Infinity;
      for (const other of this.balloons) {
        if (other === exclude || other.state === "DRAG") continue;
        const d = Math.hypot(candidate.x - other.x, candidate.y - other.y);
        if (d < minDist) minDist = d;
      }
      if (minDist >= this.spacing) return candidate;
      if (minDist > bestDist) {
        bestDist = minDist;
        best = candidate;
      }
    }
    return best;
  }

  private spawn(): Balloon {
    // RNG tüketim sırası korunur: önce harf, sonra konum (eski davranış).
    const letter = pickLetter(this.pool, this.rng);
    const margin = this.edgeMargin();
    const p = this.place(
      margin,
      this.bounds.width - margin,
      margin,
      this.bounds.height - margin,
    );
    return {
      id: this.nextId++,
      letter,
      state: "FREE",
      x: p.x,
      y: p.y,
      slotIndex: null,
    };
  }

  private respawn(b: Balloon, topMargin: number): void {
    const letter = pickLetter(this.pool, this.rng);
    const margin = this.edgeMargin();
    const yMin = this.bounds.height + topMargin;
    const p = this.place(
      margin,
      this.bounds.width - margin,
      yMin,
      yMin + this.bounds.height * 0.3,
      b,
    );
    b.letter = letter;
    b.x = p.x;
    b.y = p.y;
    b.slotIndex = null;
  }
}
