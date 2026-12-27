import { FolderOpen, Import, Plus, Sparkles } from 'lucide-react';
import { EXAMPLE_PROJECTS, type ExampleKind } from '../../utils/exampleProjects';
import { supportsNativeProjectOpen } from '../../utils/nativeProjectFile';
import type { ProjectType } from '../../domain/client/types';
import { PROJECT_TYPES, isClientType } from '../../domain/workspace/overview';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

interface StarterProps {
  title: string;
  samples: boolean;
  /** Empty until chosen: an unframed project opens on the floor plan. */
  projectType: ProjectType | '';
  logline: string;
  onTitle: (value: string) => void;
  onProjectType: (value: ProjectType | '') => void;
  onLogline: (value: string) => void;
  onSamples: (value: boolean) => void;
  onCreate: () => void;
  onImport: () => void;
  onOpen: () => void;
  onExample: (kind: ExampleKind) => void;
}

export function ProjectStarter({ title, samples, projectType, logline, onTitle, onProjectType, onLogline, onSamples, onCreate, onImport, onOpen, onExample }: StarterProps) {
  const { t } = useLanguage();
  const headline = isClientType(projectType || undefined) ? t('starter.keyMessage') : t('starter.logline');
  return (
    <section className="library-starter" aria-label={t('dashboard.new')}>
      <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">{t('dashboard.new')}</h2>
      <form className="mt-5" onSubmit={event => {
        event.preventDefault();
        onCreate();
      }}>
        <div className="flex items-stretch gap-2">
        <input value={title} onChange={event => onTitle(event.target.value)}
          aria-label={t('starter.productionTitle')} placeholder={t('starter.titlePlaceholder')}
          className="min-w-0 flex-1 text-sm rounded-lg border border-white/25 bg-black/30 px-3 placeholder:text-slate-300" />
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-3 text-sm font-semibold hover:bg-accent-hover">
          <Plus size={17} /> {t('starter.create')}
        </button>
        </div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <select value={projectType} aria-label={t('starter.projectType')}
            onChange={event => onProjectType(PROJECT_TYPES.find(type => type.id === event.target.value)?.id ?? '')}
            className="rounded-lg border border-white/25 bg-black/30 px-3 py-2 text-sm [&>option]:bg-slate-900 [&>option]:text-white">
            <option value="">{t('starter.typeOptional')}</option>
            {PROJECT_TYPES.map(type => <option key={type.id} value={type.id}>{t(`projectType.${type.id}` as I18nKey)}</option>)}
          </select>
          <input value={logline} onChange={event => onLogline(event.target.value)}
            aria-label={headline} placeholder={t('starter.headlinePlaceholder', { headline })}
            className="min-w-0 flex-1 text-sm rounded-lg border border-white/25 bg-black/30 px-3 py-2 placeholder:text-slate-300" />
        </div>
      </form>
      <label className="mt-3 flex w-fit items-center gap-2 text-xs text-slate-200 cursor-pointer">
        <input type="checkbox" checked={samples} onChange={event => onSamples(event.target.checked)}
          className="size-4 accent-sky-600" />
        {t('starter.exampleScenes')}
        <span className="hidden sm:inline text-slate-300">{t('starter.exampleScenesHint')}</span>
      </label>
      <div className="library-files">
        {EXAMPLE_PROJECTS.map(example => (
          <button key={example.id} onClick={() => onExample(example.id)} title={t('starter.exampleTitle', { name: example.label.toLowerCase() })}>
            <Sparkles size={16} /> {t('starter.example', { name: example.label.toLowerCase() })}
          </button>
        ))}
        <button onClick={onImport}><Import size={16} /> {t('starter.importFile')}</button>
        {supportsNativeProjectOpen() && (
          <button onClick={onOpen} title={t('starter.openWriteback')}>
            <FolderOpen size={16} /> {t('starter.openEllipsis')}
          </button>
        )}
      </div>
    </section>
  );
}
