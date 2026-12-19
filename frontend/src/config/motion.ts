export const EASE_CURVE = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export const SPRING_NAV_PILL = {
  type: "spring" as const,
  stiffness: 350,
  damping: 32,
  mass: 0.85,
};

export const TREE_TRANSITION = {
  duration: 0.22,
  ease: EASE_CURVE,
};
