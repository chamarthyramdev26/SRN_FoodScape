/**
 * PHASE 1 SAMPLE DATA
 * -------------------
 * Strictly separated from future Supabase integration.
 * Replace with live Supabase queries in Phase 2.
 */

export const BRAND_INFO = {
  name: 'SRN FOODSCAPE',
  acronymMeaning: 'Snacks • Refresh • Nibbles',
  tagline: 'BIG FLAVOURS. BOLD REFRESHMENT.',
  pickupLocation: 'VIT-AP Main Gate',
  supportPhone: '+91 98765 43210',
  supportEmail: 'hello@srnfoodscape.in',
  operatingHours: '08:00 AM – 10:30 PM Daily',
};

export const CATEGORIES = [
  { id: 'all', name: 'All Items', slug: 'all', description: 'Everything fresh from our kitchen' },
  { id: 'snacks', name: 'Snacks', slug: 'snacks', description: 'Crispy, spicy & satisfying bites' },
  { id: 'refresh', name: 'Refresh', slug: 'refresh', description: 'Chilled coolers, shakes & brews' },
  { id: 'nibbles', name: 'Nibbles', slug: 'nibbles', description: 'Quick munchies between classes' },
  { id: 'combos', name: 'Value Combos', slug: 'combos', description: 'Paired snacks + bold drinks' },
];

export const MENU_ITEMS = [
  {
    id: 'srn-01',
    name: 'Peri-Peri Crunch Fries',
    category: 'snacks',
    price: 99,
    prepTime: 10,
    rating: 4.8,
    reviewCount: 142,
    isVeg: true,
    isFeatured: true,
    badge: 'Bestseller',
    spiceLevel: 'Medium-Hot',
    calories: '380 kcal',
    shortDescription: 'Double-fried golden fries tossed in house-blended peri-peri dust with garlic aioli.',
    description:
      'Cut fresh and double-fried for maximum crunch, our signature Peri-Peri Crunch Fries are dusted with smoky paprika, bird’s eye chilli, and roasted garlic seasoning. Served piping hot with a creamy house garlic dip.',
    tags: ['Crispy', 'Spicy', 'Campus Favorite'],
    palette: { bg: '#D71920', accent: '#E9B84C', icon: 'flame' },
    addons: [
      { id: 'add-cheese', name: 'Melted Cheddar Drizzle', price: 30 },
      { id: 'add-dip', name: 'Extra Garlic Aioli', price: 20 },
    ],
  },
  {
    id: 'srn-02',
    name: 'Smoked Chicken Tikka Wrap',
    category: 'snacks',
    price: 159,
    prepTime: 14,
    rating: 4.9,
    reviewCount: 198,
    isVeg: false,
    isFeatured: true,
    badge: 'Chef Special',
    spiceLevel: 'Medium',
    calories: '490 kcal',
    shortDescription: 'Char-grilled chicken tikka, crunchy slaw, and mint-coriander crema in a toasted tortilla.',
    description:
      'Tender chicken pieces marinated in yogurt, Kashmiri chilli, and roasted cumin, grilled to a smoky finish and wrapped in a warm flaky tortilla with pickled onions, crisp lettuce, and cool mint crema.',
    tags: ['High Protein', 'Grilled', 'Filling'],
    palette: { bg: '#171717', accent: '#D71920', icon: 'utensils' },
    addons: [
      { id: 'add-jalapeno', name: 'Pickled Jalapeños', price: 20 },
      { id: 'add-double-meat', name: 'Extra Chicken Tikka', price: 50 },
    ],
  },
  {
    id: 'srn-03',
    name: 'Blood Orange & Mint Fizz',
    category: 'refresh',
    price: 89,
    prepTime: 5,
    rating: 4.7,
    reviewCount: 114,
    isVeg: true,
    isFeatured: true,
    badge: 'Bold Refreshment',
    spiceLevel: 'None',
    calories: '120 kcal',
    shortDescription: 'Sparkling blood orange reduction muddled with fresh garden mint and cracked ice.',
    description:
      'A zesty, ultra-chilled refresher crafted with tangy blood orange syrup, freshly squeezed lime, bruised mint leaves, and sparkling soda over crystal ice.',
    tags: ['Chilled', 'Zero Caffeine', 'Sparkling'],
    palette: { bg: '#D71920', accent: '#F7F0E5', icon: 'cup' },
    addons: [
      { id: 'add-basil-seeds', name: 'Sweet Basil Seeds (Sabja)', price: 15 },
    ],
  },
  {
    id: 'srn-04',
    name: 'Classic Cold Brew Tonic',
    category: 'refresh',
    price: 119,
    prepTime: 5,
    rating: 4.8,
    reviewCount: 87,
    isVeg: true,
    isFeatured: true,
    badge: 'Energy Boost',
    spiceLevel: 'None',
    calories: '65 kcal',
    shortDescription: '18-hour steeped Arabica cold brew layered over chilled citrus tonic water.',
    description:
      'Smooth, chocolatey 18-hour cold-steeped Chikmagalur Arabica poured gently over crisp tonic water and finished with a twist of Valencia orange peel.',
    tags: ['Coffee', 'Low Calorie', 'Refreshing'],
    palette: { bg: '#171717', accent: '#E9B84C', icon: 'coffee' },
    addons: [
      { id: 'add-espresso', name: 'Extra Espresso Shot', price: 35 },
    ],
  },
  {
    id: 'srn-05',
    name: 'Crispy Paneer Popcorn',
    category: 'nibbles',
    price: 129,
    prepTime: 10,
    rating: 4.6,
    reviewCount: 95,
    isVeg: true,
    isFeatured: false,
    badge: 'Crunchy Bite',
    spiceLevel: 'Mild',
    calories: '340 kcal',
    shortDescription: 'Bite-sized spiced malai paneer cubes in a golden panko crust with tangy dip.',
    description:
      'Soft cubes of fresh malai paneer marinated in herb butter and coated in seasoned panko breadcrumbs, fried crisp and served with sweet-chilli mustard dip.',
    tags: ['Veg', 'Shareable', 'Crispy'],
    palette: { bg: '#E9B84C', accent: '#171717', icon: 'sparkles' },
    addons: [
      { id: 'add-peri-dust', name: 'Peri-Peri Seasoning', price: 15 },
    ],
  },
  {
    id: 'srn-06',
    name: 'Loaded Nachos Supreme',
    category: 'nibbles',
    price: 139,
    prepTime: 8,
    rating: 4.7,
    reviewCount: 108,
    isVeg: true,
    isFeatured: false,
    badge: 'Group Pick',
    spiceLevel: 'Mild',
    calories: '420 kcal',
    shortDescription: 'Stone-ground corn tortilla chips topped with warm queso, salsa fresca & jalapeños.',
    description:
      'Crunchy stone-ground corn chips layered with house-made cheddar queso, chunky tomato-cilantro salsa, black olives, and pickled jalapeños.',
    tags: ['Cheesy', 'Shareable', 'Quick'],
    palette: { bg: '#E9B84C', accent: '#D71920', icon: 'layers' },
    addons: [
      { id: 'add-guac', name: 'Herb Avocado Mash', price: 40 },
    ],
  },
  {
    id: 'srn-07',
    name: 'SRN Gate-Side Combo',
    category: 'combos',
    price: 179,
    prepTime: 12,
    rating: 4.9,
    reviewCount: 164,
    isVeg: true,
    isFeatured: true,
    badge: 'Best Value',
    spiceLevel: 'Medium',
    calories: '510 kcal',
    shortDescription: 'Peri-Peri Crunch Fries paired with a chilled Blood Orange & Mint Fizz.',
    description:
      'Our most-ordered campus combo: a full portion of Peri-Peri Crunch Fries with garlic aioli plus an ice-cold Blood Orange & Mint Fizz — ready together at VIT-AP Main Gate.',
    tags: ['Combo', 'Save ₹9', 'Fast Pickup'],
    palette: { bg: '#D71920', accent: '#E9B84C', icon: 'package' },
    addons: [
      { id: 'add-cheese-combo', name: 'Upgrade to Cheesy Fries', price: 30 },
    ],
  },
  {
    id: 'srn-08',
    name: 'Salted Caramel Thick Shake',
    category: 'refresh',
    price: 129,
    prepTime: 6,
    rating: 4.8,
    reviewCount: 79,
    isVeg: true,
    isFeatured: false,
    badge: 'Sweet Chill',
    spiceLevel: 'None',
    calories: '360 kcal',
    shortDescription: 'Velvety vanilla bean ice cream spun with house-burnt salted caramel.',
    description:
      'Rich artisanal vanilla gelato blended thick with slow-simmered sea-salt caramel and topped with crisp caramelised biscuit crumbs.',
    tags: ['Dessert Drink', 'Thick', 'Sweet'],
    palette: { bg: '#171717', accent: '#E9B84C', icon: 'cup' },
    addons: [
      { id: 'add-whip', name: 'Choco Chips Topping', price: 20 },
    ],
  },
];

export const PROMOTIONS = [
  {
    id: 'promo-1',
    tag: 'CAMPUS SPECIAL',
    title: 'Mid-Lecture Refuel Combo',
    description: 'Pair any Snack with a Refresh cooler and save flat ₹25 at checkout. Valid for VIT-AP Main Gate pickup.',
    code: 'GATE25 (Preview)',
    accent: 'red',
  },
  {
    id: 'promo-2',
    tag: 'EVENING RUSH',
    title: 'Zero Waiting at 5 PM',
    description: 'Pre-order before you walk to the Main Gate. Pay via UPI or Cash right when you collect.',
    code: 'NO ADVANCE PAY',
    accent: 'gold',
  },
];

export const ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    date: 'Updated Today',
    title: 'Collection Point: VIT-AP Main Gate Counter',
    message: 'All orders are packed fresh and handed over at the VIT-AP Main Gate pickup counter. Pay via UPI or Cash on collection.',
    priority: 'high',
  },
  {
    id: 'ann-2',
    date: 'Phase 1 Preview',
    title: 'New Refresh Menu Launching Soon',
    message: 'Cold Brew Tonic and Blood Orange Fizz are now featured in our preview catalog. Live ordering activates in Phase 2.',
    priority: 'normal',
  },
];

export const SAMPLE_REVIEWS = [
  {
    id: 'rev-1',
    author: 'Aarav K.',
    role: 'VIT-AP Student',
    rating: 5,
    item: 'Smoked Chicken Tikka Wrap',
    comment: 'Super convenient picking it up right at the Main Gate between labs. The wrap stays warm and crisp.',
    date: '2 days ago',
  },
  {
    id: 'rev-2',
    author: 'Sneha R.',
    role: 'VIT-AP Student',
    rating: 5,
    item: 'Blood Orange & Mint Fizz',
    comment: 'Best afternoon refresher on campus. Love that I can just pay by UPI when I collect it.',
    date: '5 days ago',
  },
  {
    id: 'rev-3',
    author: 'Rohan M.',
    role: 'Hostel Resident',
    rating: 4,
    item: 'Peri-Peri Crunch Fries',
    comment: 'Generous portion and the garlic aioli is spot on. Quick 10-minute prep time.',
    date: '1 week ago',
  },
];

export const SAMPLE_ORDERS = [
  {
    id: 'SRN-1042',
    createdAt: '2026-12-02T16:45:00+05:30',
    status: 'Ready for Pickup',
    pickupLocation: 'VIT-AP Main Gate',
    paymentPreference: 'UPI',
    customerName: 'Demo Customer',
    customerMobile: '9876543210',
    total: 248,
    items: [
      { id: 'srn-02', name: 'Smoked Chicken Tikka Wrap', quantity: 1, price: 159 },
      { id: 'srn-03', name: 'Blood Orange & Mint Fizz', quantity: 1, price: 89 },
    ],
  },
  {
    id: 'SRN-1018',
    createdAt: '2026-11-29T18:10:00+05:30',
    status: 'Collected',
    pickupLocation: 'VIT-AP Main Gate',
    paymentPreference: 'Cash',
    customerName: 'Demo Customer',
    customerMobile: '9876543210',
    total: 179,
    items: [
      { id: 'srn-07', name: 'SRN Gate-Side Combo', quantity: 1, price: 179 },
    ],
  },
];
