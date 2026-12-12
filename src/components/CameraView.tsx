import React, { useEffect, useRef, useState } from 'react';
import { CAMERA_FEED_SCENE_URL } from '../data/defaultTargets';
import { CompiledMindBundle, TargetItem } from '../types/ar';
import { downloadMindFile } from '../utils/mindCompiler';
import { useDeviceOrientation } from '../hooks/useDeviceOrientation';
import { ResilientImage } from './ResilientImage';

interface CameraViewProps {
  targets: TargetItem[];
  compiledBundle: CompiledMindBundle | null;
  onBackToEditor: () => void;
}

type SimMode = { kind: 'target'; index: number } | { kind: 'scan' } | { kind: 'err' };

export const CameraView: React.FC<CameraViewProps> = ({
  targets,
  compiledBundle,
  onBackToEditor,
}) => {
  const [simMode, setSimMode] = useState<SimMode>({ kind: 'target', index: 0 });
  const [is360Immersive, setIs360Immersive] = useState(true);
  const [panX, setPanX] = useState(50);
  const [panY, setPanY] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [savedMind, setSavedMind] = useState(false);

  // Device-orientation target, smoothed into panX/panY on each animation frame.
  const motionTargetRef = useRef({ x: 50, y: 50 });
  const motionFrameRef = useRef<number | null>(null);

  const {
    supported: motionSupported,
    status: motionStatus,
    enabled: motionEnabled,
    enable: enableMotion,
    disable: disableMotion,
  } = useDeviceOrientation({
    onDelta: ({ deltaAlpha, deltaBeta }) => {
      motionTargetRef.current = {
        x: motionTargetRef.current.x + deltaAlpha * (100 / 360),
        y: Math.max(15, Math.min(85, motionTargetRef.current.y + deltaBeta * 0.5)),
      };
    },
  });

  // Optional live device camera stream in Portal AR / Guía mode
  const [liveCameraActive, setLiveCameraActive] = useState(false);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const dragStartRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (simMode.kind === 'target' && simMode.index >= targets.length) {
      setSimMode(targets.length > 0 ? { kind: 'target', index: 0 } : { kind: 'scan' });
    }
  }, [simMode, targets.length]);

  useEffect(() => {
    if (videoRef.current && liveStream) {
      videoRef.current.srcObject = liveStream;
    }
  }, [liveStream, liveCameraActive]);

  useEffect(() => {
    return () => {
      if (liveStream) {
        liveStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [liveStream]);

  // Motion is only meaningful in the immersive target view.
  useEffect(() => {
    if (!is360Immersive || simMode.kind !== 'target') {
      disableMotion();
    }
  }, [is360Immersive, simMode.kind, disableMotion]);

  // Smoothly follow the sensor target while motion mode is active.
  useEffect(() => {
    if (!motionEnabled) {
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
        motionFrameRef.current = null;
      }
      return;
    }

    motionTargetRef.current = { x: panX, y: panY };
    setDragging(false);

    const tick = () => {
      setPanX((prev) => {
        const diff = motionTargetRef.current.x - prev;
        return Math.abs(diff) < 0.01 ? prev : prev + diff * 0.2;
      });
      setPanY((prev) => {
        const diff = motionTargetRef.current.y - prev;
        return Math.abs(diff) < 0.01 ? prev : prev + diff * 0.2;
      });
      motionFrameRef.current = requestAnimationFrame(tick);
    };

    motionFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
        motionFrameRef.current = null;
      }
    };
    // panX/panY are read only when motion mode is toggled on; intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionEnabled]);

  const stopLiveCamera = () => {
    if (liveStream) {
      liveStream.getTracks().forEach((track) => track.stop());
      setLiveStream(null);
    }
    setLiveCameraActive(false);
  };

  const requestLiveCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setSimMode({ kind: 'err' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setLiveStream(stream);
      setLiveCameraActive(true);
    } catch {
      setLiveCameraActive(false);
      setSimMode({ kind: 'err' });
    }
  };

  const activeTargetIndex = simMode.kind === 'target' ? simMode.index : 0;
  const activeTarget = targets[activeTargetIndex] ?? targets[0];
  const isTargetMode = simMode.kind === 'target' && Boolean(activeTarget);
  const isPortraitTarget =
    activeTarget && (activeTarget.aspectVariant === 'portrait' || activeTarget.height > activeTarget.width);

  const azimuthDeg = Math.round((((panX % 100) + 100) % 100) * 3.6);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setPanX((prev) => prev - dx * 0.25);
    setPanY((prev) => Math.max(15, Math.min(85, prev - dy * 0.18)));
  };

  const handlePointerEnd = () => {
    setDragging(false);
  };

  const handleDownloadMind = () => {
    downloadMindFile(compiledBundle, targets);
    setSavedMind(true);
    window.setTimeout(() => setSavedMind(false), 1600);
  };

  // Tracking badge text & styling
  let badgeClass =
    'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ';
  let badgeIcon = '360';
  let badgeText = '';

  if (simMode.kind === 'scan') {
    badgeClass +=
      'bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant';
    badgeIcon = 'qr_code_scanner';
    badgeText = 'Buscando…';
  } else if (simMode.kind === 'err') {
    badgeClass += 'bg-dark-error-container text-dark-on-error-container';
    badgeIcon = 'videocam_off';
    badgeText = 'Sin cámara';
  } else if (is360Immersive) {
    badgeClass += 'bg-success text-on-success';
    badgeIcon = '360';
    badgeText = `360° · #${activeTargetIndex + 1}`;
  } else {
    badgeClass += 'bg-success text-on-success';
    badgeIcon = 'view_in_ar';
    badgeText = `Detectado · #${activeTargetIndex + 1}`;
  }

  const totalSimTabs = targets.length + 2;
  const gridColsStyle = { gridTemplateColumns: `repeat(${totalSimTabs}, minmax(0, 1fr))` };

  return (
    <div className="min-h-screen max-w-lg mx-auto relative flex flex-col justify-between overflow-hidden bg-dark-surface-container-lowest md:border-x md:border-dark-outline-variant/30">
      {/* Live / Simulated Camera Feed (visible in Portal AR, Guía, Error) */}
      {liveCameraActive && liveStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <ResilientImage
          src={CAMERA_FEED_SCENE_URL}
          alt="Vista previa de cámara apuntando a un cartel en galería"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {/* Full-Bleed Interactive 360° Immersive Layer */}
      {isTargetMode && is360Immersive && activeTarget && (
        <div
          onPointerDown={motionEnabled ? undefined : handlePointerDown}
          onPointerMove={motionEnabled ? undefined : handlePointerMove}
          onPointerUp={motionEnabled ? undefined : handlePointerEnd}
          onPointerCancel={motionEnabled ? undefined : handlePointerEnd}
          className="pano-360-viewport absolute inset-0 w-full h-full z-0 select-none"
          style={{
            backgroundImage: `url('${activeTarget.imageUrl}')`,
            backgroundPosition: `${panX}% ${panY}%`,
            cursor: motionEnabled ? 'default' : 'grab',
          }}
          aria-label="Vista inmersiva 360 grados de la imagen"
        >
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-dark-surface-container-lowest/75 via-transparent to-dark-surface-container-lowest/90" />
          <div className="absolute inset-y-0 left-0 w-10 pointer-events-none bg-gradient-to-r from-dark-surface-container-lowest/60 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-10 pointer-events-none bg-gradient-to-l from-dark-surface-container-lowest/60 to-transparent" />
        </div>
      )}

      {/* Subtle top/bottom legibility scrims */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-dark-surface-container-lowest/90 to-transparent pointer-events-none z-10" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-dark-surface-container-lowest/95 via-dark-surface-container-lowest/70 to-transparent pointer-events-none z-10" />

      {/* Top Camera Bar */}
      <header className="relative z-20 px-page-margin pt-gutter-lg pb-gutter-sm flex items-center justify-between gap-gutter-sm">
        <button
          type="button"
          onClick={() => {
            stopLiveCamera();
            onBackToEditor();
          }}
          className="min-h-11 px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant inline-flex items-center gap-gutter-xs transition-colors duration-state-change hover:bg-dark-surface-container-highest cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            arrow_back
          </span>
          <span className="font-label text-label-sm">Editar imágenes</span>
        </button>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <span role="status" className={badgeClass}>
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              {badgeIcon}
            </span>
            <span>{badgeText}</span>
          </span>

          <button
            type="button"
            onClick={handleDownloadMind}
            aria-label="Descargar archivo .mind"
            className="w-11 h-11 rounded bg-dark-surface-container-high text-dark-on-surface-variant border border-dark-outline-variant inline-flex items-center justify-center transition-colors duration-state-change hover:border-dark-primary cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-title-md ${savedMind ? 'text-success' : ''}`}
              aria-hidden="true"
            >
              {savedMind ? 'check' : 'download'}
            </span>
          </button>
        </div>
      </header>

      {/* Center AR / 360° Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-page-margin pointer-events-none">
        {/* 360° Immersive HUD Reticle & Azimuth Compass */}
        {isTargetMode && is360Immersive && (
          <div className="flex flex-col items-center gap-gutter-md">
            <div className="w-56 h-56 rounded-full border border-dark-primary/40 flex items-center justify-center relative">
              <span className="w-2 h-2 rounded-full bg-dark-primary" />
              <span className="absolute top-2 px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-lowest/90 border border-dark-outline-variant font-mono text-mono-sm text-dark-primary tabular-nums">
                {azimuthDeg}° · 360°
              </span>
              <span className="absolute -left-2 top-1/2 -translate-y-1/2 w-3 h-0.5 bg-dark-secondary" />
              <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-3 h-0.5 bg-dark-secondary" />
            </div>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-lowest/85 border border-dark-outline-variant text-dark-on-surface">
              <span className="material-symbols-outlined text-body-md text-dark-secondary" aria-hidden="true">
                {motionEnabled ? 'screen_rotation' : 'swipe'}
              </span>
              <span className="font-label text-label-sm">
                {motionEnabled
                  ? 'Mueve tu celular para explorar en 360°'
                  : 'Arrastra para explorar en 360°'}
              </span>
            </span>

            <div className="pointer-events-auto flex flex-col items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  if (motionEnabled) {
                    disableMotion();
                  } else {
                    void enableMotion();
                  }
                }}
                disabled={!motionSupported || motionStatus === 'requesting'}
                aria-pressed={motionEnabled}
                aria-label={
                  motionEnabled
                    ? 'Desactivar control por movimiento'
                    : 'Activar control por movimiento'
                }
                className={
                  motionEnabled
                    ? 'min-h-10 px-gutter-md py-gutter-xs rounded-full bg-success text-on-success border border-success inline-flex items-center gap-gutter-xs cursor-pointer'
                    : 'min-h-10 px-gutter-md py-gutter-xs rounded-full bg-dark-surface-container-lowest/90 text-dark-secondary border border-dark-outline-variant inline-flex items-center gap-gutter-xs transition-colors duration-state-change hover:border-dark-secondary cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                }
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {motionEnabled ? 'touch_app' : 'screen_rotation'}
                </span>
                <span className="font-label text-label-sm">
                  {motionStatus === 'requesting'
                    ? 'Solicitando…'
                    : motionEnabled
                      ? 'Usar dedo'
                      : 'Activar movimiento'}
                </span>
              </button>

              {!motionSupported && (
                <span
                  role="status"
                  className="font-label text-label-sm text-dark-on-surface-variant text-center max-w-xs"
                >
                  Este dispositivo no soporta control por movimiento.
                </span>
              )}
              {motionSupported && motionStatus === 'insecure' && (
                <span
                  role="status"
                  className="font-label text-label-sm text-dark-error text-center max-w-xs"
                >
                  El sensor requiere HTTPS. Abre la app con https://.
                </span>
              )}
              {motionSupported && motionStatus === 'denied' && (
                <span
                  role="status"
                  className="font-label text-label-sm text-dark-error text-center max-w-xs"
                >
                  Permiso de movimiento denegado. En Chrome toca el candado →
                  Permisos y permite «Sensores de movimiento». También puedes
                  explorar con el dedo.
                </span>
              )}
              {motionSupported && motionStatus === 'unavailable' && (
                <span
                  role="status"
                  className="font-label text-label-sm text-dark-on-surface-variant text-center max-w-xs"
                >
                  No se detectó movimiento. Puedes explorar con el dedo.
                </span>
              )}
            </div>
          </div>
        )}

        {/* Portal AR Mode (Camera feed + Floating 360° Sphere over Target) */}
        {isTargetMode && !is360Immersive && activeTarget && (
          <div
            className={`relative flex items-center justify-center ${
              isPortraitTarget ? 'w-44 h-64' : 'w-64 h-44'
            }`}
          >
            <div
              className={`absolute inset-0 rounded border-2 ${
                isPortraitTarget
                  ? 'border-dark-secondary bg-dark-secondary-container/15'
                  : 'border-dark-primary bg-dark-primary-container/15'
              }`}
            >
              <span className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-dark-secondary" />
              <span className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-dark-secondary" />
              <span className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-dark-secondary" />
              <span className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-dark-secondary" />
            </div>

            {/* Floating 360° Textured Sphere */}
            <div
              className="pano-sphere-orb relative z-10 w-24 h-24 rounded-full border border-dark-primary"
              style={{ backgroundImage: `url('${activeTarget.imageUrl}')` }}
            />
          </div>
        )}

        {/* Guide Banner (when scanning / no target detected) */}
        {simMode.kind === 'scan' && (
          <div className="pointer-events-auto max-w-xs rounded bg-dark-surface-container-lowest/90 border border-dark-outline-variant px-gutter-lg py-gutter-md text-center flex flex-col items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-headline-sm text-dark-secondary" aria-hidden="true">
              qr_code_scanner
            </span>
            <p className="font-title text-title-md text-dark-on-surface text-balance">
              Apunta la cámara a una de tus imágenes
            </p>
            <button
              type="button"
              onClick={liveCameraActive ? stopLiveCamera : () => void requestLiveCamera()}
              className="min-h-10 px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high text-dark-secondary border border-dark-outline-variant font-label text-label-sm inline-flex items-center gap-gutter-xs hover:border-dark-secondary transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {liveCameraActive ? 'videocam_off' : 'videocam'}
              </span>
              <span>{liveCameraActive ? 'Usar escena demo' : 'Activar cámara real'}</span>
            </button>
          </div>
        )}

        {/* Camera Error Card */}
        {simMode.kind === 'err' && (
          <div className="pointer-events-auto max-w-xs rounded bg-dark-error-container border border-dark-error px-gutter-lg py-gutter-lg text-center flex flex-col items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-headline-lg-mobile text-dark-on-error-container"
              aria-hidden="true"
            >
              videocam_off
            </span>
            <h2 className="font-title text-title-md text-dark-on-error-container">
              Permiso de cámara denegado
            </h2>
            <p className="text-body-sm text-dark-on-error-container text-pretty">
              Activa el acceso a la cámara en los ajustes del navegador para probar tus imágenes en AR.
            </p>
          </div>
        )}
      </main>

      {/* Bottom Panel + Immersion Toggle + State Preview Switcher */}
      <footer className="relative z-20 px-page-margin pb-gutter-lg flex flex-col gap-gutter-sm">
        {/* Active Target Info Panel */}
        {isTargetMode && activeTarget && (
          <article className="bg-dark-surface-container/95 rounded border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md min-w-0 flex-1">
              <div className="w-12 h-12 rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant overflow-hidden shrink-0">
                <ResilientImage
                  src={activeTarget.imageUrl}
                  alt="Miniatura del target activo"
                  className="w-full h-full object-cover block"
                />
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-xs">
                  <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-highest text-dark-on-surface font-mono text-mono-sm tabular-nums shrink-0">
                    #{activeTargetIndex + 1}
                  </span>
                  <h2 className="font-title text-title-md text-dark-on-surface truncate">
                    {activeTarget.title || `Target #${activeTargetIndex + 1}`}
                  </h2>
                </div>
                {activeTarget.subtitle && (
                  <p className="text-body-sm text-dark-on-surface-variant truncate">
                    {activeTarget.subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIs360Immersive((prev) => !prev)}
              className="min-h-10 px-gutter-sm py-gutter-xs rounded bg-dark-surface-container-high text-dark-secondary border border-dark-outline-variant inline-flex items-center gap-gutter-xs shrink-0 transition-colors duration-state-change hover:border-dark-secondary cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                view_in_ar
              </span>
              <span className="font-label text-label-sm">
                {is360Immersive ? 'Portal AR' : 'Vista 360°'}
              </span>
            </button>
          </article>
        )}

        {/* Prototype State Switcher */}
        <div
          className="bg-dark-surface-container-lowest/90 rounded border border-dark-outline-variant p-gutter-xs grid gap-gutter-xs"
          style={gridColsStyle}
          role="tablist"
          aria-label="Simular estado de cámara"
        >
          {targets.map((target, idx) => {
            const active = simMode.kind === 'target' && simMode.index === idx;
            const tabLabel = targets.length <= 2 ? `Target ${idx + 1}` : `T${idx + 1}`;
            return (
              <button
                key={target.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSimMode({ kind: 'target', index: idx })}
                className={
                  active
                    ? 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm bg-dark-primary-container text-dark-on-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap truncate'
                    : 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm text-dark-on-surface-variant font-label text-label-sm hover:bg-dark-surface-container cursor-pointer whitespace-nowrap truncate'
                }
              >
                {tabLabel}
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            aria-selected={simMode.kind === 'scan'}
            onClick={() => setSimMode({ kind: 'scan' })}
            className={
              simMode.kind === 'scan'
                ? 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm bg-dark-primary-container text-dark-on-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap'
                : 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm text-dark-on-surface-variant font-label text-label-sm hover:bg-dark-surface-container cursor-pointer whitespace-nowrap'
            }
          >
            Guía
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={simMode.kind === 'err'}
            onClick={() => {
              stopLiveCamera();
              setSimMode({ kind: 'err' });
            }}
            className={
              simMode.kind === 'err'
                ? 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm bg-dark-primary-container text-dark-on-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap'
                : 'min-h-9 px-gutter-xs py-gutter-xs rounded-sm text-dark-on-surface-variant font-label text-label-sm hover:bg-dark-surface-container cursor-pointer whitespace-nowrap'
            }
          >
            Error
          </button>
        </div>
      </footer>
    </div>
  );
};
