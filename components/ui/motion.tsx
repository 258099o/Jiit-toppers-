'use client';

import { animate, motion, MotionConfig, useInView, useReducedMotion, type Variants } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Global motion settings. `reducedMotion="user"` makes every Motion
 * animation respect the operating-system "reduce motion" preference.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: 0.4, ease: EASE }}>{children}</MotionConfig>;
}

/** Fade/slide content into view once, when it first scrolls into the viewport. */
export function Reveal({
  children,
  delay = 0,
  y = 18,
  className,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.55, ease: EASE, delay }}
    >
      {children}
    </Component>
  );
}

const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } },
};
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/** Container that staggers its <StaggerItem> children as they enter view. */
export function Stagger({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'ul' | 'ol' }) {
  const Component = motion[as];
  return (
    <Component className={className} variants={staggerParent} initial="hidden" whileInView="show" viewport={{ once: true, margin: '0px 0px -6% 0px' }}>
      {children}
    </Component>
  );
}

export function StaggerItem({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'li' | 'article' }) {
  const Component = motion[as];
  return <Component className={className} variants={staggerChild}>{children}</Component>;
}

/** Animated number that counts up once visible. Falls back to the final value with reduced motion. */
export function CountUp({ to, decimals = 0, suffix = '', prefix = '', duration = 1.2 }: { to: number; decimals?: number; suffix?: string; prefix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      const id = requestAnimationFrame(() => setValue(to));
      return () => cancelAnimationFrame(id);
    }
    const controls = animate(0, to, { duration, ease: EASE, onUpdate: latest => setValue(latest) });
    return () => controls.stop();
  }, [inView, reduce, to, duration]);

  return <span ref={ref}>{prefix}{value.toFixed(decimals)}{suffix}</span>;
}

/** Route-level enter transition, rendered by the (site) template on every navigation. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    // A sheet of the map settling onto the desk.
    <motion.div
      initial={{ opacity: 0, y: 16, rotateX: 5, transformPerspective: 1400 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      style={{ transformOrigin: '50% 0%' }}
    >
      {children}
    </motion.div>
  );
}

/** Progress bar whose fill animates from zero when it enters the viewport. */
export function AnimatedBar({ value, tone, label, marker }: { value: number; tone?: 'success' | 'warning' | 'danger'; label: string; marker?: number }) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}>
      <motion.div
        className={`progress-fill${tone ? ` is-${tone}` : ''}`}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: clamped / 100 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: EASE }}
        style={{ width: '100%' }}
      />
      {typeof marker === 'number' && <span className="progress-marker" style={{ left: `${Math.max(0, Math.min(100, marker))}%` }} aria-hidden="true" />}
    </div>
  );
}

export { EASE };
