import { useEffect, useState } from 'react';
import { CameraView } from './components/CameraView';
import { EditorView } from './components/EditorView';
import { LoadingView } from './components/LoadingView';
import { DEFAULT_TARGETS } from './data/defaultTargets';
import { AppScreen, CompiledMindBundle, TargetItem } from './types/ar';

const STORAGE_KEY = 'probador_ar_state_v1';

interface PersistedState {
  targets: TargetItem[];
  isCompiled: boolean;
  compiledLabel: string;
  compiledBundle: CompiledMindBundle | null;
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.targets)) {
        return {
          targets: parsed.targets,
          isCompiled: Boolean(parsed.isCompiled),
          compiledLabel: typeof parsed.compiledLabel === 'string' ? parsed.compiledLabel : 'Sin compilar',
          compiledBundle: parsed.compiledBundle ?? null,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    targets: DEFAULT_TARGETS,
    isCompiled: false,
    compiledLabel: 'Sin compilar',
    compiledBundle: null,
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadPersistedState());
  const [screen, setScreen] = useState<AppScreen>('editor');
  const [targets, setTargets] = useState<TargetItem[]>(initial.targets);
  const [isCompiled, setIsCompiled] = useState<boolean>(initial.isCompiled);
  const [compiledLabel, setCompiledLabel] = useState<string>(initial.compiledLabel);
  const [compiledBundle, setCompiledBundle] = useState<CompiledMindBundle | null>(
    initial.compiledBundle
  );
  const [statusBanner, setStatusBanner] = useState<{ label: string; badge: string } | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        targets,
        isCompiled,
        compiledLabel,
        compiledBundle,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota exceeded if user adds large photos
    }
  }, [targets, isCompiled, compiledLabel, compiledBundle]);

  const markDirty = () => {
    setIsCompiled(false);
    setCompiledLabel('Sin compilar');
    setCompiledBundle(null);
    setStatusBanner(null);
  };

  const handleAddTargets = (newTargets: TargetItem[]) => {
    setTargets((prev) => [...prev, ...newTargets]);
    markDirty();
  };

  const handleRemoveTarget = (id: string) => {
    setTargets((prev) => prev.filter((item) => item.id !== id));
    markDirty();
  };

  const handleUpdateTarget = (
    id: string,
    patch: Partial<Pick<TargetItem, 'title' | 'subtitle'>>
  ) => {
    setTargets((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRestoreDefaults = () => {
    setTargets(DEFAULT_TARGETS);
    markDirty();
  };

  const handleImportMind = (bundle: CompiledMindBundle) => {
    setCompiledBundle(bundle);
    setIsCompiled(true);
    setCompiledLabel(bundle.sourceLabel);
    setStatusBanner({
      label: `Archivo ${bundle.sourceLabel} cargado`,
      badge: bundle.sizeLabel,
    });
  };

  const handleStartCompile = () => {
    if (targets.length === 0) return;
    setScreen('loading');
  };

  const handleCompilationDone = (bundle: CompiledMindBundle) => {
    setCompiledBundle(bundle);
    setIsCompiled(true);
    setCompiledLabel(bundle.sourceLabel);
    setStatusBanner({
      label: `Compilación completada (${bundle.sizeLabel})`,
      badge: '100 %',
    });
  };

  const handleOpenCamera = () => {
    setScreen('camera');
  };

  const handleBackToEditor = () => {
    if (isCompiled) {
      setStatusBanner({
        label: 'Target en caché reutilizado',
        badge: '100 %',
      });
    }
    setScreen('editor');
  };

  if (screen === 'loading') {
    return (
      <LoadingView
        targets={targets}
        onCancel={() => setScreen('editor')}
        onCompilationDone={handleCompilationDone}
        onOpenCamera={handleOpenCamera}
      />
    );
  }

  if (screen === 'camera') {
    return (
      <CameraView
        targets={targets}
        compiledBundle={compiledBundle}
        onBackToEditor={handleBackToEditor}
      />
    );
  }

  return (
    <EditorView
      targets={targets}
      isCompiled={isCompiled}
      compiledLabel={compiledLabel}
      compiledBundle={compiledBundle}
      statusBanner={statusBanner}
      onAddTargets={handleAddTargets}
      onRemoveTarget={handleRemoveTarget}
      onUpdateTarget={handleUpdateTarget}
      onRestoreDefaults={handleRestoreDefaults}
      onImportMind={handleImportMind}
      onStartCompile={handleStartCompile}
      onOpenCamera={handleOpenCamera}
    />
  );
}
