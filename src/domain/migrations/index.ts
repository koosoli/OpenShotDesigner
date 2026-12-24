/**
 * Project schema migration framework (plan §3.2).
 *
 * Migrations are deterministic and lossless. Old saved projects and imports
 * must keep loading; migration failures produce a useful error instead of
 * silently corrupting data.
 */

import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  MigrationError,
  type MigrationResult,
} from './types';
import { migrateV1ToV2 } from './v1-to-v2';
import { migrateV2ToV3 } from './v2-to-v3';
import { migrateV3ToV4 } from './v3-to-v4';
import { migrateV4ToV5 } from './v4-to-v5';
import { migrateV5ToV6 } from './v5-to-v6';
import { migrateV6ToV7 } from './v6-to-v7';
import { migrateV7ToV8 } from './v7-to-v8';
import { migrateV8ToV9 } from './v8-to-v9';
import { migrateV9ToV10 } from './v9-to-v10';
import { migrateV10ToV11 } from './v10-to-v11';
import { migrateV11ToV12 } from './v11-to-v12';
import { migrateV12ToV13 } from './v12-to-v13';
import { migrateV13ToV14 } from './v13-to-v14';
import { migrateV14ToV15 } from './v14-to-v15';
import { migrateV15ToV16 } from './v15-to-v16';
import { migrateV16ToV17 } from './v16-to-v17';
import { migrateV17ToV18 } from './v17-to-v18';
import { migrateV18ToV19 } from './v18-to-v19';
import { migrateV19ToV20 } from './v19-to-v20';
import { migrateV20ToV21 } from './v20-to-v21';
import { migrateV21ToV22 } from './v21-to-v22';
import { migrateV22ToV23 } from './v22-to-v23';
import { migrateV23ToV24 } from './v23-to-v24';
import { migrateV24ToV25 } from './v24-to-v25';
import { migrateV25ToV26 } from './v25-to-v26';
import { migrateV26ToV27 } from './v26-to-v27';
import { migrateV27ToV28 } from './v27-to-v28';
import { migrateV28ToV29 } from './v28-to-v29';
import { migrateV29ToV30 } from './v29-to-v30';
import { migrateV30ToV31 } from './v30-to-v31';
import { migrateV31ToV32 } from './v31-to-v32';
import { migrateV32ToV33 } from './v32-to-v33';
import { migrateV33ToV34 } from './v33-to-v34';
import { migrateV34ToV35 } from './v34-to-v35';
import { migrateV35ToV36 } from './v35-to-v36';
import { migrateV36ToV37 } from './v36-to-v37';
import { migrateV38ToV39 } from './v38-to-v39';
import { migrateV39ToV40 } from './v39-to-v40';
import { migrateV40ToV41 } from './v40-to-v41';
import { migrateV41ToV42 } from './v41-to-v42';
import { migrateV42ToV43 } from './v42-to-v43';
import { migrateV43ToV44 } from './v43-to-v44';
import { migrateV44ToV45 } from './v44-to-v45';
import { migrateV45ToV46 } from './v45-to-v46';
import { migrateV46ToV47 } from './v46-to-v47';
import { migrateV47ToV48 } from './v47-to-v48';
import { migrateV48ToV49 } from './v48-to-v49';
import { migrateV49ToV50 } from './v49-to-v50';
import { migrateV50ToV51 } from './v50-to-v51';
import { migrateV51ToV52 } from './v51-to-v52';
import { migrateV52ToV53 } from './v52-to-v53';
import { migrateV53ToV54 } from './v53-to-v54';
import { migrateV54ToV55 } from './v54-to-v55';
import { migrateV55ToV56 } from './v55-to-v56';
import { migrateV56ToV57 } from './v56-to-v57';
import { migrateV37ToV38 } from './v37-to-v38';

export { CURRENT_PROJECT_SCHEMA_VERSION, MigrationError } from './types';
export type { MigrationResult } from './types';

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * Detect the schema version of raw (untrusted) project data.
 * Returns null when the input is not recognizable project data at all.
 * Projects without a `schemaVersion` field are legacy v1.
 */
export const detectSchemaVersion = (raw: unknown): number | null => {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.setups)) return null;
  if (raw.schemaVersion === undefined) return 1;
  if (typeof raw.schemaVersion !== 'number') return null;
  return raw.schemaVersion;
};

/**
 * Migrate raw project data to the current schema version.
 * Throws {@link MigrationError} for structurally invalid input or when no
 * migration path exists. Already-current projects pass through unchanged.
 */
export const migrateProject = (raw: unknown): MigrationResult => {
  if (!isRecord(raw) || !Array.isArray(raw.setups)) {
    throw new MigrationError('Project data is not a valid project document.', [
      'Expected an object with a `setups` array.',
    ]);
  }

  const version = detectSchemaVersion(raw);
  if (version === null) {
    throw new MigrationError('Unrecognizable project data.', [
      'Could not determine the schema version of the supplied data.',
    ]);
  }

  if (version > CURRENT_PROJECT_SCHEMA_VERSION) {
    throw new MigrationError(
      `Project was saved with a newer schema version (${version}); this build supports up to ${CURRENT_PROJECT_SCHEMA_VERSION}.`,
      [`schemaVersion ${version} is newer than supported version ${CURRENT_PROJECT_SCHEMA_VERSION}.`],
    );
  }

  let current: UnknownRecord = raw;
  let migratedFrom: number | null = null;

  for (let v = version; v < CURRENT_PROJECT_SCHEMA_VERSION; v++) {
    migratedFrom = migratedFrom ?? v;
    switch (v) {
      case 1:
        current = migrateV1ToV2(current) as unknown as UnknownRecord;
        break;
      case 2:
        current = migrateV2ToV3(current) as unknown as UnknownRecord;
        break;
      case 3:
        current = migrateV3ToV4(current) as unknown as UnknownRecord;
        break;
      case 4:
        current = migrateV4ToV5(current) as unknown as UnknownRecord;
        break;
      case 5:
        current = migrateV5ToV6(current) as unknown as UnknownRecord;
        break;
      case 6:
        current = migrateV6ToV7(current) as unknown as UnknownRecord;
        break;
      case 7:
        current = migrateV7ToV8(current) as unknown as UnknownRecord;
        break;
      case 8:
        current = migrateV8ToV9(current) as unknown as UnknownRecord;
        break;
      case 9:
        current = migrateV9ToV10(current) as unknown as UnknownRecord;
        break;
      case 10:
        current = migrateV10ToV11(current) as unknown as UnknownRecord;
        break;
      case 11:
        current = migrateV11ToV12(current) as unknown as UnknownRecord;
        break;
      case 12:
        current = migrateV12ToV13(current) as unknown as UnknownRecord;
        break;
      case 13:
        current = migrateV13ToV14(current) as unknown as UnknownRecord;
        break;
      case 14:
        current = migrateV14ToV15(current) as unknown as UnknownRecord;
        break;
      case 15:
        current = migrateV15ToV16(current) as unknown as UnknownRecord;
        break;
      case 16:
        current = migrateV16ToV17(current) as unknown as UnknownRecord;
        break;
      case 17:
        current = migrateV17ToV18(current) as unknown as UnknownRecord;
        break;
      case 18:
        current = migrateV18ToV19(current) as unknown as UnknownRecord;
        break;
      case 19:
        current = migrateV19ToV20(current) as unknown as UnknownRecord;
        break;
      case 20:
        current = migrateV20ToV21(current) as unknown as UnknownRecord;
        break;
      case 21:
        current = migrateV21ToV22(current) as unknown as UnknownRecord;
        break;
      case 22:
        current = migrateV22ToV23(current) as unknown as UnknownRecord;
        break;
      case 23:
        current = migrateV23ToV24(current) as unknown as UnknownRecord;
        break;
      case 24:
        current = migrateV24ToV25(current) as unknown as UnknownRecord;
        break;
      case 25:
        current = migrateV25ToV26(current) as unknown as UnknownRecord;
        break;
      case 26:
        current = migrateV26ToV27(current) as unknown as UnknownRecord;
        break;
      case 27:
        current = migrateV27ToV28(current) as unknown as UnknownRecord;
        break;
      case 28:
        current = migrateV28ToV29(current) as unknown as UnknownRecord;
        break;
      case 29:
        current = migrateV29ToV30(current) as unknown as UnknownRecord;
        break;
      case 30:
        current = migrateV30ToV31(current) as unknown as UnknownRecord;
        break;
      case 31:
        current = migrateV31ToV32(current) as unknown as UnknownRecord;
        break;
      case 32:
        current = migrateV32ToV33(current) as unknown as UnknownRecord;
        break;
      case 33:
        current = migrateV33ToV34(current) as unknown as UnknownRecord;
        break;
      case 34:
        current = migrateV34ToV35(current) as unknown as UnknownRecord;
        break;
      case 35:
        current = migrateV35ToV36(current) as unknown as UnknownRecord;
        break;
      case 36:
        current = migrateV36ToV37(current) as unknown as UnknownRecord;
        break;
      case 37:
        current = migrateV37ToV38(current) as unknown as UnknownRecord;
        break;
      case 38:
        current = migrateV38ToV39(current) as unknown as UnknownRecord;
        break;
      case 39:
        current = migrateV39ToV40(current) as unknown as UnknownRecord;
        break;
      case 40:
        current = migrateV40ToV41(current) as unknown as UnknownRecord;
        break;
      case 41:
        current = migrateV41ToV42(current) as unknown as UnknownRecord;
        break;
      case 42:
        current = migrateV42ToV43(current) as unknown as UnknownRecord;
        break;
      case 43:
        current = migrateV43ToV44(current) as unknown as UnknownRecord;
        break;
      case 44:
        current = migrateV44ToV45(current) as unknown as UnknownRecord;
        break;
      case 45:
        current = migrateV45ToV46(current) as unknown as UnknownRecord;
        break;
      case 46:
        current = migrateV46ToV47(current) as unknown as UnknownRecord;
        break;
      case 47:
        current = migrateV47ToV48(current) as unknown as UnknownRecord;
        break;
      case 48:
        current = migrateV48ToV49(current) as unknown as UnknownRecord;
        break;
      case 49:
        current = migrateV49ToV50(current) as unknown as UnknownRecord;
        break;
      case 50:
        current = migrateV50ToV51(current) as unknown as UnknownRecord;
        break;
      case 51:
        current = migrateV51ToV52(current) as unknown as UnknownRecord;
        break;
      case 52:
        current = migrateV52ToV53(current) as unknown as UnknownRecord;
        break;
      case 53:
        current = migrateV53ToV54(current) as unknown as UnknownRecord;
        break;
      case 54:
        current = migrateV54ToV55(current) as unknown as UnknownRecord;
        break;
      case 55:
        current = migrateV55ToV56(current) as unknown as UnknownRecord;
        break;
      case 56:
        current = migrateV56ToV57(current) as unknown as UnknownRecord;
        break;
      default:
        throw new MigrationError(`No migration path from schema version ${v}.`, [
          `Missing v${v}-to-v${v + 1} migration.`,
        ]);
    }
  }

  return { project: current as unknown as import('../../types').Project, migratedFrom };
};
