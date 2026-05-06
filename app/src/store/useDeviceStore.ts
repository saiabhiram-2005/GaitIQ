import { create } from 'zustand';

interface DeviceState {
  insoleConnected: boolean;
  kneeConnected: boolean;
  vestConnected: boolean;
  insoleBattery: number;
  kneeBattery: number;
  vestBattery: number;
  
  setDeviceStatus: (device: 'insole' | 'knee' | 'vest', connected: boolean) => void;
  updateBattery: (device: 'insole' | 'knee' | 'vest', battery: number) => void;
}

export const useDeviceStore = create<DeviceState>((set) => ({
  insoleConnected: false,
  kneeConnected: false,
  vestConnected: false,
  insoleBattery: 85,
  kneeBattery: 92,
  vestBattery: 45,

  setDeviceStatus: (device, connected) => set((state) => {
    switch(device) {
      case 'insole': return { ...state, insoleConnected: connected };
      case 'knee': return { ...state, kneeConnected: connected };
      case 'vest': return { ...state, vestConnected: connected };
      default: return state;
    }
  }),
  
  updateBattery: (device, battery) => set((state) => {
    switch(device) {
      case 'insole': return { ...state, insoleBattery: battery };
      case 'knee': return { ...state, kneeBattery: battery };
      case 'vest': return { ...state, vestBattery: battery };
      default: return state;
    }
  }),
}));
