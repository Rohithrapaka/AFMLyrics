import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DisplaySettings, PresentationState } from '../types';
import { loadPresentationState, PresentationSync } from '../lib/sync';
import { DisplayStage } from '../components/DisplayStage';

/**
 * Dedicated projection output route (/display).
 *
 * - At rest: 100% pure canvas — ONLY the lyrics text, zero chrome, zero buttons.
 * - On hover over text: reveals subtle drag/resize handles & quick mini-toolbar
 *   for real-time move, minimize/maximize, horizontal width resize, and 1L/2L/3L reflow.
 * - Press `L` anytime to toggle lock (disables accidental hover outlines during live service).
 */
export const DisplayPage: React.FC = () => {
  const [state, setState] = useState<PresentationState>(() => loadPresentationState());
  const syncRef = useRef<PresentationSync | null>(null);
  const stateRef = useRef<PresentationState>(state);
  stateRef.current = state;

  useEffect(() => {
    document.title = 'AFMLyrics — Display';
    const sync = new PresentationSync({
      onState: (next, authoritative) => {
        setState((prev) =>
          authoritative || next.bootId !== prev.bootId || next.revision >= prev.revision
            ? next
            : prev
        );
      },
    });
    syncRef.current = sync;
    return () => {
      sync.dispose();
      syncRef.current = null;
    };
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<DisplaySettings>, throttle = false) => {
      const prev = stateRef.current;
      const next: PresentationState = {
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
        revision: prev.revision + 1,
        updatedAt: Date.now(),
      };
      setState(next);
      syncRef.current?.broadcast(next, throttle);
    },
    []
  );

  // Keyboard shortcut: L toggles lock mode cleanly without any on-screen chrome
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'l' || e.key === 'L') {
        updateSettings({ lockDisplay: !stateRef.current.settings.lockDisplay });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [updateSettings]);

  // Keep body transparent if backgroundType is 'transparent' (great for OBS Browser Source)
  useEffect(() => {
    const isTransparent = state.settings.backgroundType === 'transparent';
    document.documentElement.style.backgroundColor = isTransparent ? 'transparent' : '#000000';
    document.body.style.backgroundColor = isTransparent ? 'transparent' : '#000000';
    const root = document.getElementById('root');
    if (root) {
      root.style.backgroundColor = isTransparent ? 'transparent' : '#000000';
    }
  }, [state.settings.backgroundType]);

  return (
    <div className="fixed inset-0 h-screen w-screen overflow-hidden">
      <DisplayStage
        isLive={state.isLive}
        activeCue={state.activeCue}
        settings={state.settings}
        interactive={true}
        isPreview={false}
        onSettingsChange={updateSettings}
      />
    </div>
  );
};
