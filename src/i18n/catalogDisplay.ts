/**
 * Display-layer localisation for catalog proper names and domain hints.
 *
 * Catalog data (symbol registry, presets, equipment presets) and domain
 * results (overview stages, coverage/schedule/continuity issues, photometric
 * warnings) carry English names/messages, and those strings are also stored
 * values, search keys and export content — so they are never rewritten here.
 * This module only decides what a component *shows*:
 *
 * - Catalog names are looked up by stable id (`catalog.symbol.<id>`,
 *   `catalog.prop.<type>`, …) or, where the catalog has no id (equipment
 *   presets, generic brand/model names), by their exact English name.
 * - Domain hints are rebuilt from structured fields where the domain
 *   provides them (issue `code`, scene number, actor name, department), and
 *   otherwise matched against the domain's fixed templates with anchored
 *   patterns that capture only the variable parts (counts, names, times).
 *   User-entered names pass through untouched.
 *
 * Every function falls back to the original English string: for non-Chinese
 * languages (the English original is already correct, and German falls back
 * to English elsewhere too), when a name/message is not in the map, when a
 * template does not match exactly, and before the batch-3 fragment is merged
 * into the dictionary (`translate` then returns undefined for the new keys).
 */
import type { AppLanguage, I18nKey, I18nParams } from './dictionary';
import type { OverviewStage } from '../domain/workspace/overview';
import type { CoverageIssue } from '../domain/shots';
import type { ScheduleIssue } from '../domain/scheduling';
import type { ContinuityConflict, ContinuityDepartment } from '../domain/continuity';

export type Translate = (key: I18nKey, params?: I18nParams) => string;

/** Look up a batch-3 key, falling back to the original English text. */
const lookup = (
  t: Translate,
  lang: AppLanguage,
  key: string,
  fallback: string,
  params?: I18nParams,
): string => {
  if (lang !== 'zh') return fallback;
  // Keys live in src/i18n/batch3/catalogDomain.ts until the coordinator
  // merges that fragment into the dictionary; the cast covers that window
  // and the undefined check keeps the UI on the English original meanwhile.
  const text = t(key as I18nKey, params) as string | undefined;
  return text && text !== key ? text : fallback;
};

/**
 * Catalog entries without a stable id (equipment quick/package presets and
 * generic department brand/model names), keyed by exact English name.
 * Camera-rig labels reuse the inspector keys from batch 2.
 */
const CATALOG_NAME_KEYS: Record<string, string> = {
  "V-Mount High-Draw Battery 98Wh (×4)": "catalog.quick.v-mount-high-draw-battery-98wh-4",
  "Gold-Mount Battery 150Wh (×2)": "catalog.quick.gold-mount-battery-150wh-2",
  "CFexpress Type B Media 512GB (×4)": "catalog.quick.cfexpress-type-b-media-512gb-4",
  "V90 SDXC Memory Cards 128GB (×4)": "catalog.quick.v90-sdxc-memory-cards-128gb-4",
  "Samsung T7 Shield SSD 2TB (×2)": "catalog.quick.samsung-t7-shield-ssd-2tb-2",
  "Quad V-Mount Fast Simultaneous Charger": "catalog.quick.quad-v-mount-fast-simultaneous-charger",
  "12G-SDI 4K BNC Coaxial Cable 50ft (×2)": "catalog.quick.12g-sdi-4k-bnc-coaxial-cable-50ft-2",
  "12G-SDI Thin BNC Cable 25ft (×4)": "catalog.quick.12g-sdi-thin-bnc-cable-25ft-4",
  "Heavy Duty 50ft AC Stinger Extension (×4)": "catalog.quick.heavy-duty-50ft-ac-stinger-extension-4",
  "Heavy Duty Metal 6-Outlet Power Strip (×2)": "catalog.quick.heavy-duty-metal-6-outlet-power-strip-2",
  "XLR 3-Pin Balanced Audio Cable 25ft (×2)": "catalog.quick.xlr-3-pin-balanced-audio-cable-25ft-2",
  "DMX 5-Pin Data Cable 50ft (×2)": "catalog.quick.dmx-5-pin-data-cable-50ft-2",
  "4x5.65 Carbon Fiber Matte Box Kit": "catalog.quick.4x5-65-carbon-fiber-matte-box-kit",
  "Wireless Lens Control Follow Focus Kit": "catalog.quick.wireless-lens-control-follow-focus-kit",
  "Zero-Delay 4K Wireless Video Tx/Rx Kit": "catalog.quick.zero-delay-4k-wireless-video-tx-rx-kit",
  "On-Camera High-Bright 7\" Monitor": "catalog.quick.on-camera-high-bright-7-monitor",
  "Director's Handheld Monitor Cage System": "catalog.quick.director-s-handheld-monitor-cage-system",
  "8x8 Modular Butterfly Diffusion Frame": "catalog.quick.8x8-modular-butterfly-diffusion-frame",
  "Solid Black Floppy Flag 40x40\" (×2)": "catalog.quick.solid-black-floppy-flag-40x40-2",
  "Shot Bag / Saddle Sandbag 20lb (×6)": "catalog.quick.shot-bag-saddle-sandbag-20lb-6",
  "Cardellini / Matthellini Center Jaw Clamp (×4)": "catalog.quick.cardellini-matthellini-center-jaw-clamp-4",
  "Production UHF Walkie-Talkies (6-Pack)": "catalog.quick.production-uhf-walkie-talkies-6-pack",
  "Dual Wireless Lavalier Microphone Kit": "catalog.quick.dual-wireless-lavalier-microphone-kit",
  "Field Audio Recorder 8-Track 32-Bit Float": "catalog.quick.field-audio-recorder-8-track-32-bit-float",
  "Pro Gaff Matte Black Cloth Tape 2\" (×2)": "catalog.quick.pro-gaff-matte-black-cloth-tape-2-2",
  "Pro Gaff Camera White Paper Tape 1\" (×2)": "catalog.quick.pro-gaff-camera-white-paper-tape-1-2",
  "C-47 Hardwood Clothespins (Bag of 50)": "catalog.quick.c-47-hardwood-clothespins-bag-of-50",
  "Pancro Professional Lens Cleaning Kit": "catalog.quick.pancro-professional-lens-cleaning-kit",
  "V-Mount Batteries (4-Pack) & Charger": "catalog.package.v-mount-batteries-4-pack-charger",
  "Gold-Mount Batteries (4-Pack) & Charger": "catalog.package.gold-mount-batteries-4-pack-charger",
  "CFexpress Type B Media Cards (4-Pack)": "catalog.package.cfexpress-type-b-media-cards-4-pack",
  "CFexpress Type A Media Cards (4-Pack)": "catalog.package.cfexpress-type-a-media-cards-4-pack",
  "7\" On-Camera Daylight Focus Monitor": "catalog.package.7-on-camera-daylight-focus-monitor",
  "Wireless Video Transmitter (Zero Delay)": "catalog.package.wireless-video-transmitter-zero-delay",
  "Wireless Follow Focus 3-Channel System": "catalog.package.wireless-follow-focus-3-channel-system",
  "4x5.65 Clamp-on Matte Box & VND": "catalog.package.4x5-65-clamp-on-matte-box-vnd",
  "Camera Cage Rig & Shoulder Pad": "catalog.package.camera-cage-rig-shoulder-pad",
  "Wireless Timecode Sync Box (2-Pack)": "catalog.package.wireless-timecode-sync-box-2-pack",
  "Generic / Custom": "catalog.brand.generic-custom",
  "Cinema Lenses & Optics": "catalog.brand.cinema-lenses-optics",
  "Wireless Video & Monitors": "catalog.brand.wireless-video-monitors",
  "Follow Focus & Matte Boxes": "catalog.brand.follow-focus-matte-boxes",
  "Grip Truck Standard": "catalog.brand.grip-truck-standard",
  "Generators & Inverters": "catalog.brand.generators-inverters",
  "Production Staged Furnishings": "catalog.brand.production-staged-furnishings",
  "Set Dressing & Practical Art": "catalog.brand.set-dressing-practical-art",
  "Hero Action Props": "catalog.brand.hero-action-props",
  "Picture Vehicles": "catalog.brand.picture-vehicles",
  "Stagecraft / Show Systems": "catalog.brand.stagecraft-show-systems",
  "Event Security": "catalog.brand.event-security",
  "Special Effects / Art Dept": "catalog.brand.special-effects-art-dept",
  "Art Department": "catalog.brand.art-department",
  "Filmtools / Production Supplies": "catalog.brand.filmtools-production-supplies",
  "Generic Production": "catalog.brand.generic-production",
  "Matthews / Grip Flags": "catalog.brand.matthews-grip-flags",
  "ETC / Lekos": "catalog.brand.etc-lekos",
  "K5600 / Joker": "catalog.brand.k5600-joker",
  "Vinten / OConnor / Cartoni": "catalog.brand.vinten-oconnor-cartoni",
  "K-Tek / Rycote / Comms": "catalog.brand.k-tek-rycote-comms",
  "Rosco / LEE Filters (Lighting Gels)": "catalog.brand.rosco-lee-filters-lighting-gels",
  "Pancro / Kimwipes (Lens Cleaning)": "catalog.brand.pancro-kimwipes-lens-cleaning",
  "Look Solutions / Atmosphere": "catalog.brand.look-solutions-atmosphere",
  "Canare / Neutrik (SDI Video)": "catalog.brand.canare-neutrik-sdi-video",
  "Mogami / Canare (Audio XLR)": "catalog.brand.mogami-canare-audio-xlr",
  "Hubbell / Lex Products (AC Distro)": "catalog.brand.hubbell-lex-products-ac-distro",
  "Accu-Cable / ProPlex (DMX Control)": "catalog.brand.accu-cable-proplex-dmx-control",
  "Custom Lighting Fixture": "catalog.model.custom-lighting-fixture",
  "Tungsten Open Face 1K": "catalog.model.tungsten-open-face-1k",
  "Par64 1kW Chrome Can": "catalog.model.par64-1kw-chrome-can",
  "Beadboard 4x4 Bounce": "catalog.model.beadboard-4x4-bounce",
  "Custom Fixture": "catalog.model.custom-fixture",
  "Sandbag 20lb Shot Bag Heavy Duty Cordura": "catalog.model.sandbag-20lb-shot-bag-heavy-duty-cordura",
  "Sandbag 35lb Saddle Sandbag": "catalog.model.sandbag-35lb-saddle-sandbag",
  "Safety Aircraft Cable (Pack of 5)": "catalog.model.safety-aircraft-cable-pack-of-5",
  "Grip Clip #1 / #2 / #3 Spring Clamps (10pk)": "catalog.model.grip-clip-1-2-3-spring-clamps-10pk",
  "C-47 Wooden Clothes Pins (Box of 50)": "catalog.model.c-47-wooden-clothes-pins-box-of-50",
  "Ratchet Straps 1\" x 15ft Heavy Duty": "catalog.model.ratchet-straps-1-x-15ft-heavy-duty",
  "Mid-Century Leather Armchair": "catalog.model.mid-century-leather-armchair",
  "Executive Conference Table 8ft": "catalog.model.executive-conference-table-8ft",
  "Modern Office Desk & Ergonomic Chair": "catalog.model.modern-office-desk-ergonomic-chair",
  "Solid Oak Dining Table & 6 Chairs": "catalog.model.solid-oak-dining-table-6-chairs",
  "Velvet Living Room Sectional Sofa": "catalog.model.velvet-living-room-sectional-sofa",
  "Vintage Wooden Bookshelf 6ft (Set Dressed)": "catalog.model.vintage-wooden-bookshelf-6ft-set-dressed",
  "Floor Standing Brass Lamp (Practical Ready)": "catalog.model.floor-standing-brass-lamp-practical-ready",
  "Area Rug 8x10ft Geometric Contemporary": "catalog.model.area-rug-8x10ft-geometric-contemporary",
  "Framed Clearance-Free Wall Art Pieces (Set of 3)": "catalog.model.framed-clearance-free-wall-art-pieces-set-of-3",
  "Indoor Potted Ficus Tree (6ft Silk)": "catalog.model.indoor-potted-ficus-tree-6ft-silk",
  "Ceramic Tabletop Vases & Plant Dressing": "catalog.model.ceramic-tabletop-vases-plant-dressing",
  "Cleared Hero Prop Smartphone (Custom Screen)": "catalog.model.cleared-hero-prop-smartphone-custom-screen",
  "Vintage Leather Briefcase Satchel": "catalog.model.vintage-leather-briefcase-satchel",
  "Champagne Flutes & Wine Bottle Set (Cleared)": "catalog.model.champagne-flutes-wine-bottle-set-cleared",
  "Restaurant Dinnerware & Cutlery Place Settings": "catalog.model.restaurant-dinnerware-cutlery-place-settings",
  "Stunt Rubber Wrench / Prop Tools": "catalog.model.stunt-rubber-wrench-prop-tools",
  "Hero Sedan Production Picture Vehicle": "catalog.model.hero-sedan-production-picture-vehicle",
  "Vintage Coupe 1968 Picture Vehicle": "catalog.model.vintage-coupe-1968-picture-vehicle",
  "Police Cruiser Stunt Picture Vehicle": "catalog.model.police-cruiser-stunt-picture-vehicle",
  "Main Stage Deck System": "catalog.model.main-stage-deck-system",
  "Staging Riser Deck": "catalog.model.staging-riser-deck",
  "Runway Stage Extension": "catalog.model.runway-stage-extension",
  "LED Edge-Lit Runway Section": "catalog.model.led-edge-lit-runway-section",
  "Heavy-Duty Stage Barricade": "catalog.model.heavy-duty-stage-barricade",
  "Powder-Coated Steel Crowd Barrier": "catalog.model.powder-coated-steel-crowd-barrier",
  "Hero Stunt Explosive Device Prop": "catalog.model.hero-stunt-explosive-device-prop",
  "Illuminated LED Counter Display Device": "catalog.model.illuminated-led-counter-display-device",
  "Hero Sealed Envelope / Document": "catalog.model.hero-sealed-envelope-document",
  "Custom Staged Document Prop": "catalog.model.custom-staged-document-prop",
  "Trick Line / Sash Cord #4 Black Glazed (100ft)": "catalog.model.trick-line-sash-cord-4-black-glazed-100ft",
  "Blackwrap Cinefoil Matte Black Aluminum 24\" x 50ft": "catalog.model.blackwrap-cinefoil-matte-black-aluminum-24-x-50ft",
  "Bongo Ties Elastic Heavy Duty Cable Wraps (10pk)": "catalog.model.bongo-ties-elastic-heavy-duty-cable-wraps-10pk",
  "Dulling Spray 11oz Aerosol Can (Anti-Glare)": "catalog.model.dulling-spray-11oz-aerosol-can-anti-glare",
  "Compressed Air Duster Can 10oz (Dust-Off)": "catalog.model.compressed-air-duster-can-10oz-dust-off",
  "Velcro One-Wrap Cable Straps 8\" (Pack of 25)": "catalog.model.velcro-one-wrap-cable-straps-8-pack-of-25",
  "Production First Aid Kit": "catalog.model.production-first-aid-kit",
  "Fire Extinguisher 10lb ABC": "catalog.model.fire-extinguisher-10lb-abc",
  "Director’s Folding Canvas Chair": "catalog.model.director-s-folding-canvas-chair",
  "Tripod (Locked off)": "inspector.tripodLockedOff",
  "Broadcast Pedestal (Studio/OB)": "inspector.broadcastPedestalStudioOB",
  "Dana Dolly / Rail Track": "inspector.danaDollyRailTrack",
  "Camera Slider Track": "inspector.cameraSliderTrack",
  "Steadicam / Snorricam Vest": "inspector.steadicamSnorricamVest",
  "Handheld / Shoulder Rig": "inspector.handheldShoulderRig",
  "Motorized 3-Axis Gimbal (Ronin)": "inspector.motorized3AxisGimbalRonin",
  "Jib Arm / Crane Boom": "inspector.jibArmCraneBoom",
  "TechnoCrane (Telescopic)": "inspector.technocraneTelescopic",
  "Aerial Drone Quadcopter": "inspector.aerialDroneQuadcopter",
  "Cable Cam Aerial Rig": "inspector.cableCamAerialRig",
  "Car Mount / Hostess Tray": "inspector.carMountHostessTray",
  "Tracking Vehicle / Camera Car": "rig.trackingVehicle",
};

/** A catalog name by stable id, e.g. `catalogName(t, lang, 'symbol', symbol.id, symbol.name)`. */
export const catalogName = (
  t: Translate,
  lang: AppLanguage,
  kind: 'symbol' | 'prop' | 'fixture' | 'cable',
  id: string,
  fallback: string,
): string => lookup(t, lang, `catalog.${kind}.${id}`, fallback);

/** A catalog name with no id (preset / generic brand / model / rig label). */
export const catalogNameByEnglish = (
  t: Translate,
  lang: AppLanguage,
  englishName: string,
): string => {
  const key = CATALOG_NAME_KEYS[englishName];
  return key ? lookup(t, lang, key, englishName) : englishName;
};

/** Symbol-registry category (`architecture`, `lighting`, …) for display. */
export const symbolCategoryName = (t: Translate, lang: AppLanguage, category: string): string =>
  lookup(t, lang, `catalog.symbolCategory.${category}`, category);

/** Symbol-registry sub-category (`kitchen`, `moving lights`, …) for display. */
export const symbolSubCategoryName = (t: Translate, lang: AppLanguage, subCategory: string): string =>
  lookup(
    t,
    lang,
    `catalog.symbolSubCategory.${subCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    subCategory,
  );

// ---------------------------------------------------------------------------
// Domain hints
// ---------------------------------------------------------------------------

const match = (text: string, pattern: RegExp): RegExpMatchArray | null => text.match(pattern);

/**
 * Overview stage-card `detail`. The stage id selects the template family;
 * counts are captured with anchored patterns, anything else falls back.
 */
export const overviewStageDetail = (t: Translate, lang: AppLanguage, stage: OverviewStage): string => {
  const { detail } = stage;
  if (lang !== 'zh') return detail;
  let m: RegExpMatchArray | null;
  switch (stage.id) {
    case 'story':
      m = match(detail, /^(\d+) beats?$/);
      return m ? lookup(t, lang, 'domain.overview.storyDetail', detail, { count: m[1] }) : detail;
    case 'script':
      m = match(detail, /^(\d+) scenes? · (\d+) pages?$/);
      if (m) return lookup(t, lang, 'domain.overview.scriptDetailPages', detail, { count: m[1], pages: m[2] });
      m = match(detail, /^(\d+) scenes?$/);
      return m ? lookup(t, lang, 'domain.overview.scriptDetail', detail, { count: m[1] }) : detail;
    case 'storyboard':
      if (detail === 'No frames yet') return lookup(t, lang, 'domain.overview.storyboardEmpty', detail);
      m = match(detail, /^(\d+) of (\d+) frames?$/);
      return m ? lookup(t, lang, 'domain.overview.storyboardDetail', detail, { drawn: m[1], total: m[2] }) : detail;
    case 'shots':
      m = match(detail, /^(\d+) shots? · (\d+) scenes? without$/);
      if (m) return lookup(t, lang, 'domain.overview.shotsDetailBare', detail, { count: m[1], bare: m[2] });
      m = match(detail, /^(\d+) shots?$/);
      return m ? lookup(t, lang, 'domain.overview.shotsDetail', detail, { count: m[1] }) : detail;
    case 'schedule':
      if (detail === 'No shoot days') return lookup(t, lang, 'domain.overview.scheduleEmpty', detail);
      m = match(detail, /^(\d+) of (\d+) days? ready$/);
      return m ? lookup(t, lang, 'domain.overview.scheduleDetail', detail, { ready: m[1], total: m[2] }) : detail;
    case 'brief':
      m = match(detail, /^(\d+) of (\d+) fields filled$/);
      return m ? lookup(t, lang, 'domain.overview.briefDetail', detail, { filled: m[1], total: m[2] }) : detail;
    case 'concept':
      if (detail === 'Awaiting approval') return lookup(t, lang, 'domain.overview.conceptAwaiting', detail);
      if (detail === 'Not written') return lookup(t, lang, 'domain.overview.conceptNotWritten', detail);
      m = match(detail, /^Approved by (.+)$/);
      return m ? lookup(t, lang, 'domain.overview.conceptApproved', detail, { name: m[1] }) : detail;
    case 'delivery':
      if (detail === 'No deliverables listed') return lookup(t, lang, 'domain.overview.deliveryEmpty', detail);
      m = match(detail, /^(\d+) of (\d+) delivered · due (.+)$/);
      if (m) return lookup(t, lang, 'domain.overview.deliveryDetailDue', detail, { delivered: m[1], total: m[2], date: m[3] });
      m = match(detail, /^(\d+) of (\d+) delivered$/);
      return m ? lookup(t, lang, 'domain.overview.deliveryDetail', detail, { delivered: m[1], total: m[2] }) : detail;
    default:
      return detail;
  }
};

/** Fixed overview `action` strings (the "Open …" and one-line todo forms). */
const OVERVIEW_ACTION_KEYS: Record<string, string> = {
  'Open story': 'domain.overview.openStory',
  'Write the first scene': 'domain.overview.scriptTodo',
  'Open script': 'domain.overview.openScript',
  'Open storyboard': 'overview.openStoryboard',
  'Add the first shot': 'domain.overview.shotsTodo',
  'Open shot list': 'overview.openShotList',
  'Plan a shoot day': 'domain.overview.scheduleTodo',
  'Open schedule': 'overview.openSchedule',
  'Open brief': 'domain.overview.openBrief',
  'Record approval': 'domain.overview.conceptTodoRecord',
  'Write the concept': 'domain.overview.conceptTodoWrite',
  'Open concept': 'domain.overview.openConcept',
  'List the deliverables': 'domain.overview.deliveryTodoList',
  'Open delivery': 'domain.overview.openDelivery',
};

/** Overview stage-card `action` (also the hero "next step" button). */
export const overviewStageAction = (t: Translate, lang: AppLanguage, stage: OverviewStage): string => {
  const { action } = stage;
  if (lang !== 'zh') return action;
  const fixed = OVERVIEW_ACTION_KEYS[action];
  if (fixed) return lookup(t, lang, fixed, action);
  let m: RegExpMatchArray | null;
  if ((m = match(action, /^Write (\d+) beats?$/)))
    return lookup(t, lang, 'domain.overview.storyTodo', action, { count: m[1] });
  if ((m = match(action, /^Draw (\d+) frames?$/)))
    return lookup(t, lang, 'domain.overview.storyboardTodo', action, { count: m[1] });
  if ((m = match(action, /^Plan shots for (\d+) scenes?$/)))
    return lookup(t, lang, 'domain.overview.shotsTodoBare', action, { count: m[1] });
  if ((m = match(action, /^Finish (.+)$/)))
    return lookup(t, lang, 'domain.overview.scheduleTodoFinish', action, { name: m[1] });
  if ((m = match(action, /^Fill in (\d+) brief fields?$/)))
    return lookup(t, lang, 'domain.overview.briefTodo', action, { count: m[1] });
  if ((m = match(action, /^Deliver (\d+) files?$/)))
    return lookup(t, lang, 'domain.overview.deliveryTodo', action, { count: m[1] });
  return action;
};

/**
 * Coverage warning message, rebuilt from the issue's structured fields
 * (`code`, `sceneNumber`, `actorName`). Only `single_angle`'s shot size /
 * camera angle and the no-shots character count live solely in the message;
 * those are captured with anchored patterns or the message falls back.
 */
export const coverageIssueMessage = (t: Translate, lang: AppLanguage, issue: CoverageIssue): string => {
  const { message } = issue;
  if (lang !== 'zh') return message;
  const name = issue.actorName ?? lookup(t, lang, 'domain.coverage.performer', 'A performer');
  switch (issue.code) {
    case 'no_master':
      return lookup(t, lang, 'domain.coverage.noMaster', message, { scene: issue.sceneNumber });
    case 'single_angle': {
      const m = match(message, /^Scene .+ is covered from one angle only \(([^,]+), (.+)\)\.$/);
      return m
        ? lookup(t, lang, 'domain.coverage.singleAngle', message, { scene: issue.sceneNumber, size: m[1], angle: m[2] })
        : message;
    }
    case 'character_never_solo':
      return lookup(t, lang, 'domain.coverage.neverSolo', message, { name, scene: issue.sceneNumber });
    case 'character_uncovered': {
      if (issue.actorId)
        return lookup(t, lang, 'domain.coverage.uncovered', message, { name, scene: issue.sceneNumber });
      const m = match(message, /^Scene .+ has no shots \((\d+) characters? in the scene\)\.$/);
      return m
        ? lookup(t, lang, 'domain.coverage.noShots', message, { scene: issue.sceneNumber, count: m[1] })
        : message;
    }
    default:
      return message;
  }
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Schedule-health message. The issue carries `code` and `dayName`; the
 * remaining values (counts, distances, names, times) are captured with
 * anchored patterns built around the known day name, so user-entered day /
 * location / person names pass through verbatim and any template drift
 * falls back to the original message.
 */
export const scheduleIssueMessage = (t: Translate, lang: AppLanguage, issue: ScheduleIssue): string => {
  const { message, dayName } = issue;
  if (lang !== 'zh') return message;
  const day = escapeRegExp(dayName);
  let m: RegExpMatchArray | null;
  switch (issue.code) {
    case 'company_moves':
      m = match(message, new RegExp(`^${day} shoots at (\\d+) locations — (\\d+) company moves\\.$`));
      return m ? lookup(t, lang, 'domain.schedule.companyMoves', message, { day: dayName, count: m[1], moves: m[2] }) : message;
    case 'distant_locations':
      m = match(message, new RegExp(`^${day} spans (\\d+) km — (.+) to (.+) \\(straight line\\)\\.$`));
      return m ? lookup(t, lang, 'domain.schedule.distantLocations', message, { day: dayName, km: m[1], from: m[2], to: m[3] }) : message;
    case 'cast_split_across_locations':
      m = match(message, new RegExp(`^(\\d+) cast members? (?:is|are) called across ${day}'s (\\d+) km: (.+)\\.$`));
      return m ? lookup(t, lang, 'domain.schedule.castSplit', message, { count: m[1], day: dayName, km: m[2], names: m[3] }) : message;
    case 'day_overruns':
      m = match(message, new RegExp(`^${day} has (.+) of work scheduled in a (.+) day\\.$`));
      return m ? lookup(t, lang, 'domain.schedule.dayOverruns', message, { day: dayName, work: m[1], window: m[2] }) : message;
    case 'cast_unavailable':
      m = match(message, new RegExp(`^(.+) (?:is|are) marked unavailable on ${day} \\((.+)\\)\\.$`));
      if (m) return lookup(t, lang, 'domain.schedule.castUnavailableDate', message, { names: m[1], day: dayName, date: m[2] });
      m = match(message, new RegExp(`^(.+) (?:is|are) marked unavailable on ${day}\\.$`));
      return m ? lookup(t, lang, 'domain.schedule.castUnavailable', message, { names: m[1], day: dayName }) : message;
    case 'short_turnaround':
      m = match(message, new RegExp(`^(.+) turnaround: (.+) wraps (.+), ${day} calls (.+)\\.$`));
      return m
        ? lookup(t, lang, 'domain.schedule.shortTurnaround', message, { duration: m[1], previous: m[2], wrap: m[3], day: dayName, call: m[4] })
        : message;
    default:
      return message;
  }
};

/** Continuity department labels already translated in batch 2. */
const DEPARTMENT_KEYS: Record<ContinuityDepartment, I18nKey> = {
  wardrobe: 'continuity.department.wardrobe',
  hair: 'continuity.department.hair',
  makeup: 'continuity.department.makeup',
  props: 'continuity.department.props',
};

/**
 * Continuity conflict message, rebuilt entirely from structured fields
 * (`subjectName`, `department`, `scriptDay`, the notes' scene numbers).
 */
export const continuityConflictMessage = (
  t: Translate,
  lang: AppLanguage,
  conflict: ContinuityConflict,
): string => {
  const { message } = conflict;
  if (lang !== 'zh') return message;
  const scenes = conflict.notes
    .map((note) => note.sceneNumber?.trim())
    .filter((sceneNumber): sceneNumber is string => !!sceneNumber);
  const params = {
    name: conflict.subjectName,
    department: t(DEPARTMENT_KEYS[conflict.department]),
    day: conflict.scriptDay,
  };
  return scenes.length > 0
    ? lookup(t, lang, 'domain.continuity.conflictScenes', message, { ...params, scenes: scenes.join(', ') })
    : lookup(t, lang, 'domain.continuity.conflict', message, params);
};

/** Fixed photometric-calculation warnings from the lighting domain. */
const PHOTOMETRIC_KEYS: Record<string, string> = {
  'Add a photometric reference first.': 'domain.photometric.noReference',
  'Illuminance and distances must be greater than zero.': 'domain.photometric.positive',
  'Dimmer percentages are invalid.': 'domain.photometric.dimmerInvalid',
  'Inverse-square and linear dimmer approximation; verify critical measurements on set.':
    'domain.photometric.approximation',
};

/**
 * Inspector photometric warning. Four are fixed strings; the two
 * transmission warnings are `<modifier label>: <fixed suffix>`, matched by
 * anchored suffix so the (possibly user-entered) label passes through.
 */
export const photometricWarning = (t: Translate, lang: AppLanguage, warning: string): string => {
  if (lang !== 'zh') return warning;
  const fixed = PHOTOMETRIC_KEYS[warning];
  if (fixed) return lookup(t, lang, fixed, warning);
  let m = match(warning, /^(.+): transmission is unknown\.$/);
  if (m) return lookup(t, lang, 'domain.photometric.transmissionUnknown', warning, { name: m[1] });
  m = match(warning, /^(.+): transmission must be above 0 and at most 100%\.$/);
  if (m) return lookup(t, lang, 'domain.photometric.transmissionRange', warning, { name: m[1] });
  return warning;
};
