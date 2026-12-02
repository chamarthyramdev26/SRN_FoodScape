import { useReducedMotion as useFramerReducedMotion } from 'framer-motion';

/**
 * Wrapper around Framer Motion's reduced-motion hook for consistent accessibility.
 */
export function useReducedMotion() {
  return Boolean(useFramerReducedMotion());
}
