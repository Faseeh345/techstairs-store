import type { Catalog, Category, Product, ProductVariation } from "./types";
import { CONDITIONS, type Condition } from "./grading";

const CONDITION_FACTOR: Record<Condition, number> = { Pristine: 1, Good: 0.9, Fair: 0.81 };
const CONDITION_BATTERY: Record<Condition, number> = { Pristine: 96, Good: 90, Fair: 84 };

interface DemoSpec {
  id: number;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: { slug: string; name: string };
  basePrice: number;
  newPrice: number;
  storage: [string, number][];
  colors: string[];
  shortDescription: string;
  description: string[];
  highlights: string[];
  featured?: boolean;
  hasBattery?: boolean;
  /** "storage|color|condition" keys that are not stocked at all. */
  missing?: string[];
  /** "storage|color|condition" keys that exist but are sold out. */
  soldOut?: string[];
}

const CATEGORIES: Record<string, { slug: string; name: string }> = {
  laptops: { slug: "laptops", name: "Laptops" },
  smartphones: { slug: "smartphones", name: "Smartphones" },
  tablets: { slug: "tablets", name: "Tablets" },
  accessories: { slug: "accessories", name: "Accessories" },
};

function roundPrice(value: number) {
  return Math.round(value / 5) * 5 - 1;
}

function buildProduct(spec: DemoSpec): Product {
  const variations: ProductVariation[] = [];
  let index = 0;
  for (const [storage, storageExtra] of spec.storage) {
    for (const color of spec.colors) {
      for (const condition of CONDITIONS) {
        const key = `${storage}|${color}|${condition}`;
        index += 1;
        if (spec.missing?.includes(key)) continue;
        const soldOut = spec.soldOut?.includes(key);
        const stock = soldOut ? 0 : ((spec.id + index * 7) % 9) + 1;
        variations.push({
          id: spec.id * 1000 + index,
          sku: [
            spec.sku,
            storage.replace(/\s+/g, ""),
            color.replace(/\s+/g, "-"),
            condition,
          ]
            .join("-")
            .toUpperCase(),
          price: roundPrice((spec.basePrice + storageExtra) * CONDITION_FACTOR[condition]),
          compareAtPrice: spec.newPrice + storageExtra * 1.4,
          stockQuantity: stock,
          inStock: stock > 0,
          attributes: { storage, color, condition },
          batteryHealth:
            spec.hasBattery === false ? null : CONDITION_BATTERY[condition] - (index % 3),
          image: null,
        });
      }
    }
  }
  const prices = variations.map((v) => v.price);
  return {
    id: spec.id,
    slug: spec.slug,
    sku: spec.sku,
    name: spec.name,
    brand: spec.brand,
    categorySlug: spec.category.slug,
    categoryName: spec.category.name,
    shortDescription: spec.shortDescription,
    description: spec.description,
    highlights: spec.highlights,
    ram: null,
    seoTitle: null,
    images: [],
    attributeOptions: {
      storage: spec.storage.map(([s]) => s),
      color: spec.colors,
      condition: [...CONDITIONS],
    },
    variations,
    priceRange: { min: Math.min(...prices), max: Math.max(...prices) },
    featured: spec.featured ?? false,
  };
}

const SPECS: DemoSpec[] = [
  {
    id: 101,
    slug: "apple-macbook-pro-14-m3",
    sku: "TS-MBP14-M3",
    name: "Apple MacBook Pro 14\" M3 (2023)",
    brand: "Apple",
    category: CATEGORIES.laptops,
    basePrice: 1149,
    newPrice: 1699,
    storage: [
      ["512GB", 0],
      ["1TB", 160],
    ],
    colors: ["Space Grey", "Silver"],
    shortDescription:
      "Apple's M3 chip, a stunning Liquid Retina XDR display and up to 22 hours of battery – professionally refurbished and tested in the UK.",
    description: [
      "The 14-inch MacBook Pro with M3 combines desktop-class performance with a silent, efficient design. Every unit is inspected across 40+ checkpoints, data-wiped to NCSC guidance and reset to the latest macOS.",
      "Ships with a compatible USB-C charger. UK keyboard layout.",
    ],
    highlights: [
      "Apple M3 8-core CPU, 10-core GPU, 8GB unified memory",
      "14.2\" Liquid Retina XDR display, up to 1,600 nits HDR",
      "Up to 22 hours battery life",
      "UK keyboard layout, 3× Thunderbolt, HDMI, SDXC, MagSafe 3",
    ],
    featured: true,
    missing: ["1TB|Silver|Fair"],
    soldOut: ["1TB|Space Grey|Pristine"],
  },
  {
    id: 102,
    slug: "lenovo-thinkpad-x1-carbon-gen-11",
    sku: "TS-X1C-G11",
    name: "Lenovo ThinkPad X1 Carbon Gen 11",
    brand: "Lenovo",
    category: CATEGORIES.laptops,
    basePrice: 849,
    newPrice: 1749,
    storage: [
      ["256GB", 0],
      ["512GB", 70],
      ["1TB", 150],
    ],
    colors: ["Deep Black"],
    shortDescription:
      "The ultralight business icon: 13th-gen Intel Core i7, 14\" WUXGA display and legendary ThinkPad keyboard, weighing just 1.12kg.",
    description: [
      "A carbon-fibre business laptop built for life on the move. Each X1 Carbon is stress-tested, has its keyboard and ports checked individually and ships with a fresh Windows 11 Pro licence.",
    ],
    highlights: [
      "Intel Core i7-1365U vPro, 16GB LPDDR5 RAM",
      "14\" WUXGA IPS anti-glare display",
      "Windows 11 Pro, UK backlit keyboard",
      "MIL-STD-810H tested, 1.12kg",
    ],
    featured: true,
    missing: ["1TB|Deep Black|Fair"],
  },
  {
    id: 103,
    slug: "apple-iphone-15-pro",
    sku: "TS-IP15P",
    name: "Apple iPhone 15 Pro",
    brand: "Apple",
    category: CATEGORIES.smartphones,
    basePrice: 629,
    newPrice: 999,
    storage: [
      ["128GB", 0],
      ["256GB", 80],
      ["512GB", 190],
    ],
    colors: ["Natural Titanium", "Black Titanium", "Blue Titanium"],
    shortDescription:
      "Titanium design, A17 Pro chip and a 48MP main camera. Unlocked for every UK network.",
    description: [
      "Every iPhone is unlocked, fully functional and checked for Face ID, cameras, speakers and cellular connectivity before dispatch.",
    ],
    highlights: [
      "A17 Pro chip with 6-core GPU",
      "48MP main camera, 3× telephoto",
      "USB-C with USB 3 speeds",
      "Unlocked – works on EE, O2, Vodafone, Three and more",
    ],
    featured: true,
    missing: ["512GB|Blue Titanium|Pristine", "512GB|Natural Titanium|Fair"],
    soldOut: ["128GB|Black Titanium|Pristine"],
  },
  {
    id: 104,
    slug: "samsung-galaxy-s24",
    sku: "TS-SGS24",
    name: "Samsung Galaxy S24",
    brand: "Samsung",
    category: CATEGORIES.smartphones,
    basePrice: 429,
    newPrice: 799,
    storage: [
      ["128GB", 0],
      ["256GB", 50],
    ],
    colors: ["Onyx Black", "Marble Grey", "Cobalt Violet"],
    shortDescription: "Compact flagship with Galaxy AI, a 120Hz display and 7 years of OS updates.",
    description: ["Unlocked and network-tested. Supplied with a USB-C cable."],
    highlights: [
      "6.2\" Dynamic AMOLED 2X, 120Hz",
      "50MP triple camera",
      "Galaxy AI features",
      "Unlocked for all UK networks",
    ],
  },
  {
    id: 105,
    slug: "apple-ipad-air-11-m2",
    sku: "TS-IPADAIR-M2",
    name: "Apple iPad Air 11\" M2 (Wi-Fi)",
    brand: "Apple",
    category: CATEGORIES.tablets,
    basePrice: 469,
    newPrice: 599,
    storage: [
      ["128GB", 0],
      ["256GB", 90],
    ],
    colors: ["Space Grey", "Blue", "Starlight"],
    shortDescription: "M2 performance in a light, colourful design with Apple Pencil Pro support.",
    description: ["Screen, Touch ID, cameras and speakers individually tested."],
    highlights: ["Apple M2 chip", "11\" Liquid Retina display", "Touch ID", "Apple Pencil Pro support"],
    featured: true,
  },
  {
    id: 106,
    slug: "dell-xps-13-9340",
    sku: "TS-XPS13-9340",
    name: "Dell XPS 13 (9340)",
    brand: "Dell",
    category: CATEGORIES.laptops,
    basePrice: 799,
    newPrice: 1299,
    storage: [
      ["512GB", 0],
      ["1TB", 110],
    ],
    colors: ["Platinum", "Graphite"],
    shortDescription: "Intel Core Ultra 7, edge-to-edge 13.4\" display and a precision-machined aluminium body.",
    description: ["Fresh Windows 11 Home install. Ships with a 60W USB-C charger."],
    highlights: ["Intel Core Ultra 7 155H, 16GB RAM", "13.4\" FHD+ InfinityEdge display", "Windows 11 Home", "1.19kg"],
  },
  {
    id: 107,
    slug: "apple-airpods-pro-2-usb-c",
    sku: "TS-APP2-USBC",
    name: "Apple AirPods Pro (2nd gen, USB-C)",
    brand: "Apple",
    category: CATEGORIES.accessories,
    basePrice: 139,
    newPrice: 229,
    storage: [["Standard", 0]],
    colors: ["White"],
    shortDescription: "Active Noise Cancellation, Adaptive Audio and a USB-C MagSafe case.",
    description: ["New ear tips included in every box for hygiene."],
    highlights: ["Active Noise Cancellation", "Adaptive Audio", "USB-C MagSafe charging case", "New ear tips included"],
  },
];

export const DEMO_PRODUCTS: Product[] = SPECS.map(buildProduct);

export const DEMO_CATEGORIES: Category[] = Object.values(CATEGORIES).map((c, i) => ({
  id: i + 1,
  slug: c.slug,
  name: c.name,
  count: DEMO_PRODUCTS.filter((p) => p.categorySlug === c.slug).length,
}));

export const DEMO_CATALOG: Catalog = {
  source: "demo",
  categories: DEMO_CATEGORIES,
  products: DEMO_PRODUCTS,
};
