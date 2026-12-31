import type { PropType } from '../../types';
import { stageAssetPreview } from './stageAssetPreview';
import { setAssetPreview } from './setAssetPreview';
import { accessoryAssetPreview } from './accessoryAssetPreview';

/** Shared aliases ensure existing prop placements and library symbols use the same models. */
export const PRODUCTION_PREVIEW_ALIASES: Readonly<Record<string, string>> = {
  stage: 'stage', stage_riser: 'riser', stage_runway: 'stage', stage_truss: 'tower',
  speaker_stack: 'speaker', speaker_array: 'array', sub_stack: 'sub', monitor_wedge: 'wedge',
  foh_console: 'console', monitor_console: 'console', video_wall: 'screen', amp_stack: 'speaker',
  drum_kit: 'drums', keyboard_rig: 'keyboard', mic_stand: 'mic', barricade: 'barrier',
  sound_boom: 'boom', c_stand: 'cstand', tripod: 'tripod', director_chair: 'director-chair',
  apple_box: 'apple', camera_cart: 'cart', green_screen: 'backdrop', plant: 'plant', tree: 'tree',
  stairs: 'stairs', table_coffee: 'coffee', bar_counter: 'counter', bar_stool: 'stool', tv: 'tv',
  sofa_sectional: 'sectional', stove: 'stove',
  fridge: 'fridge', sink: 'sink', toilet: 'toilet', bathtub: 'bathtub', shower: 'shower', radiator: 'radiator', column: 'column', railing: 'barrier',
  'staging.stage-deck': 'riser', 'staging.main-stage': 'stage', 'staging.runway': 'stage',
  'staging.truss-tower': 'tower', 'staging.truss-goalpost': 'goalpost', 'staging.circular-truss-4m': 'truss-ring',
  'staging.box-truss-1m': 'truss', 'staging.box-truss-2m': 'truss', 'staging.box-truss-3m': 'truss',
  'staging.ladder-truss-2m': 'ladder',
  'staging.triangle-truss-2m': 'triangle', 'staging.truss-base-plate': 'baseplate',
  'staging.truss-corner-90': 'truss-corner', 'staging.truss-t-junction': 'truss-t', 'staging.truss-cross-junction': 'truss-cross',
  'staging.foh-barrier': 'barrier', 'staging.drum-riser': 'riser', 'staging.camera-pit': 'barrier',
  'audio.dj-booth': 'dj', 'audio.line-array-hang': 'array', 'audio.sub-array': 'sub', 'audio.delay-tower': 'delay',
  'audio.monitor-wedge': 'wedge', 'audio.foh-console': 'console', 'audio.monitor-console': 'console',
  'backline.mic-stand': 'mic', 'backline.drum-kit': 'drums', 'backline.keyboard-rig': 'keyboard', 'backline.guitar-amp': 'speaker',
  'video.led-wall': 'screen', 'broadcast.vision-mixer': 'console', 'broadcast.ccu': 'console',
  'broadcast.commentary-desk': 'desk', 'broadcast.monitor-wall': 'monitor-wall',
  'grip.sandbag': 'sandbag', 'grip.c-stand-flag': 'flag',
  'arch.sink': 'sink', 'arch.toilet': 'toilet', 'arch.bathtub': 'bathtub', 'arch.shower': 'shower', 'arch.fridge': 'fridge',
  'arch.stairs': 'stairs', 'arch.structural-column': 'column', 'arch.hob': 'hob', 'arch.oven-range': 'stove',
  'arch.dishwasher': 'dishwasher', 'arch.washing-machine': 'washer', 'arch.bathroom-vanity': 'sink',
  // Scene floor plan elements reuse the closest preview model.
  rug: 'box', floor_lamp: 'circle', table_lamp: 'circle', dresser: 'box', mirror: 'screen', curtain: 'backdrop', room_divider: 'barrier', bunk_bed: 'box', crib: 'box', office_chair: 'director-chair', conference_table: 'counter', whiteboard: 'screen', blackboard: 'screen', projector_screen: 'screen', safe: 'box', washing_machine: 'fridge', dryer: 'fridge', microwave: 'fridge', dishwasher: 'fridge', oven: 'fridge', bidet: 'toilet', towel_rail: 'barrier', shoe_cabinet: 'box', coat_rack: 'truss', filing_cabinet: 'box', printer: 'fridge', hospital_bed: 'box', wheelchair: 'cart', exam_table: 'box', barber_chair: 'director-chair', pool_table: 'stage', ping_pong_table: 'counter', treadmill: 'riser', piano: 'console', upright_piano: 'console', altar: 'counter', lectern: 'box', classroom_desk: 'counter', reception_desk: 'counter', elevator: 'tower', escalator: 'stairs', turnstile: 'barrier', vending_machine: 'fridge', atm: 'fridge', trash_bin: 'box', planter: 'plant', aquarium: 'box', sofa_bed: 'box', dining_chair: 'director-chair', kitchen_table: 'counter', island_stool: 'director-chair', bathtub_freestanding: 'bathtub', shower_cubicle: 'shower', water_heater: 'fridge', air_conditioner: 'fridge', ceiling_fan: 'circle', chandelier: 'circle', wall_clock: 'circle', painting: 'screen', bookshelf_tall: 'box', display_cabinet: 'box', counter: 'counter', shelf_rack: 'truss', workbench: 'counter', tool_cabinet: 'box', dog_house: 'stage', cat_tree: 'truss', building: 'stage', house: 'stage', shopfront: 'backdrop', warehouse: 'stage', tent: 'stage', canopy: 'backdrop', market_stall: 'counter', food_truck: 'box', bus: 'box', minibus: 'box', motorcycle: 'box', bicycle: 'box', scooter: 'box', ambulance: 'box', fire_truck: 'box', pickup_truck: 'box', van: 'box', container: 'box', tower_crane: 'tower', scaffolding: 'truss', fence: 'barrier', gate: 'barrier', hedge: 'plant', flower_bed: 'plant', lawn: 'stage', plaza: 'stage', fountain: 'circle', statue: 'column', bench: 'counter', street_lamp: 'circle', traffic_light: 'tower', bus_stop: 'backdrop', crosswalk: 'stage', intersection: 'stage', overpass: 'stage', bridge: 'stage', tunnel: 'stage', river: 'stage', lake: 'stage', hill: 'stage', rock: 'box', bush: 'plant', palm_tree: 'tree', pine_tree: 'tree', playground: 'stage', swing: 'truss', slide: 'stairs', swimming_pool: 'stage', basketball_court: 'stage', football_field: 'stage', parking_space: 'stage', parking_lot: 'stage', gas_station: 'stage', charging_station: 'box', billboard: 'screen', signpost: 'box', mailbox: 'box', fire_hydrant: 'box', manhole: 'circle', speed_bump: 'barrier', guardrail: 'barrier', railway: 'stage', train: 'box', platform: 'riser', dock: 'stage', boat: 'box', lighthouse: 'tower', windmill: 'tower', barn: 'stage', greenhouse: 'stage', campfire: 'circle', picnic_table: 'counter', gazebo: 'stage', pergola: 'truss', phone_booth: 'box', newsstand: 'counter', public_toilet: 'stage', subway_entrance: 'stairs', staircase_outdoor: 'stairs', ramp: 'stairs', bollard: 'column', traffic_cone: 'box', road_sign: 'box', power_pole: 'column', water_tower: 'tower', chimney: 'column', cemetery: 'stage', farmland: 'stage', vineyard: 'stage', beach: 'stage', waterfall: 'stage', cave: 'stage', cliff: 'stage', island: 'stage',
};

export function productionAssetPreview(propType: PropType | undefined, symbolId: string | undefined, paint: string) {
  const kind = PRODUCTION_PREVIEW_ALIASES[symbolId ?? propType ?? ''];
  return (kind ? stageAssetPreview(kind, paint) ?? setAssetPreview(kind, paint) : undefined)
    ?? accessoryAssetPreview(kind ?? symbolId ?? propType ?? '', paint);
}
