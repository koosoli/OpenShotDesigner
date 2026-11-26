import { Check } from 'lucide-react';
import { MODULE_PICKER_GROUPS, PICKABLE_MODULES, WORKSPACE_PRESETS, getPreset, type ModuleId, type WorkspacePresetId } from '../../domain/workspace';

interface Props {
  presetId: WorkspacePresetId;
  modules: ModuleId[];
  onPreset: (id: WorkspacePresetId) => void;
  onModules: (ids: ModuleId[]) => void;
}

export function PresetPicker({ presetId, modules, onPreset, onModules }: Props) {
  return (
    <fieldset className="mt-5 border-t border-line pt-3">
      <legend className="pr-2 text-sm font-semibold">Choose a starting workspace</legend>
      <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
        {WORKSPACE_PRESETS.map(preset => (
          <button key={preset.id} type="button" aria-pressed={preset.id === presetId}
            onClick={() => onPreset(preset.id)} title={preset.description}
            className="flex min-h-10 items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-left text-xs font-semibold text-ink-soft hover:bg-surface-hover aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink">
            {preset.label}{preset.id === presetId && <Check size={14} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <p className="my-3 text-xs leading-relaxed text-ink-muted">{getPreset(presetId).description} You can change the visible tools later.</p>
      {presetId === 'custom' && (
        <div className="rounded-xl border border-line bg-surface-sunken p-3">
          <div className="mb-2 flex items-center gap-3 text-xs">
            <strong className="mr-auto">Modules to show</strong>
            <button type="button" onClick={() => onModules(PICKABLE_MODULES.map(module => module.id))}>All</button>
            <button type="button" onClick={() => onModules([])}>None</button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {MODULE_PICKER_GROUPS.map(group => (
              <section key={group.label}>
                <h3 className="studio-kicker">{group.label}</h3>
                {group.modules.map(({ id, label }) => (
                  <label key={id} className="flex min-h-8 items-center gap-2 text-xs">
                    <input type="checkbox" checked={modules.includes(id)}
                      onChange={e => onModules(e.target.checked ? [...modules, id] : modules.filter(item => item !== id))} />
                    {label}
                  </label>
                ))}
              </section>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-muted">The floor plan and Inspector are always available.</p>
        </div>
      )}
    </fieldset>
  );
}
