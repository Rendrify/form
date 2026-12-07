import { addDays, diffDays, fmt } from "../dates";
import type { SkinLog } from "../types";
import { MIN_GROUP, NOT_CAUSE, compare, fix, plural, productName, type Dataset, type Finding } from "./core";

const METRICS = [
  { key: "redness", label: "Redness" },
  { key: "acne", label: "Acne" },
  { key: "dryness", label: "Dryness" },
] as const;

const WINDOW = 28;

/** The date set on the product, otherwise the first skin entry that lists it. */
export function introducedOn(data: Dataset, productId: string): string | null {
  const set = data.products.find((p) => p.id === productId)?.startedOn;
  if (set) return set;
  const dates = data.skinLogs.filter((l) => l.productIds.includes(productId)).map((l) => l.date);
  return dates.length ? dates.sort()[0] : null;
}

function sinceProduct(data: Dataset): Finding[] {
  const question = "Has your skin changed since introducing a product?";
  const skincare = data.products.filter((p) => p.category === "Skincare" || p.category === "Shaving");
  if (!skincare.length) {
    return [
      {
        id: "skin-product",
        area: "skin",
        question,
        status: "insufficient",
        headline: "No skincare or shaving products to compare",
        detail: "Add the products you own, then tick them in skin entries. Keep logging for a few days before starting something new so there is a baseline.",
        caveats: [],
      },
    ];
  }

  return skincare.map((p) => {
    const name = productName(data.products, p.id);
    const base = { id: `skin-product-${p.id}`, area: "skin" as const, question };
    const start = introducedOn(data, p.id);
    const before: SkinLog[] = start
      ? data.skinLogs.filter((l) => l.date < start && l.date >= addDays(start, -WINDOW) && !l.productIds.includes(p.id))
      : [];
    const after: SkinLog[] = start
      ? data.skinLogs.filter((l) => l.date >= start && l.date <= addDays(start, WINDOW) && l.productIds.includes(p.id))
      : [];

    if (!start || before.length < MIN_GROUP || after.length < MIN_GROUP) {
      return {
        ...base,
        status: "insufficient" as const,
        headline: `Not enough data about ${name}`,
        detail: !start
          ? "It has not been ticked in any skin entry yet."
          : `Needs ${MIN_GROUP} entries in the 4 weeks before ${fmt(start)} and ${MIN_GROUP} using it in the 4 weeks after. You have ${before.length} before and ${after.length} after.`,
        caveats: [],
      };
    }

    const results = METRICS.map((m) => ({ ...m, c: compare(before.map((l) => l[m.key]), after.map((l) => l[m.key]))! }));
    const changed = results.filter((r) => r.c.clear);
    const others = skincare.filter((o) => {
      if (o.id === p.id) return false;
      const s = introducedOn(data, o.id);
      return !!s && Math.abs(diffDays(s, start)) <= 14;
    });
    const caveats = [
      NOT_CAUSE,
      "Season, sleep, diet, stress and shaving can all shift your skin over the same weeks.",
      ...(others.length ? [`${others.map((o) => productName(data.products, o.id)).join(", ")} started within two weeks of it, so they cannot be separated.`] : []),
      ...(!p.startedOn ? [`Start date taken from your first entry listing it (${fmt(start)}). If you started earlier, set the date on the product.`] : []),
    ];

    return {
      ...base,
      status: changed.length ? ("finding" as const) : ("no-difference" as const),
      headline: changed.length
        ? `${changed.map((r, i) => `${i ? r.label.toLowerCase() : r.label} ${r.c.gap < 0 ? "lower" : "higher"}`).join(", ")} since ${name}`
        : `No clear change since ${name}`,
      evidence: { kind: "correlation" as const, strength: results[0].c.strength, basis: `${before.length} entries before, ${after.length} after` },
      rows: results.map((r) => ({
        label: r.label,
        value: `${fix(r.c.a)} → ${fix(r.c.b)}`,
        note: r.c.clear ? (r.c.gap < 0 ? "lower" : "higher") : "no clear change",
      })),
      caveats,
    };
  });
}

function trend(data: Dataset): Finding {
  const base = { id: "skin-trend", area: "skin" as const, question: "How has your skin moved lately?" };
  const within = (from: number, to: number) =>
    data.skinLogs.filter((l) => {
      const age = diffDays(data.today, l.date);
      return age >= from && age < to;
    });
  const recent = within(0, 14);
  const prior = within(14, 28);
  if (recent.length < MIN_GROUP || prior.length < MIN_GROUP) {
    return {
      ...base,
      status: "insufficient",
      headline: "Not enough entries for a trend",
      detail: `Needs ${MIN_GROUP} entries in each of the last two fortnights. You have ${plural(prior.length, "entry", "entries")} then ${recent.length}.`,
      caveats: [],
    };
  }
  const results = METRICS.map((m) => ({ ...m, c: compare(prior.map((l) => l[m.key]), recent.map((l) => l[m.key]))! }));
  const changed = results.filter((r) => r.c.clear);
  return {
    ...base,
    status: changed.length ? "finding" : "no-difference",
    headline: changed.length
      ? changed.map((r, i) => `${i ? r.label.toLowerCase() : r.label} ${r.c.gap < 0 ? "down" : "up"}`).join(", ")
      : "Steady over the last four weeks",
    evidence: { kind: "record", basis: `${recent.length} entries against ${prior.length} the fortnight before` },
    rows: results.map((r) => ({ label: r.label, value: `${fix(r.c.a)} → ${fix(r.c.b)}` })),
    caveats: ["This describes your ratings. It says nothing about why they moved."],
  };
}

export function skinFindings(data: Dataset): Finding[] {
  return [...sinceProduct(data), trend(data)];
}
