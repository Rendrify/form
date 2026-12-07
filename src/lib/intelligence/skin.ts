import { addDays, diffDays, fmt } from "../dates";
import type { SkinLog } from "../types";
import { MIN_GROUP, NOT_CAUSE, compare, fix, plural, productName, type Dataset, type Finding } from "./core";

const METRICS = [
  { key: "redness", label: "Rodnad" },
  { key: "acne", label: "Akne" },
  { key: "dryness", label: "Torrhet" },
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
  const question = "Har huden förändrats sedan du började med en produkt?";
  const skincare = data.products.filter((p) => p.category === "Skincare" || p.category === "Shaving");
  if (!skincare.length) {
    return [
      {
        id: "skin-product",
        area: "skin",
        question,
        status: "insufficient",
        headline: "Inga hudvårds- eller rakprodukter att jämföra",
        detail: "Lägg till produkterna du har och markera dem i hudanteckningarna. Logga några dagar innan du börjar med något nytt, så att det finns något att jämföra med.",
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
        headline: `För lite data om ${name}`,
        detail: !start
          ? "Den har inte markerats i någon hudanteckning än."
          : `Kräver ${MIN_GROUP} anteckningar under de 4 veckorna före ${fmt(start)} och ${MIN_GROUP} med produkten under de 4 veckorna efter. Du har ${before.length} före och ${after.length} efter.`,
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
      "Årstid, sömn, mat, stress och rakning kan alla påverka huden under samma veckor.",
      ...(others.length ? [`${others.map((o) => productName(data.products, o.id)).join(", ")} påbörjades inom två veckor från den, så de går inte att skilja åt.`] : []),
      ...(!p.startedOn ? [`Startdatumet är taget från din första anteckning med produkten (${fmt(start)}). Började du tidigare, ange datumet på produkten.`] : []),
    ];

    return {
      ...base,
      status: changed.length ? ("finding" as const) : ("no-difference" as const),
      headline: changed.length
        ? `${changed.map((r, i) => `${i ? r.label.toLowerCase() : r.label} ${r.c.gap < 0 ? "lägre" : "högre"}`).join(", ")} sedan ${name}`
        : `Ingen tydlig förändring sedan ${name}`,
      evidence: { kind: "correlation" as const, strength: results[0].c.strength, basis: `${before.length} anteckningar före, ${after.length} efter` },
      rows: results.map((r) => ({
        label: r.label,
        value: `${fix(r.c.a)} → ${fix(r.c.b)}`,
        note: r.c.clear ? (r.c.gap < 0 ? "lägre" : "högre") : "ingen tydlig förändring",
      })),
      caveats,
    };
  });
}

function trend(data: Dataset): Finding {
  const base = { id: "skin-trend", area: "skin" as const, question: "Hur har huden utvecklats på sistone?" };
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
      headline: "För få anteckningar för en trend",
      detail: `Kräver ${MIN_GROUP} anteckningar under var och en av de två senaste tvåveckorsperioderna. Du har ${plural(prior.length, "anteckning", "anteckningar")} i den förra och ${recent.length} i den senaste.`,
      caveats: [],
    };
  }
  const results = METRICS.map((m) => ({ ...m, c: compare(prior.map((l) => l[m.key]), recent.map((l) => l[m.key]))! }));
  const changed = results.filter((r) => r.c.clear);
  return {
    ...base,
    status: changed.length ? "finding" : "no-difference",
    headline: changed.length
      ? changed.map((r, i) => `${i ? r.label.toLowerCase() : r.label} ${r.c.gap < 0 ? "ned" : "upp"}`).join(", ")
      : "Stabilt de senaste fyra veckorna",
    evidence: { kind: "record", basis: `${recent.length} anteckningar mot ${prior.length} de två veckorna före` },
    rows: results.map((r) => ({ label: r.label, value: `${fix(r.c.a)} → ${fix(r.c.b)}` })),
    caveats: ["Det här beskriver dina betyg. Det säger inget om varför de ändrats."],
  };
}

export function skinFindings(data: Dataset): Finding[] {
  return [...sinceProduct(data), trend(data)];
}
