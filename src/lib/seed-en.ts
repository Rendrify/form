// The original English starter data. Only used to recognise untouched defaults
// when moving existing installs to Swedish. Do not edit.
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
      amountPerUse: "4–6 sprays",
      frequency: "Daily",
      instructions:
        "Pre-styler. Spray evenly through towel-dried hair from about 20 cm, roots to ends. Work it through with your fingers, then blow-dry into shape. It builds the foundation for volume and texture before a finishing product.",
    }, 0),
    product({
      id: "p-dynamite",
      name: "Dynamite Clay",
      brand: "By Vilain",
      category: "Hair styling",
      amountPerUse: "Pea-sized amount",
      frequency: "Daily",
      instructions:
        "Matte clay. Take a pea-sized amount and rub it between your palms until it warms and spreads evenly. Apply to fully dry hair from back to front, roots first, then shape. Add more in small amounts rather than starting with too much.",
    }, 1),
    product({
      id: "p-silverfox",
      name: "Silver Fox",
      brand: "By Vilain",
      category: "Hair styling",
      amountPerUse: "Pea-sized amount",
      frequency: "Several times a week",
      instructions:
        "Styling wax. Warm a pea-sized amount between your palms until it turns clear. Work through dry hair from back to front, starting at the roots, then define the shape with your fingertips.",
    }, 2),
    product({
      id: "p-pomade",
      name: "Heavy Hold Pomade",
      brand: "American Crew",
      category: "Hair styling",
      amountPerUse: "Fingertip-sized amount",
      frequency: "Occasionally",
      instructions:
        "Work a fingertip-sized amount between your palms. Apply to damp hair for a slicker, shinier finish, or to dry hair for firmer hold. Comb or brush into place.",
    }, 3),
    product({
      id: "p-mousse",
      name: "Ultra Strong Mousse",
      brand: "Cien",
      category: "Hair styling",
      amountPerUse: "Golf-ball-sized amount",
      frequency: "Occasionally",
      instructions:
        "Shake the can and dispense upside down. Distribute through damp hair, concentrating on the roots, then blow-dry for lift.",
    }, 4),
    product({
      id: "p-taft",
      name: "Gel",
      brand: "Taft",
      category: "Hair styling",
      amountPerUse: "Coin-sized amount",
      frequency: "Occasionally",
      instructions:
        "Spread a coin-sized amount between your palms. Apply to damp or dry hair, style, then leave it to set without touching.",
    }, 5),
    product({
      id: "p-powder",
      name: "Texture Powder",
      category: "Hair styling",
      amountPerUse: "2–3 light shakes",
      frequency: "Occasionally",
      instructions:
        "Shake lightly onto the roots of dry hair, or into your palms first, then massage in for lift and grip. Use sparingly; it builds quickly.",
    }, 6),
    product({
      id: "p-elnett",
      name: "Elnett Extra Strong",
      brand: "L'Oréal",
      category: "Hair styling",
      amountPerUse: "2–3 short bursts",
      frequency: "Daily",
      instructions:
        "Hairspray. Hold the can about 30 cm from your head and spray in short bursts over the finished style. Brushes out at the end of the day.",
    }, 7),
    product({
      id: "p-noflake",
      name: "No Flake Shampoo",
      brand: "By Vilain",
      category: "Hair care",
      amountPerUse: "Coin-sized amount",
      frequency: "Several times a week",
      instructions:
        "Massage into wet hair and scalp for about a minute, leave briefly, then rinse thoroughly.",
    }, 8),
    product({
      id: "p-conditioner",
      name: "Apple Fresh Conditioner",
      brand: "Head & Shoulders",
      category: "Hair care",
      amountPerUse: "Coin-sized amount",
      frequency: "Several times a week",
      instructions:
        "After shampooing, apply to mid-lengths and ends. Leave for 1–2 minutes, then rinse.",
    }, 9),
    product({
      id: "p-hairdryer",
      name: "Hairdryer",
      category: "Tools",
      amountPerUse: "3–5 minutes",
      frequency: "Daily",
      instructions:
        "Medium heat, high airflow. Dry the roots first while lifting them, then direct the air in the direction of the final style. Finish with a cool shot to set.",
    }, 10),
    product({
      id: "p-brush",
      name: "Skeleton Brush",
      category: "Tools",
      amountPerUse: "",
      frequency: "Daily",
      instructions:
        "Vented brush for blow-drying. Lift at the roots and follow the brush with the dryer to build volume and direction.",
    }, 11),
  ];
}

export function seedRoutines(): Routine[] {
  return [
    {
      id: "r-morning",
      name: "Morning",
      time: "09:00",
      days: ALL_DAYS,
      enabled: true,
      createdAt: now(),
      steps: [
        {
          id: "m1",
          title: "Wash or rinse hair",
          detail:
            "On wash days, massage a coin-sized amount of shampoo into the scalp for about a minute and rinse thoroughly. On other days, rinse with lukewarm water only to reset yesterday's style.",
          productId: "p-noflake",
          quantity: "Coin-sized amount (wash days)",
          durationMin: 3,
        },
        {
          id: "m2",
          title: "Condition",
          detail:
            "Wash days only. Apply to mid-lengths and ends, keep it off the roots so they stay light. Leave for 1–2 minutes and rinse.",
          productId: "p-conditioner",
          quantity: "Coin-sized amount",
          durationMin: 2,
        },
        {
          id: "m3",
          title: "Towel-dry",
          detail:
            "Press and squeeze with a towel rather than rubbing. Stop when hair is damp, not dripping.",
          durationMin: 1,
        },
        {
          id: "m4",
          title: "Pre-style",
          detail:
            "Spray evenly from about 20 cm, roots to ends, covering the front, crown and sides. Rake through with your fingers so it is evenly distributed.",
          productId: "p-sidekick",
          quantity: "4–6 sprays",
          durationMin: 1,
        },
        {
          id: "m5",
          title: "Blow-dry for shape",
          detail:
            "Medium heat, high airflow. Dry the roots first, lifting them with the skeleton brush against the direction they fall. Once about 80% dry, direct the hair into its final shape. Finish with 15 seconds of cool air to set.",
          productId: "p-hairdryer",
          quantity: "With skeleton brush",
          durationMin: 5,
        },
        {
          id: "m6",
          title: "Apply clay",
          detail:
            "Hair must be completely dry. Rub a pea-sized amount between your palms until it is warm and evenly spread. Apply back to front, working it into the roots first, then through the lengths. Add a second small amount only if needed.",
          productId: "p-dynamite",
          quantity: "Pea-sized amount",
          durationMin: 2,
        },
        {
          id: "m7",
          title: "Define",
          detail:
            "Shape the front and sides with your fingertips. Pinch and twist small sections for texture. Check the profile and the back in a mirror.",
          durationMin: 1,
        },
        {
          id: "m8",
          title: "Set",
          detail:
            "Hold the can about 30 cm away and use short bursts over the finished style. Do not touch for a few seconds while it dries.",
          productId: "p-elnett",
          quantity: "2–3 short bursts",
          durationMin: 1,
        },
      ],
    },
    {
      id: "r-evening",
      name: "Evening",
      time: "00:30",
      days: ALL_DAYS,
      enabled: true,
      createdAt: now() + 1,
      steps: [
        {
          id: "e1",
          title: "Brush out product",
          detail:
            "Brush through from roots to ends to loosen hairspray and clay before rinsing.",
          productId: "p-brush",
          durationMin: 1,
        },
        {
          id: "e2",
          title: "Rinse hair",
          detail:
            "Rinse with warm water, working your fingertips through the scalp until the product is out. On scheduled wash days, shampoo and condition here instead of in the morning if you prefer.",
          durationMin: 3,
        },
        {
          id: "e3",
          title: "Dry before bed",
          detail:
            "Towel-dry, then rough-dry on low heat until the roots are dry. Going to bed with wet hair tends to flatten it for the next morning.",
          productId: "p-hairdryer",
          quantity: "Low heat",
          durationMin: 3,
        },
        {
          id: "e4",
          title: "Skincare",
          detail:
            "Use your own products here. Add them under Products, then link them to this step from Edit routines.",
          durationMin: 3,
        },
        {
          id: "e5",
          title: "Brush and floss",
          detail: "Two minutes of brushing, then floss.",
          durationMin: 3,
        },
        {
          id: "e6",
          title: "Log the day",
          detail:
            "Record how today's style held up in Hair Lab, and add a skin entry if anything changed.",
          durationMin: 1,
        },
      ],
    },
  ];
}

export function seedGrooming(): GroomingTask[] {
  const t = now();
  return [
    { id: "g-shave", name: "Shave", intervalDays: 2, history: [], notes: "", createdAt: t },
    { id: "g-hairwash", name: "Hair wash", intervalDays: 2, history: [], notes: "", createdAt: t + 1 },
    { id: "g-brows", name: "Eyebrow maintenance", intervalDays: 14, history: [], notes: "", createdAt: t + 2 },
    { id: "g-haircut", name: "Haircut", intervalDays: 28, history: [], notes: "", createdAt: t + 3 },
  ];
}

export function seedHairRoutines(): HairRoutine[] {
  const t = now();
  return [
    {
      id: "h-matte",
      name: "Matte texture",
      hairState: "Towel-dried",
      products: [
        { productId: "p-sidekick", quantity: "5 sprays" },
        { productId: "p-dynamite", quantity: "Pea-sized amount" },
        { productId: "p-elnett", quantity: "2 short bursts" },
      ],
      technique:
        "Pre-style on towel-dried hair, blow-dry with the skeleton brush lifting at the roots, then clay on fully dry hair. Finish with hairspray.",
      createdAt: t,
    },
    {
      id: "h-volume",
      name: "Volume",
      hairState: "Damp",
      products: [
        { productId: "p-mousse", quantity: "Golf-ball-sized amount" },
        { productId: "p-silverfox", quantity: "Pea-sized amount" },
        { productId: "p-powder", quantity: "2 light shakes" },
      ],
      technique:
        "Mousse at the roots on damp hair, blow-dry upwards and back. Wax through dry hair, then texture powder at the crown for lift.",
      createdAt: t + 1,
    },
    {
      id: "h-slick",
      name: "Slick",
      hairState: "Damp",
      products: [
        { productId: "p-pomade", quantity: "Fingertip-sized amount" },
        { productId: "p-elnett", quantity: "2 short bursts" },
      ],
      technique:
        "Pomade through damp hair, comb into place and blow-dry on low in the direction of the style. Light hairspray to hold.",
      createdAt: t + 2,
    },
  ];
}
