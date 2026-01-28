
export interface Student {
  id: string;
  anchorSnapshot: string; // base64
  name: string;
}

export interface PoseData {
  yaw: number;
  pitch: number;
  roll: number;
}

export interface Violation {
  id: string;
  studentId: string;
  timestamp: number;
  snapshot: string;
  pose: PoseData;
  geminiAnalysis?: {
    suspicionLevel: 'High' | 'Medium' | 'Low';
    reasoning: string;
  };
}

export enum MonitorState {
  IDLE = 'IDLE',
  SETUP = 'SETUP',
  MONITORING = 'MONITORING'
}
