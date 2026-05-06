export interface Athlete {
  id: string;
  name: string;
  sport: string;
  team: string;
  riskLevel: 'SAFE' | 'CAUTION' | 'HIGH RISK';
  fatigueScore: number;
  gsiScore: number;
  sessionDuration: string;
}

export interface Alert {
  id: string;
  type: string;
  description: string;
  timeAgo: string;
  severity: 'info' | 'warning' | 'danger';
}

export interface StrideData {
  id: string;
  strideNumber: number;
  leftStance: number;
  rightStance: number;
  asymmetry: number;
}

export const mockAthletes: Athlete[] = [
  { id: '1', name: 'Alex Runner', sport: 'Track & Field', team: 'Varsity A', riskLevel: 'SAFE', fatigueScore: 0.2, gsiScore: 0.95, sessionDuration: '12:45' },
  { id: '2', name: 'Sam Sprinter', sport: 'Track & Field', team: 'Varsity A', riskLevel: 'CAUTION', fatigueScore: 0.65, gsiScore: 0.86, sessionDuration: '45:12' },
  { id: '3', name: 'Jordan Marathon', sport: 'Cross Country', team: 'Varsity B', riskLevel: 'HIGH RISK', fatigueScore: 0.88, gsiScore: 0.81, sessionDuration: '01:15:30' },
];

export const mockAlerts: Alert[] = [
  { id: 'a1', type: 'Asymmetry', description: 'GSI dropped below 0.85', timeAgo: '2m ago', severity: 'warning' },
  { id: 'a2', type: 'Fatigue', description: 'Fatigue score exceeded 0.7', timeAgo: '5m ago', severity: 'danger' },
  { id: 'a3', type: 'Connection', description: 'Left insole battery low', timeAgo: '12m ago', severity: 'info' },
  { id: 'a4', type: 'Performance', description: 'Cadence optimal for past 10m', timeAgo: '15m ago', severity: 'info' },
  { id: 'a5', type: 'Asymmetry', description: 'Left stance time increased by 15%', timeAgo: '20m ago', severity: 'warning' },
];

// Generate 50 mock strides
export const generateMockStrides = (): StrideData[] => {
  const strides: StrideData[] = [];
  let currentAsymmetry = 5;
  for (let i = 1; i <= 50; i++) {
    // Add some drift to asymmetry
    if (i > 30) currentAsymmetry += Math.random() * 2;
    
    const leftStance = 250 + Math.random() * 20;
    const rightStance = 250 + Math.random() * 20 + (currentAsymmetry > 10 ? currentAsymmetry * 5 : 0);
    
    strides.push({
      id: `s${i}`,
      strideNumber: i,
      leftStance: Math.round(leftStance),
      rightStance: Math.round(rightStance),
      asymmetry: Math.round(Math.abs(leftStance - rightStance) / ((leftStance + rightStance) / 2) * 100),
    });
  }
  return strides.reverse(); // Most recent first
};

export const mockStrides = generateMockStrides();

// Mock data for 60 min session (1 min intervals)
export const generateMockSessionHistory = () => {
  const data = [];
  let fatigue = 0.1;
  let gsi = 0.98;
  for (let i = 0; i <= 60; i++) {
    data.push({
      minute: i,
      fatigue: fatigue,
      gsiStance: gsi,
      gsiLength: gsi - 0.02 * Math.random(),
      gsiSwing: gsi + 0.01 * Math.random(),
    });
    // Increase fatigue slowly, sometimes jump
    fatigue += Math.random() * 0.02;
    // Decrease GSI as fatigue increases
    if (fatigue > 0.5) {
      gsi -= Math.random() * 0.01;
    }
  }
  return data;
};

export const mockSessionHistory = generateMockSessionHistory();
