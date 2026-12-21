/** Apple iOS / macOS signature fluid bezier curve */
export const APPLE_EASE = [0.32, 0.72, 0, 1] as const;

/** Default easing curve across NovaERP (aligned to Apple fluid curve) */
export const EASE_CURVE = APPLE_EASE;

export const APPLE_DEFAULT_TRANSITION = {
  duration: 0.28,
  ease: APPLE_EASE,
} as const;

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export const SPRING_NAV_PILL = {
  type: "spring" as const,
  stiffness: 360,
  damping: 32,
  mass: 0.82,
};

export const TREE_TRANSITION = {
  duration: 0.26,
  ease: APPLE_EASE,
};

/** Apple macOS / iOS critically-damped modal spring (smooth, zero jank) */
export const APPLE_MODAL_SPRING = {
  type: "spring" as const,
  stiffness: 360,
  damping: 30,
  mass: 0.85,
};

/** Apple iPadOS / macOS side-sheet slide-over spring */
export const APPLE_SHEET_SPRING = {
  type: "spring" as const,
  stiffness: 340,
  damping: 34,
  mass: 0.9,
};

/** Apple desktop sidebar rail spring */
export const APPLE_SIDEBAR_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 32,
  mass: 0.85,
};

/** iOS-style toggle switch knob spring */
export const APPLE_TOGGLE_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 32,
  mass: 0.7,
};

export const APPLE_PAGE_VARIANTS = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: APPLE_EASE },
  },
};

export const APPLE_TAB_CONTENT_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: APPLE_EASE },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: APPLE_EASE },
  },
};

export const APPLE_POPOVER_VARIANTS = {
  hidden: { opacity: 0, scale: 0.94, y: 6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: APPLE_MODAL_SPRING,
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 4,
    transition: { duration: 0.16, ease: APPLE_EASE },
  },
};

export const APPLE_TOAST_VARIANTS = {
  hidden: { opacity: 0, y: 20, scale: 0.94 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: APPLE_MODAL_SPRING,
  },
  exit: {
    opacity: 0,
    y: 10,
    scale: 0.95,
    transition: { duration: 0.18, ease: APPLE_EASE },
  },
};

export const APPLE_BACKDROP_VARIANTS = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.28, ease: APPLE_EASE },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.2, ease: APPLE_EASE },
  },
};

export const APPLE_MODAL_VARIANTS = {
  hidden: { opacity: 0, scale: 0.92, y: 24 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: APPLE_MODAL_SPRING,
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 14,
    transition: { duration: 0.18, ease: APPLE_EASE },
  },
};

export const APPLE_SPOTLIGHT_VARIANTS = {
  hidden: { opacity: 0, scale: 0.96, y: -14 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: APPLE_MODAL_SPRING,
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: -8,
    transition: { duration: 0.16, ease: APPLE_EASE },
  },
};

export const APPLE_DRAWER_VARIANTS = {
  hidden: { x: "100%", opacity: 0.85 },
  visible: {
    x: 0,
    opacity: 1,
    transition: APPLE_SHEET_SPRING,
  },
  exit: {
    x: "100%",
    opacity: 0.85,
    transition: { duration: 0.24, ease: APPLE_EASE },
  },
};
