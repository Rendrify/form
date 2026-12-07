import type { GroomingTask, HairRoutine, Product, Routine } from "./types";

const now = () => Date.now();
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

function product(p: Partial<Product> & Pick<Product, "id" | "name" | "category">, i: number): Product {
  return {
    brand: "",
    instructions: "",
    amountPerUse: "",
    frequency: "As needed",
    stock: 100,
    units: 1,
    notes: "",
    createdAt: now() + i,
    ...p,
  };
}

/** Only products the user said they own. No skincare is invented here. */
export function seedProducts(): Product[] {
  return [
    product({
      id: "p-sidekick",
      name: "Sidekick ZERO",
      brand: "By Vilain",
      category: "Hair styling",
      amountPerUse: "4–6 sprayningar",
      frequency: "Daily",
      instructions:
        "Förstyling. Spraya jämnt i handdukstorrt hår från ungefär 20 cm, från rötter till toppar. Arbeta in med fingrarna och föna i form. Ger grunden för volym och textur före slutprodukten.",
    }, 0),
    product({
      id: "p-dynamite",
      name: "Dynamite Clay",
      brand: "By Vilain",
      category: "Hair styling",
      amountPerUse: "En ärtstor klick",
      frequency: "Daily",
      instructions:
        "Matt lera. Ta en ärtstor klick och gnugga mellan handflatorna tills den blir varm och jämnt fördelad. Applicera i helt torrt hår bakifrån och framåt, rötterna först, och forma sedan. Lägg hellre till lite i taget än att börja med för mycket.",
    }, 1),
    product({
      id: "p-silverfox",
      name: "Silver Fox",
      brand: "By Vilain",
      category: "Hair styling",
      amountPerUse: "En ärtstor klick",
      frequency: "Several times a week",
      instructions:
        "Stylingvax. Värm en ärtstor klick mellan handflatorna tills den blir genomskinlig. Arbeta in i torrt hår bakifrån och framåt, börja vid rötterna, och definiera formen med fingertopparna.",
    }, 2),
    product({
      id: "p-pomade",
      name: "Heavy Hold Pomade",
      brand: "American Crew",
      category: "Hair styling",
      amountPerUse: "En fingertoppsstor klick",
      frequency: "Occasionally",
      instructions:
        "Arbeta en fingertoppsstor klick mellan handflatorna. Använd i fuktigt hår för en slätare och blankare finish, eller i torrt hår för fastare stadga. Kamma eller borsta på plats.",
    }, 3),
    product({
      id: "p-mousse",
      name: "Ultra Strong Mousse",
      brand: "Cien",
      category: "Hair styling",
      amountPerUse: "En klick stor som en golfboll",
      frequency: "Occasionally",
      instructions:
        "Skaka flaskan och tryck ut den upp och ned. Fördela i fuktigt hår, mest vid rötterna, och föna för lyft.",
    }, 4),
    product({
      id: "p-taft",
      name: "Gel",
      brand: "Taft",
      category: "Hair styling",
      amountPerUse: "En klick stor som ett mynt",
      frequency: "Occasionally",
      instructions:
        "Fördela en klick stor som ett mynt mellan handflatorna. Använd i fuktigt eller torrt hår, styla och låt torka utan att röra.",
    }, 5),
    product({
      id: "p-powder",
      name: "Texturpuder",
      category: "Hair styling",
      amountPerUse: "2–3 lätta skakningar",
      frequency: "Occasionally",
      instructions:
        "Skaka lätt vid rötterna i torrt hår, eller i handflatorna först, och massera in för lyft och grepp. Använd sparsamt, effekten byggs upp snabbt.",
    }, 6),
    product({
      id: "p-elnett",
      name: "Elnett Extra Strong",
      brand: "L'Oréal",
      category: "Hair styling",
      amountPerUse: "2–3 korta sprutningar",
      frequency: "Daily",
      instructions:
        "Hårspray. Håll flaskan ungefär 30 cm från huvudet och spraya i korta sprutningar över den färdiga frisyren. Borstas ur på kvällen.",
    }, 7),
    product({
      id: "p-noflake",
      name: "No Flake Shampoo",
      brand: "By Vilain",
      category: "Hair care",
      amountPerUse: "En klick stor som ett mynt",
      frequency: "Several times a week",
      instructions:
        "Massera in i blött hår och hårbotten i ungefär en minut, låt verka en kort stund och skölj ur noga.",
    }, 8),
    product({
      id: "p-conditioner",
      name: "Apple Fresh Conditioner",
      brand: "Head & Shoulders",
      category: "Hair care",
      amountPerUse: "En klick stor som ett mynt",
      frequency: "Several times a week",
      instructions:
        "Efter schampot, applicera i längder och toppar. Låt verka 1–2 minuter och skölj ur.",
    }, 9),
    product({
      id: "p-hairdryer",
      name: "Hårtork",
      category: "Tools",
      amountPerUse: "3–5 minuter",
      frequency: "Daily",
      instructions:
        "Medelvärme, starkt luftflöde. Torka rötterna först medan du lyfter dem, och rikta sedan luften dit frisyren ska ligga. Avsluta med kalluft för att fixera.",
    }, 10),
    product({
      id: "p-brush",
      name: "Skelettborste",
      category: "Tools",
      amountPerUse: "",
      frequency: "Daily",
      instructions:
        "Ventilerad fönborste. Lyft vid rötterna och följ borsten med hårtorken för att bygga volym och riktning.",
    }, 11),
  ];
}

export function seedRoutines(): Routine[] {
  return [
    {
      id: "r-morning",
      name: "Morgon",
      time: "09:00",
      days: ALL_DAYS,
      enabled: true,
      createdAt: now(),
      steps: [
        {
          id: "m1",
          title: "Tvätta eller skölj håret",
          detail:
            "På tvättdagar: massera in en klick schampo stor som ett mynt i hårbotten i ungefär en minut och skölj noga. Andra dagar: skölj bara med ljummet vatten för att nollställa gårdagens frisyr.",
          productId: "p-noflake",
          quantity: "En klick stor som ett mynt (tvättdagar)",
          durationMin: 3,
        },
        {
          id: "m2",
          title: "Använd balsam",
          detail:
            "Bara tvättdagar. Applicera i längder och toppar, inte vid rötterna, så att de förblir lätta. Låt verka 1–2 minuter och skölj ur.",
          productId: "p-conditioner",
          quantity: "En klick stor som ett mynt",
          durationMin: 2,
        },
        {
          id: "m3",
          title: "Handdukstorka",
          detail:
            "Tryck och krama ur med handduken i stället för att gnugga. Sluta när håret är fuktigt men inte droppar.",
          durationMin: 1,
        },
        {
          id: "m4",
          title: "Förstyling",
          detail:
            "Spraya jämnt från ungefär 20 cm, från rötter till toppar, framtill, på hjässan och i sidorna. Dra igenom med fingrarna så att det fördelas jämnt.",
          productId: "p-sidekick",
          quantity: "4–6 sprayningar",
          durationMin: 1,
        },
        {
          id: "m5",
          title: "Föna i form",
          detail:
            "Medelvärme, starkt luftflöde. Torka rötterna först och lyft dem med skelettborsten mot den riktning de faller. När håret är ungefär 80 % torrt, styr det till sin slutliga form. Avsluta med 15 sekunders kalluft för att fixera.",
          productId: "p-hairdryer",
          quantity: "Med skelettborste",
          durationMin: 5,
        },
        {
          id: "m6",
          title: "Applicera lera",
          detail:
            "Håret måste vara helt torrt. Gnugga en ärtstor klick mellan handflatorna tills den är varm och jämnt fördelad. Applicera bakifrån och framåt, först vid rötterna och sedan ut i längderna. Lägg till lite mer bara om det behövs.",
          productId: "p-dynamite",
          quantity: "En ärtstor klick",
          durationMin: 2,
        },
        {
          id: "m7",
          title: "Forma",
          detail:
            "Forma framsidan och sidorna med fingertopparna. Nyp och vrid små slingor för textur. Kontrollera profilen och baksidan i spegeln.",
          durationMin: 1,
        },
        {
          id: "m8",
          title: "Fixera",
          detail:
            "Håll flaskan ungefär 30 cm bort och spraya korta sprutningar över den färdiga frisyren. Rör inte håret på några sekunder medan det torkar.",
          productId: "p-elnett",
          quantity: "2–3 korta sprutningar",
          durationMin: 1,
        },
      ],
    },
    {
      id: "r-evening",
      name: "Kväll",
      time: "00:30",
      days: ALL_DAYS,
      enabled: true,
      createdAt: now() + 1,
      steps: [
        {
          id: "e1",
          title: "Borsta ur produkterna",
          detail:
            "Borsta igenom från rötter till toppar för att lösa upp hårspray och lera innan du sköljer.",
          productId: "p-brush",
          durationMin: 1,
        },
        {
          id: "e2",
          title: "Skölj håret",
          detail:
            "Skölj med varmt vatten och massera hårbotten med fingertopparna tills produkten är borta. På tvättdagar kan du schamponera och använda balsam här i stället för på morgonen.",
          durationMin: 3,
        },
        {
          id: "e3",
          title: "Torka innan du lägger dig",
          detail:
            "Handdukstorka och föna sedan på låg värme tills rötterna är torra. Om du går och lägger dig med blött hår brukar det ligga platt nästa morgon.",
          productId: "p-hairdryer",
          quantity: "Låg värme",
          durationMin: 3,
        },
        {
          id: "e4",
          title: "Hudvård",
          detail:
            "Använd dina egna produkter här. Lägg till dem under Produkter och koppla dem sedan till steget under Redigera rutiner.",
          durationMin: 3,
        },
        {
          id: "e5",
          title: "Borsta tänderna och använd tandtråd",
          detail: "Borsta i två minuter och använd sedan tandtråd.",
          durationMin: 3,
        },
        {
          id: "e6",
          title: "Logga dagen",
          detail:
            "Notera i Hårlabbet hur dagens frisyr höll, och lägg till en hudanteckning om något har förändrats.",
          durationMin: 1,
        },
      ],
    },
  ];
}

export function seedGrooming(): GroomingTask[] {
  const t = now();
  return [
    { id: "g-shave", name: "Rakning", intervalDays: 2, history: [], notes: "", createdAt: t },
    { id: "g-hairwash", name: "Hårtvätt", intervalDays: 2, history: [], notes: "", createdAt: t + 1 },
    { id: "g-brows", name: "Ögonbrynsvård", intervalDays: 14, history: [], notes: "", createdAt: t + 2 },
    { id: "g-haircut", name: "Klippning", intervalDays: 28, history: [], notes: "", createdAt: t + 3 },
  ];
}

export function seedHairRoutines(): HairRoutine[] {
  const t = now();
  return [
    {
      id: "h-matte",
      name: "Matt textur",
      hairState: "Towel-dried",
      products: [
        { productId: "p-sidekick", quantity: "5 sprayningar" },
        { productId: "p-dynamite", quantity: "En ärtstor klick" },
        { productId: "p-elnett", quantity: "2 korta sprutningar" },
      ],
      technique:
        "Förstyla handdukstorrt hår, föna med skelettborsten och lyft vid rötterna, och använd sedan lera i helt torrt hår. Avsluta med hårspray.",
      createdAt: t,
    },
    {
      id: "h-volume",
      name: "Volym",
      hairState: "Damp",
      products: [
        { productId: "p-mousse", quantity: "En klick stor som en golfboll" },
        { productId: "p-silverfox", quantity: "En ärtstor klick" },
        { productId: "p-powder", quantity: "2 lätta skakningar" },
      ],
      technique:
        "Mousse vid rötterna i fuktigt hår, föna uppåt och bakåt. Vax i torrt hår och sedan texturpuder på hjässan för lyft.",
      createdAt: t + 1,
    },
    {
      id: "h-slick",
      name: "Slickad",
      hairState: "Damp",
      products: [
        { productId: "p-pomade", quantity: "En fingertoppsstor klick" },
        { productId: "p-elnett", quantity: "2 korta sprutningar" },
      ],
      technique:
        "Pomada i fuktigt hår, kamma på plats och föna på låg värme i frisyrens riktning. Lite hårspray för stadga.",
      createdAt: t + 2,
    },
  ];
}
