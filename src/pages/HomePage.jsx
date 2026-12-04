import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  MapPin,
  Sparkles,
  Star,
  Tag,
  UtensilsCrossed,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { FoodArtwork } from '../components/common/FoodArtwork';
import {
  SodaFizzGraphic,
  SugarcaneStalkGraphic,
} from '../components/common/FoodGraphics';
import { FreshFruitsCard } from '../components/common/FreshFruitsCard';
import { LoadingState } from '../components/common/LoadingState';
import { ProductCard } from '../components/common/ProductCard';
import { RestaurantSwitcher } from '../components/common/RestaurantSwitcher';
import { SugarcaneSpotlight } from '../components/common/SugarcaneSpotlight';
import { useRestaurant } from '../context/RestaurantContext';
import { useMenu } from '../hooks/useMenu';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useStoreStatus } from '../hooks/useStoreStatus';
import { apiRequest } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';

const WHY_CHOOSE_US = [
  {
    num: '01',
    title: 'Pressed & Tossed Fresh',
    detail:
      'Every sugarcane pour, masala mixture, and soda is prepared to order — never pre-packed.',
  },
  {
    num: '02',
    title: '10–15 Min Prep Target',
    detail:
      'Item-wise preparation estimates keep your campus pickup predictable between classes.',
  },
  {
    num: '03',
    title: 'VIT-AP Main Gate Pickup',
    detail:
      'Zero delivery surcharges. Collect at the Main Gate and pay via UPI or Cash on handover.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const { restaurants } = useRestaurant();
  const { categories, products, loading } = useMenu();
  const { businessStatus, heroConfig, offers } = useStoreStatus();
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    apiRequest('/api/feedback')
      .then((data) => setReviews(data.reviews || []))
      .catch(() => setReviews([]));
  }, []);

  const sugarcaneHero =
    products.find((p) => p.sku === 'srn-sc-250') ||
    products.find((p) => p.sku === 'srn-sc-300') ||
    products[0];
  const masalaHero =
    products.find((p) => p.sku === 'srn-mm-tomato') ||
    products.find((p) => p.category === 'masala-mixture');
  const sodaHero =
    products.find((p) => p.sku === 'srn-sd-suganda') ||
    products.find((p) => p.category === 'soda');

  const bestSellers = products.slice(0, 4);
  const categoryCards = categories
    .filter((c) => c.slug !== 'all')
    .map((cat) => {
      const lead = products.find((p) => p.category === cat.slug);
      return {
        ...cat,
        imageUrl: cat.imageUrl || lead?.imageUrl || null,
        palette: lead?.palette,
      };
    });

  const hasActiveFreshFruits =
    categoryCards.some((c) => c.slug === 'fresh-fruits') &&
    products.some((p) => p.category === 'fresh-fruits');

  const heroCard0 = heroConfig?.cards?.[0] || {};
  const heroCard1 = heroConfig?.cards?.[1] || {};
  const heroCard2 = heroConfig?.cards?.[2] || {};

  const topBadge1 = heroConfig?.topBadge1?.trim() || BRAND_INFO.acronymMeaning;
  const topBadge2 = heroConfig?.topBadge2?.trim() || 'Estimated Prep: 10–15 mins';
  const headlineLine1 = heroConfig?.headlineLine1?.trim() || 'BIG FLAVOURS.';
  const headlineLine2 = heroConfig?.headlineLine2?.trim() || 'BOLD REFRESHMENT.';
  const heroDescription =
    heroConfig?.heroDescription?.trim() ||
    `Freshly pressed refreshments, street-style snacks and bold flavours, prepared fresh for collection at ${BRAND_INFO.pickupLocation}.`;
  const exploreButtonText = heroConfig?.exploreButtonText?.trim() || 'Explore Restaurants';
  const ctaText = heroConfig?.ctaText?.trim() || 'Order Sugarcane • ₹30';
  const ctaLink = heroConfig?.ctaLink?.trim() || '/menu?category=sugarcane-juice';

  const mainHeroImg = heroCard0.imageUrl?.trim() || sugarcaneHero?.imageUrl;
  const mainHeroBadge = heroCard0.badge?.trim() || 'BEST REFRESHMENT';
  const mainHeroSubtitle = heroCard0.subtitle?.trim() || 'Cold-Pressed';
  const mainHeroTitle = heroCard0.title?.trim() || 'Sugarcane Juice • From ₹30';
  const mainHeroLink =
    heroCard0.link?.trim() ||
    (heroCard0.productId ? `/menu/${heroCard0.productId}` : sugarcaneHero ? `/menu/${sugarcaneHero.id}` : '/menu');

  const topCardImg = heroCard1.imageUrl?.trim() || masalaHero?.imageUrl;
  const topCardTitle = heroCard1.title?.trim() || masalaHero?.name || 'Masala Mixture';
  const topCardPrice = heroCard1.priceLabel?.trim() || formatCurrency(masalaHero?.price || 45);
  const topCardLink =
    heroCard1.link?.trim() ||
    (heroCard1.productId ? `/menu/${heroCard1.productId}` : masalaHero ? `/menu/${masalaHero.id}` : '/menu');

  const bottomCardImg = heroCard2.imageUrl?.trim() || sodaHero?.imageUrl;
  const bottomCardTitle = heroCard2.title?.trim() || sodaHero?.name || 'Chilled Soda';
  const bottomCardPrice = heroCard2.priceLabel?.trim() || formatCurrency(sodaHero?.price || 30);
  const bottomCardLink =
    heroCard2.link?.trim() ||
    (heroCard2.productId ? `/menu/${heroCard2.productId}` : sodaHero ? `/menu/${sodaHero.id}` : '/menu');

  const handleExploreRestaurants = () => {
    const el = document.getElementById('restaurants-section');
    if (restaurants.length > 1 && el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate('/menu');
    }
  };

  return (
    <div>
      {/* 1. ART-DIRECTED CINEMATIC HERO (Deep Black × Racing Red × Layered Food Photos) */}
      <section className="relative overflow-hidden bg-[#171717] text-[#F7F0E5]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#D71920]/35 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-0 left-0 h-56 w-56 rounded-full bg-[#E9B84C]/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <motion.div
              className="lg:col-span-6 space-y-5"
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="gold">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {topBadge1}
                </Badge>
                <Badge tone="ivory" className="!bg-white/10 !text-white !border-white/20">
                  <Clock className="h-3.5 w-3.5 text-[#E9B84C]" aria-hidden="true" />
                  {topBadge2}
                </Badge>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.02]">
                {headlineLine1}
                <span className="block text-[#E9B84C]">{headlineLine2}</span>
              </h1>

              <p className="max-w-lg text-sm sm:text-base text-[#F7F0E5]/80 leading-relaxed">
                {heroDescription}
              </p>

              {(restaurants.length > 0
                ? restaurants.every((r) => r.businessStatus?.isOpen === false)
                : businessStatus && !businessStatus.isOpen) && (
                <div className="rounded-xl border border-[#E9B84C]/40 bg-[#D71920]/20 px-4 py-2.5 text-xs font-semibold text-[#E9B84C]">
                  Currently Closed • {businessStatus?.nextOpeningText || 'Check kitchen hours below'} (Browsing available)
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" variant="primary" onClick={handleExploreRestaurants}>
                  <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                  {exploreButtonText}
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
                <Link to={ctaLink}>
                  <Button size="lg" variant="gold">
                    {ctaText}
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Layered Multi-Product Photographic Composition */}
            <motion.div
              className="lg:col-span-6 relative"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            >
              <SugarcaneStalkGraphic
                className="pointer-events-none absolute -top-6 -right-4 h-24 w-24 text-[#E9B84C]"
                opacity={0.22}
              />
              <SodaFizzGraphic
                className="pointer-events-none absolute -bottom-5 -left-4 h-20 w-20 text-[#F7F0E5]"
                opacity={0.18}
              />
              <div className="grid grid-cols-12 gap-3 items-stretch">
                {/* Main Tall Image */}
                <Link
                  to={mainHeroLink}
                  className="col-span-7 relative aspect-[4/5] rounded-2xl overflow-hidden border-2 border-[#D71920]/60 shadow-2xl group"
                >
                  <FoodArtwork
                    imageUrl={mainHeroImg}
                    palette={{ bg: '#D71920', accent: '#E9B84C', icon: 'cup' }}
                    label={mainHeroTitle}
                    className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3">
                    <Badge tone="red">{mainHeroBadge}</Badge>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#E9B84C]">
                      {mainHeroSubtitle}
                    </p>
                    <p className="font-display text-lg font-extrabold text-white">
                      {mainHeroTitle}
                    </p>
                  </div>
                </Link>

                {/* Stacked Secondary Images */}
                <div className="col-span-5 grid grid-rows-2 gap-3">
                  <Link
                    to={topCardLink}
                    className="relative rounded-2xl overflow-hidden border border-white/15 shadow-xl group"
                  >
                    <FoodArtwork
                      imageUrl={topCardImg}
                      palette={{ bg: '#171717', accent: '#E9B84C', icon: 'flame' }}
                      label={topCardTitle}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <p className="font-display text-sm font-extrabold text-white">
                        {topCardTitle}
                      </p>
                      <p className="text-xs font-bold text-[#E9B84C]">
                        {topCardPrice}
                      </p>
                    </div>
                  </Link>

                  <Link
                    to={bottomCardLink}
                    className="relative rounded-2xl overflow-hidden border border-white/15 shadow-xl group"
                  >
                    <FoodArtwork
                      imageUrl={bottomCardImg}
                      palette={{ bg: '#D71920', accent: '#F7F0E5', icon: 'cup' }}
                      label={bottomCardTitle}
                      className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <p className="font-display text-sm font-extrabold text-white">
                        {bottomCardTitle}
                      </p>
                      <p className="text-xs font-bold text-[#E9B84C]">
                        {bottomCardPrice}
                      </p>
                    </div>
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <div id="restaurants-section" className="scroll-mt-20">
        <RestaurantSwitcher />
      </div>

      {/* 2. SIGNATURE SUGARCANE CAMPAIGN (Racing Red Campaign Band) */}
      <motion.section
        initial={reducedMotion ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="bg-[#F7F0E5] py-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SugarcaneSpotlight products={products} />
        </div>
      </motion.section>

      {/* 3. IMAGE-LED CATEGORY EXPLORATION (Warm Ivory) */}
      <section className="bg-[#FCF9F4] py-12 border-y border-[#171717]/8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#D71920]">
                Curated Menu
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-[#171717]">
                Explore Categories
              </h2>
            </div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#D71920] hover:underline"
            >
              View Full Menu <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {categoryCards.map((cat) => (
              <Link
                key={cat.id}
                to={`/menu?category=${cat.slug}`}
                className="group relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#171717] shadow-md"
              >
                <FoodArtwork
                  imageUrl={cat.imageUrl}
                  palette={cat.palette}
                  label={cat.name}
                  className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-black text-white">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-[#F7F0E5]/80 line-clamp-1 mt-0.5">
                      {cat.description}
                    </p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D71920] text-white group-hover:bg-[#E9B84C] group-hover:text-[#171717] transition-colors">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}

            {!hasActiveFreshFruits && <FreshFruitsCard />}
          </div>
        </div>
      </section>

      {/* 4. BEST-SELLING / FEATURED PRODUCTS GRID */}
      <section className="bg-[#F7F0E5] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#D71920]">
                Fresh from the Counter
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-[#171717]">
                Featured Products
              </h2>
            </div>
            <Link to="/menu">
              <Button variant="outline" size="sm">
                All {products.length} Items
              </Button>
            </Link>
          </div>

          {loading ? (
            <LoadingState label="Loading menu..." count={4} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {bestSellers.map((item, idx) => (
                <ProductCard key={item.id} item={item} index={idx} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. WHY CHOOSE US (Editorial Deep Black Band — No Generic White Boxes) */}
      <section className="bg-[#171717] text-[#F7F0E5] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#E9B84C]">
                The SRN Standard
              </p>
              <h2 className="font-display text-3xl font-black text-white">
                Built for Fast Campus Pickups
              </h2>
              <p className="text-sm text-[#F7F0E5]/75">
                Collect directly at {BRAND_INFO.pickupLocation} with zero advance payment.
              </p>
            </div>
            <div className="lg:col-span-8 grid gap-6 sm:grid-cols-3">
              {WHY_CHOOSE_US.map((item) => (
                <div
                  key={item.num}
                  className="border-t-2 border-[#D71920] pt-4 space-y-2"
                >
                  <span className="font-display text-3xl font-black text-[#E9B84C]">
                    {item.num}
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#F7F0E5]/75 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. OFFERS & EDITORIAL REVIEWS */}
      <section className="bg-[#F7F0E5] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          {offers.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">
              {offers.slice(0, 2).map((promo, idx) => (
                <div
                  key={promo.id}
                  className={[
                    'rounded-2xl p-6 text-white flex flex-col justify-between gap-4 shadow-md',
                    idx % 2 === 0 ? 'bg-[#D71920]' : 'bg-[#171717]',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="gold">
                      {promo.discount_type === 'FIXED'
                        ? `FLAT ₹${promo.discount_value} OFF`
                        : `${promo.discount_value}% OFF`}
                    </Badge>
                    <Tag className="h-4 w-4 text-[#E9B84C]" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-black">{promo.title}</h3>
                    <p className="text-xs sm:text-sm text-white/80 mt-1">
                      {promo.description || promo.banner_text}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-white/15">
                    <span className="font-mono text-xs font-bold text-[#E9B84C]">
                      CODE: {promo.code}
                    </span>
                    <Link to="/menu">
                      <Button size="sm" variant="gold">
                        Apply at Checkout
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#D71920]">
                  Verified Feedback
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-[#171717]">
                  Customer Reviews
                </h2>
              </div>
              <Link
                to="/reviews"
                className="text-sm font-bold text-[#D71920] hover:underline"
              >
                All Reviews →
              </Link>
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-2xl border border-[#171717]/10 bg-white p-6 text-sm text-[#5C554E] flex items-center justify-between">
                <span>No published reviews yet — share your feedback after ordering!</span>
                <Link to="/reviews">
                  <Button size="sm" variant="outline">
                    Leave a Review
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-3">
                {reviews.slice(0, 3).map((review) => (
                  <div
                    key={review.id}
                    className="rounded-2xl border-l-4 border-[#D71920] bg-white p-5 srn-card-shadow flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-1 text-[#E9B84C]">
                        {Array.from({ length: review.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="h-4 w-4 fill-current"
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <p className="mt-3 text-sm text-[#171717] leading-relaxed">
                        “{review.comment}”
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#5C554E] pt-3 border-t border-[#171717]/8">
                      <span className="font-bold text-[#171717]">{review.author}</span>
                      <span>{review.item}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
