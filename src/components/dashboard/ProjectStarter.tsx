import { FolderOpen, Import, Plus } from 'lucide-react';
import { supportsNativeProjectOpen } from '../../utils/nativeProjectFile';

interface StarterProps {
  title: string;
  samples: boolean;
  onTitle: (value: string) => void;
  onSamples: (value: boolean) => void;
  onCreate: () => void;
  onImport: () => void;
  onOpen: () => void;
}

export function ProjectStarter({ title, samples, onTitle, onSamples, onCreate, onImport, onOpen }: StarterProps) {
  return (
    <section className="library-starter" aria-label="New project">
      <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">New project</h2>
      <form className="flex items-stretch gap-2 mt-5" onSubmit={event => {
        event.preventDefault();
        onCreate();
      }}>
        <input value={title} onChange={event => onTitle(event.target.value)}
          aria-label="Production title" placeholder="Production title (e.g. The Long Walk Home)"
          className="min-w-0 flex-1 text-sm rounded-lg border border-white/25 bg-black/30 px-3 placeholder:text-slate-300" />
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-3 text-sm font-semibold hover:bg-accent-hover">
          <Plus size={17} /> Create
        </button>
      </form>
      <label className="mt-3 flex w-fit items-center gap-2 text-xs text-slate-200 cursor-pointer">
        <input type="checkbox" checked={samples} onChange={event => onSamples(event.target.checked)}
          className="size-4 accent-sky-600" />
        Start with the example scenes
        <span className="hidden sm:inline text-slate-300">· Dialogue &amp; noir interrogation</span>
      </label>
      <div className="library-files">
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
