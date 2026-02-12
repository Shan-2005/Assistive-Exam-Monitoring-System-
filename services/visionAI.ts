// Pure Edge-AI Inspection Module
// Removed Cloud APIs (Groq/Gemini) for Privacy Compliance

export interface VisionAnalysisResult {
    isSuspicious: boolean;
    suspicionLevel: 'Low' | 'Medium' | 'High';
    behaviors: string[];
    reasoning: string;
    confidence: number;
}

/**
 * Heuristic/Geometric Analysis
 * Uses local MediaPipe pose data to determine attention state.
 * 100% Privacy Preserving - No data leaves the device.
 */
const heuristicAnalysis = (pose?: { yaw: number; pitch: number }): VisionAnalysisResult => {
    if (!pose) {
        return {
            isSuspicious: false,
            suspicionLevel: 'Low',
            behaviors: [],
            reasoning: "Waiting for face detection...",
            confidence: 0.0
        };
    }

    const { yaw, pitch } = pose;
    const absYaw = Math.abs(yaw);
    const absPitch = Math.abs(pitch);

    // Thresholds defined in Technical Report
    const YAW_LIMIT = 30; // degrees
    const PITCH_LIMIT = 45; // degrees

    const behaviors: string[] = [];
    let suspicionLevel: 'Low' | 'Medium' | 'High' = 'Low';
    let isSuspicious = false;

    // Check Horizontal Gaze
    if (absYaw > YAW_LIMIT) {
        isSuspicious = true;
        behaviors.push(yaw > 0 ? "Looking Right" : "Looking Left");
    }

    // Check Vertical Gaze
    if (absPitch > PITCH_LIMIT) {
        isSuspicious = true;
        behaviors.push(pitch > 0 ? "Looking Up" : "Looking Down");
    }

    if (isSuspicious) {
        suspicionLevel = (absYaw > 50 || absPitch > 60) ? 'High' : 'Medium';
    }

    return {
        isSuspicious,
        suspicionLevel,
        behaviors,
        reasoning: isSuspicious
            ? `Geometric Anomaly Detected: ${behaviors.join(", ")}`
            : "Student focus is within accepted bounds.",
        confidence: isSuspicious ? 0.95 : 0.99
    };
};

/**
 * Main Analysis Function
 * Now routed exclusively to local heuristics.
 */
export const analyzeStudentBehavior = async (
    imageDataURL: string, // Kept for interface compatibility, unused in local-only mode
    studentId: string,
    pose?: { yaw: number; pitch: number }
): Promise<VisionAnalysisResult> => {
    // We strictly use Pose data now. Image data is not sent to cloud.
    return heuristicAnalysis(pose);
};

/**
 * Batch Analysis reserved for future WebGPU implementations
 */
export const analyzeBatch = async (
    students: Array<{ id: string; imageDataURL: string; pose?: { yaw: number; pitch: number } }>,
    maxConcurrent: number = 5
): Promise<Map<string, VisionAnalysisResult>> => {
    const results = new Map<string, VisionAnalysisResult>();
    students.forEach(student => {
        results.set(student.id, heuristicAnalysis(student.pose));
    });
    return results;
};
