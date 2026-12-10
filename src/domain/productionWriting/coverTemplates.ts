import type { Project } from '../../types';
import type { WritingAlignment, WritingBlockKind, WritingFont, WritingTextBlock } from './document';
import type { CoverStyle } from './coverPresentation';

type CoverProduction = Pick<Project, 'title' | 'productionCompany' | 'director' | 'cinematographer' | 'date' | 'productionCompanyInfo'>;

const block = (kind: WritingBlockKind, align: WritingAlignment, text: string): WritingTextBlock =>
  ({ kind, align, runs: text ? [{ text }] : [] });

const heading = (project: CoverProduction, align: WritingAlignment) =>
  block('heading', align, project.title.trim() || 'Untitled production');
const credit = (label: string, value?: string) => value?.trim() ? `${label} ${value.trim()}` : '';
const paragraphs = (align: WritingAlignment, values: (string | undefined)[]) =>
  values.flatMap((value) => value?.trim() ? [block('paragraph', align, value.trim())] : []);
const detail = (label: string, value?: string): WritingTextBlock[] => value?.trim()
  ? [{ kind: 'paragraph', align: 'left', runs: [{ text: `${label}  `, bold: true }, { text: value.trim() }] }]
  : [];

export interface CoverTemplate {
  id: CoverStyle;
  name: string;
  font: WritingFont;
  build: (project: CoverProduction) => WritingTextBlock[];
}

export const COVER_TEMPLATES: readonly CoverTemplate[] = [
  {
    id: 'classic', name: 'Classic dossier', font: 'serif',
    build: (project) => [
      block('subheading', 'center', 'Production dossier'),
      heading(project, 'center'),
      ...paragraphs('center', [project.productionCompany, credit('Directed by', project.director), project.date]),
    ],
  },
  {
    id: 'pitch', name: 'Pitch cover', font: 'serif',
    build: (project) => [
      block('subheading', 'left', 'Film proposal'),
      heading(project, 'left'),
      ...paragraphs('left', [credit('A film by', project.director), project.productionCompany, project.productionCompanyInfo?.website]),
    ],
  },
  {
    id: 'crew', name: 'Crew packet', font: 'sans',
    build: (project) => [
      block('subheading', 'left', 'Crew packet'),
      heading(project, 'left'),
      ...detail('Production', project.productionCompany),
      ...detail('Director', project.director),
      ...detail('Cinematography', project.cinematographer),
      ...detail('Contact', [project.productionCompanyInfo?.email, project.productionCompanyInfo?.phone].filter(Boolean).join(' · ')),
      ...detail('Date', project.date),
    ],
  },
  {
    id: 'photo', name: 'Photo cover', font: 'sans',
    build: (project) => [
      heading(project, 'left'),
      block('subheading', 'left', 'Production dossier'),
      ...paragraphs('left', [project.productionCompany, credit('Directed by', project.director)]),
    ],
  },
];
