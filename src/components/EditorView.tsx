import React, { useRef, useState } from 'react';
import { CompiledMindBundle, TargetItem } from '../types/ar';
import { downloadMindFile, parseImportedMindFile, processImageFile } from '../utils/mindCompiler';
import { ResilientImage } from './ResilientImage';

interface EditorViewProps {
  targets: TargetItem[];
  isCompiled: boolean;
  compiledLabel: string;
  compiledBundle: CompiledMindBundle | null;
  statusBanner: { label: string; badge: string } | null;
  onAddTargets: (newTargets: TargetItem[]) => void;
  onRemoveTarget: (id: string) => void;
  onUpdateTarget: (id: string, patch: Partial<Pick<TargetItem, 'title' | 'subtitle'>>) => void;
  onRestoreDefaults: () => void;
  onImportMind: (bundle: CompiledMindBundle) => void;
  onStartCompile: () => void;
  onOpenCamera: () => void;
}

export const EditorView: React.FC<EditorViewProps> = ({
  targets,
  isCompiled,
  compiledLabel,
  compiledBundle,
  statusBanner,
  onAddTargets,
  onRemoveTarget,
  onUpdateTarget,
  onRestoreDefaults,
  onImportMind,
  onStartCompile,
  onOpenCamera,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const addImagesRef = useRef<HTMLInputElement>(null);
  const importMindRef = useRef<HTMLInputElement>(null);

  const count = targets.length;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setIsProcessingFiles(true);
    setImportError(null);
    try {
      const processed = await Promise.all(imageFiles.map((file) => processImageFile(file)));
      onAddTargets(processed);
    } finally {
      setIsProcessingFiles(false);
      if (addImagesRef.current) {
        addImagesRef.current.value = '';
      }
    }
  };

  const handleImportMindChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const { bundle } = await parseImportedMindFile(file);
      onImportMind(bundle);
    } catch {
      setImportError('No se pudo leer el archivo .mind seleccionado.');
    } finally {
      if (importMindRef.current) {
        importMindRef.current.value = '';
      }
    }
  };

  const handleDownloadMind = () => {
    downloadMindFile(compiledBundle, targets);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1600);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFilesSelected(e.dataTransfer.files);
  };

  return (
    <div className="min-h-screen max-w-lg mx-auto flex flex-col bg-dark-surface md:border-x md:border-dark-outline-variant/30">
      {/* Compact Header */}
      <header className="sticky top-0 z-20 bg-dark-surface border-b border-dark-outline-variant px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="w-9 h-9 rounded bg-dark-primary-container text-dark-on-primary-container inline-flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              view_in_ar
            </span>
          </span>
          <div className="flex flex-col min-w-0">
            <h1 className="font-headline text-headline-lg-mobile text-dark-on-surface text-balance truncate">
              Probador AR
            </h1>
            <span className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums whitespace-nowrap">
              {count} {count === 1 ? 'imagen' : 'imágenes'} · máx. 1000 px
            </span>
          </div>
        </div>

        {/* Import .mind secondary action */}
        <label className="cursor-pointer shrink-0">
          <input
            ref={importMindRef}
            type="file"
            accept=".mind"
            onChange={handleImportMindChange}
            className="sr-only"
          />
          <span className="min-h-11 px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant inline-flex items-center justify-center gap-gutter-xs transition-colors duration-state-change hover:bg-dark-surface-container-highest whitespace-nowrap shrink-0">
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              upload_file
            </span>
            <span className="font-label text-label-sm">Importar .mind</span>
          </span>
        </label>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-lg pb-36">
        {/* Add Images Trigger */}
        <section aria-label="Agregar imágenes objetivo" className="flex flex-col gap-gutter-sm">
          <label
            className="cursor-pointer block"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={addImagesRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="sr-only"
            />
            <div
              className={`w-full min-h-14 px-gutter-lg py-gutter-md rounded bg-dark-surface-container-low border border-dashed transition-colors duration-state-change flex items-center justify-between gap-gutter-md ${
                isDragging
                  ? 'border-dark-primary bg-dark-surface-container'
                  : 'border-dark-outline hover:border-dark-primary'
              }`}
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded bg-dark-surface-container-high text-dark-primary inline-flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                    add_photo_alternate
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-lg text-dark-on-surface">
                    {isProcessingFiles ? 'Procesando imágenes…' : 'Agregar imágenes'}
                  </span>
                  <span className="text-body-sm text-dark-on-surface-variant truncate">
                    PNG, JPG o panorámica · vista 360° en cámara
                  </span>
                </div>
              </div>
              <span className="material-symbols-outlined text-dark-on-surface-variant shrink-0" aria-hidden="true">
                chevron_right
              </span>
            </div>
          </label>
        </section>

        {importError && (
          <div
            role="alert"
            className="rounded bg-dark-error-container border border-dark-error px-gutter-md py-gutter-sm text-body-sm text-dark-on-error-container"
          >
            {importError}
          </div>
        )}

        {/* Compilation Status Banner (visible after compile/import or cache reuse) */}
        {statusBanner && (
          <section aria-live="polite">
            <div className="bg-dark-surface-container rounded border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-dark-on-surface">
                  {statusBanner.label}
                </span>
                <span className="font-mono text-mono-md text-dark-primary tabular-nums">
                  {statusBanner.badge}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-dark-surface-container-highest overflow-hidden">
                <div className="h-full bg-success rounded-full transition-all duration-surface-enter w-full" />
              </div>
            </div>
          </section>
        )}

        {/* Target Image Cards List */}
        <section aria-label="Lista de imágenes" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-dark-on-surface">
              Imágenes objetivo
            </h2>
            <span
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm max-w-[55%] truncate ${
                isCompiled
                  ? 'bg-dark-secondary-container text-dark-on-secondary-container'
                  : 'bg-dark-surface-container-high text-dark-on-surface-variant'
              }`}
            >
              <span className="truncate">{isCompiled ? compiledLabel || 'Target listo' : 'Sin compilar'}</span>
            </span>
          </div>

          {count > 0 ? (
            <div className="grid grid-cols-1 gap-gutter-md">
              {targets.map((target, index) => {
                const isPortrait = target.aspectVariant === 'portrait' || target.height > target.width;
                return (
                  <article
                    key={target.id}
                    className="bg-dark-surface-container rounded border border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <div className="flex items-start gap-gutter-md">
                      <div
                        className={`${
                          isPortrait ? 'w-16' : 'w-20'
                        } rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant overflow-hidden shrink-0`}
                      >
                        <ResilientImage
                          src={target.imageUrl}
                          alt={`Miniatura de ${target.title}`}
                          fallbackLabel={`#${index + 1}`}
                          className="w-full h-auto object-cover block"
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span
                            role="status"
                            className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-highest text-dark-on-surface font-mono text-mono-sm tabular-nums"
                          >
                            #{index + 1}
                          </span>
                          <span className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
                            {target.width}×{target.height}
                          </span>
                        </div>
                        <p className="text-body-sm text-dark-on-surface-variant truncate">
                          {target.fileName}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveTarget(target.id)}
                        aria-label={`Quitar imagen ${index + 1}`}
                        className="w-11 h-11 rounded bg-dark-surface-container-high text-dark-on-surface-variant border border-dark-outline-variant inline-flex items-center justify-center shrink-0 transition-colors duration-state-change hover:text-dark-error hover:border-dark-error active:scale-95 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-gutter-sm">
                      <label className="flex flex-col gap-gutter-xs w-full">
                        <span className="font-label text-label-sm text-dark-on-surface-variant">
                          Nombre visible
                        </span>
                        <input
                          type="text"
                          value={target.title}
                          onChange={(e) => onUpdateTarget(target.id, { title: e.target.value })}
                          placeholder="Nombre de la imagen"
                          className="w-full min-h-11 px-gutter-md py-gutter-sm rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-gutter-xs w-full">
                        <span className="font-label text-label-sm text-dark-on-surface-variant">
                          Texto opcional
                        </span>
                        <input
                          type="text"
                          value={target.subtitle}
                          onChange={(e) => onUpdateTarget(target.id, { subtitle: e.target.value })}
                          placeholder="Descripción breve al detectar"
                          className="w-full min-h-11 px-gutter-md py-gutter-sm rounded bg-dark-surface-container-lowest border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-primary focus:ring-1 focus:ring-dark-primary focus:outline-none"
                        />
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* Empty State */
            <div className="rounded border border-dark-outline-variant bg-dark-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-display-lg-mobile text-dark-outline"
                aria-hidden="true"
              >
                imagesmode
              </span>
              <p className="font-title text-title-md text-dark-on-surface">
                No hay imágenes cargadas
              </p>
              <p className="text-body-sm text-dark-on-surface-variant max-w-xs text-pretty">
                Agrega una o más imágenes con buen contraste, o importa un archivo .mind compilado.
              </p>
              <button
                type="button"
                onClick={onRestoreDefaults}
                className="mt-gutter-xs min-h-10 px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-sm hover:bg-dark-surface-container-highest transition-colors duration-state-change cursor-pointer"
              >
                Cargar ejemplos
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Sticky Bottom Action Dock */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 bg-dark-surface border-t border-dark-outline-variant">
        <div className="max-w-lg mx-auto px-page-margin py-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              disabled={count === 0}
              onClick={isCompiled ? onOpenCamera : onStartCompile}
              className="flex-1 min-h-12 px-gutter-xl py-gutter-md rounded bg-dark-primary-container text-dark-on-primary-container inline-flex items-center justify-center gap-gutter-sm transition-colors duration-state-change hover:bg-dark-primary active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                photo_camera
              </span>
              <span className="font-label text-label-lg">
                {isCompiled ? 'Abrir cámara AR' : 'Compilar y abrir cámara'}
              </span>
            </button>

            {isCompiled && (
              <button
                type="button"
                onClick={handleDownloadMind}
                aria-label="Descargar archivo .mind"
                className="min-h-12 px-gutter-md py-gutter-md rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant inline-flex items-center justify-center gap-gutter-xs transition-colors duration-state-change hover:bg-dark-surface-container-highest active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                {savedFeedback ? (
                  <>
                    <span className="material-symbols-outlined text-title-md text-success" aria-hidden="true">
                      check
                    </span>
                    <span className="font-label text-label-sm">Guardado</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      download
                    </span>
                    <span className="font-label text-label-sm">.mind</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
