import type { FeedPost, WardrobeItem } from "../types/wardrobe";

export const STUDIO_MODEL_IMAGE = "/src/assets/images/tryon_studio_model_1797558481455.jpg";

function makeStudioSvgDataUri(svgContent: string): string {
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="400" height="480"><rect width="400" height="480" fill="#FAF9F6"/>${svgContent}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(fullSvg)}`;
}

const KNIT_CREWNECK_SVG = makeStudioSvgDataUri(`
  <g stroke="#252422" stroke-width="2.5" stroke-linejoin="round" fill="#3B3A37">
    <path d="M148 92 Q200 122 252 92 L322 126 L348 258 L302 268 L286 178 L286 382 Q200 392 114 382 L114 178 L98 268 L52 258 L78 126 Z"/>
    <path d="M150 93 Q200 132 250 93 Q200 105 150 93 Z" fill="#2A2927"/>
    <path d="M114 366 Q200 374 286 366" fill="none" stroke="#57534E" stroke-width="2"/>
    <path d="M55 246 L99 256 M345 246 L301 256" fill="none" stroke="#57534E" stroke-width="2"/>
  </g>
`);

const SUNGLASSES_SVG = makeStudioSvgDataUri(`
  <g transform="translate(40, 145)">
    <path d="M24 68 L62 42 L258 42 L296 68" fill="none" stroke="#5C3A21" stroke-width="8" stroke-linecap="round"/>
    <rect x="40" y="54" width="106" height="74" rx="22" fill="#2E1E12" stroke="#6B4423" stroke-width="6"/>
    <rect x="174" y="54" width="106" height="74" rx="22" fill="#2E1E12" stroke="#6B4423" stroke-width="6"/>
    <path d="M146 72 Q160 64 174 72" fill="none" stroke="#6B4423" stroke-width="7" stroke-linecap="round"/>
    <path d="M58 70 L94 70 L66 112" fill="none" stroke="#FAF9F6" stroke-opacity="0.22" stroke-width="5" stroke-linecap="round"/>
    <path d="M192 70 L228 70 L200 112" fill="none" stroke="#FAF9F6" stroke-opacity="0.22" stroke-width="5" stroke-linecap="round"/>
  </g>
`);

const FIELD_WATCH_SVG = makeStudioSvgDataUri(`
  <g transform="translate(115, 70)">
    <rect x="52" y="10" width="66" height="92" rx="8" fill="#5C4433" stroke="#2D221A" stroke-width="2.5"/>
    <rect x="52" y="238" width="66" height="92" rx="8" fill="#5C4433" stroke="#2D221A" stroke-width="2.5"/>
    <circle cx="85" cy="175" r="64" fill="#D6D3CD" stroke="#27272A" stroke-width="3"/>
    <circle cx="85" cy="175" r="54" fill="#18181B"/>
    <rect x="148" y="167" width="10" height="16" rx="2" fill="#A1A1AA" stroke="#27272A" stroke-width="2"/>
    <line x1="85" y1="175" x2="85" y2="140" stroke="#FAF9F6" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="85" y1="175" x2="112" y2="188" stroke="#FAF9F6" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="85" cy="175" r="4" fill="#D4AF37"/>
  </g>
`);

export const STARTER_WARDROBE: WardrobeItem[] = [
  {
    id: "starter-camel-coat",
    name: "Camel Cashmere Trench Coat",
    category: "Outerwear",
    subcategory: "Tailored Coat",
    primaryColor: "Camel",
    colorHex: "#B88A5A",
    material: "Wool Cashmere Blend",
    pattern: "Solid",
    source: "COS",
    weatherTier: "Cool",
    minTempF: 36,
    maxTempF: 58,
    formality: "Smart Casual",
    stylingNotes: "Layers effortlessly over crisp shirting or fine-gauge knits.",
    imageUrl: "/src/assets/images/wardrobe_camel_coat_1797558479454.jpg",
    createdAt: "2026-12-10T10:00:00.000Z",
    favorite: true,
  },
  {
    id: "starter-ivory-oxford",
    name: "Ivory Organic Cotton Shirt",
    category: "Tops",
    subcategory: "Button-Down Shirt",
    primaryColor: "Ivory",
    colorHex: "#F4EFE6",
    material: "Organic Cotton",
    pattern: "Solid",
    source: "Everlane",
    weatherTier: "All-Season",
    minTempF: 48,
    maxTempF: 82,
    formality: "Smart Casual",
    stylingNotes: "Breathable base layer that tucks cleanly into straight denim.",
    imageUrl: "/src/assets/images/wardrobe_white_oxford_1797558479786.jpg",
    createdAt: "2026-12-10T10:05:00.000Z",
    favorite: true,
  },
  {
    id: "starter-indigo-denim",
    name: "Raw Indigo Selvedge Denim",
    category: "Bottoms",
    subcategory: "Straight Jeans",
    primaryColor: "Indigo",
    colorHex: "#1E293B",
    material: "Japanese Selvedge Denim",
    pattern: "Solid",
    source: "Nudie Jeans",
    weatherTier: "All-Season",
    minTempF: 34,
    maxTempF: 78,
    formality: "Casual",
    stylingNotes: "Structured mid-weight leg pairs well with ankle boots or sneakers.",
    imageUrl: "/src/assets/images/wardrobe_indigo_denim_1797558479911.jpg",
    createdAt: "2026-12-10T10:10:00.000Z",
  },
  {
    id: "starter-chelsea-boots",
    name: "Matte Calfskin Chelsea Boots",
    category: "Footwear",
    subcategory: "Ankle Boots",
    primaryColor: "Obsidian Black",
    colorHex: "#18181B",
    material: "Full-Grain Calfskin",
    pattern: "Solid",
    source: "Thursday Boot Co.",
    weatherTier: "Rain-Ready",
    minTempF: 28,
    maxTempF: 68,
    formality: "Smart Casual",
    stylingNotes: "Weather-resilient storm welt for crisp autumn and damp commutes.",
    imageUrl: "/src/assets/images/wardrobe_leather_boots_1797558481918.jpg",
    createdAt: "2026-12-10T10:15:00.000Z",
  },
  {
    id: "starter-espresso-tote",
    name: "Espresso Pebbled Leather Tote",
    category: "Bags",
    subcategory: "Structured Tote",
    primaryColor: "Espresso",
    colorHex: "#3F2E26",
    material: "Pebbled Calf Leather",
    pattern: "Solid",
    source: "Cuyana",
    weatherTier: "All-Season",
    minTempF: 20,
    maxTempF: 95,
    formality: "Smart Casual",
    stylingNotes: "Warm espresso tone anchors camel outerwear and indigo denim.",
    imageUrl: "/src/assets/images/wardrobe_leather_tote_1797558481271.jpg",
    createdAt: "2026-12-10T10:20:00.000Z",
  },
  {
    id: "starter-merino-knit",
    name: "Charcoal Merino Crewneck",
    category: "Tops",
    subcategory: "Knit Sweater",
    primaryColor: "Charcoal",
    colorHex: "#3B3A37",
    material: "Extra-Fine Merino Wool",
    pattern: "Fine Knit",
    source: "Uniqlo U",
    weatherTier: "Cool",
    minTempF: 35,
    maxTempF: 64,
    formality: "Smart Casual",
    stylingNotes: "Insulating mid-layer over collared shirting on chilly mornings.",
    imageUrl: KNIT_CREWNECK_SVG,
    createdAt: "2026-12-10T10:25:00.000Z",
  },
  {
    id: "starter-sunglasses",
    name: "Tortoiseshell Acetate Sunglasses",
    category: "Accessories",
    subcategory: "Eyewear",
    primaryColor: "Tortoiseshell",
    colorHex: "#5C3A21",
    material: "Italian Acetate",
    pattern: "Tortoiseshell",
    source: "Ray-Ban",
    weatherTier: "Warm",
    minTempF: 45,
    maxTempF: 100,
    formality: "Casual",
    stylingNotes: "Ideal for bright winter afternoons and UV-heavy clear days.",
    imageUrl: SUNGLASSES_SVG,
    createdAt: "2026-12-10T10:30:00.000Z",
  },
  {
    id: "starter-field-watch",
    name: "Brushed Steel Field Watch",
    category: "Accessories",
    subcategory: "Watch",
    primaryColor: "Steel & Saddle",
    colorHex: "#5C4433",
    material: "Stainless Steel & Leather",
    pattern: "Minimalist",
    source: "Vintage Market",
    weatherTier: "All-Season",
    minTempF: 15,
    maxTempF: 100,
    formality: "Smart Casual",
    stylingNotes: "Brings understated hardware polish to monochrome and camel looks.",
    imageUrl: FIELD_WATCH_SVG,
    createdAt: "2026-12-10T10:35:00.000Z",
  },
];

export const STARTER_FEED_POSTS: FeedPost[] = [
  {
    id: "feed-camel-uniform",
    title: "Crisp Morning Camel & Selvedge Uniform",
    caption:
      "Structured wool coat layered over a breathable ivory button-down with raw selvedge denim for brisk 50°F mornings.",
    authorName: "Clara Vance",
    authorHandle: "@claravance",
    occasion: "Work & Studio",
    weatherNote: "51°F · Clear Sky",
    itemIds: [
      "starter-camel-coat",
      "starter-ivory-oxford",
      "starter-indigo-denim",
      "starter-chelsea-boots",
      "starter-espresso-tote",
    ],
    coverImageUrl: "/src/assets/images/wardrobe_camel_coat_1797558479454.jpg",
    likes: 42,
    savedByMe: true,
    createdAt: "2026-12-17T09:15:00.000Z",
  },
  {
    id: "feed-monochrome-commute",
    title: "Warm Espresso Leather & Knit Pairing",
    caption:
      "Tonal dark neutrals anchored by a structured pebbled leather tote and storm-welt Chelsea boots.",
    authorName: "Julian Mercer",
    authorHandle: "@jmercer",
    occasion: "Everyday",
    weatherNote: "56°F · Partly Cloudy",
    itemIds: [
      "starter-merino-knit",
      "starter-indigo-denim",
      "starter-chelsea-boots",
      "starter-espresso-tote",
    ],
    coverImageUrl: "/src/assets/images/wardrobe_leather_tote_1797558481271.jpg",
    likes: 29,
    createdAt: "2026-12-16T15:40:00.000Z",
  },
  {
    id: "feed-tailored-gallery",
    title: "Gallery Afternoon Layers",
    caption:
      "Clean ivory shirting paired with dark indigo and tortoiseshell frames for sunny winter light.",
    authorName: "Naomi Lin",
    authorHandle: "@naomilin",
    occasion: "Weekend Walk",
    weatherNote: "60°F · Sunny",
    itemIds: [
      "starter-ivory-oxford",
      "starter-indigo-denim",
      "starter-sunglasses",
      "starter-field-watch",
    ],
    coverImageUrl: "/src/assets/images/wardrobe_white_oxford_1797558479786.jpg",
    likes: 37,
    createdAt: "2026-12-15T12:10:00.000Z",
  },
  {
    id: "feed-rain-ready-edit",
    title: "Storm-Welt Commute Edit",
    caption:
      "Heavy selvedge cuffs meeting matte calfskin boots with a vintage steel watch finish.",
    authorName: "Soren Lindqvist",
    authorHandle: "@sorenl",
    occasion: "Travel",
    weatherNote: "46°F · Light Breeze",
    itemIds: [
      "starter-indigo-denim",
      "starter-chelsea-boots",
      "starter-field-watch",
    ],
    coverImageUrl: "/src/assets/images/wardrobe_leather_boots_1797558481918.jpg",
    likes: 18,
    createdAt: "2026-12-14T18:05:00.000Z",
  },
];
