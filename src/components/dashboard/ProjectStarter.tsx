import { FolderOpen, Import, Plus, Sparkles } from 'lucide-react';
import { EXAMPLE_PROJECTS, type ExampleKind } from '../../utils/exampleProjects';
import { supportsNativeProjectOpen } from '../../utils/nativeProjectFile';
import type { ProjectType } from '../../domain/client/types';
import { PROJECT_TYPES, isClientType } from '../../domain/workspace/overview';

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
  const headline = isClientType(projectType || undefined) ? 'Key message' : 'Logline';
  return (
    <section className="library-starter" aria-label="New project">
      <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">New project</h2>
      <form className="mt-5" onSubmit={event => {
        event.preventDefault();
        onCreate();
      }}>
        <div className="flex items-stretch gap-2">
        <input value={title} onChange={event => onTitle(event.target.value)}
          aria-label="Production title" placeholder="Production title (e.g. The Long Walk Home)"
          className="min-w-0 flex-1 text-sm rounded-lg border border-white/25 bg-black/30 px-3 placeholder:text-slate-300" />
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-3 text-sm font-semibold hover:bg-accent-hover">
          <Plus size={17} /> Create
        </button>
        </div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <select value={projectType} aria-label="Project type"
            onChange={event => onProjectType(PROJECT_TYPES.find(type => type.id === event.target.value)?.id ?? '')}
            className="rounded-lg border border-white/25 bg-black/30 px-3 py-2 text-sm [&>option]:bg-slate-900 [&>option]:text-white">
            <option value="">Type (optional)</option>
            {PROJECT_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}
          </select>
          <input value={logline} onChange={event => onLogline(event.target.value)}
            aria-label={headline} placeholder={`${headline} (optional): one sentence`}
            className="min-w-0 flex-1 text-sm rounded-lg border border-white/25 bg-black/30 px-3 py-2 placeholder:text-slate-300" />
        </div>
      </form>
      <label className="mt-3 flex w-fit items-center gap-2 text-xs text-slate-200 cursor-pointer">
        <input type="checkbox" checked={samples} onChange={event => onSamples(event.target.checked)}
          className="size-4 accent-sky-600" />
        Start with the example scenes
        <span className="hidden sm:inline text-slate-300">· Dialogue &amp; noir interrogation</span>
      </label>
      <div className="library-files">
        {EXAMPLE_PROJECTS.map(example => (
          <button key={example.id} onClick={() => onExample(example.id)} title={`Open a complete example: ${example.label.toLowerCase()} with beats, bible, brief, interviews and delivery`}>
            <Sparkles size={16} /> Example: {example.label.toLowerCase()}
          </button>
        ))}
        <button onClick={onImport}><Import size={16} /> Import project file</button>
        {supportsNativeProjectOpen() && (
          <button onClick={onOpen} title="Open a .osd file with write-back: Ctrl+S saves into the same file">
            <FolderOpen size={16} /> Open…
          </button>
        )}
      </div>
    </section>
  );
}
