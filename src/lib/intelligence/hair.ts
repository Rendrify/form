import type { HairLog, HairMetric } from "../types";
import { MIN_GROUP, NOT_CAUSE, compare, fix, mean, plural, productName, type Dataset, type Finding } from "./core";

export const setKey = (log: Pick<HairLog, "products">) => [...new Set(log.products.map((p) => p.productId))].sort().join("+");

/** Trials that reflect a saved routine as designed (experiment variants are left out). */
const baseTrials = (logs: HairLog[], routineId: string) => logs.filter((l) => l.routineId === routineId && l.arm !== "B");

/** The latest checkpoint with the most data: 8 h if usable, otherwise 4 h. */
export function lateCheckpoint(logs: HairLog[]): "h8" | "h4" {
  const n8 = logs.filter((l) => l.checkpoints.h8).length;
  const n4 = logs.filter((l) => l.checkpoints.h4).length;
  return n8 >= MIN_GROUP * 2 || n8 >= n4 ? "h8" : "h4";
}

function longevity(data: Dataset, metric: "volume" | "hold"): Finding {
  const question = metric === "volume" ? "Vilken hårrutin behåller volymen längst?" : "Vilken hårrutin behåller stadgan längst?";
  const base = { id: `hair-${metric}`, area: "hair" as const, question };

  const groups = data.hairRoutines.map((r) => {
    const trials = baseTrials(data.hairLogs, r.id).filter((l) => l.checkpoints.h8);
    const end = trials.map((l) => l.checkpoints.h8![metric]);
    const drops = trials.filter((l) => l.checkpoints.h0).map((l) => l.checkpoints.h8![metric] - l.checkpoints.h0![metric]);
    return { r, trials, end, drop: drops.length ? mean(drops) : null };
  });
  const ready = groups.filter((g) => g.end.length >= MIN_GROUP).sort((a, b) => mean(b.end) - mean(a.end));
  const rows = [...groups]
    .filter((g) => g.end.length)
    .sort((a, b) => mean(b.end) - mean(a.end))
    .map((g) => ({
      label: g.r.name,
      value: g.end.length >= MIN_GROUP ? `${fix(mean(g.end))} efter 8 h` : `${g.end.length} av ${MIN_GROUP} test`,
      note:
        g.end.length >= MIN_GROUP
          ? `${g.end.length} test${g.drop === null ? "" : `, ${g.drop >= 0 ? "+" : ""}${fix(g.drop)} sedan 0 h`}`
          : "fler betyg efter 8 h behövs",
    }));

  if (ready.length < 2) {
    return {
      ...base,
      status: "insufficient",
      headline: "För lite data för att jämföra rutiner",
      detail: `Minst två rutiner behöver ${MIN_GROUP} test vardera med betyg efter 8 timmar. Just nu har ${plural(ready.length, "rutin", "rutiner")} det.`,
      rows,
      caveats: [],
    };
  }

  const [first, second] = ready;
  const c = compare(second.end, first.end)!;
  const caveats = [NOT_CAUSE];
  if (ready.some((g) => new Set(g.trials.map(setKey)).size > 1)) caveats.push("Vissa rutiner har inte använts med samma produkter varje gång.");
  const washMix = new Set(ready.flatMap((g) => g.trials.map((l) => l.washed)).filter((w) => w !== undefined));
  if (washMix.size > 1) caveats.push("Testen omfattar både tvättat och otvättat hår, vilket kan påverka resultatet.");

  return {
    ...base,
    status: c.clear ? "finding" : "no-difference",
    headline: c.clear ? `${first.r.name} har haft ${metric === "volume" ? "mest volym" : "bäst stadga"} efter 8 timmar` : `Ingen rutin leder tydligt för ${metric === "volume" ? "volym" : "stadga"} än`,
    detail: c.clear
      ? `I snitt ${fix(c.b)} av 5, mot ${fix(c.a)} för ${second.r.name}, den näst bästa.`
      : `${first.r.name} (${fix(c.b)}) och ${second.r.name} (${fix(c.a)}) ligger för nära, eller varierar för mycket mellan testen, för att kunna skiljas åt.`,
    evidence: { kind: "correlation", strength: c.strength, basis: `${first.end.length} och ${second.end.length} test` },
    rows,
    caveats,
  };
}

export interface ProductSignal {
  productIds: string[];
  metric: Extract<HairMetric, "oiliness" | "volume">;
  withMean: number;
  withoutMean: number;
  nWith: number;
  nWithout: number;
  strength: "early" | "moderate" | "stronger";
}

/**
 * Compares trials with and without each product. Products that always appeared
 * together cannot be told apart, so they are analysed as one unit.
 */
export function productSignals(data: Dataset) {
  const cp = lateCheckpoint(data.hairLogs);
  const logs = data.hairLogs.filter((l) => l.checkpoints[cp]);
  const usage = new Map<string, string>();
  const ids = [...new Set(logs.flatMap((l) => l.products.map((p) => p.productId)))];
  for (const id of ids) usage.set(id, logs.map((l) => (l.products.some((p) => p.productId === id) ? "1" : "0")).join(""));

  const units = new Map<string, string[]>();
  for (const [id, pattern] of usage) units.set(pattern, [...(units.get(pattern) ?? []), id]);

  const signals: ProductSignal[] = [];
  const tested: string[][] = [];
  const untestable: string[][] = [];
  for (const [pattern, productIds] of units) {
    const used = logs.filter((_, i) => pattern[i] === "1");
    const not = logs.filter((_, i) => pattern[i] === "0");
    if (used.length < MIN_GROUP || not.length < MIN_GROUP) {
      untestable.push(productIds);
      continue;
    }
    tested.push(productIds);
    for (const metric of ["oiliness", "volume"] as const) {
      const c = compare(
        not.map((l) => l.checkpoints[cp]![metric]),
        used.map((l) => l.checkpoints[cp]![metric]),
      )!;
      // Only the unwanted direction: greasier, or flatter.
      const bad = metric === "oiliness" ? c.gap > 0 : c.gap < 0;
      if (c.clear && bad) {
        signals.push({ productIds, metric, withMean: c.b, withoutMean: c.a, nWith: used.length, nWithout: not.length, strength: c.strength });
      }
    }
  }
  signals.sort((a, b) => Math.abs(b.withMean - b.withoutMean) - Math.abs(a.withMean - a.withoutMean));
  return { checkpoint: cp, total: logs.length, signals, tested, untestable };
}

function productCorrelations(data: Dataset): Finding[] {
  const question = "Vilka produkter hänger ihop med flottigt eller platt hår?";
  const { checkpoint, total, signals, tested, untestable } = productSignals(data);
  const hours = checkpoint === "h8" ? "8" : "4";
  const names = (ids: string[]) => ids.map((id) => productName(data.products, id)).join(" + ");
  const notAssessed = untestable.length
    ? [`Går inte att jämföra än (kräver ${MIN_GROUP} test med och ${MIN_GROUP} utan): ${untestable.map(names).join(", ")}.`]
    : [];

  if (!tested.length) {
    return [
      {
        id: "hair-products",
        area: "hair",
        question,
        status: "insufficient",
        headline: "För lite data för att jämföra produkter",
        detail: `En produkt behöver ${MIN_GROUP} test med och ${MIN_GROUP} utan, alla betygsatta efter 4 eller 8 timmar. Du har ${plural(total, "betygsatt test", "betygsatta test")}.`,
        caveats: notAssessed,
      },
    ];
  }
  if (!signals.length) {
    return [
      {
        id: "hair-products",
        area: "hair",
        question,
        status: "no-difference",
        headline: "Ingen produkt utmärker sig för flottigt eller platt hår",
        detail: `Kontrollerade ${plural(tested.length, "produkt eller grupp", "produkter eller grupper")} mot betygen efter ${hours} timmar.`,
        evidence: { kind: "correlation", basis: plural(total, "betygsatt test", "betygsatta test") },
        caveats: notAssessed,
      },
    ];
  }
  return signals.slice(0, 4).map((s) => ({
    id: `hair-product-${s.metric}-${s.productIds.join("+")}`,
    area: "hair" as const,
    question,
    status: "finding" as const,
    headline: `${names(s.productIds)} hänger ihop med ${s.metric === "oiliness" ? "flottigare" : "plattare"} hår`,
    detail: `${s.metric === "oiliness" ? "Fettet" : "Volymen"} efter ${hours} timmar var i snitt ${fix(s.withMean)} med och ${fix(s.withoutMean)} utan.`,
    evidence: { kind: "correlation" as const, strength: s.strength, basis: `${s.nWith} test med, ${s.nWithout} utan` },
    caveats: [
      NOT_CAUSE,
      ...(s.productIds.length > 1 ? ["De har alltid använts tillsammans, så deras effekter går inte att skilja åt."] : []),
      ...(tested.length > 2 ? ["När flera produkter kontrolleras samtidigt kan vissa skillnader uppstå av en slump."] : []),
    ],
  }));
}

function combinations(data: Dataset): Finding {
  const base = { id: "hair-combos", area: "hair" as const, question: "Vilken produktkombination betygsätter du högst?" };
  const groups = new Map<string, HairLog[]>();
  for (const l of data.hairLogs) {
    if (!l.rating || !l.products.length) continue;
    groups.set(setKey(l), [...(groups.get(setKey(l)) ?? []), l]);
  }
  const ready = [...groups.entries()]
    .filter(([, logs]) => logs.length >= MIN_GROUP)
    .map(([key, logs]) => ({ names: key.split("+").map((id) => productName(data.products, id)).join(" + "), ratings: logs.map((l) => l.rating) }))
    .sort((a, b) => mean(b.ratings) - mean(a.ratings));

  const rows = ready.slice(0, 4).map((g) => ({ label: g.names, value: `${fix(mean(g.ratings))} / 5`, note: `${g.ratings.length} test` }));
  if (ready.length < 2) {
    return {
      ...base,
      status: "insufficient",
      headline: "För lite data för att rangordna kombinationer",
      detail: `Minst två kombinationer behöver ${MIN_GROUP} test vardera med helhetsbetyg.`,
      rows,
      caveats: [],
    };
  }
  const c = compare(ready[1].ratings, ready[0].ratings)!;
  return {
    ...base,
    status: c.clear ? "finding" : "no-difference",
    headline: c.clear ? `Du betygsätter ${ready[0].names} högst` : "Dina bästa kombinationer får ungefär samma betyg",
    evidence: { kind: "correlation", strength: c.strength, basis: `${ready[0].ratings.length} och ${ready[1].ratings.length} test` },
    rows,
    caveats: [NOT_CAUSE],
  };
}

export function hairFindings(data: Dataset): Finding[] {
  return [longevity(data, "volume"), ...productCorrelations(data), longevity(data, "hold"), combinations(data)];
}
