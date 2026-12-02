import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Flame,
  MapPin,
  Sparkles,
  Star,
  Tag,
  UtensilsCrossed,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { FoodArtwork } from '../components/common/FoodArtwork';
import { LoadingState } from '../components/common/LoadingState';
import { ProductCard } from '../components/common/ProductCard';
import { useMenu } from '../hooks/useMenu';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { apiRequest } from '../services/apiClient';
import {
  ANNOUNCEMENTS,
  BRAND_INFO,
  PROMOTIONS,
} from '../services/mockData';

export function HomePage() {
  const reducedMotion = useReducedMotion();
  const { categories, products, loading } = useMenu();
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    apiRequest('/api/feedback')
      .then((data) => setReviews(data.reviews || []))
      .catch(() => setReviews([]));
  }, []);

  const featuredItems = products.filter((item) => item.isFeatured).slice(0, 4);
  const heroCombo = products.find((p) => p.sku === 'srn-07') || featuredItems[0];

  return (
    <div className="space-y-16 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#171717] text-[#F7F0E5]">
        <div
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#D71920]/30 blur-3xl"
          aria-hidden="true"
        />
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <motion.div
              className="lg:col-span-7 space-y-6"
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge tone="gold">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {BRAND_INFO.acronymMeaning}
                </Badge>
                <Badge tone="red">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {BRAND_INFO.pickupLocation}
                </Badge>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.05]">
                {BRAND_INFO.name}
                <span className="mt-2 block text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#E9B84C]">
                  {BRAND_INFO.tagline}
                </span>
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-[#F7F0E5]/80 leading-relaxed">
                Skip the queue. Browse freshly made snacks, bold chilled drinks, and
                campus-favorite nibbles — collect right at{' '}
                <strong className="text-white">{BRAND_INFO.pickupLocation}</strong> and
                pay via <strong className="text-white">UPI or Cash</strong> on pickup.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/menu">
                  <Button size="lg" variant="primary">
                    <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                    Explore Menu
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/orders/track">
                  <Button
                    size="lg"
                    variant="outline"
                    className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
                  >
                    Track Order
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Hero Showcase Card */}
            <motion.div
              className="lg:col-span-5"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <div className="rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <div className="aspect-[4/3] overflow-hidden rounded-2xl">
                  <FoodArtwork
                    palette={{ bg: '#D71920', accent: '#E9B84C', icon: 'flame' }}
                    label="SRN Signature Combo"
                    size="lg"
                    className="h-full w-full"
                  />
                </div>
                <div className="mt-4 flex items-center justify-between gap-4 px-1">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#E9B84C]">
                      Campus Bestseller
                    </p>
                    <p className="font-display text-lg font-bold text-white">
                      {heroCombo ? heroCombo.name : 'SRN Gate-Side Combo'}
                    </p>
                  </div>
                  <Link to={heroCombo ? `/menu/${heroCombo.id}` : '/menu'}>
                    <Button size="sm" variant="gold">
                      {heroCombo ? `View ₹${heroCombo.price}` : 'Browse'}
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Category Navigation */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D71920]">
              Browse by Craving
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717]">
              Categories
            </h2>
          </div>
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#D71920] hover:underline"
          >
            View Full Menu <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={cat.slug === 'all' ? '/menu' : `/menu?category=${cat.slug}`}
              className="group rounded-2xl border border-[#171717]/10 bg-white p-4 srn-card-shadow srn-card-shadow-hover"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7F0E5] text-[#D71920] group-hover:bg-[#D71920] group-hover:text-white transition-colors">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-base font-bold text-[#171717]">
                {cat.name}
              </h3>
              <p className="mt-1 text-xs text-[#5C554E] line-clamp-2">
                {cat.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Food Items */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D71920]">
              Handpicked Freshness
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717]">
              Featured Items
            </h2>
          </div>
          <Link to="/menu">
            <Button variant="outline" size="sm">
              Explore All {products.length} Items
            </Button>
          </Link>
        </div>

        {loading ? (
          <LoadingState label="Loading featured items..." count={4} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredItems.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* Offers / Promotions Placeholder */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D71920]">
            Offers & Perks
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717]">
            Promotions
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {PROMOTIONS.map((promo) => (
            <Card
              key={promo.id}
              className={
                promo.accent === 'red'
                  ? '!bg-[#D71920] !text-white !border-none'
                  : '!bg-[#171717] !text-white !border-none'
              }
              padding="p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-3">
                <Badge tone="gold">{promo.tag}</Badge>
                <Tag className="h-5 w-5 text-[#E9B84C]" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-2xl font-extrabold">
                {promo.title}
              </h3>
              <p className="mt-2 text-sm text-white/80 leading-relaxed">
                {promo.description}
              </p>
              <div className="mt-5 flex items-center justify-between gap-4 pt-4 border-t border-white/15">
                <span className="font-mono text-xs font-bold tracking-wider text-[#E9B84C]">
                  {promo.code}
                </span>
                <Link to="/menu">
                  <Button size="sm" variant="gold">
                    Browse Menu
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Announcements & Customer Reviews */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Announcements */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-extrabold text-[#171717]">
                Announcements
              </h2>
            </div>
            <div className="space-y-4">
              {ANNOUNCEMENTS.map((ann) => (
                <Card key={ann.id} padding="p-5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#D71920]">
                    {ann.date}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#171717]">
                    {ann.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[#5C554E] leading-relaxed">
                    {ann.message}
                  </p>
                </Card>
              ))}
            </div>
          </div>

          {/* Customer Reviews Placeholder */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-extrabold text-[#171717]">
                Customer Reviews
              </h2>
              <Link
                to="/reviews"
                className="text-sm font-bold text-[#D71920] hover:underline"
              >
                All Reviews →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {reviews.slice(0, 2).map((review) => (
                <Card key={review.id} padding="p-5" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1 text-[#E9B84C]">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" aria-hidden="true" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-[#171717] leading-relaxed">
                      “{review.comment}”
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#171717]/8 flex items-center justify-between text-xs text-[#5C554E]">
                    <span className="font-bold text-[#171717]">{review.author}</span>
                    <span>{review.item}</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
