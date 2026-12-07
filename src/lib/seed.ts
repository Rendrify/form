// Starter content for a fresh install. Deliberately generic: it names no brands
// and no one's own products. A personal inventory comes in through the private
// import file, which uses the same task ids so history carries over.

import type { HairPreset, Schedule, Task } from "./types";

const DAILY: Schedule = { kind: "daily" };
const AS_NEEDED: Schedule = { kind: "asNeeded" };
const days = (...d: number[]): Schedule => ({ kind: "days", days: d });

type Seed = Omit<Task, "createdAt" | "order" | "enabled" | "optional" | "schedule" | "quantity" | "warnings" | "minutes" | "instructions"> &
  Partial<Pick<Task, "optional" | "schedule" | "quantity" | "warnings" | "minutes" | "instructions">>;

function build(list: Seed[]): Task[] {
  const now = Date.now();
  return list.map((s, i) => ({
    quantity: "",
    warnings: "",
    instructions: "",
    minutes: 1,
    optional: false,
    schedule: DAILY,
    ...s,
    order: i,
    enabled: true,
    createdAt: now,
  }));
}

export const PRESETS: HairPreset[] = [
  { id: "A", name: "Natural Flow", description: "Värmeskydd, föning, pomada och en lätt fixering.", order: 0 },
  { id: "B", name: "Maximum Volume", description: "Mousse som stylingprodukt för mer lyft vid rötterna.", order: 1 },
  { id: "C", name: "Wet Finish", description: "Gel i stället för pomada, för en blankare finish.", order: 2 },
  { id: "D", name: "Textured Finish", description: "Matt textur i stället för pomada.", order: 3 },
];

export function seedTasks(): Task[] {
  return build([
    // Morgon
    { id: "m-hud-skolj", routine: "morgon", category: "hud", title: "Skölj ansiktet", instructions: "Ljummet vatten.\nKlappa torrt försiktigt med en ren handduk.\nGnugga inte.", minutes: 1 },
    { id: "m-hud-fukt", routine: "morgon", category: "hud", title: "Återfuktning", share: "moisturizer", quantity: "Ungefär en ärta", instructions: "Börja med ungefär en ärtstor mängd och justera tills huden täcks.\nFördela jämnt över ansikte och hals.", minutes: 1 },
    { id: "m-hud-tan", routine: "morgon", category: "hud", title: "Self Tan", special: "selftan", minutes: 2 },
    { id: "m-har-kolla", routine: "morgon", category: "har", title: "Kontrollera håret", instructions: "Titta på hur håret ligger efter natten. Morgonen är en snabb uppfräschning, inte en helt ny styling.", minutes: 1 },
    { id: "m-har-fukta", routine: "morgon", category: "har", title: "Fukta lätt vid behov", optional: true, instructions: "Spraya lite vatten där håret har tappat formen.", minutes: 1 },
    { id: "m-har-forma", routine: "morgon", category: "har", title: "Forma med kam eller fingrar", share: "hairstyle", instructions: "Använd en grovtandad kam eller fingrarna för att återställa formen bakåt.", minutes: 1 },
    { id: "m-har-fon", routine: "morgon", category: "har", title: "Föna uppåt och bakåt", optional: true, instructions: "Bara om du behöver mer volym. Lyft rötterna uppåt och styr sedan bakåt.", minutes: 3 },
    { id: "m-har-kall", routine: "morgon", category: "har", title: "Avsluta med kalluft", optional: true, instructions: "Låt håret svalna i formen du vill ha.", minutes: 1 },
    { id: "m-har-styling", routine: "morgon", category: "har", title: "Lite stylingprodukt", optional: true, quantity: "Mycket lite", instructions: "Bara om du behöver mer textur eller lyster. Lägg inte på mer produkt i hår som redan känns tungt.", minutes: 1 },
    { id: "m-har-fix", routine: "morgon", category: "har", title: "Fixering", optional: true, instructions: "Bara om håret behöver mer stadga.", minutes: 1 },
    { id: "m-annat-tander", routine: "morgon", category: "annat", title: "Borsta tänderna", share: "teeth", quantity: "2 minuter", minutes: 2 },
    { id: "m-annat-bryn", routine: "morgon", category: "annat", title: "Ögonbrynsgel", share: "brows", quantity: "Ett tunt lager", instructions: "Torka av överflödig gel från borsten.\nBorsta diagonalt uppåt och utåt.\nBehåll den naturliga tjockleken.", minutes: 1 },
    { id: "m-annat-raka", routine: "morgon", category: "annat", title: "Rakning", share: "shave", schedule: AS_NEEDED, instructions: "Bara om det behövs. Ren rakhyvel, vatten och glid om du har det. Raka varsamt med hårväxten.", minutes: 5 },
    { id: "m-annat-deo", routine: "morgon", category: "annat", title: "Deodorant", share: "deodorant", minutes: 1 },
    { id: "m-annat-doft", routine: "morgon", category: "annat", title: "Doft", optional: true, minutes: 1 },
    { id: "m-annat-hallning", routine: "morgon", category: "annat", title: "Hållning", optional: true, instructions: "Slappna av i axlarna och hitta en bekväm, naturlig hållning.", minutes: 1 },

    // Kväll
    { id: "k-hud-rengor", routine: "kvall", category: "hud", title: "Rengör ansiktet", instructions: "Rengör varsamt med ljummet vatten. Klappa torrt.", minutes: 2 },
    { id: "k-hud-rester", routine: "kvall", category: "hud", title: "Ta bort rester av gel och styling", instructions: "Torka bort ögonbrynsgel och stylingrester från huden.", minutes: 1 },
    { id: "k-hud-fukt", routine: "kvall", category: "hud", title: "Återfuktning", share: "moisturizer", quantity: "Ungefär en ärta", instructions: "Fördela jämnt när eventuell behandling har torkat in, om huden tål det.", minutes: 1 },
    { id: "k-har-tvatt", routine: "kvall", category: "har", title: "Hårtvätt", schedule: days(0, 2, 4), instructions: "Tvätta bort stylingrester. Schampo och balsam efter vad du har och hur håret känns. Inget krav på daglig tvätt.", minutes: 5 },
    { id: "k-har-torka", routine: "kvall", category: "har", title: "Torka håret innan du sover", instructions: "Sov inte med blött hår.\nLägg ingen stylingprodukt före sänggåendet.", minutes: 3 },
    { id: "k-annat-tander", routine: "kvall", category: "annat", title: "Borsta tänderna", share: "teeth", quantity: "2 minuter", minutes: 2 },
    { id: "k-annat-bryn", routine: "kvall", category: "annat", title: "Ta bort ögonbrynsgel", minutes: 1 },
    { id: "k-annat-lapp", routine: "kvall", category: "annat", title: "Läppvård", optional: true, instructions: "Om du har en passande produkt.", minutes: 1 },
    { id: "k-annat-brynvard", routine: "kvall", category: "annat", title: "Ögonbrynsunderhåll", schedule: days(6), instructions: "Putsa enstaka strån. Behåll den naturliga formen.", minutes: 5 },
    { id: "k-annat-borstar", routine: "kvall", category: "annat", title: "Rengör borstar och kammar", schedule: days(6), minutes: 5 },
    { id: "k-annat-orngott", routine: "kvall", category: "annat", title: "Byt örngott", schedule: days(6), minutes: 2 },
    { id: "k-annat-somn", routine: "kvall", category: "annat", title: "Gör dig redo att sova", minutes: 1 },

    // Fixa mig
    { id: "f-hud-kolla", routine: "fixa", category: "hud", title: "Redan rengjort i duschen?", instructions: "Har du tvättat ansiktet i duschen behöver du inte göra det igen. Undvik upprepad rengöring.", minutes: 1 },
    { id: "f-hud-torka", routine: "fixa", category: "hud", title: "Klappa ansiktet torrt", minutes: 1 },
    { id: "f-hud-fukt", routine: "fixa", category: "hud", title: "Återfuktning", share: "moisturizer", quantity: "Ungefär en ärta", minutes: 1 },
    { id: "f-hud-tan", routine: "fixa", category: "hud", title: "Self Tan", special: "selftan", minutes: 2 },
    { id: "f-har-handduk", routine: "fixa", category: "har", title: "Handdukstorka", instructions: "Håret ska vara fuktigt, inte droppande.\nPressa med handduken i stället för att gnugga.", minutes: 2 },
    { id: "f-har-forstyling", routine: "fixa", category: "har", title: "Värmeskydd och förstyling", presets: ["A", "C", "D"], instructions: "Fördela jämnt i fuktigt hår innan föning.", minutes: 1 },
    { id: "f-har-mousse", routine: "fixa", category: "har", title: "Mousse", presets: ["B"], instructions: "Fördela i fuktigt hår, mest vid rötterna. Använd värmeskydd enligt förpackningen.", minutes: 1 },
    { id: "f-har-fon", routine: "fixa", category: "har", title: "Föna för volym vid rötterna", instructions: "Medelvärme, håll fönen i rörelse.\nLyft rötterna uppåt först, styr sedan bakåt.\nPlatta inte till rötterna mot huvudet.", minutes: 6 },
    { id: "f-har-front", routine: "fixa", category: "har", title: "Forma fronten", instructions: "Lyft och böj fronten bakåt med en rundborste.\nVäxla riktning lite för ett naturligt resultat.\nUndvik två jämna, kompakta partier.", minutes: 3 },
    { id: "f-har-kall", routine: "fixa", category: "har", title: "Kalluft", instructions: "Låt håret svalna i formen.\nSe till att håret är torrt innan du lägger i slutprodukten.", minutes: 1 },
    { id: "f-har-pomada", routine: "fixa", category: "har", title: "Pomada", presets: ["A", "B"], quantity: "En halv ärta", instructions: "Gnugga ut ordentligt mellan handflatorna.\nLägg mest i längderna och topparna, inte vid rötterna.\nDela upp några slingor med fingrarna.", minutes: 2 },
    { id: "f-har-gel", routine: "fixa", category: "har", title: "Gel", presets: ["C"], quantity: "En liten klick", minutes: 2 },
    { id: "f-har-textur", routine: "fixa", category: "har", title: "Texturprodukt", presets: ["D"], quantity: "En halv ärta", minutes: 2 },
    { id: "f-har-fix", routine: "fixa", category: "har", title: "Fixering", presets: ["A", "B", "C", "D"], presetOptional: ["C", "D"], instructions: "En lätt, kort dusch på avståndet som står på förpackningen.\nSpraya inte mot ansiktet. Använd i ett ventilerat utrymme.", minutes: 1 },
    { id: "f-har-kontroll", routine: "fixa", category: "har", title: "Slutkontroll", instructions: "Naturlig volym. Lätt lyster. Inga klumpar. Inte flottigt. Håret ska vara följsamt.", minutes: 1 },
    { id: "f-annat-raka", routine: "fixa", category: "annat", title: "Rakning", share: "shave", schedule: AS_NEEDED, instructions: "Ren rakhyvel, vatten och glid om du har det. Raka varsamt med hårväxten. Undvik att gå över irriterade partier flera gånger.", minutes: 5 },
    { id: "f-annat-bryn", routine: "fixa", category: "annat", title: "Ögonbrynsgel", share: "brows", instructions: "Borsta uppåt och utåt. Behåll den naturliga formen.", minutes: 1 },
    { id: "f-annat-tander", routine: "fixa", category: "annat", title: "Borsta tänderna", share: "teeth", optional: true, instructions: "Om det passar och du inte nyss har gjort det.", minutes: 2 },
    { id: "f-annat-deo", routine: "fixa", category: "annat", title: "Deodorant och doft", share: "deodorant", minutes: 1 },
    { id: "f-annat-kontroll", routine: "fixa", category: "annat", title: "Kläder och helhet", optional: true, minutes: 2 },
  ]);
}
