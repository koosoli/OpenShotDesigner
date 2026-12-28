/**
 * The language a production's paperwork is printed in.
 *
 * This is a PROJECT setting, not a browser setting, for exactly the reason
 * currency formatting is (see `documentFormat.ts`). A call sheet is a shared
 * artefact: if it followed the exporting browser, the same document would be
 * German for the producer who made it and English for the AD who re-exported
 * it an hour later, and the crew would be holding two different pages. The
 * production decides once, and every export agrees.
 *
 * The app's own chrome stays on the reader's language — that is `src/i18n`,
 * and it is a different question. A German AD can prefer a German interface
 * while shooting an English-language co-production whose paperwork must be
 * English, and vice versa.
 *
 * Scope, stated honestly: this covers the CALL SHEET. It is the document the
 * crew physically holds, so it was the right one to do first, and doing one
 * document completely is worth more than doing thirteen of them partially.
 * The remaining report views still print English; adding one is a matter of
 * extending `DOCUMENT_STRINGS` and swapping its literals, with no further
 * design decisions to make.
 */

export type DocumentLanguage = 'en' | 'zh' | 'de';

export const DOCUMENT_LANGUAGES: readonly DocumentLanguage[] = ['en', 'zh', 'de'];

/** How each language is offered in the picker, in its own language. */
export const DOCUMENT_LANGUAGE_LABELS: Record<DocumentLanguage, string> = {
  en: 'English',
  zh: '中文',
  de: 'Deutsch',
};

/**
 * Every string a call sheet prints.
 *
 * English is the source of truth and the fallback: a key missing from another
 * language falls back to English rather than rendering the key itself, because
 * an English word on a German call sheet is readable and `callsheet.unitBase`
 * is not.
 *
 * The German is deliberately the vocabulary German crews actually use on set,
 * not a dictionary translation. "Disposition" is what a German call sheet is
 * called; "Anruf" for `Call` would be wrong and slightly comic.
 */
type DocumentKey =
  | 'callsheet.draft'
  | 'callsheet.generalCrewCall'
  | 'callsheet.plannedWrap'
  | 'callsheet.weather'
  | 'callsheet.sunrise'
  | 'callsheet.sunset'
  | 'callsheet.magicHourAm'
  | 'callsheet.magicHourPm'
  | 'callsheet.unitBase'
  | 'callsheet.parking'
  | 'callsheet.walkies'
  | 'callsheet.nearestHospital'
  | 'callsheet.safetyBulletin'
  | 'callsheet.generalNotes'
  | 'callsheet.readinessWarnings'
  | 'callsheet.shootingSchedule'
  | 'callsheet.totalEstimatedTime'
  | 'callsheet.locations'
  | 'callsheet.location'
  | 'callsheet.address'
  | 'callsheet.map'
  | 'callsheet.openMap'
  | 'callsheet.cast'
  | 'callsheet.crew'
  | 'callsheet.headsOfDepartment'
  | 'callsheet.name'
  | 'callsheet.role'
  | 'callsheet.call'
  | 'callsheet.contact'
  | 'callsheet.contactNotes'
  | 'callsheet.transportAndPickups'
  | 'callsheet.pickUpFrom'
  | 'callsheet.time'
  | 'callsheet.start'
  | 'callsheet.type'
  | 'callsheet.item'
  | 'callsheet.omitted'
  | 'callsheet.pickup'
  | 'callsheet.title'
  | 'callsheet.dayTypeShoot'
  | 'callsheet.dayTypeRehearsal'
  | 'callsheet.dayTypeScout'
  | 'callsheet.dayTypeEvent'
  | 'callsheet.revision'
  | 'callsheet.issued'
  | 'callsheet.productionLogo'
  | 'callsheet.dateNotSet'
  | 'callsheet.dateNotSetSentence'
  | 'callsheet.setManually'
  | 'callsheet.noLocations'
  | 'callsheet.sceneShort'
  | 'callsheet.estimatedShort'
  | 'callsheet.viaAdDept'
  | 'callsheet.sharedRole'
  | 'callsheet.noCast'
  | 'callsheet.noCrew'
  | 'callsheet.tbc'
  | 'callsheet.contactRemoved'
  | 'callsheet.lookAhead'
  | 'callsheet.crewCallLabel'
  | 'callsheet.wrapLabel'
  | 'callsheet.noLocationLinked'
  | 'callsheet.nothingScheduled'
  | 'callsheet.castLabel'
  | 'callsheet.footerGenerated'
  | 'callsheet.footerDisclaimer'
  | 'callsheet.kindScene'
  | 'callsheet.kindSetup'
  | 'callsheet.kindSegment'
  | 'callsheet.kindBanner'
  | 'callsheet.kindShots'
  | 'callsheet.kindCue'
  | 'callsheet.deptCamera'
  | 'callsheet.deptLighting'
  | 'callsheet.deptSound'
  | 'callsheet.deptVideo'
  | 'callsheet.deptStageGrip'
  | 'callsheet.deptProduction'
  | 'callsheet.deptOther'
  | 'callsheet.warnDateNotSet'
  | 'callsheet.warnCrewCallNotSet'
  | 'callsheet.warnScheduleEmpty'
  | 'callsheet.warnNoLocation'
  | 'callsheet.warnHospitalNotSet'
  | 'callsheet.unknownContact'
  | 'callsheet.omittedPrefix'
  | 'callsheet.unresolvedScene'
  | 'callsheet.unresolvedSetup'
  | 'callsheet.unresolvedSegment'
  | 'callsheet.unresolvedCue';

const EN: Record<DocumentKey, string> = {
  'callsheet.draft': 'DRAFT',
  'callsheet.generalCrewCall': 'General crew call',
  'callsheet.plannedWrap': 'Planned wrap',
  'callsheet.weather': 'Weather',
  'callsheet.sunrise': 'Sunrise',
  'callsheet.sunset': 'Sunset',
  'callsheet.magicHourAm': 'Magic hour AM',
  'callsheet.magicHourPm': 'Magic hour PM',
  'callsheet.unitBase': 'Unit base',
  'callsheet.parking': 'Parking / access',
  'callsheet.walkies': 'Walkies',
  'callsheet.nearestHospital': 'Nearest hospital',
  'callsheet.safetyBulletin': 'Safety bulletin',
  'callsheet.generalNotes': 'General notes',
  'callsheet.readinessWarnings': 'Readiness warnings',
  'callsheet.shootingSchedule': 'Shooting schedule',
  'callsheet.totalEstimatedTime': 'Total estimated time',
  'callsheet.locations': 'Locations',
  'callsheet.location': 'Location',
  'callsheet.address': 'Address',
  'callsheet.map': 'Map',
  'callsheet.openMap': 'Open map',
  'callsheet.cast': 'Cast',
  'callsheet.crew': 'Crew',
  'callsheet.headsOfDepartment': 'Heads of department',
  'callsheet.name': 'Name',
  'callsheet.role': 'Role',
  'callsheet.call': 'Call',
  'callsheet.contact': 'Contact',
  'callsheet.contactNotes': 'Contact / notes',
  'callsheet.transportAndPickups': 'Transport & pick-ups',
  'callsheet.pickUpFrom': 'Pick-up from',
  'callsheet.time': 'Time',
  'callsheet.start': 'Start',
  'callsheet.type': 'Type',
  'callsheet.item': 'Item',
  'callsheet.omitted': 'Omitted',
  'callsheet.pickup': 'P/U',
  'callsheet.title': 'Call sheet',
  'callsheet.dayTypeShoot': 'shoot',
  'callsheet.dayTypeRehearsal': 'rehearsal',
  'callsheet.dayTypeScout': 'scout',
  'callsheet.dayTypeEvent': 'event',
  'callsheet.revision': 'REV',
  'callsheet.issued': 'issued',
  'callsheet.productionLogo': 'Production logo',
  'callsheet.dateNotSet': 'DATE NOT SET',
  'callsheet.dateNotSetSentence': 'Date not set',
  'callsheet.setManually': 'set',
  'callsheet.noLocations': 'No locations recorded for this day.',
  'callsheet.sceneShort': 'Sc.',
  'callsheet.estimatedShort': 'Est.',
  'callsheet.viaAdDept': 'Via AD dept',
  'callsheet.sharedRole': 'shared role',
  'callsheet.noCast': 'No cast scheduled.',
  'callsheet.noCrew': 'No crew listed.',
  'callsheet.tbc': 'TBC',
  'callsheet.contactRemoved': '(contact removed)',
  'callsheet.lookAhead': 'Look ahead',
  'callsheet.crewCallLabel': 'crew call',
  'callsheet.wrapLabel': 'wrap',
  'callsheet.noLocationLinked': 'No location linked yet',
  'callsheet.nothingScheduled': 'Nothing scheduled yet.',
  'callsheet.castLabel': 'Cast:',
  'callsheet.footerGenerated': 'Generated from project data',
  'callsheet.footerDisclaimer': 'All times are estimates for planning purposes only and are not a safety or engineering certification.',
  'callsheet.kindScene': 'Scene',
  'callsheet.kindSetup': 'Setup',
  'callsheet.kindSegment': 'Segment',
  'callsheet.kindBanner': 'Banner',
  'callsheet.kindShots': 'Shots',
  'callsheet.kindCue': 'Cue',
  'callsheet.deptCamera': 'Camera',
  'callsheet.deptLighting': 'Lighting / Electric',
  'callsheet.deptSound': 'Sound',
  'callsheet.deptVideo': 'Video',
  'callsheet.deptStageGrip': 'Stage / Grip',
  'callsheet.deptProduction': 'Production',
  'callsheet.deptOther': 'Other departments',
  'callsheet.warnDateNotSet': 'Shooting date is not set.',
  'callsheet.warnCrewCallNotSet': 'Crew call is not set.',
  'callsheet.warnScheduleEmpty': 'The shooting-day schedule is empty.',
  'callsheet.warnNoLocation': 'No shooting location is linked to this day.',
  'callsheet.warnHospitalNotSet': 'Nearest hospital / emergency facility is not set.',
  'callsheet.unknownContact': 'Unknown contact',
  'callsheet.omittedPrefix': 'Omitted — ',
  'callsheet.unresolvedScene': 'Unresolved scene',
  'callsheet.unresolvedSetup': 'Unresolved setup',
  'callsheet.unresolvedSegment': 'Unresolved segment',
  'callsheet.unresolvedCue': 'Unresolved cue',
};

const DE: Partial<Record<DocumentKey, string>> = {
  'callsheet.draft': 'ENTWURF',
  'callsheet.generalCrewCall': 'Allgemeine Crew-Zeit',
  'callsheet.plannedWrap': 'Geplantes Drehende',
  'callsheet.weather': 'Wetter',
  'callsheet.sunrise': 'Sonnenaufgang',
  'callsheet.sunset': 'Sonnenuntergang',
  'callsheet.magicHourAm': 'Blaue Stunde morgens',
  'callsheet.magicHourPm': 'Blaue Stunde abends',
  'callsheet.unitBase': 'Basislager',
  'callsheet.parking': 'Parken / Zufahrt',
  'callsheet.walkies': 'Funkkanäle',
  'callsheet.nearestHospital': 'Nächstes Krankenhaus',
  'callsheet.safetyBulletin': 'Sicherheitshinweise',
  'callsheet.generalNotes': 'Allgemeine Hinweise',
  'callsheet.readinessWarnings': 'Offene Punkte',
  'callsheet.shootingSchedule': 'Drehplan',
  'callsheet.totalEstimatedTime': 'Geschätzte Gesamtzeit',
  'callsheet.locations': 'Motive',
  'callsheet.location': 'Motiv',
  'callsheet.address': 'Adresse',
  'callsheet.map': 'Karte',
  'callsheet.openMap': 'Karte öffnen',
  'callsheet.cast': 'Darsteller',
  'callsheet.crew': 'Crew',
  'callsheet.headsOfDepartment': 'Abteilungsleitungen',
  'callsheet.name': 'Name',
  'callsheet.role': 'Funktion',
  'callsheet.call': 'Zeit',
  'callsheet.contact': 'Kontakt',
  'callsheet.contactNotes': 'Kontakt / Notizen',
  'callsheet.transportAndPickups': 'Transport & Abholungen',
  'callsheet.pickUpFrom': 'Abholung ab',
  'callsheet.time': 'Zeit',
  'callsheet.start': 'Beginn',
  'callsheet.type': 'Art',
  'callsheet.item': 'Position',
  'callsheet.omitted': 'Entfällt',
  'callsheet.pickup': 'N.D.',
  'callsheet.title': 'Disposition',
  'callsheet.dayTypeShoot': 'Drehtag',
  'callsheet.dayTypeRehearsal': 'Probe',
  'callsheet.dayTypeScout': 'Motivbesichtigung',
  'callsheet.dayTypeEvent': 'Veranstaltung',
  'callsheet.revision': 'Version',
  'callsheet.issued': 'ausgegeben',
  'callsheet.productionLogo': 'Produktionslogo',
  'callsheet.dateNotSet': 'DATUM NICHT GESETZT',
  'callsheet.dateNotSetSentence': 'Datum nicht gesetzt',
  'callsheet.setManually': 'manuell',
  'callsheet.noLocations': 'Keine Motive für diesen Tag erfasst.',
  'callsheet.sceneShort': 'Bild',
  'callsheet.estimatedShort': 'Dauer',
  'callsheet.viaAdDept': 'Über die Regieassistenz',
  'callsheet.sharedRole': 'geteilte Funktion',
  'callsheet.noCast': 'Keine Darsteller eingeplant.',
  'callsheet.noCrew': 'Keine Crew aufgeführt.',
  'callsheet.tbc': 'offen',
  'callsheet.contactRemoved': '(Kontakt entfernt)',
  'callsheet.lookAhead': 'Ausblick',
  'callsheet.crewCallLabel': 'Crew-Zeit',
  'callsheet.wrapLabel': 'Drehende',
  'callsheet.noLocationLinked': 'Noch kein Motiv verknüpft',
  'callsheet.nothingScheduled': 'Noch nichts geplant.',
  'callsheet.castLabel': 'Darsteller:',
  'callsheet.footerGenerated': 'Aus Projektdaten generiert',
  'callsheet.footerDisclaimer': 'Alle Zeiten sind Schätzwerte zur Planung und keine Sicherheits- oder Ingenieurzertifizierung.',
  'callsheet.kindScene': 'Szene',
  'callsheet.kindSetup': 'Einstellung',
  'callsheet.kindSegment': 'Abschnitt',
  'callsheet.kindBanner': 'Hinweis',
  'callsheet.kindShots': 'Einstellungen',
  'callsheet.kindCue': 'Cue-Punkt',
  'callsheet.deptCamera': 'Kamera',
  'callsheet.deptLighting': 'Licht / Elektrik',
  'callsheet.deptSound': 'Ton',
  'callsheet.deptVideo': 'Video-Team',
  'callsheet.deptStageGrip': 'Bühne / Grip',
  'callsheet.deptProduction': 'Produktion',
  'callsheet.deptOther': 'Andere Abteilungen',
  'callsheet.warnDateNotSet': 'Drehdatum ist nicht gesetzt.',
  'callsheet.warnCrewCallNotSet': 'Crew-Zeit ist nicht gesetzt.',
  'callsheet.warnScheduleEmpty': 'Der Drehplan für diesen Tag ist leer.',
  'callsheet.warnNoLocation': 'Kein Drehort mit diesem Tag verknüpft.',
  'callsheet.warnHospitalNotSet': 'Nächstes Krankenhaus / Notfallversorgung ist nicht gesetzt.',
  'callsheet.unknownContact': 'Unbekannter Kontakt',
  'callsheet.omittedPrefix': 'Entfällt — ',
  'callsheet.unresolvedScene': 'Nicht aufgelöste Szene',
  'callsheet.unresolvedSetup': 'Nicht aufgelöste Einstellung',
  'callsheet.unresolvedSegment': 'Nicht aufgelöster Abschnitt',
  'callsheet.unresolvedCue': 'Nicht aufgelöster Cue-Punkt',
};

/**
 * Chinese, in the vocabulary a Chinese unit actually prints on a 通告单:
 * 全组通告时间 for general crew call, 大本营 for unit base, 取消 for an
 * omitted strip. Complete like the German, so a Chinese sheet is never
 * half English.
 */
const ZH: Record<DocumentKey, string> = {
  'callsheet.draft': '草稿',
  'callsheet.generalCrewCall': '全组通告时间',
  'callsheet.plannedWrap': '计划收工',
  'callsheet.weather': '天气',
  'callsheet.sunrise': '日出',
  'callsheet.sunset': '日落',
  'callsheet.magicHourAm': '清晨黄金时段',
  'callsheet.magicHourPm': '傍晚黄金时段',
  'callsheet.unitBase': '大本营',
  'callsheet.parking': '停车 / 出入',
  'callsheet.walkies': '对讲机频道',
  'callsheet.nearestHospital': '最近医院',
  'callsheet.safetyBulletin': '安全提示',
  'callsheet.generalNotes': '备注',
  'callsheet.readinessWarnings': '待确认事项',
  'callsheet.shootingSchedule': '拍摄安排',
  'callsheet.totalEstimatedTime': '预计总时长',
  'callsheet.locations': '拍摄地',
  'callsheet.location': '拍摄地',
  'callsheet.address': '地址',
  'callsheet.map': '地图',
  'callsheet.openMap': '打开地图',
  'callsheet.cast': '演员',
  'callsheet.crew': '工作人员',
  'callsheet.headsOfDepartment': '各部门负责人',
  'callsheet.name': '姓名',
  'callsheet.role': '职位 / 角色',
  'callsheet.call': '通告时间',
  'callsheet.contact': '联系方式',
  'callsheet.contactNotes': '联系方式 / 备注',
  'callsheet.transportAndPickups': '交通与接送',
  'callsheet.pickUpFrom': '接送地点',
  'callsheet.time': '时间',
  'callsheet.start': '开始',
  'callsheet.type': '类型',
  'callsheet.item': '内容',
  'callsheet.omitted': '取消',
  'callsheet.pickup': '接送',
  'callsheet.title': '通告单',
  'callsheet.dayTypeShoot': '拍摄日',
  'callsheet.dayTypeRehearsal': '排练',
  'callsheet.dayTypeScout': '勘景',
  'callsheet.dayTypeEvent': '活动',
  'callsheet.revision': '版次',
  'callsheet.issued': '发布于',
  'callsheet.productionLogo': '制作公司标志',
  'callsheet.dateNotSet': '日期未定',
  'callsheet.dateNotSetSentence': '日期未定',
  'callsheet.setManually': '手动设定',
  'callsheet.noLocations': '当日未记录拍摄地。',
  'callsheet.sceneShort': '场',
  'callsheet.estimatedShort': '预计时长',
  'callsheet.viaAdDept': '经副导演组',
  'callsheet.sharedRole': '兼任',
  'callsheet.noCast': '当日无演员通告。',
  'callsheet.noCrew': '未列工作人员。',
  'callsheet.tbc': '待定',
  'callsheet.contactRemoved': '（联系人已删除）',
  'callsheet.lookAhead': '下一拍摄日预告',
  'callsheet.crewCallLabel': '全组通告',
  'callsheet.wrapLabel': '收工',
  'callsheet.noLocationLinked': '尚未关联拍摄地',
  'callsheet.nothingScheduled': '尚未排期。',
  'callsheet.castLabel': '演员：',
  'callsheet.footerGenerated': '由项目数据生成',
  'callsheet.footerDisclaimer': '所有时间均为计划预估，不构成安全或工程认证。',
  'callsheet.kindScene': '场次',
  'callsheet.kindSetup': '机位设置',
  'callsheet.kindSegment': '段落',
  'callsheet.kindBanner': '横幅',
  'callsheet.kindShots': '镜头',
  'callsheet.kindCue': '流程点',
  'callsheet.deptCamera': '摄影组',
  'callsheet.deptLighting': '灯光 / 电力组',
  'callsheet.deptSound': '录音组',
  'callsheet.deptVideo': '视频组',
  'callsheet.deptStageGrip': '舞台 / 辅助器材组',
  'callsheet.deptProduction': '制片组',
  'callsheet.deptOther': '其他部门',
  'callsheet.warnDateNotSet': '拍摄日期未定。',
  'callsheet.warnCrewCallNotSet': '全组通告时间未定。',
  'callsheet.warnScheduleEmpty': '当日拍摄排期为空。',
  'callsheet.warnNoLocation': '当日未关联拍摄地。',
  'callsheet.warnHospitalNotSet': '最近医院 / 急救设施未设定。',
  'callsheet.unknownContact': '未知联系人',
  'callsheet.omittedPrefix': '取消 — ',
  'callsheet.unresolvedScene': '未解析场次',
  'callsheet.unresolvedSetup': '未解析机位设置',
  'callsheet.unresolvedSegment': '未解析段落',
  'callsheet.unresolvedCue': '未解析流程点',
};

const DICTIONARIES: Record<DocumentLanguage, Partial<Record<DocumentKey, string>>> = {
  en: EN,
  zh: ZH,
  de: DE,
};

/** Reads a document string, falling back to English for anything untranslated. */
export type DocumentText = (key: DocumentKey) => string;

/**
 * The translator for one language.
 *
 * Returns a plain function rather than an object so call sites read as
 * `t('callsheet.call')` and a missing key is a compile error, not a blank cell
 * on a printed page.
 */
export const documentTextFor = (language: DocumentLanguage | undefined): DocumentText => {
  const dictionary = DICTIONARIES[language ?? 'en'] ?? EN;
  return (key) => dictionary[key] ?? EN[key];
};

/** Every key, for the completeness test. Not used at runtime. */
export const DOCUMENT_TEXT_KEYS = Object.keys(EN) as DocumentKey[];
