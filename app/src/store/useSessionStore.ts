import { create } from 'zustand';
import { StrideData, mockStrides, mockAlerts, Alert } from '../data/mockData';

interface SessionState {
  activeSession: boolean;
  sessionStartTime: Date | null;
  fatigueScore: number;
  gsiScore: number;
  cadence: number;
  stanceAsymmetry: number;
  strideHistory: StrideData[];
  alerts: Alert[];
  
  startSession: () => void;
  stopSession: () => void;
  updateMetrics: (metrics: Partial<{fatigueScore: number, gsiScore: number, cadence: number, stanceAsymmetry: number}>) => void;
  addAlert: (alert: Alert) => void;
  clearAlerts: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  activeSession: false,
  sessionStartTime: null,
  fatigueScore: 0.2, // mock initial
  gsiScore: 0.95,
  cadence: 165,
  stanceAsymmetry: 4,
  strideHistory: mockStrides,
  alerts: mockAlerts,

  startSession: () => set({ activeSession: true, sessionStartTime: new Date() }),
  stopSession: () => set({ activeSession: false, sessionStartTime: null }),
  updateMetrics: (metrics) => set((state) => ({ ...state, ...metrics })),
  addAlert: (alert) => set((state) => ({ alerts: [alert, ...state.alerts] })),
  clearAlerts: () => set({ alerts: [] }),
}));
