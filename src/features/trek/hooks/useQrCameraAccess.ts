import { useCallback, useEffect, useMemo, useState } from 'react';
import { safeCamera, type CameraAccess } from '@/core/platform/camera';

type AccessState = CameraAccess | 'checking';

/**
 * Camera capability + permission state for QR scanning screens.
 * Simulator / web resolve to 'unavailable' immediately so the demo-scan fallback shows.
 */
export function useQrCameraAccess() {
  const support = useMemo(() => safeCamera.getSupport(), []);
  const [access, setAccess] = useState<AccessState>(
    support.supported ? 'checking' : 'unavailable'
  );

  useEffect(() => {
    if (!support.supported) return;
    let mounted = true;
    void safeCamera.getAccess().then((next) => {
      if (mounted) setAccess(next);
    });
    return () => {
      mounted = false;
    };
  }, [support.supported]);

  const request = useCallback(async (): Promise<CameraAccess> => {
    const next = await safeCamera.requestAccess();
    setAccess(next);
    return next;
  }, []);

  return { support, access, request };
}
