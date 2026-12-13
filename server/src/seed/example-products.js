/**
 * Adds example products on top of the current catalogue.
 * Safe to run many times: it upserts by slug and never deletes orders, users or reviews.
 *
 *   cd server && node src/seed/example-products.js
 */
import { connectDB, disconnectDB } from '../db.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import User from '../models/User.js';

const sh = (label, value) => ({ label, value });

const PHOTOS = {
  shirt: '/images/products/mens-oxford-shirt.jpg',
  trousers: '/images/products/mens-chino-trousers.jpg',
  dress: '/images/products/womens-slip-dress.jpg',
  blouse: '/images/products/womens-linen-blouse.jpg',
  speaker: '/images/products/bt-speaker.jpg',
  headphones: '/images/products/anc-headphones.jpg',
  phone: '/images/products/smartphone-graphite.jpg',
  phone2: '/images/products/smartphone-champagne.jpg',
  ultrabook: '/images/products/ultrabook-silver.jpg',
  creator: '/images/products/creator-laptop.jpg',
  sneakers: '/images/products/run-sneakers.jpg',
  loafers: '/images/products/leather-loafers.jpg',
  watch: '/images/products/leather-watch.jpg',
  chrono: '/images/products/chrono-watch.jpg',
  serum: '/images/products/glow-serum.jpg',
  lipstick: '/images/products/matte-lipstick.jpg',
  cookware: '/images/products/copper-cookware.jpg',
  kettle: '/images/products/pour-over-kettle.jpg',
  chair: '/images/products/oak-lounge-chair.jpg',
  sofa: '/images/products/linen-sofa.jpg',
  yoga: '/images/products/yoga-mat.jpg',
  dumbbell: '/images/products/dumbbell-set.jpg',
  bag: '/images/products/weekender-bag.jpg',
  sunglasses: '/images/products/aviator-sunglasses.jpg',
};

export const exampleProducts = [
  /* ---------- Men's Fashion ---------- */
  {
    name: 'Meridian Linen Shirt',
    slug: 'meridian-linen-shirt',
    brand: 'Meridian',
    category: "Men's Fashion",
    subcategory: 'Shirts',
    price: 2199,
    mrp: 3299,
    images: [PHOTOS.shirt],
    colors: [
      { name: 'Sand', hex: '#D8C9AE' },
      { name: 'White', hex: '#F3F2EE' },
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    stock: 26,
    badge: 'New',
    isNewArrival: true,
    tags: ['linen', 'shirt', 'summer'],
    description:
      'A washed linen shirt that keeps its shape. Cut straight with a soft collar, so it works over a tee or under a jacket.',
    highlights: ['100% washed linen', 'Straight fit', 'Half placket', 'Machine wash cold'],
    specs: [sh('Material', '100% linen'), sh('Fit', 'Straight'), sh('Collar', 'Soft point'), sh('Care', 'Machine wash cold')],
  },
  {
    name: 'Atlas Denim Jacket',
    slug: 'atlas-denim-jacket',
    brand: 'Atlas',
    category: "Men's Fashion",
    subcategory: 'Jackets',
    price: 3999,
    mrp: 5999,
    images: [PHOTOS.trousers],
    colors: [{ name: 'Indigo', hex: '#31476B' }],
    sizes: ['S', 'M', 'L', 'XL'],
    stock: 14,
    isBestSeller: true,
    tags: ['denim', 'jacket', 'layer'],
    description: 'Mid-weight denim with a boxy body and a short length. Fades the way you want it to.',
    highlights: ['13 oz denim', 'Boxy fit', 'Metal buttons', 'Six pockets'],
    specs: [sh('Material', '100% cotton denim'), sh('Fit', 'Boxy'), sh('Weight', '13 oz'), sh('Closure', 'Button front')],
  },

  /* ---------- Women's Fashion ---------- */
  {
    name: 'Luna Wrap Midi Dress',
    slug: 'luna-wrap-midi-dress',
    brand: 'Luna',
    category: "Women's Fashion",
    subcategory: 'Dresses',
    price: 3299,
    mrp: 4799,
    images: [PHOTOS.dress],
    colors: [
      { name: 'Sage', hex: '#9AA98F' },
      { name: 'Rust', hex: '#A45A3C' },
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock: 21,
    isFeatured: true,
    tags: ['dress', 'wrap', 'midi'],
    description: 'A true wrap with a tie waist and a midi hem. The fabric drapes without clinging.',
    highlights: ['Soft crepe', 'True wrap tie', 'Midi length', 'Side pocket'],
    specs: [sh('Material', 'Polyester crepe'), sh('Length', 'Midi'), sh('Closure', 'Tie waist'), sh('Lining', 'Part lined')],
  },
  {
    name: 'Luna Cotton Trousers',
    slug: 'luna-cotton-trousers',
    brand: 'Luna',
    category: "Women's Fashion",
    subcategory: 'Trousers',
    price: 2499,
    mrp: 3499,
    images: [PHOTOS.blouse],
    colors: [
      { name: 'Off white', hex: '#EFEAE0' },
      { name: 'Olive', hex: '#5F6552' },
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock: 17,
    tags: ['trousers', 'cotton', 'straight'],
    description: 'Straight-leg cotton trousers with a high rise and a clean front.',
    highlights: ['Cotton twill', 'High rise', 'Straight leg', 'Two pockets'],
    specs: [sh('Material', '100% cotton'), sh('Rise', 'High'), sh('Fit', 'Straight'), sh('Leg', 'Full length')],
  },

  /* ---------- Electronics ---------- */
  {
    name: 'Kova Soundbar Mini',
    slug: 'kova-soundbar-mini',
    brand: 'Kova',
    category: 'Electronics',
    subcategory: 'Audio',
    price: 6999,
    mrp: 9999,
    images: [PHOTOS.speaker],
    colors: [{ name: 'Graphite', hex: '#2B2B2B' }],
    stock: 0,
    badge: 'Sold out',
    tags: ['soundbar', 'tv', 'audio'],
    description: 'A compact soundbar that clears up speech on TV and adds body to music.',
    highlights: ['2.1 channel', 'Bluetooth 5.3', 'HDMI ARC', 'Wall mount included'],
    specs: [sh('Channels', '2.1'), sh('Power', '80 W'), sh('Connection', 'Bluetooth 5.3, HDMI'), sh('Length', '60 cm')],
  },
  {
    name: 'Kova Studio Earbuds',
    slug: 'kova-studio-earbuds',
    brand: 'Kova',
    category: 'Electronics',
    subcategory: 'Audio',
    price: 4499,
    mrp: 6499,
    images: [PHOTOS.headphones],
    colors: [
      { name: 'Ink', hex: '#171717' },
      { name: 'Cloud', hex: '#E4E4E4' },
    ],
    stock: 2,
    isBestSeller: true,
    tags: ['earbuds', 'anc', 'audio'],
    description: 'In-ear buds with active noise control and a case that charges on any pad.',
    highlights: ['Active noise control', '8 hours plus 24 in the case', 'USB-C and wireless charging', 'IPX4'],
    specs: [sh('Battery', '8 h + 24 h'), sh('Noise control', 'Active'), sh('Water', 'IPX4'), sh('Charging', 'USB-C, Qi')],
  },

  /* ---------- Smartphones ---------- */
  {
    name: 'Nova X1 Lite',
    slug: 'nova-x1-lite',
    brand: 'Nova',
    category: 'Smartphones',
    subcategory: 'Android',
    price: 24999,
    mrp: 29999,
    images: [PHOTOS.phone],
    colors: [
      { name: 'Graphite', hex: '#2B2B2B' },
      { name: 'Sage', hex: '#9AA98F' },
    ],
    storage: ['128 GB', '256 GB'],
    stock: 22,
    isBestSeller: true,
    tags: ['phone', 'android', 'midrange'],
    description: 'A clean phone with a big screen, two useful cameras and two days of battery.',
    highlights: ['6.4 inch AMOLED 120 Hz', '50 MP main camera', '5,000 mAh battery', '3 years of updates'],
    specs: [sh('Display', '6.4 inch AMOLED'), sh('Refresh', '120 Hz'), sh('Battery', '5,000 mAh'), sh('Storage', '128 GB / 256 GB')],
  },
  {
    name: 'Nova X1 Max',
    slug: 'nova-x1-max',
    brand: 'Nova',
    category: 'Smartphones',
    subcategory: 'Android',
    price: 54999,
    mrp: 64999,
    images: [PHOTOS.phone2],
    colors: [{ name: 'Champagne', hex: '#D9C7A6' }],
    storage: ['256 GB', '512 GB'],
    stock: 7,
    isFeatured: true,
    tags: ['phone', 'flagship', 'camera'],
    description: 'The big Nova. Three cameras, a bright screen and fast charging.',
    highlights: ['6.7 inch LTPO', 'Triple 50 MP camera', '80 W charging', 'IP68'],
    specs: [sh('Display', '6.7 inch LTPO'), sh('Cameras', '50 + 48 + 12 MP'), sh('Battery', '5,200 mAh'), sh('Water', 'IP68')],
  },

  /* ---------- Laptops ---------- */
  {
    name: 'Strata Air 14',
    slug: 'strata-air-14',
    brand: 'Strata',
    category: 'Laptops',
    subcategory: 'Ultrabook',
    price: 74999,
    mrp: 89999,
    images: [PHOTOS.ultrabook],
    colors: [{ name: 'Silver', hex: '#C9CDD2' }],
    storage: ['512 GB', '1 TB'],
    stock: 9,
    tags: ['laptop', 'ultrabook', 'thin'],
    description: 'A thin laptop for writing, browsing and calls. Quiet under normal load.',
    highlights: ['14 inch 2.8K screen', '16 GB memory', '18 hour battery', '1.2 kg'],
    specs: [sh('Screen', '14 inch 2.8K'), sh('Memory', '16 GB'), sh('Battery', '18 h'), sh('Weight', '1.2 kg')],
  },
  {
    name: 'Strata Creator 14',
    slug: 'strata-creator-14',
    brand: 'Strata',
    category: 'Laptops',
    subcategory: 'Workstation',
    price: 94999,
    mrp: 109999,
    images: [PHOTOS.creator],
    colors: [{ name: 'Graphite', hex: '#2B2B2B' }],
    storage: ['1 TB'],
    stock: 4,
    isFeatured: true,
    tags: ['laptop', 'creator', 'editing'],
    description: 'Built for video and photo work: colour-true screen, more memory and a card reader.',
    highlights: ['14 inch mini LED', '32 GB memory', 'Dedicated graphics', 'SD card reader'],
    specs: [sh('Screen', '14 inch mini LED'), sh('Memory', '32 GB'), sh('Graphics', 'Dedicated 8 GB'), sh('Ports', 'USB-C x3, SD')],
  },

  /* ---------- Footwear ---------- */
  {
    name: 'Terra Court Sneakers',
    slug: 'terra-court-sneakers',
    brand: 'Terra',
    category: 'Footwear',
    subcategory: 'Sneakers',
    price: 3299,
    mrp: 4599,
    images: [PHOTOS.sneakers],
    colors: [
      { name: 'White', hex: '#F3F2EE' },
      { name: 'Ink', hex: '#171717' },
    ],
    sizes: ['6', '7', '8', '9', '10', '11'],
    stock: 25,
    isBestSeller: true,
    tags: ['sneakers', 'court', 'leather'],
    description: 'A low court shoe in soft leather with a flat rubber sole.',
    highlights: ['Full grain leather', 'Cushioned insole', 'Rubber outsole', 'Unisex sizing'],
    specs: [sh('Upper', 'Leather'), sh('Sole', 'Rubber'), sh('Closure', 'Laces'), sh('Fit', 'True to size')],
  },
  {
    name: 'Terra Chelsea Boots',
    slug: 'terra-chelsea-boots',
    brand: 'Terra',
    category: 'Footwear',
    subcategory: 'Boots',
    price: 4999,
    mrp: 6999,
    images: [PHOTOS.loafers],
    colors: [{ name: 'Brown', hex: '#6B4A32' }],
    sizes: ['6', '7', '8', '9', '10', '11'],
    stock: 0,
    badge: 'Sold out',
    tags: ['boots', 'chelsea', 'leather'],
    description: 'Elastic-sided boots in oiled leather with a stacked heel.',
    highlights: ['Oiled leather', 'Elastic side panels', 'Stacked heel', 'Pull tab'],
    specs: [sh('Upper', 'Oiled leather'), sh('Sole', 'Rubber'), sh('Shaft', 'Ankle'), sh('Lining', 'Textile')],
  },

  /* ---------- Watches ---------- */
  {
    name: 'Chronos Field Watch',
    slug: 'chronos-field-watch',
    brand: 'Chronos',
    category: 'Watches',
    subcategory: 'Field',
    price: 7999,
    mrp: 10999,
    images: [PHOTOS.watch],
    colors: [{ name: 'Tan', hex: '#B98A5E' }],
    stock: 12,
    tags: ['watch', 'field', 'leather'],
    description: 'A small field watch with a clear dial and a leather strap you can swap.',
    highlights: ['38 mm case', 'Sapphire glass', '100 m water resistance', 'Quick release strap'],
    specs: [sh('Case', '38 mm steel'), sh('Glass', 'Sapphire'), sh('Water', '100 m'), sh('Movement', 'Quartz')],
  },
  {
    name: 'Chronos Titanium Automatic',
    slug: 'chronos-titanium-automatic',
    brand: 'Chronos',
    category: 'Watches',
    subcategory: 'Automatic',
    price: 22999,
    mrp: 29999,
    images: [PHOTOS.chrono],
    colors: [{ name: 'Silver', hex: '#C9CDD2' }],
    stock: 5,
    isFeatured: true,
    tags: ['watch', 'automatic', 'titanium'],
    description: 'A light titanium case with an automatic movement and 72 hours of reserve.',
    highlights: ['Titanium case', 'Automatic movement', '72 hour reserve', 'Exhibition back'],
    specs: [sh('Case', '40 mm titanium'), sh('Movement', 'Automatic'), sh('Reserve', '72 h'), sh('Water', '200 m')],
  },

  /* ---------- Beauty ---------- */
  {
    name: 'Gioia Vitamin C Serum',
    slug: 'gioia-vitamin-c-serum',
    brand: 'Gioia',
    category: 'Beauty',
    subcategory: 'Skincare',
    price: 1199,
    mrp: 1599,
    images: [PHOTOS.serum],
    stock: 33,
    isBestSeller: true,
    tags: ['serum', 'vitamin c', 'skincare'],
    description: 'A 10% vitamin C serum with ferulic acid. Light, and it sinks in fast.',
    highlights: ['10% vitamin C', 'Fragrance free', '30 ml pump', 'For all skin types'],
    specs: [sh('Volume', '30 ml'), sh('Key ingredient', 'Vitamin C 10%'), sh('Skin type', 'All'), sh('Fragrance', 'None')],
  },
  {
    name: 'Gioia Velvet Lip Tint',
    slug: 'gioia-velvet-lip-tint',
    brand: 'Gioia',
    category: 'Beauty',
    subcategory: 'Makeup',
    price: 699,
    mrp: 999,
    images: [PHOTOS.lipstick],
    colors: [
      { name: 'Rose', hex: '#B0575F' },
      { name: 'Brick', hex: '#9C4A38' },
    ],
    stock: 40,
    tags: ['lip', 'tint', 'makeup'],
    description: 'A soft lip tint that wears like a stain and does not dry the lips.',
    highlights: ['Weightless tint', 'Buildable colour', 'Vitamin E', '6 ml'],
    specs: [sh('Volume', '6 ml'), sh('Finish', 'Velvet'), sh('Wear', '6 h'), sh('Free from', 'Parabens')],
  },

  /* ---------- Home & Kitchen ---------- */
  {
    name: 'Hearth Cast Iron Skillet',
    slug: 'hearth-cast-iron-skillet',
    brand: 'Hearth',
    category: 'Home & Kitchen',
    subcategory: 'Cookware',
    price: 2299,
    mrp: 3299,
    images: [PHOTOS.cookware],
    stock: 19,
    tags: ['skillet', 'cast iron', 'cooking'],
    description: 'A pre-seasoned 26 cm skillet that gets better with every use.',
    highlights: ['Pre-seasoned', '26 cm', 'Oven safe', 'Works on induction'],
    specs: [sh('Size', '26 cm'), sh('Material', 'Cast iron'), sh('Induction', 'Yes'), sh('Oven safe', 'Yes')],
  },
  {
    name: 'Hearth Stoneware Dinner Set',
    slug: 'hearth-stoneware-dinner-set',
    brand: 'Hearth',
    category: 'Home & Kitchen',
    subcategory: 'Dining',
    price: 3499,
    mrp: 4999,
    images: [PHOTOS.kettle],
    stock: 11,
    isNewArrival: true,
    tags: ['dinner set', 'stoneware', 'dining'],
    description: 'Twelve pieces of glazed stoneware for four people. Dishwasher and microwave safe.',
    highlights: ['12 pieces for 4', 'Glazed stoneware', 'Dishwasher safe', 'Microwave safe'],
    specs: [sh('Pieces', '12'), sh('People', '4'), sh('Material', 'Stoneware'), sh('Dishwasher', 'Yes')],
  },

  /* ---------- Furniture ---------- */
  {
    name: 'Folde Oak Side Table',
    slug: 'folde-oak-side-table',
    brand: 'Folde',
    category: 'Furniture',
    subcategory: 'Tables',
    price: 6999,
    mrp: 9499,
    images: [PHOTOS.chair],
    stock: 8,
    tags: ['table', 'oak', 'living room'],
    description: 'A small oak table that fits beside a sofa or a bed. Assembles in five minutes.',
    highlights: ['Solid oak top', '45 cm round', 'Flat pack, 5 minute build', 'Felt feet'],
    specs: [sh('Material', 'Solid oak'), sh('Diameter', '45 cm'), sh('Height', '52 cm'), sh('Assembly', '5 minutes')],
  },
  {
    name: 'Folde Linen Sofa',
    slug: 'folde-linen-sofa',
    brand: 'Folde',
    category: 'Furniture',
    subcategory: 'Sofas',
    price: 34999,
    mrp: 44999,
    images: [PHOTOS.sofa],
    colors: [
      { name: 'Oat', hex: '#D8CBB6' },
      { name: 'Slate', hex: '#5C6470' },
    ],
    stock: 3,
    isFeatured: true,
    tags: ['sofa', 'linen', 'three seater'],
    description: 'A three seater with a deep seat and washable linen covers.',
    highlights: ['Three seater', 'Washable covers', 'Kiln dried frame', '10 year frame warranty'],
    specs: [sh('Seats', '3'), sh('Cover', 'Washable linen'), sh('Frame', 'Kiln dried wood'), sh('Warranty', '10 years')],
  },

  /* ---------- Sports ---------- */
  {
    name: 'Aero Pro Yoga Mat',
    slug: 'aero-pro-yoga-mat',
    brand: 'Aero',
    category: 'Sports',
    subcategory: 'Yoga',
    price: 1999,
    mrp: 2799,
    images: [PHOTOS.yoga],
    colors: [
      { name: 'Forest', hex: '#3F5B48' },
      { name: 'Clay', hex: '#A9715B' },
    ],
    stock: 28,
    tags: ['yoga', 'mat', 'home workout'],
    description: 'A 6 mm mat with good grip when your hands are wet.',
    highlights: ['6 mm thick', 'Non-slip both sides', '183 x 68 cm', 'Carry strap'],
    specs: [sh('Thickness', '6 mm'), sh('Size', '183 x 68 cm'), sh('Material', 'TPE'), sh('Weight', '1.1 kg')],
  },
  {
    name: 'Aero Adjustable Dumbbells',
    slug: 'aero-adjustable-dumbbells',
    brand: 'Aero',
    category: 'Sports',
    subcategory: 'Fitness',
    price: 5499,
    mrp: 7499,
    images: [PHOTOS.dumbbell],
    stock: 10,
    tags: ['dumbbell', 'weights', 'home gym'],
    description: 'One pair of dumbbells that goes from 2.5 kg to 12.5 kg with a twist.',
    highlights: ['2.5 to 12.5 kg each', 'Twist to change', 'Rubber coated plates', 'Storage tray'],
    specs: [sh('Range', '2.5-12.5 kg'), sh('Adjust', 'Twist dial'), sh('Plate', 'Rubber coated'), sh('Tray', 'Included')],
  },

  /* ---------- Accessories ---------- */
  {
    name: 'Sable Leather Belt',
    slug: 'sable-leather-belt',
    brand: 'Sable',
    category: 'Accessories',
    subcategory: 'Belts',
    price: 1499,
    mrp: 1999,
    images: [PHOTOS.bag],
    colors: [
      { name: 'Tan', hex: '#B98A5E' },
      { name: 'Black', hex: '#171717' },
    ],
    sizes: ['30', '32', '34', '36', '38'],
    stock: 30,
    tags: ['belt', 'leather', 'formal'],
    description: 'Full grain leather with a brushed steel buckle.',
    highlights: ['Full grain leather', '35 mm width', 'Brushed buckle', 'Five holes'],
    specs: [sh('Material', 'Full grain leather'), sh('Width', '35 mm'), sh('Buckle', 'Brushed steel'), sh('Made in', 'India')],
  },
  {
    name: 'Vantage Round Sunglasses',
    slug: 'vantage-round-sunglasses',
    brand: 'Vantage',
    category: 'Accessories',
    subcategory: 'Eyewear',
    price: 2799,
    mrp: 3999,
    images: [PHOTOS.sunglasses],
    colors: [{ name: 'Tortoise', hex: '#6B4A32' }],
    stock: 16,
    tags: ['sunglasses', 'uv', 'round'],
    description: 'Light round frames with polarised lenses and 100% UV cover.',
    highlights: ['Polarised lenses', '100% UV400', 'Light acetate frame', 'Hard case'],
    specs: [sh('Frame', 'Acetate'), sh('Lens', 'Polarised'), sh('UV', '400'), sh('Case', 'Hard case')],
  },

  /* ---------- Lifestyle ---------- */
  {
    name: 'Hearth Ceramic Vase',
    slug: 'hearth-ceramic-vase',
    brand: 'Hearth',
    category: 'Lifestyle',
    subcategory: 'Decor',
    price: 1899,
    mrp: 2599,
    images: [PHOTOS.cookware],
    colors: [{ name: 'Sand', hex: '#D8C9AE' }],
    stock: 15,
    isNewArrival: true,
    tags: ['vase', 'decor', 'ceramic'],
    description: 'A hand-thrown vase with a matte glaze that suits cut stems or dried branches.',
    highlights: ['Hand thrown', 'Matte glaze', '24 cm tall', 'Water tight'],
    specs: [sh('Height', '24 cm'), sh('Material', 'Stoneware'), sh('Finish', 'Matte glaze'), sh('Water tight', 'Yes')],
  },
];

/** One variant per colour and size, the same way the main seed builds them. */
function buildVariants(p) {
  const out = [];
  const colors = p.colors?.length ? p.colors : [null];
  const sizes = p.sizes?.length ? p.sizes : [null];
  const per = Math.max(1, Math.floor((p.stock || 1) / (colors.length * sizes.length)));
  for (const c of colors) {
    for (const s of sizes) {
      out.push({
        color: c?.name || '',
        colorHex: c?.hex || '',
        size: s || '',
        stock: p.stock === 0 ? 0 : per,
        priceDelta: 0,
      });
    }
  }
  return out;
}

const REVIEW_PHOTOS = [
  {
    slug: 'luna-wrap-midi-dress',
    rating: 5,
    title: 'Fits well and the colour is true',
    body: 'Wore it to a small wedding. The tie stays put and the fabric does not cling. Adding two photos I took at home.',
    images: [PHOTOS.dress, PHOTOS.blouse],
  },
  {
    slug: 'kova-studio-earbuds',
    rating: 4,
    title: 'Good noise control for the price',
    body: 'Very good on the metro. The case is light. Photo shows the size next to the phone.',
    images: [PHOTOS.headphones],
  },
  {
    slug: 'terra-court-sneakers',
    rating: 5,
    title: 'Soft leather, no break in',
    body: 'Wore them all day on the first day. True to size. Photo added.',
    images: [PHOTOS.sneakers],
  },
  {
    slug: 'hearth-cast-iron-skillet',
    rating: 4,
    title: 'Heavy, as it should be',
    body: 'Seasoned it twice more and now nothing sticks. Photo after three weeks of use.',
    images: [PHOTOS.cookware],
  },
];

async function run() {
  await connectDB({ quiet: false });

  let added = 0;
  let updated = 0;
  const saved = [];

  for (const p of exampleProducts) {
    const doc = {
      ...p,
      variants: buildVariants(p),
      isActive: true,
      isNewArrival: p.isNewArrival ?? false,
      isBestSeller: p.isBestSeller ?? false,
      isFeatured: p.isFeatured ?? false,
      sold: p.sold ?? 40,
    };
    const existing = await Product.findOne({ slug: p.slug });
    if (existing) {
      existing.set(doc);
      await existing.save();
      updated += 1;
      saved.push(existing);
    } else {
      saved.push(await Product.create(doc));
    }
    if (!existing) added += 1;
  }
  console.log(`[examples] products added ${added}, updated ${updated}`);

  // Reviews with photos, so the "With photos" filter has something to show.
  const reviewers = await User.find({ email: /^reviewer\d+@novamart\.example$/ }).limit(10);
  let reviews = 0;
  if (reviewers.length) {
    for (const [i, r] of REVIEW_PHOTOS.entries()) {
      const product = saved.find((p) => p.slug === r.slug);
      const user = reviewers[i % reviewers.length];
      if (!product || !user) continue;
      const exists = await Review.findOne({ product: product._id, user: user._id });
      if (exists) continue;
      await Review.create({
        product: product._id,
        user: user._id,
        name: user.name,
        rating: r.rating,
        title: r.title,
        body: r.body,
        images: r.images,
        verifiedPurchase: true,
      });
      await Review.recalculate(product._id);
      reviews += 1;
    }
  } else {
    console.log('[examples] no reviewer accounts found, photo reviews skipped');
  }

  const total = await Product.countDocuments({ isActive: true });
  const outOfStock = await Product.countDocuments({ isActive: true, stock: 0 });
  console.log(`[examples] reviews with photos ${reviews}`);
  console.log(`[examples] catalogue now ${total} products, ${outOfStock} out of stock`);

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('[examples] failed', err);
  try {
    await disconnectDB();
  } catch {}
  process.exit(1);
});
