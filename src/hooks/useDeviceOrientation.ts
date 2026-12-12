import { useCallback, useEffect, useRef, useState } from 'react';

export type DeviceOrientationStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'insecure';

export interface DeviceOrientationDelta {
  deltaAlpha: number;
  deltaBeta: number;
}

interface UseDeviceOrientationOptions {
  onDelta: (delta: DeviceOrientationDelta) => void;
}

interface UseDeviceOrientationResult {
  supported: boolean;
  status: DeviceOrientationStatus;
  enabled: boolean;
  enable: () => Promise<void>;
  disable: () => void;
}

const NO_EVENT_TIMEOUT_MS = 2200;
const DEAD_ZONE_DEG = 0.12;

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied' | 'default'>;
};

/** Returns the shortest signed rotation between two angles in degrees. */
function shortestAngleDelta(from: number, to: number): number {
  let delta = to - from;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

function isSecureContext(): boolean {
  if (typeof window === 'undefined') return false;
  // `isSecureContext` is undefined only on very old browsers; assume secure
  // in that case rather than blocking the feature.
  return window.isSecureContext !== false;
}

/**
 * Subscribes to device orientation. On iOS 13+ `requestPermission()` is
 * required and must be called from a user gesture. Chrome for Android also
 * exposes `requestPermission()`, but some builds resolve `denied` (or throw)
 * even though `deviceorientation` events are still delivered, so we subscribe
 * regardless and let the arrival of events decide whether the mode works.
 * Deltas are expressed in degrees; the first event establishes the reference
 * position and does not move the view.
 */
export function useDeviceOrientation({
  onDelta,
}: UseDeviceOrientationOptions): UseDeviceOrientationResult {
  const supported =
    typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined';

  const [status, setStatus] = useState<DeviceOrientationStatus>(() => {
    if (!supported) return 'unavailable';
    if (!isSecureContext()) return 'insecure';
    return 'idle';
  });
  const [enabled, setEnabled] = useState(false);

  const onDeltaRef = useRef(onDelta);
  useEffect(() => {
    onDeltaRef.current = onDelta;
  }, [onDelta]);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestIdRef = useRef(0);
  const listeningRef = useRef(false);
  const lastOrientationRef = useRef<{ alpha: number; beta: number } | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const clearNoEventTimeout = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const handleOrientation = useCallback(
    (event: DeviceOrientationEvent) => {
      if (event.alpha === null || event.beta === null) return;

      if (!lastOrientationRef.current) {
        lastOrientationRef.current = { alpha: event.alpha, beta: event.beta };
        clearNoEventTimeout();
        if (mountedRef.current) setStatus('active');
        return;
      }

      const previous = lastOrientationRef.current;
      const deltaAlpha = shortestAngleDelta(previous.alpha, event.alpha);
      const deltaBeta = event.beta - previous.beta;
      lastOrientationRef.current = { alpha: event.alpha, beta: event.beta };

      if (
        Math.abs(deltaAlpha) < DEAD_ZONE_DEG &&
        Math.abs(deltaBeta) < DEAD_ZONE_DEG
      ) {
        return;
      }

      onDeltaRef.current({ deltaAlpha, deltaBeta });
    },
    [clearNoEventTimeout]
  );

  const stopListening = useCallback(() => {
    if (listeningRef.current) {
      window.removeEventListener('deviceorientation', handleOrientation);
      listeningRef.current = false;
    }
    lastOrientationRef.current = null;
    clearNoEventTimeout();
  }, [clearNoEventTimeout, handleOrientation]);

  const disable = useCallback(() => {
    requestIdRef.current += 1;
    stopListening();
    if (mountedRef.current) {
      setEnabled(false);
      if (!supported) setStatus('unavailable');
      else if (!isSecureContext()) setStatus('insecure');
      else setStatus('idle');
    }
  }, [stopListening, supported]);

  const enable = useCallback(async () => {
    if (!supported) {
      setStatus('unavailable');
      return;
    }
    if (!isSecureContext()) {
      setStatus('insecure');
      return;
    }

    const requestId = ++requestIdRef.current;
    stopListening();
    lastOrientationRef.current = null;
    setStatus('requesting');

    // Subscribe immediately. Some Chrome builds resolve `denied` (or throw)
    // even though orientation events are still delivered, and iOS simply
    // withholds events until the permission is granted. Listening first means
    // we never miss events while the permission result is being resolved.
    window.addEventListener('deviceorientation', handleOrientation);
    listeningRef.current = true;
    setEnabled(true);

    // Remember whether the browser explicitly denied the permission. The
    // permission result alone is not fatal: we only report "denied" if no
    // orientation events reach us.
    let permissionDenied = false;
    const orientationEvent = DeviceOrientationEvent as DeviceOrientationEventWithPermission;
    if (typeof orientationEvent.requestPermission === 'function') {
      try {
        const permission = await orientationEvent.requestPermission();
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        if (permission !== 'granted') permissionDenied = true;
      } catch {
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        permissionDenied = true;
      }
    }

    if (requestId !== requestIdRef.current || !mountedRef.current) return;

    // If no events arrive, surface the most useful status. This also covers
    // desktops that expose the API but have no sensor.
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      if (requestId !== requestIdRef.current || lastOrientationRef.current) return;
      stopListening();
      if (!mountedRef.current) return;
      setEnabled(false);
      if (!isSecureContext()) setStatus('insecure');
      else if (permissionDenied) setStatus('denied');
      else setStatus('unavailable');
    }, NO_EVENT_TIMEOUT_MS);
  }, [supported, stopListening, handleOrientation]);

  // Remove the listener when the component unmounts.
  useEffect(() => {
    return () => {
      listeningRef.current = false;
      lastOrientationRef.current = null;
      clearNoEventTimeout();
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [clearNoEventTimeout, handleOrientation]);

  return { supported, status, enabled, enable, disable };
}
