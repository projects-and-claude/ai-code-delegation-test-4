/**
 * Every tunable number in the game, grouped by what it affects.
 * Units: metres, seconds, radians, unless a name says otherwise.
 */

export const WORLD = {
  /** Seed for the generator that places ruins, trees and rocks. */
  SEED: 7,
  /** The player is kept within ±this many metres of the centre. */
  PLAYER_LIMIT: 88,
  /** Enemies are kept within ±this many metres of the centre. */
  ENEMY_LIMIT: 85,
  WATER_LEVEL: -3,
  TERRAIN_SIZE: 200,
  TERRAIN_SEGMENTS: 110,
  FOG_COLOR: 0xbfd6e6,
  FOG_NEAR: 30,
  FOG_FAR: 130,
  RUIN_CLUSTERS: 7,
  MAX_TREES: 170,
  MAX_ROCKS: 70,
  CLOUDS: 16,
};

export const BUNKER = {
  /** The bunker is a square of ±HALF_SIZE metres around the origin. */
  HALF_SIZE: 32,
  CELL_SIZE: 4,
  WALL_HEIGHT: 4.3,
  ROOF_Y: 4.45,
  ROOF_THICKNESS: 0.3,
  /** Terrain is flat for this far outside the walls… */
  FLAT_MARGIN: 4,
  /** …then blends back to hills over this distance. */
  FLATTEN_BLEND: 18,
  /** '#' is a wall cell, '.' is open floor. Row 0 is the north side (−z). */
  LAYOUT: [
    '#######..#######',
    '#......#.......#',
    '#.##...#..##...#',
    '#.#..........#.#',
    '#...###..###...#',
    '#..............#',
    '##.#..#..#..#.##',
    '......#..#......',
    '................',
    '#.##..##..##...#',
    '#..........#...#',
    '#..#..##.......#',
    '#..#......###..#',
    '#....#.........#',
    '#......#.......#',
    '#######..#######',
  ],
  /** Ceiling lamps, as [column, row] cells. */
  LAMP_CELLS: [[1, 1], [12, 1], [7, 7], [1, 13], [13, 13], [4, 9], [10, 5]],
};

export const PLAYER = {
  EYE_HEIGHT: 1.7,
  RADIUS: 0.45,
  MAX_HEALTH: 100,
  WALK_SPEED: 5.6,
  SPRINT_SPEED: 9.5,
  /** Speed multiplier while wading in water. */
  WATER_SPEED_FACTOR: 0.55,
  /** Speed multiplier while the trigger is held. */
  FIRING_SPEED_FACTOR: 0.8,
  /** How quickly velocity follows the stick, per second (higher = snappier). */
  GROUND_ACCELERATION: 9,
  AIR_ACCELERATION: 2.5,
  GRAVITY: 18,
  JUMP_SPEED: 6.2,
  /** Seconds without damage before health starts coming back. */
  REGEN_DELAY: 4,
  REGEN_PER_SECOND: 6,
  /** How far you can look up or down. */
  PITCH_LIMIT: 1.4,
  START_PITCH: -0.05,
};

export const LOOK = {
  TOUCH_RADIANS_PER_PIXEL: 0.0055,
  MOUSE_RADIANS_PER_PIXEL: 0.0023,
  /** Look speed multiplier while the crosshair is on an enemy. */
  AIM_SLOWDOWN: 0.6,
};

export const STICKS = {
  /** How far the knob travels from the centre, in CSS pixels. */
  KNOB_TRAVEL_PX: 55,
  /** A touch this close to a stick's centre grabs it, in CSS pixels. */
  GRAB_RADIUS_PX: 90,
  /** Push the left stick past this (0–1) and mostly forward to sprint. */
  SPRINT_DEFLECTION: 0.92,
  SPRINT_FORWARD: -0.6,
};

export const CAMERA = {
  BASE_FOV: 75,
  SPRINT_FOV_BONUS: 9,
  /** Share of each recoil kick that recovers on its own, so bursts climb. */
  RECOIL_RECOVERY_SHARE: 0.55,
  RECOIL_RECOVERY_RATE: 5,
  TRAUMA_DECAY_PER_SECOND: 1.4,
  LANDING_TRAUMA: 0.12,
};

/**
 * Weapons, in swap order. Visual numbers (flash size, view-model kick) live
 * here too because they are what make a weapon feel heavy.
 */
export const WEAPONS = {
  rifle: {
    label: 'RIFLE',
    fireInterval: 0.19,
    magazineSize: 24,
    reloadSeconds: 1.6,
    damage: 1,
    pellets: 1,
    baseSpread: 0.012,
    /** Extra spread added per shot, up to MAX_SPREAD_BLOOM. */
    spreadGrowth: 0.008,
    cameraKick: 0.032,
    cameraKickYaw: 0.012,
    shakeTrauma: 0.28,
    fovPunch: 1.5,
    viewKickBack: 0.16,
    viewKickRotation: 0.22,
    knockback: 3,
    knockbackMultiplier: 1,
    /** Shove on the player, backwards. */
    recoilPushback: 0.4,
    muzzleZ: -0.9,
    flashScale: 1.4,
    flashLight: 3.5,
    dustPerMiss: 6,
    sound: 'rifle',
    casing: 'brass',
    casingDelayMs: 20,
    vibrateMs: 15,
    hasPumpAction: false,
  },
  shotgun: {
    label: 'SHOTGUN',
    fireInterval: 0.85,
    magazineSize: 6,
    reloadSeconds: 2,
    damage: 0.9,
    pellets: 9,
    baseSpread: 0.075,
    spreadGrowth: 0.02,
    cameraKick: 0.11,
    cameraKickYaw: 0.03,
    shakeTrauma: 0.62,
    fovPunch: 5,
    viewKickBack: 0.34,
    viewKickRotation: 0.6,
    knockback: 9,
    knockbackMultiplier: 3,
    recoilPushback: 2.5,
    muzzleZ: -1.05,
    flashScale: 2.2,
    flashLight: 6,
    dustPerMiss: 2,
    sound: 'shotgun',
    casing: 'shell',
    casingDelayMs: 420,
    vibrateMs: 45,
    hasPumpAction: true,
  },
};

export const WEAPON_RULES = {
  RANGE: 160,
  MAX_SPREAD_BLOOM: 0.05,
  SPREAD_RECOVERY_PER_SECOND: 0.08,
  SWAP_SECONDS: 0.5,
  MUZZLE_FLASH_MS: 45,
};

export const ENEMIES = {
  drone: {
    health: 3,
    speed: 8,
    points: 20,
    /** Preferred distance when circling the player outdoors. */
    orbitMin: 9,
    orbitMax: 16,
    orbitTurnRate: 0.45,
    hoverIndoors: 2.3,
    hoverOutdoors: 4.5, // above the ground, only with "New drone heights" unticked
    /** Fixed outdoor flight height (the bunker's floor is at 0). */
    cruiseHeight: 10,
    /** Over hills taller than the cruise height, stay at least this high above the ground. */
    groundClearance: 3,
    /** Up-and-down hover, in metres either way. */
    hoverBob: 0.3,
    /** Metres outside the bunker walls where the height starts blending from indoor to outdoor, and over how long. */
    transitionStart: 2,
    transitionLength: 14,
    shootRange: 45,
    firstShotMin: 1.5,
    firstShotMax: 3,
    shotIntervalMin: 1.8,
    shotIntervalMax: 3.2,
    shotDamage: 9,
    shotSpeed: 20,
    /** Collision radius, in metres. */
    radius: 0.9,
    radarColor: '#c79bff',
    radarSize: 7,
  },
  walker: {
    health: 10,
    speed: 5,
    points: 50,
    meleeRange: 2.6,
    meleeDamage: 18,
    meleeCooldown: 1,
    meleeShove: 8,
    /** Collision radius, in metres: the body is about this wide. */
    radius: 1.3,
    radarColor: '#ff6b3d',
    radarSize: 9,
  },
  /** Seconds an enemy glows after being hit. */
  HIT_FLASH: 0.06,
  KNOCKBACK_DECAY: 6,
  PROJECTILE_LIFETIME: 4,
};

/** Enemy route-finding (see src/world/navGrid.js). */
export const NAV = {
  /** Grid cell size. Bunker walls fall exactly on cell edges, so keep it a divisor of BUNKER.CELL_SIZE. */
  CELL_SIZE: 2,
  /** The grid covers ±this many metres; at least WORLD.ENEMY_LIMIT. */
  HALF_EXTENT: 86,
  /** Extra space kept around trees, rocks and ruins on the walkers' grid. */
  CLEARANCE: 0.7,
  /** How many cells ahead along the route an enemy looks for a straight shortcut. */
  LOOKAHEAD_CELLS: 14,
  /** Half the width of the corridor a straight path must have clear. */
  PATH_HALF_WIDTH: 0.9,
};

/**
 * Who chases the player. Two systems, chosen on the start menu:
 *   roles: hunters chase anywhere; inside and outside guards chase only in
 *          their own domain (the bunker, or everything outside it) and
 *          patrol it otherwise.
 *   slots: only the CHASERS enemies closest to the player chase; the rest patrol.
 *   both:  roles decide who may chase, then only the closest CHASERS of those do.
 */
export const ENEMY_AI = {
  DEFAULT_MODE: 'roles',
  /** Relative shares of each role, from wave 2 on. */
  DEFAULT_MIX: { hunter: 1, inside: 1, outside: 1 },
  /** Wave 1 is all this role (the run starts in the bunker). */
  FIRST_WAVE_ROLE: 'inside',
  DEFAULT_CHASERS: 4,
  MAX_CHASERS: 15,
  /** A chaser must be this many grid steps closer to take another's slot. */
  SLOT_STICKINESS_STEPS: 3,
  SLOT_REASSIGN_SECONDS: 1,
  /** After losing the player (or a slot), an enemy keeps attacking this long, then patrols. */
  GIVE_UP_SECONDS: 4,
  /** Patrolling moves at this share of normal speed. */
  PATROL_SPEED_SHARE: 0.5,
  /** Patrol points stay at least this far from any door. */
  PATROL_DOOR_CLEARANCE: 10,
  /** Pick a new patrol point after this long, even if not there yet. */
  PATROL_POINT_SECONDS: 6,
};

export const WAVES = {
  /** Enemies in wave n = BASE + PER_WAVE * n. */
  BASE: 2,
  PER_WAVE: 2,
  /** From this wave on, every third enemy is a walker. */
  WALKERS_FROM_WAVE: 2,
  HEALTH_PICKUPS_PER_WAVE: 2,
  /** New enemies appear at least this far from the player. */
  SPAWN_MIN_DISTANCE: 16,
  DELAY_AFTER_CLEAR_MS: 2200,
};

export const PICKUPS = {
  HEAL_AMOUNT: 35,
  COLLECT_RADIUS: 2.2,
  DROP_CHANCE: 0.2,
};

/** Rendering limits that trade a little sharpness or smoothness for battery life. */
export const RENDER = {
  /**
   * Highest device pixel ratio to draw at. Phone screens are 2–3×, and each
   * step up multiplies the pixels the GPU has to fill every frame.
   */
  MAX_PIXEL_RATIO: 1.5,
  /** Frame cap during a run. 90–144 Hz screens would otherwise draw that often. */
  MAX_FPS_PLAYING: 60,
  /** Frame cap for the menu and game-over screens, where nothing needs to be quick. */
  MAX_FPS_IDLE: 30,
};

export const RADAR = {
  /** World metres shown from the centre to the edge of the radar. */
  RANGE: 45,
};
