import { useCallback, useEffect, useRef, useState } from 'react';

export type DeviceOrientationStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unavailable';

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

const NO_EVENT_TIMEOUT_MS = 1500;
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

/**
 * Subscribes to device orientation only after a user gesture (required by
 * iOS 13+). Deltas are expressed in degrees; the first event establishes the
 * reference position and does not move the view.
 */
export function useDeviceOrientation({
  onDelta,
}: UseDeviceOrientationOptions): UseDeviceOrientationResult {
  const supported =
    typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined';

  const [status, setStatus] = useState<DeviceOrientationStatus>(
    supported ? 'idle' : 'unavailable'
  );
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
      setStatus(supported ? 'idle' : 'unavailable');
    }
  }, [stopListening, supported]);

  const enable = useCallback(async () => {
    if (!supported) {
      setStatus('unavailable');
      return;
    }

    const requestId = ++requestIdRef.current;
    stopListening();
    setStatus('requesting');

    const orientationEvent = DeviceOrientationEvent as DeviceOrientationEventWithPermission;
    if (typeof orientationEvent.requestPermission === 'function') {
      try {
        const permission = await orientationEvent.requestPermission();
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        if (permission !== 'granted') {
          setStatus('denied');
          return;
        }
      } catch {
        if (requestId === requestIdRef.current && mountedRef.current) {
          setStatus('denied');
        }
        return;
      }
    }

    if (requestId !== requestIdRef.current || !mountedRef.current) return;

    lastOrientationRef.current = null;
    window.addEventListener('deviceorientation', handleOrientation);
    listeningRef.current = true;
    setEnabled(true);

    // Some desktops expose the API but never emit events; fall back to touch.
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      if (requestId !== requestIdRef.current || lastOrientationRef.current) return;
      stopListening();
      if (mountedRef.current) {
        setEnabled(false);
        setStatus('unavailable');
      }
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
