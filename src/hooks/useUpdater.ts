import { useCallback, useEffect, useState } from 'react';
import type { UpdateState } from '../types/update';

export function useUpdater() {
  const [status, setStatus] = useState<UpdateState>({ status: 'idle' });

  useEffect(() => {
    const api = window.electronAPI?.updater;
    if (!api) {
      setStatus({ status: 'unsupported' });
      return;
    }

    let active = true;
    void api
      .getStatus()
      .then((next) => {
        if (active) setStatus(next);
      })
      .catch(() => {
        if (active) setStatus({ status: 'error' });
      });
    api.onStatus((next) => {
      if (active) setStatus(next);
    });

    return () => {
      active = false;
    };
  }, []);

  const check = useCallback(() => {
    void window.electronAPI?.updater?.check().catch(() => {});
  }, []);
  const download = useCallback(() => {
    void window.electronAPI?.updater?.download().catch(() => {});
  }, []);
  const install = useCallback(() => {
    void window.electronAPI?.updater?.install().catch(() => {});
  }, []);
  const openRelease = useCallback(() => {
    void window.electronAPI?.updater?.openRelease().catch(() => {});
  }, []);

  return { status, check, download, install, openRelease };
}
