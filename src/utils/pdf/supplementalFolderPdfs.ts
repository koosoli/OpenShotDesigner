import { PDFDocument } from 'pdf-lib';
import type { Project } from '../../types';
import { deriveBudget, emptyBudget } from '../../domain/budget';
import { productionNeeds } from '../../domain/reports/productionNeeds';
import { buildCallSheetProjectContext, callSheetForDay } from '../../domain/reports/callSheetForDay';
import { deriveOneLiner } from '../../domain/reports';
import { attachBreakdownItemsToScenes, breakdownCategoryLabel, type BreakdownCategory } from '../../domain/script';
import { todayIso } from '../../domain/scheduling/calendarDate';
import { fromLocationReportProject } from './locationReportData';
import { appendSectionPages } from './packetPages';
import { stampPacketPageNumbers } from './packetPageNumbers';
import { callSheetPdfInputFromData } from './callSheetData';
import { createCallSheetPdf } from './callSheetPdf';
import { createBudgetPdf } from './budgetPdf';
import { createShootingSchedulePdf } from './shootingSchedulePdf';
import { createTaskReportPdf, taskReportRowsFromTasks } from './taskReportPdf';
import { createLocationReportPdf } from './locationReportPdf';
import { buildPdfFilename } from './filenames';
import type { RenderedPdf } from './exportStudio';

type SupplementalSection = 'callsheets' | 'shootingschedule' | 'locationreport' | 'budgetreport' | 'taskreport';

async function callSheetPages(project: Project, selected: readonly string[] | undefined, showPageNumbers: boolean | undefined, logoPngBytes?: Uint8Array) {
  const days = (project.productionDays ?? []).filter((day) => !selected || selected.includes(day.id));
  if (!days.length) throw new Error('Select at least one shooting day in Call sheet days.');
  const context = buildCallSheetProjectContext(project);
  const render = (day: (typeof days)[number], numberPages: boolean | undefined) => createCallSheetPdf({
    ...callSheetPdfInputFromData(callSheetForDay(project, day, context)), showPageNumbers: numberPages, logoPngBytes,
  });
  const packet = await PDFDocument.create();
  const pageOrigins: NonNullable<RenderedPdf['pageOrigins']> = [];
  for (const day of days) {
    const pages = await appendSectionPages(packet, await render(day, days.length === 1 ? showPageNumbers : false));
    pages.forEach((_, offset) => pageOrigins.push({ page: offset + 1, dayId: day.id, title: `Call Sheet · ${day.name}` }));
  }
  if (days.length > 1 && showPageNumbers !== false) await stampPacketPageNumbers(packet);
  return { bytes: await packet.save(), pageOrigins };
}

export async function renderSupplementalFolderPdf(section: SupplementalSection, input: {
  project: Project; productionTitle: string; showPageNumbers?: boolean; logoPngBytes?: Uint8Array; callSheetDayIds?: string[];
}): Promise<RenderedPdf> {
  const { project, productionTitle, showPageNumbers, logoPngBytes } = input;
  const common = { productionTitle, showPageNumbers, logoPngBytes };
  let bytes: Uint8Array;
  switch (section) {
    case 'callsheets':
      return {
        ...await callSheetPages(project, input.callSheetDayIds, showPageNumbers, logoPngBytes),
        filename: buildPdfFilename({ production: productionTitle, document: 'call-sheets' }),
      };
    case 'shootingschedule': {
      const days = deriveOneLiner({
        days: project.productionDays ?? [], blocks: project.scheduleBlocks ?? [],
        scenes: attachBreakdownItemsToScenes(project.scriptScenes ?? [], project.scriptLines ?? [], project.breakdownItems ?? []),
        setups: project.setups, castAssignments: project.castAssignments, breakdownItems: project.breakdownItems,
        characters: project.characters ?? [], withElements: true,
      });
      bytes = await createShootingSchedulePdf({ ...common, days, categoryLabel: (category) => breakdownCategoryLabel(category as BreakdownCategory) });
      break;
    }
    case 'budgetreport':
      bytes = await createBudgetPdf({
        ...common, company: project.productionCompany,
        summary: deriveBudget({ ...productionNeeds(project), budget: project.budget ?? emptyBudget(), people: project.people }),
      });
      break;
    case 'taskreport':
      bytes = await createTaskReportPdf({
        ...common, tasks: taskReportRowsFromTasks(project.tasks ?? [], project.taskBoards ?? [],
          new Map(project.people?.map((person) => [person.id, person.displayName])), todayIso()),
      });
      break;
    case 'locationreport':
      bytes = await createLocationReportPdf({ ...common, ...await fromLocationReportProject(project) });
      break;
  }
  const names = { shootingschedule: 'shooting-schedule', budgetreport: 'budget', taskreport: 'tasks', locationreport: 'locations' };
  return { bytes, filename: buildPdfFilename({ production: productionTitle, document: names[section] }) };
}
