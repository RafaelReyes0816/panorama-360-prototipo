import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CompilePhase, CompiledMindBundle, TargetItem } from '../types/ar';
import { analyzeTargetFeatures, buildMindBundle } from '../utils/mindCompiler';
import { ResilientImage } from './ResilientImage';

interface LoadingViewProps {
  targets: TargetItem[];
  onCancel: () => void;
  onCompilationDone: (bundle: CompiledMindBundle) => void;
  onOpenCamera: () => void;
}

interface PhaseConfig {
  ring: string;
  title: string;
  subtitle: string;
  label: string;
  pctText: string;
  width: string;
  barPulse: boolean;
  barSuccess: boolean;
  badge: string;
  badgeSuccess: boolean;
  ready: boolean;
}

export const LoadingView: React.FC<LoadingViewProps> = ({
  targets,
  onCancel,
  onCompilationDone,
  onOpenCamera,
}) => {
  const [phase, setPhase] = useState<CompilePhase>('prep');
  const [manualOverride, setManualOverride] = useState(false);
  const [computedBundle, setComputedBundle] = useState<CompiledMindBundle | null>(null);
  const [completedIndex, setCompletedIndex] = useState<number>(-1);
  const completedCallbackFired = useRef(false);

  // Run real feature extraction across targets on mount
  useEffect(() => {
    let cancelled = false;
    completedCallbackFired.current = false;

    const runPipeline = async () => {
      // Phase 1: Prep (WebGL / compiler init)
      await new Promise((r) => setTimeout(r, 550));
      if (cancelled) return;

      if (!manualOverride) {
        setPhase('feat');
      }

      // Phase 2: Analyze each target on canvas
      const descriptors = [];
      for (let i = 0; i < targets.length; i++) {
        if (cancelled) return;
        const descriptor = await analyzeTargetFeatures(targets[i]);
        descriptors.push(descriptor);
        if (!cancelled) {
          setCompletedIndex(i);
        }
        await new Promise((r) => setTimeout(r, 380));
      }

      if (cancelled) return;
      if (!manualOverride) {
        setPhase('track');
      }

      // Phase 3: Package .mind tracking bundle
      await new Promise((r) => setTimeout(r, 650));
      if (cancelled) return;

      const bundle = buildMindBundle(descriptors, 'Target listo');
      setComputedBundle(bundle);

      if (!manualOverride) {
        setPhase('done');
        if (!completedCallbackFired.current) {
          completedCallbackFired.current = true;
          onCompilationDone(bundle);
        }
      }
    };

    void runPipeline();
    return () => {
      cancelled = true;
    };
    // Run once per LoadingView mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bundleSizeText = computedBundle?.sizeLabel ?? '548 kB';

  const phaseConfig: Record<CompilePhase, PhaseConfig> = useMemo(
    () => ({
      prep: {
        ring: 'WebGL',
        title: 'Preparando compilador…',
        subtitle: 'Inicializando el motor de visión en el navegador.',
        label: 'Cargando módulo de compilación',
        pctText: 'Indet.',
        width: '30%',
        barPulse: true,
        barSuccess: false,
        badge: 'Preparando',
        badgeSuccess: false,
        ready: false,
      },
      feat: {
        ring: '42 %',
        title: 'Extrayendo características…',
        subtitle: 'Analizando puntos clave de tus imágenes para el seguimiento 360° en cámara.',
        label: 'Procesando hilo principal',
        pctText: '42 %',
        width: '42%',
        barPulse: false,
        barSuccess: false,
        badge: 'Compilando',
        badgeSuccess: false,
        ready: false,
      },
      track: {
        ring: '88 %',
        title: 'Generando tracking…',
        subtitle: 'Empaquetando datos de seguimiento en el trabajador en segundo plano.',
        label: 'Worker · generando .mind',
        pctText: '88 %',
        width: '88%',
        barPulse: false,
        barSuccess: false,
        badge: 'Casi listo',
        badgeSuccess: false,
        ready: false,
      },
      done: {
        ring: '100 %',
        title: 'Entorno 360° listo',
        subtitle: `Target compilado (${bundleSizeText}). Ya puedes iniciar la cámara inmersiva.`,
        label: 'Compilación completada',
        pctText: '100 %',
        width: '100%',
        barPulse: false,
        barSuccess: true,
        badge: 'Completado',
        badgeSuccess: true,
        ready: true,
      },
    }),
    [bundleSizeText]
  );

  const current = phaseConfig[phase];

  const handleSelectPhaseTab = (selected: CompilePhase) => {
    setManualOverride(true);
    setPhase(selected);
    if (selected === 'done' && !completedCallbackFired.current) {
      completedCallbackFired.current = true;
      const fallbackBundle =
        computedBundle ??
        buildMindBundle(
          targets.map((t) => ({
            id: t.id,
            title: t.title,
            width: t.width,
            height: t.height,
            featurePoints: 412,
            contrastScore: 86,
          })),
          'Target listo'
        );
      setComputedBundle(fallbackBundle);
      onCompilationDone(fallbackBundle);
    }
  };

  const getItemStatus = (idx: number): { text: string; className: string } => {
    if (phase === 'prep') {
      return { text: 'En cola', className: 'font-mono text-mono-sm text-dark-on-surface-variant shrink-0' };
    }
    if (phase === 'done') {
      return { text: 'Listo', className: 'font-mono text-mono-sm text-success shrink-0' };
    }
    if (phase === 'track') {
      if (idx < targets.length - 1) {
        return { text: 'Listo', className: 'font-mono text-mono-sm text-success shrink-0' };
      }
      return { text: 'Empaquetando', className: 'font-mono text-mono-sm text-dark-secondary shrink-0' };
    }
    // feat phase
    if (!manualOverride && completedIndex >= idx) {
      return { text: 'Listo', className: 'font-mono text-mono-sm text-success shrink-0' };
    }
    if (idx === 0 && targets.length > 1) {
      return { text: 'Listo', className: 'font-mono text-mono-sm text-success shrink-0' };
    }
    return { text: 'En curso', className: 'font-mono text-mono-sm text-dark-primary shrink-0' };
  };

  const barClass = current.barSuccess
    ? 'h-full bg-success rounded-full transition-all duration-surface-enter'
    : current.barPulse
      ? 'h-full bg-dark-secondary rounded-full animate-pulse transition-all duration-surface-enter'
      : 'h-full bg-dark-primary-container rounded-full transition-all duration-surface-enter';

  return (
    <div className="min-h-screen max-w-lg mx-auto flex flex-col justify-between bg-dark-surface md:border-x md:border-dark-outline-variant/30">
      {/* Top Task Flow Header */}
      <header className="px-page-margin pt-gutter-lg pb-gutter-sm flex items-center justify-between gap-gutter-sm">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant inline-flex items-center gap-gutter-xs transition-colors duration-state-change hover:bg-dark-surface-container-highest cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            close
          </span>
          <span className="font-label text-label-sm">Cancelar</span>
        </button>

        <span
          role="status"
          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
            current.badgeSuccess
              ? 'bg-success text-on-success'
              : 'bg-dark-secondary-container text-dark-on-secondary-container'
          }`}
        >
          <span className="font-label text-label-sm">{current.badge}</span>
        </span>
      </header>

      {/* Center Loading Stage */}
      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col justify-center gap-gutter-xl">
        {/* Optical Ring + Title */}
        <section className="flex flex-col items-center text-center gap-gutter-lg">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <div className="orbit-ring absolute inset-0 rounded-full border-2 border-dashed border-dark-primary/50" />
            <div className="w-20 h-20 rounded-full bg-dark-surface-container border border-dark-outline-variant flex flex-col items-center justify-center">
              <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                {current.ring}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs w-full">
            <h1 className="font-headline text-headline-lg-mobile text-dark-on-surface text-balance">
              {current.title}
            </h1>
            <p className="text-body-md text-dark-on-surface-variant text-pretty max-w-xs mx-auto">
              {current.subtitle}
            </p>
          </div>
        </section>

        {/* Linear Progress Card */}
        <section aria-live="polite" className="flex flex-col gap-gutter-md">
          <div className="bg-dark-surface-container rounded border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-dark-on-surface">{current.label}</span>
              <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                {current.pctText}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-dark-surface-container-highest overflow-hidden">
              <div className={barClass} style={{ width: current.width }} />
            </div>
          </div>

          {/* Per-Target Queue */}
          <div className="bg-dark-surface-container-low rounded border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            {targets.map((target, idx) => {
              const status = getItemStatus(idx);
              return (
                <React.Fragment key={target.id}>
                  {idx > 0 && <div className="h-px bg-dark-outline-variant" />}
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <ResilientImage
                        src={target.imageUrl}
                        alt={target.title}
                        className="w-9 h-9 rounded-sm object-cover shrink-0 border border-dark-outline-variant"
                      />
                      <span className="font-title text-title-md text-dark-on-surface truncate">
                        {target.title}
                      </span>
                    </div>
                    <span className={status.className}>{status.text}</span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Practical Tip */}
        <p className="text-body-sm text-dark-on-surface-variant text-center max-w-xs mx-auto text-pretty">
          Consejo: si compilas en PC y descargas el archivo .mind, podrás abrir la cámara al instante en tu celular.
        </p>
      </main>

      {/* Bottom Action + State Preview Switcher */}
      <footer className="px-page-margin pb-gutter-lg flex flex-col gap-gutter-sm">
        <button
          type="button"
          disabled={!current.ready}
          onClick={onOpenCamera}
          className={
            current.ready
              ? 'w-full min-h-12 px-gutter-xl py-gutter-md rounded bg-dark-primary-container text-dark-on-primary-container inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change hover:bg-dark-primary active:scale-95 cursor-pointer whitespace-nowrap'
              : 'w-full min-h-12 px-gutter-xl py-gutter-md rounded bg-dark-surface-container-highest text-dark-on-surface-variant border border-dark-outline-variant inline-flex items-center justify-center gap-gutter-sm cursor-not-allowed transition-colors duration-state-change whitespace-nowrap'
          }
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            360
          </span>
          <span className="font-label text-label-lg">Abrir cámara 360°</span>
        </button>

        <div
          className="bg-dark-surface-container-lowest rounded border border-dark-outline-variant p-gutter-xs grid grid-cols-4 gap-gutter-xs"
          role="tablist"
          aria-label="Simular etapa de carga"
        >
          {(
            [
              { key: 'prep', label: 'Inicio' },
              { key: 'feat', label: '42 %' },
              { key: 'track', label: '88 %' },
              { key: 'done', label: 'Listo' },
            ] as const
          ).map((tab) => {
            const active = phase === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectPhaseTab(tab.key)}
                className={
                  active
                    ? 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm bg-dark-primary-container text-dark-on-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap'
                    : 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm text-dark-on-surface-variant font-label text-label-sm hover:bg-dark-surface-container cursor-pointer whitespace-nowrap'
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
