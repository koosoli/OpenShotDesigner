export type { Person, PersonKind, PersonPhoto, CastAssignment, UnavailableRange } from './types';
export { charactersPlayedBy, characterPortrait, personPortrait } from './castLinks';
export type { PlayedCharacter, Portrait } from './castLinks';
export { personUnavailableOn } from './availability';
export {
  DEFAULT_HEADSHOT_FRAMING,
  framingSlack,
  MAX_HEADSHOT_ZOOM,
  headshotImageStyle,
  isDefaultFraming,
  normaliseFraming,
  panFraming,
  zoomFraming,
  dragFraming,
  framingTravelPx,
  UNLOCK_ZOOM,
} from './headshot';
export type { FramingSlack, HeadshotFraming } from './headshot';
export {
  PERSON_KINDS,
  PERSON_KIND_LABELS,
  PRODUCTION_DEPARTMENTS,
  allPhonesFor,
  assignCast,
  callSheetPhone,
  castPersonForCharacter,
  filterPeople,
  groupPeopleByCategory,
  groupPeopleByDepartment,
  PERSON_CATEGORIES,
  personCategory,
  parsePeopleCsv,
  peopleToCsv,
  personInitials,
  removePerson,
  setCastNumber,
  sortPeople,
  unassignCast,
  upsertPerson,
  usesProductionPhone,
} from './logic';
export type { CategoryGroup, DepartmentGroup, PeopleFilter, PeopleReferences, PersonCategory } from './logic';
export {
  KEY_CREW_ROLES,
  assignKeyCrew,
  isKeyCrew,
  keyCrewDisplayName,
  keyCrewMember,
  keyCrewMembers,
  keyCrewRoleByKey,
  personRoleTitles,
  personHoldsRole,
  projectHeadFieldsFor,
} from './keyRoles';
export type { KeyCrewRole } from './keyRoles';
