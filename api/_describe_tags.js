// api/_describe_tags.js - the FIXED tag list for the photo describer (api/photo-describe.js).
//
// One source of truth. The same list is seeded into public.photo_tag_vocab by
// photo_describe.sql (generated from this file), and photo_ai_batch_collect() refuses any
// stored tag that is not in that table. Change a tag here AND in the SQL together; the gate
// compares the two and goes red when they drift.
//
// Groups 'side' and 'stage' are NOT model tags: the model answers them in their own required
// fields (side / stage). A known side or stage is then stored as a tag beside the others, so
// Ask can find "front" photos; side_unknown / stage_unknown are never stored.

export const TAG_GROUPS = {
  view: ['exterior', 'interior', 'roof', 'attic', 'close_up', 'wide', 'aerial'],
  subject: ['house', 'garage', 'shed', 'document', 'screenshot', 'material_label', 'sample_board',
    'vehicle', 'yard', 'other'],
  side: ['front', 'side', 'back', 'side_unknown'],
  stage: ['before', 'during', 'after', 'stage_unknown'],
  part: ['shingles', 'ridge_cap', 'hip', 'valley', 'flashing', 'drip_edge', 'chimney', 'skylight',
    'vent', 'pipe_boot', 'decking', 'underlayment', 'gutter', 'downspout', 'gutter_guard', 'soffit',
    'fascia', 'siding', 'trim', 'wall', 'window', 'door', 'garage_door', 'shutter', 'porch', 'deck',
    'foundation', 'ceiling', 'insulation', 'rafters'],
  material: ['asphalt_shingle', 'metal', 'flat_membrane', 'slate', 'tile', 'brick', 'stone', 'vinyl',
    'wood', 'fiber_cement', 'stucco', 'aluminum', 'osb', 'plywood', 'glass'],
  colour: ['black', 'grey', 'brown', 'tan', 'white', 'red', 'blue', 'green'],
  equipment: ['ladder', 'tarp', 'dumpster', 'harness', 'roof_jacks', 'scaffold', 'tools'],
  people: ['worker'],
  damage: ['hail_impact', 'wind_lifted', 'missing_shingle', 'granule_loss', 'cracked_split', 'nail_pop',
    'exposed_fastener', 'flashing_failed', 'flashing_missing', 'ponding_debris', 'decking_sag', 'ice_dam',
    'gutter_damage', 'downspout_damage', 'soffit_damage', 'fascia_damage', 'siding_damage',
    'masonry_damage', 'vegetation_contact', 'paint_deterioration', 'window_glass_damage',
    'window_seal_failure', 'window_frame_damage', 'deck_penetration', 'underlayment_exposed',
    'hardware_loose', 'electrical_hazard', 'interior_water_damage']
};

export const SIDES = TAG_GROUPS.side.slice();     // front, side, back, side_unknown
export const STAGES = TAG_GROUPS.stage.slice();   // before, during, after, stage_unknown

// The tags the model may put in its "tags" array (every group except side and stage).
export const TAGS = Object.keys(TAG_GROUPS)
  .filter(g => g !== 'side' && g !== 'stage')
  .reduce((all, g) => all.concat(TAG_GROUPS[g]), []);

// Every tag that may be STORED (the vocab table): model tags plus a known side and stage.
export const ALL_TAGS = Object.keys(TAG_GROUPS).reduce((all, g) => all.concat(TAG_GROUPS[g]), []);

export const MAX_TAGS = 12;
