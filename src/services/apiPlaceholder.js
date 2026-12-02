/**
 * PHASE 1 SERVICE PLACEHOLDER
 * ---------------------------
 * No fake backend. All functions below return static Phase 1 preview responses
 * or clearly indicate that Supabase integration is scheduled for Phase 2.
 */

import { MENU_ITEMS, SAMPLE_ORDERS, SAMPLE_REVIEWS } from './mockData';

export const PHASE_NOTICE =
  'Phase 1 Frontend Preview — Live authentication, ordering, and database persistence will be connected via Supabase in Phase 2.';

export async function fetchMenuItemsPreview() {
  return {
    data: MENU_ITEMS,
    source: 'sample-data',
  };
}

export async function fetchProductByIdPreview(productId) {
  const item = MENU_ITEMS.find((p) => p.id === productId) || null;
  return {
    data: item,
    source: 'sample-data',
  };
}

export async function fetchSampleOrdersPreview() {
  return {
    data: SAMPLE_ORDERS,
    source: 'sample-data',
  };
}

export async function fetchSampleReviewsPreview() {
  return {
    data: SAMPLE_REVIEWS,
    source: 'sample-data',
  };
}
