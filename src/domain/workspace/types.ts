/**
 * The workspaces of a production. Every project has all of them: what a
 * production uses is decided by its content, not by a project type.
 */

export type ModuleId =
  // Plan family
  | 'floorplan'
  | 'locations'
  | 'assets'
  | 'annotations'
  // Create family
  | 'overview'
  | 'bible'
  | 'story'
  | 'interviews'
  | 'delivery'
  | 'script'
  | 'documents'
  | 'av_script'
  | 'breakdown'
  | 'shots'
  | 'storyboard'
  | 'moodboard'
  // Schedule family
  | 'schedule'
  | 'run_of_show'
  | 'call_sheets'
  | 'production_day'
  // Technical family
  | 'equipment'
  | 'fixtures_dmx'
  | 'cables_signal'
  | 'connections'
  | 'power'
  | 'rigging'
  // Logistics family
  | 'logistics'
  // Production-day family
  | 'continuity'
  // People & management family
  | 'contacts'
  | 'tasks'
  | 'budget'
  // Collaborate family
  | 'comments';
