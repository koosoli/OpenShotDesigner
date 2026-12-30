/**
 * A shooting schedule / call sheet from a file the production already
 * has (Jamie, 2026-12-30): Excel (.xlsx/.xls/.csv) or Word (.docx),
 * recognised by header words rather than a fixed layout, previewed
 * before anything is written.
 *
 * Columns are matched by Chinese and English header keywords — 场次/
 * 场景/地点/日夜/页数/演员/日期/通告时间 and scene/location/cast/
 * date/call… A scene number the screenplay knows becomes a scene
 * strip; one it does not know is NOT dropped (the old CSV import
 * dropped it): it lands as a text strip carrying the row's location,
 * day/night, cast and pages, so a 统筹表 imports whole even before
 * the screenplay is in the project. Word documents contribute their
 * tables (same header matching) plus key-value paragraphs
 * （日期：… 通告时间：… 地点：… 演员：…) for call-sheet fields.
 *
 * Pure planning, like scheduleCsvImport: the caller previews the
 * plan, the command applies it.
 */
import {
  normalizeImportDate,
  type ImportedDay,
  type ImportedEntry,
  type ScheduleImportPlan,
} from './scheduleCsvImport';

export interface ScheduleFileImportPlan extends ScheduleImportPlan {
  /** Header fields recognised, in the order found (for the preview). */
  recognizedFields: string[];
  /** Rows that produced no entry (blank/banner-only rows excluded). */
  skippedRows: number;
}

type Field =
  | 'scene'
  | 'location'
  | 'description'
  | 'intExt'
  | 'dayNight'
  | 'pages'
  | 'cast'
  | 'date'
  | 'call'
  | 'wrap'
  | 'day'
  | 'minutes'
  | 'notes';

const HEADER_PATTERNS: Array<[Field, RegExp]> = [
  ['scene', /^(场次|场号|场|scene|scenes|sc|sceneno|scenenumber)$/],
  ['location', /^(场景|地点|拍摄地|拍摄地点|location|set|地点名称)$/],
  ['description', /^(内容|梗概|剧情|描述|description|synopsis)$/],
  ['intExt', /^(内外|内\/外|intext|int\/ext)$/],
  ['dayNight', /^(日夜|日\/夜|时段|daynight|dn|d\/n|timeofday)$/],
  ['pages', /^(页数|页|pages|page|pagelength)$/],
  ['cast', /^(演员|出演|参演|cast|actors|performers)$/],
  ['date', /^(日期|拍摄日期|date|shootdate)$/],
  ['call', /^(通告时间|通告|集合时间|集合|到场时间|call|crewcall|calltime)$/],
  ['wrap', /^(收工时间|收工|预计收工|wrap|plannedwrap)$/],
  ['day', /^(天数|拍摄日|第几天|day|shootday|shootingday)$/],
  ['minutes', /^(时长|分钟|预计时长|minutes|duration|estimate)$/],
  ['notes', /^(备注|说明|notes|note|remarks)$/],
];

const normalizeHeader = (cell: string): string =>
  cell
    .trim()
    .toLowerCase()
    .replace(/[\s：:（）()【】[\]_-]/g, '');

const fieldOf = (cell: string): Field | undefined => {
  const normalized = normalizeHeader(cell);
  return HEADER_PATTERNS.find(([, pattern]) => pattern.test(normalized))?.[0];
};

/** "2026年1月5日" / "1月5日" as well as the formats normalizeImportDate knows. */
export const normalizeFileImportDate = (raw: string, fallbackYear?: number): string | undefined => {
  const text = raw.trim();
  const cn = text.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/);
  if (cn) {
    const year = cn[1] ? Number(cn[1]) : fallbackYear;
    if (year) return `${year}-${cn[2].padStart(2, '0')}-${cn[3].padStart(2, '0')}`;
  }
  return normalizeImportDate(text);
};

const timeOf = (raw: string): string | undefined => {
  const match = raw.trim().match(/(\d{1,2})[:：.](\d{2})/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : undefined;
};

const BANNER_CN: Array<[RegExp, 'meal' | 'move' | 'rehearsal']> = [
  [/午餐|晚餐|早餐|吃饭|用餐|lunch|meal|breakfast|dinner/i, 'meal'],
  [/转场|移动|出发|company move|move to|travel/i, 'move'],
  [/排练|rehears/i, 'rehearsal'],
];

interface ParagraphFields {
  date?: string;
  call?: string;
  wrap?: string;
  location?: string;
  cast?: string;
  scenes: string[];
  notes: string[];
}

/** Call-sheet key-value lines: "通告时间：07:00" "拍摄地点：横店影视城". */
const paragraphFields = (paragraphs: readonly string[]): ParagraphFields => {
  const found: ParagraphFields = { scenes: [], notes: [] };
  for (const raw of paragraphs) {
    const line = raw.trim();
    if (!line) continue;
    const pair = line.match(/^([^：:]{1,12})[：:]\s*(.+)$/);
    if (!pair) continue;
    const field = fieldOf(pair[1]);
    const value = pair[2].trim();
    if (!field || !value) continue;
    if (field === 'date') found.date ??= normalizeFileImportDate(value, new Date().getFullYear());
    else if (field === 'call') found.call ??= timeOf(value);
    else if (field === 'wrap') found.wrap ??= timeOf(value);
    else if (field === 'location') found.location ??= value;
    else if (field === 'cast') found.cast ??= value;
    else if (field === 'scene') {
      found.scenes.push(
        ...value
          .split(/[,，、;/&+]/)
          .map((part) => part.trim().replace(/^第|场$/g, ''))
          .filter(Boolean),
      );
    } else if (field === 'notes') found.notes.push(value);
  }
  return found;
};

export const planScheduleRowsImport = (
  rows: readonly (readonly string[])[],
  scenes: ReadonlyArray<{ id: string; sceneNumber?: string; omitted?: boolean }>,
  paragraphs: readonly string[] = [],
): ScheduleFileImportPlan => {
  const para = paragraphFields(paragraphs);

  // Header row: the first row naming a scene column, or at least three
  // recognised fields （通告单表格可能没有场次列，只有日期/通告/地点）.
  let headerIndex = -1;
  let columns = new Map<Field, number>();
  for (let index = 0; index < rows.length; index += 1) {
    const found = new Map<Field, number>();
    rows[index].forEach((cell, column) => {
      const field = fieldOf(cell ?? '');
      if (field && !found.has(field)) found.set(field, column);
    });
    if (found.has('scene') || found.size >= 3) {
      headerIndex = index;
      columns = found;
      break;
    }
  }

  const byNumber = new Map<string, string>();
  for (const scene of scenes) {
    const number = scene.sceneNumber?.trim().toUpperCase();
    if (number && !scene.omitted && !byNumber.has(number)) byNumber.set(number, scene.id);
  }

  const days: ImportedDay[] = [];
  const unmatched = new Set<string>();
  let skippedRows = 0;
  let sceneCount = 0;
  let current: ImportedDay | null = null;
  let currentKey: string | undefined;
  const openDay = (name?: string): ImportedDay => {
    const day: ImportedDay = { name: name ?? `Day ${days.length + 1}`, entries: [] };
    days.push(day);
    current = day;
    return day;
  };
  const applyDayFields = (day: ImportedDay, values: Partial<Record<Field, string>>) => {
    const date = values.date ? normalizeFileImportDate(values.date, new Date().getFullYear()) : undefined;
    if (date && !day.date) day.date = date;
    const call = values.call ? timeOf(values.call) : undefined;
    if (call && !day.crewCall) day.crewCall = call;
    const wrap = values.wrap ? timeOf(values.wrap) : undefined;
    if (wrap && !day.plannedWrap) day.plannedWrap = wrap;
  };
  const entryFor = (sceneNumber: string, values: Partial<Record<Field, string>>): ImportedEntry => {
    const minutes = values.minutes ? Number(values.minutes.replace(/[^\d.]/g, '')) : NaN;
    const sceneId = byNumber.get(sceneNumber.toUpperCase());
    if (sceneId) {
      sceneCount += 1;
      return {
        kind: 'scene',
        sceneId,
        sceneNumber,
        ...(Number.isFinite(minutes) && minutes > 0 ? { estimatedMinutes: Math.round(minutes) } : {}),
      };
    }
    unmatched.add(sceneNumber);
    const parts = [
      `第${sceneNumber}场`,
      values.location,
      [values.intExt, values.dayNight].filter(Boolean).join('·') || undefined,
      values.description,
      values.cast ? `演员：${values.cast}` : undefined,
      values.pages ? `${values.pages}页` : undefined,
      values.notes,
    ].filter((part): part is string => !!part?.trim());
    return { kind: 'banner', label: parts.join(' · ').slice(0, 120), manualType: 'other' };
  };

  if (headerIndex >= 0) {
    for (const row of rows.slice(headerIndex + 1)) {
      const values: Partial<Record<Field, string>> = {};
      for (const [field, column] of columns) values[field] = (row[column] ?? '').trim();
      const rowText = row
        .map((cell) => (cell ?? '').trim())
        .filter(Boolean)
        .join(' ');
      if (!rowText) continue;

      const key = values.day || values.date || '';
      if (key && key !== currentKey) {
        currentKey = key;
        const dayNumber = values.day?.match(/\d+/)?.[0];
        openDay(dayNumber ? `Day ${dayNumber}` : undefined);
      }
      const day: ImportedDay = current ?? openDay();
      applyDayFields(day, values);

      const sceneCell = (values.scene ?? '').replace(/^第|场$/g, '');
      if (!sceneCell) {
        const banner = BANNER_CN.find(([pattern]) => pattern.test(rowText));
        if (banner) {
          day.entries.push({ kind: 'banner', label: rowText.slice(0, 60), manualType: banner[1] });
        } else if (values.location || values.description || values.cast) {
          // A call-sheet row without a scene number still carries the
          // day's place/people: keep it as a text strip, not silence.
          const label = [
            values.location,
            values.description,
            values.cast ? `演员：${values.cast}` : undefined,
            values.notes,
          ]
            .filter((part): part is string => !!part?.trim())
            .join(' · ');
          day.entries.push({ kind: 'banner', label: label.slice(0, 120), manualType: 'other' });
        } else {
          skippedRows += 1;
        }
        continue;
      }
      for (const number of sceneCell
        .split(/[,，、;/&+]|\s+(?=\d)/)
        .map((part) => part.trim())
        .filter(Boolean)) {
        day.entries.push(entryFor(number, values));
      }
    }
  }

  // Word call sheet without a usable table: the key-value paragraphs
  // alone make one day （日期/通告/地点/演员/场次）.
  if (
    !days.some((day) => day.entries.length) &&
    (para.date || para.call || para.location || para.scenes.length)
  ) {
    const day = openDay();
    applyDayFields(day, { date: para.date, call: para.call, wrap: para.wrap });
    if (para.scenes.length) {
      for (const number of para.scenes) {
        day.entries.push(entryFor(number, { location: para.location, cast: para.cast }));
      }
    } else if (para.location || para.cast) {
      const label = [para.location, para.cast ? `演员：${para.cast}` : undefined]
        .filter((part): part is string => !!part)
        .join(' · ');
      day.entries.push({ kind: 'banner', label: label.slice(0, 120), manualType: 'other' });
    }
    if (para.notes.length) day.notes = para.notes.join('\n');
  } else if (days.length && (para.date || para.call || para.wrap || para.notes.length)) {
    // Paragraph fields fill gaps the table left (first day: the sheet
    // the Word document describes).
    const first = days[0];
    if (para.date && !first.date) first.date = para.date;
    if (para.call && !first.crewCall) first.crewCall = para.call;
    if (para.wrap && !first.plannedWrap) first.plannedWrap = para.wrap;
    if (para.notes.length && !first.notes) first.notes = para.notes.join('\n');
  }

  const kept = days.filter((day) => day.entries.length > 0);
  if (!kept.length) {
    throw new Error(
      headerIndex < 0
        ? 'No schedule table recognised — the file needs a header row naming fields such as 场次/Scene, 日期/Date, 通告时间/Call, or call-sheet lines like “通告时间：07:00”.'
        : 'A header row was recognised but no scene or call-sheet rows followed it.',
    );
  }
  return {
    days: kept,
    unmatchedScenes: [...unmatched],
    sceneCount,
    recognizedFields: [...columns.keys()],
    skippedRows,
  };
};
