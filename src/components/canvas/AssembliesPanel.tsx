import { useState } from 'react';
import { Package, Plus, Search, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { loadCustomAssemblies, persistCustomAssemblies } from '../../utils/userAssemblies';
import { useAssemblyLibrary, useInsertAssembly } from './useAssemblyLibrary';
import { useLanguage } from '../../i18n/LanguageContext';

export { promptSaveAssemblyFromIds } from '../../utils/userAssemblies';

export function AssemblyLibrary({ onInsert }: { onInsert?: () => void }) {
  const { t } = useLanguage();
  const assemblies = useAssemblyLibrary();
  const insertAssembly = useInsertAssembly();
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const filtered = assemblies.filter((assembly) => `${assembly.name} ${assembly.keywords ?? ''}`.toLowerCase().includes(query));
  const deleteAssembly = (id: string) => persistCustomAssemblies(loadCustomAssemblies().filter((assembly) => assembly.id !== id));

  return (
        <div className="px-3 pb-3 space-y-2">
          <div className={`flex items-center gap-1.5 border rounded-lg px-2 py-1.5 border-line-strong bg-field`}>
            <Search className="w-3 h-3 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t('canvasShot.searchTemplates')}
              placeholder={t('canvasShot.searchTemplatesPlaceholder')}
              className="w-full bg-transparent text-[11px] focus:outline-none"
            />
          </div>

          <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
            {filtered.length === 0 && (
              <p className="text-[10px] italic opacity-60 py-1">{t('canvasShot.noAssembliesMatch')}</p>
            )}
            {filtered.map((assembly) => (
              <div
                key={assembly.id}
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 border-line bg-surface`}
              >
                <button
                  onClick={() => { insertAssembly(assembly); onInsert?.(); }}
                  title={t('canvasShot.insertAssemblyTitle', { name: assembly.name })}
                  className="flex items-center gap-1.5 flex-1 min-w-0 text-left text-[11px] hover:text-sky-500 transition-colors"
                >
                  <Plus className="w-3 h-3 flex-shrink-0 text-accent-ink" />
                  <span className="truncate">{assembly.name}</span>
                  <span className="text-[10px] opacity-50 flex-shrink-0">
                    {assembly.category === 'builtin' ? t('canvasShot.template') : t('script.countElements', { count: assembly.elements.length })}
                  </span>
                </button>
                {assembly.category === 'custom' && (
                  <button
                    onClick={() => deleteAssembly(assembly.id)}
                    title={t('canvasShot.deleteSavedAssembly')}
                    aria-label={t('canvasShot.deleteSavedAssembly')}
                    className="p-1 rounded hover:bg-red-500/10 text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <p className="text-[10px] italic opacity-50">
            {t('canvasShot.templatesNote')}
          </p>
        </div>
  );
}

export function AssembliesPanel() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return <div className="rounded-xl border border-line bg-surface-muted">
    <button type="button" onClick={() => setOpen((current) => !current)} aria-expanded={open}
      className="flex w-full items-center justify-between rounded-xl px-3 py-2">
      <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
        <Package className="size-3.5 text-accent-ink" /> {t('canvasShot.reusableAssemblies')}
      </span>
      {open ? <ChevronDown className="size-3.5 opacity-60" /> : <ChevronRight className="size-3.5 opacity-60" />}
    </button>
    {open && <AssemblyLibrary />}
  </div>;
}
