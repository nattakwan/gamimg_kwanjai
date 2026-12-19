/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared terminal-to-terminal wiring & undo state hook + semantic wire color picker
 * for Scenes 6–10 on the Electronics-101 3D Isometric Workbench.
 */

import { useState, useCallback } from 'react';
import { CircuitWire } from '../../types/game';

export function playBenchClickTone(freq = 540, type: OscillatorType = 'sine', duration = 0.09) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => ctx.close().catch(() => {}), (duration + 0.1) * 1000);
  } catch {
    // Ignore audio errors
  }
}

function pickWireColor(fromId: string, toId: string): string {
  const pair = `${fromId}|${toId}`;
  if (
    (fromId.endsWith('_pos') && toId.endsWith('_neg')) ||
    (fromId.endsWith('_neg') && toId.endsWith('_pos'))
  ) {
    // Series bridge or direct jumper
    if (fromId.slice(0, 6) === toId.slice(0, 6)) {
      return '#1E293B'; // Same-cell direct short
    }
    return '#2E9E5B';
  }
  if (pair.includes('_pos')) return '#E8523F';
  if (pair.includes('_neg')) return '#2563EB';
  return '#2E9E5B';
}

export function useWorkbenchWiring(initialWires: CircuitWire[], defaultPresetId: string) {
  const [wires, setWires] = useState<CircuitWire[]>(initialWires);
  const [history, setHistory] = useState<CircuitWire[][]>([]);
  const [activeTerminalId, setActiveTerminalId] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPresetId);

  const pushHistoryAndSet = useCallback((next: CircuitWire[], presetId: string | null = null) => {
    setWires((prev) => {
      setHistory((h) => [...h.slice(-14), prev]);
      return next;
    });
    setActivePresetId(presetId);
    setActiveTerminalId(null);
  }, []);

  const handleTerminalClick = useCallback(
    (terminalId: string) => {
      if (!activeTerminalId) {
        playBenchClickTone(620, 'sine', 0.06);
        setActiveTerminalId(terminalId);
        return;
      }

      if (activeTerminalId === terminalId) {
        playBenchClickTone(360, 'sine', 0.06);
        setActiveTerminalId(null);
        return;
      }

      // Check if wire already exists between these two terminals -> toggle off if so
      const existing = wires.find(
        (w) =>
          (w.fromTerminalId === activeTerminalId && w.toTerminalId === terminalId) ||
          (w.fromTerminalId === terminalId && w.toTerminalId === activeTerminalId)
      );

      if (existing) {
        playBenchClickTone(300, 'triangle', 0.08);
        pushHistoryAndSet(
          wires.filter((w) => w.id !== existing.id),
          null
        );
        return;
      }

      playBenchClickTone(760, 'sine', 0.09);
      const newWire: CircuitWire = {
        id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fromTerminalId: activeTerminalId,
        toTerminalId: terminalId,
        color: pickWireColor(activeTerminalId, terminalId),
      };
      pushHistoryAndSet([...wires, newWire], null);
    },
    [activeTerminalId, wires, pushHistoryAndSet]
  );

  const handleRemoveWire = useCallback(
    (wireId: string) => {
      playBenchClickTone(310, 'triangle', 0.08);
      pushHistoryAndSet(
        wires.filter((w) => w.id !== wireId),
        null
      );
    },
    [wires, pushHistoryAndSet]
  );

  const handleUndoWire = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const last = h[h.length - 1];
      setWires(last);
      setActivePresetId(null);
      setActiveTerminalId(null);
      playBenchClickTone(460, 'sine', 0.07);
      return h.slice(0, -1);
    });
  }, []);

  const handleClearWires = useCallback(() => {
    playBenchClickTone(280, 'triangle', 0.1);
    pushHistoryAndSet([], 'clear');
  }, [pushHistoryAndSet]);

  return {
    wires,
    activeTerminalId,
    activePresetId,
    canUndo: history.length > 0,
    setWiresWithPreset: pushHistoryAndSet,
    handleTerminalClick,
    handleRemoveWire,
    handleUndoWire,
    handleClearWires,
  };
}
