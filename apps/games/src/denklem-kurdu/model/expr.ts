/**
 * expr — DenklemKurdu ifade değerlendirme (SPEC K14, SAF).
 *
 * Matematik önceliği: `× ÷` önce, `+ −` sonra; aynı öncelikte soldan sağa.
 * Bölme yalnız tam bölünürse geçerlidir (aksi hâlde ifade geçersiz: null).
 * `OP_CYCLE` işaret çevrim sırasıdır (dokunma = bir sonraki işaret).
 */
import type { KurduOp } from "./types";

/** İşaret çevrimi: dokunma sırası (K14). */
export const OP_CYCLE: readonly KurduOp[] = ["+", "-", "*", "/"];

/** Tek işlem: bölmede yalnız tam bölme geçerli (null = geçersiz). */
export function applyOp(a: number, b: number, op: KurduOp): number | null {
  if (op === "+") return a + b;
  if (op === "-") return a - b;
  if (op === "*") return a * b;
  if (b === 0 || a % b !== 0) return null;
  return a / b;
}

/** Öncelikli değerlendirme: × ÷ önce, + − sonra; geçersiz bölmede null. */
export function evalExpr(
  terms: readonly number[],
  ops: readonly KurduOp[],
): number | null {
  if (terms.length !== ops.length + 1) return null;
  const vals = [...terms];
  const syms = [...ops];
  let i = 0;
  while (i < syms.length) {
    const op = syms[i]!;
    if (op === "*" || op === "/") {
      const value = applyOp(vals[i]!, vals[i + 1]!, op);
      if (value === null) return null;
      vals.splice(i, 2, value);
      syms.splice(i, 1);
    } else {
      i += 1;
    }
  }
  let acc = vals[0]!;
  for (let j = 0; j < syms.length; j++) {
    acc = syms[j] === "+" ? acc + vals[j + 1]! : acc - vals[j + 1]!;
  }
  return acc;
}

/** Sabit parantez (Günlük Zor): ilk iki terim tek parça. */
export function evalParen(
  terms: readonly number[],
  ops: readonly KurduOp[],
  paren: boolean,
): number | null {
  if (!paren) return evalExpr(terms, ops);
  const first = applyOp(terms[0]!, terms[1]!, ops[0]!);
  if (first === null) return null;
  return evalExpr([first, ...terms.slice(2)], ops.slice(1));
}

/** İşaretin ekranda gösterilen karakteri. */
export function opSymbol(op: KurduOp): string {
  if (op === "*") return "×";
  if (op === "/") return "÷";
  if (op === "-") return "−";
  return "+";
}

/** Yüksek öncelikli (× ÷) mi? */
export function isMulDiv(op: KurduOp): boolean {
  return op === "*" || op === "/";
}
