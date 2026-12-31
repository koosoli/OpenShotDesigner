/**
 * Inspector for an imported 3D model prop: size (uniform + per-axis scale),
 * rotation, material colour/roughness/metalness, texture replacement, model
 * file replacement and delete. The 3D preview reads these fields directly.
 */
import React, { useId, useRef, useState } from 'react';
import { Box, Trash2 } from 'lucide-react';
import type { PropElement } from '../../../types';
import { RubricSection } from '../shared/InspectorPrimitives';
import { NumberField } from '../shared/NumberField';
import { useFloorPlan } from '../../../context/FloorPlanContext';
import { useDialogs } from '../../dialog/DialogProvider';
import { useLanguage } from '../../../i18n/LanguageContext';
import { modelMeshState } from '../../../domain/plan/modelMeshCache';
import {
  importModelFile, importModelTexture, modelFootprintPx, modelImportErrorKey,
  useModelMeshVersion,
} from '../../../utils/modelAssets';

interface Props {
  prop: PropElement;
  isLight: boolean;
}

const fieldClass = 'w-full border rounded p-1 font-mono bg-field text-ink border-line-strong';
const buttonClass =
  'w-full py-1.5 border rounded-lg text-xs font-semibold cursor-pointer select-none active:scale-[0.98] transition-transform bg-surface-muted text-ink border-line-strong disabled:opacity-50';

export const ImportedModelInspector: React.FC<Props> = ({ prop, isLight }) => {
  const { t } = useLanguage();
  const fieldId = useId();
  const { activeSetup, updateElement, deleteElementById } = useFloorPlan();
  const { notice } = useDialogs();
  const modelInputRef = useRef<HTMLInputElement>(null);
  const textureInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // Re-render when the mesh lands so the loading note clears.
  useModelMeshVersion();
  const state = prop.modelAssetId ? modelMeshState(prop.modelAssetId) : 'unknown';

  const scale3d = prop.scale3d ?? 1;
  const bounds = prop.modelBoundsM;
  /** Scale changes also resize the plan footprint so 2D and 3D agree. */
  const commitScale = (nextScale: number, nextXyz = prop.scaleXyz) => {
    const footprint = bounds
      ? modelFootprintPx(bounds, nextScale, nextXyz, activeSetup.gridSettings)
      : { width: prop.width, height: prop.height };
    updateElement(prop.id, { scale3d: nextScale, scaleXyz: nextXyz, ...footprint });
  };

  const replaceModel = async (file: File) => {
    setBusy(true);
    try {
      const imported = await importModelFile(file);
      const boundsM = {
        x: imported.mesh.bounds.max[0] - imported.mesh.bounds.min[0],
        y: imported.mesh.bounds.max[1] - imported.mesh.bounds.min[1],
        z: imported.mesh.bounds.max[2] - imported.mesh.bounds.min[2],
      };
      const footprint = modelFootprintPx(boundsM, scale3d, prop.scaleXyz, activeSetup.gridSettings);
      updateElement(prop.id, {
        name: imported.name.replace(/\.[^.]+$/, ''),
        label: imported.name,
        modelAssetId: imported.assetId,
        modelName: imported.name,
        modelFormat: imported.format,
        modelBoundsM: boundsM,
        materialTextureAssetId: imported.textureAssetId ?? prop.materialTextureAssetId,
        ...footprint,
      });
    } catch (error) {
      void notice({ title: t('model.importTitle'), message: t(modelImportErrorKey(error)) });
    } finally {
      setBusy(false);
    }
  };

  const replaceTexture = async (file: File) => {
    setBusy(true);
    try {
      updateElement(prop.id, { materialTextureAssetId: await importModelTexture(file) });
    } catch {
      void notice({ title: t('model.texture'), message: t('model.importFailed') });
    } finally {
      setBusy(false);
    }
  };

  const axisField = (axis: 'x' | 'y' | 'z', label: string) => (
    <div>
      <label htmlFor={`${fieldId}-scale-${axis}`} className="opacity-60 block mb-1">{label}</label>
      <NumberField
        id={`${fieldId}-scale-${axis}`}
        min={0.001}
        max={1000}
        step="any"
        value={prop.scaleXyz?.[axis] ?? 1}
        onCommit={(value) => commitScale(scale3d, { ...prop.scaleXyz, [axis]: value })}
        className={fieldClass}
      />
    </div>
  );

  const slider = (
    label: string,
    value: number | undefined,
    fallback: number,
    commit: (value: number) => void,
  ) => (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="opacity-60">{label}</span>
        <span className="font-mono font-bold">{Math.round((value ?? fallback) * 100)}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        aria-label={label}
        value={Math.round((value ?? fallback) * 100)}
        onChange={(e) => commit(Number(e.target.value) / 100)}
        className="w-full accent-sky-500 cursor-pointer h-1.5"
      />
    </div>
  );

  return (
    <div className="space-y-3 pt-1">
      <RubricSection
        persistKey="propinspector.imported-model"
        title={t('model.name')}
        icon={<Box className="w-3.5 h-3.5 text-sky-500" />}
        defaultOpen={true}
        isLight={isLight}
      >
        <div className="text-xs space-y-1">
          <div className="font-semibold break-all">{prop.modelName || prop.name}</div>
          <div className="opacity-60">
            {t('model.format')}: {(prop.modelFormat ?? '').toUpperCase()}
            {bounds && (
              <> · {t('model.dimensionsM', {
                x: (bounds.x * scale3d * (prop.scaleXyz?.x ?? 1)).toFixed(2),
                y: (bounds.y * scale3d * (prop.scaleXyz?.y ?? 1)).toFixed(2),
                z: (bounds.z * scale3d * (prop.scaleXyz?.z ?? 1)).toFixed(2),
              })}</>
            )}
          </div>
          {state === 'loading' && <div className="opacity-60">{t('model.loading')}</div>}
          {state === 'error' && <div className="text-rose-500">{t('model.loadFailed')}</div>}
        </div>

        <div>
          <label htmlFor={`${fieldId}-scale`} className="opacity-60 block mb-1">{t('model.scale')}</label>
          <NumberField
            id={`${fieldId}-scale`}
            min={0.001}
            max={1000}
            step="any"
            value={scale3d}
            onCommit={(value) => commitScale(value)}
            className={fieldClass}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {axisField('x', t('model.scaleX'))}
          {axisField('y', t('model.scaleY'))}
          {axisField('z', t('model.scaleZ'))}
        </div>
        <div>
          <label htmlFor={`${fieldId}-rotation`} className="opacity-60 block mb-1">{t('model.rotation')}</label>
          <NumberField
            id={`${fieldId}-rotation`}
            step="any"
            clamp={false}
            value={prop.rotation}
            onCommit={(rotation) => updateElement(prop.id, { rotation: ((rotation % 360) + 360) % 360 })}
            className={fieldClass}
          />
        </div>

        <input
          ref={modelInputRef}
          type="file"
          accept=".obj,.glb,.gltf"
          aria-label={t('model.replaceFile')}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void replaceModel(file);
          }}
        />
        <button type="button" disabled={busy} className={buttonClass}
          onClick={() => modelInputRef.current?.click()}>
          {busy ? t('model.importing') : t('model.replaceFile')}
        </button>
        <p className="text-[11px] opacity-60">{t('model.importHint')}</p>
      </RubricSection>

      <RubricSection
        persistKey="propinspector.imported-model-material"
        title={t('model.material')}
        icon={<Box className="w-3.5 h-3.5 text-purple-500" />}
        defaultOpen={true}
        isLight={isLight}
      >
        <div>
          <span id={`${fieldId}-material-color-group`} className="opacity-60 block mb-1">
            {t('model.materialColor')}
          </span>
          <div role="group" aria-labelledby={`${fieldId}-material-color-group`} className="flex items-center gap-2">
            <input
              type="color"
              aria-label={t('model.materialColor')}
              value={prop.materialColor || '#b6bcc0'}
              onChange={(e) => updateElement(prop.id, { materialColor: e.target.value })}
              className="w-8 h-8 rounded border cursor-pointer flex-shrink-0"
            />
            <input
              type="text"
              aria-label={t('model.materialColor')}
              value={prop.materialColor || ''}
              placeholder="#b6bcc0"
              onChange={(e) => updateElement(prop.id, { materialColor: e.target.value || undefined })}
              className="flex-1 border rounded p-1 font-mono text-xs bg-field text-ink border-line-strong"
            />
          </div>
          {prop.materialColor && (
            <button type="button" className={`${buttonClass} mt-2`}
              onClick={() => updateElement(prop.id, { materialColor: undefined })}>
              {t('model.materialColorReset')}
            </button>
          )}
        </div>

        {slider(t('model.roughness'), prop.materialRoughness, 0.85,
          (materialRoughness) => updateElement(prop.id, { materialRoughness }))}
        {slider(t('model.metalness'), prop.materialMetalness, 0,
          (materialMetalness) => updateElement(prop.id, { materialMetalness }))}

        <div>
          <span className="opacity-60 block mb-1">{t('model.texture')}</span>
          <input
            ref={textureInputRef}
            type="file"
            accept="image/*"
            aria-label={t('model.textureUpload')}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void replaceTexture(file);
            }}
          />
          <button type="button" disabled={busy} className={buttonClass}
            onClick={() => textureInputRef.current?.click()}>
            {prop.materialTextureAssetId ? t('model.textureReplace') : t('model.textureUpload')}
          </button>
          {prop.materialTextureAssetId && (
            <button type="button" className={`${buttonClass} mt-2`}
              onClick={() => updateElement(prop.id, { materialTextureAssetId: undefined })}>
              {t('model.textureRemove')}
            </button>
          )}
          <p className="text-[11px] opacity-60 mt-1">{t('model.textureHint')}</p>
        </div>
      </RubricSection>

      <button
        type="button"
        className="w-full py-2 border rounded-lg text-xs font-semibold cursor-pointer select-none active:scale-[0.98] transition-transform bg-rose-50 dark:bg-slate-800 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-slate-700 flex items-center justify-center gap-1.5"
        onClick={() => deleteElementById(prop.id)}
      >
        <Trash2 className="w-3.5 h-3.5" />
        {t('model.delete')}
      </button>
    </div>
  );
};
