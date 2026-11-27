export const MOTION_GRAPHIC_SPRINGS = {
  // Floating pills, drawers & capsules entering/exiting viewport
  CAPSULE: { type: 'spring' as const, stiffness: 440, damping: 30, mass: 0.75 },

  // Circular orbs & micro-interactions (hover scale, tap squash)
  ORB: { type: 'spring' as const, stiffness: 520, damping: 24, mass: 0.65 },

  // Expanding containers & accordions
  EXPAND: { type: 'spring' as const, stiffness: 420, damping: 34 },

  // Content slides & card placement settle
  STAGE: { type: 'spring' as const, stiffness: 360, damping: 28, mass: 0.8 },

  // Direct manipulation (1:1 tracking while dragging)
  DRAG: { duration: 0 },
};

export const INSTANT_TRANSITION = { duration: 0 };
