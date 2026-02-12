import * as tf from '@tensorflow/tfjs';

// Define the class labels based on typical alphabetical order of folders
// User should verify this mapping matches their training data
const CLASS_LABELS = ['Looking Away', 'Multiple People', 'Normal', 'Phone'];

let model: tf.LayersModel | null = null;

export const loadModel = async (): Promise<{ success: boolean; error?: string }> => {
    try {
        console.log("Loading TFJS model...");
        const timeoutMs = 10000;
        const loadPromise = tf.loadLayersModel('/models/exam_model_tfjs/model.json');

        const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error(`Model loading timed out after ${timeoutMs}ms`)), timeoutMs);
        });

        // Load the model from the public folder
        model = await Promise.race([loadPromise, timeoutPromise]) as tf.LayersModel;

        console.log("TFJS Model architecture loaded. Warming up...");
        if (model) {
            // Warmup
            const warmupResult = model.predict(tf.zeros([1, 224, 224, 3])) as tf.Tensor;
            warmupResult.dispose();
            console.log("TFJS Model loaded and warmed up successfully");
        }
        return { success: true };
    } catch (err) {
        console.error("CRITICAL: Failed to load TFJS model from /models/exam_model_tfjs/model.json");
        console.error("Error Details:", err);
        const errorMessage = err instanceof Error ? err.message : String(err);
        // @ts-ignore
        if (err.message) console.error("Message:", err.message);
        return { success: false, error: errorMessage };
    }
};

export interface PredictionResult {
    class: string;
    probability: number;
}

export const predictFrame = async (video: HTMLVideoElement): Promise<PredictionResult | null> => {
    if (!model) return null;

    try {
        return tf.tidy(() => {
            // 1. Capture frame
            const pixels = tf.browser.fromPixels(video);

            // 2. Resize to 224x224 (MobileNet standard)
            const resized = tf.image.resizeBilinear(pixels, [224, 224]);

            // 3. Normalize to [0, 1]
            const normalized = resized.div(255.0);

            // 4. Expand dims to batch [1, 224, 224, 3]
            const batch = normalized.expandDims(0);

            // 5. Predict
            const predictions = model!.predict(batch) as tf.Tensor;
            const data = predictions.dataSync(); // Float32Array

            // 6. Get Max Class
            let maxProb = 0;
            let maxIndex = 0;
            for (let i = 0; i < data.length; i++) {
                if (data[i] > maxProb) {
                    maxProb = data[i];
                    maxIndex = i;
                }
            }

            return {
                class: CLASS_LABELS[maxIndex] || 'Unknown',
                probability: maxProb
            };
        });
    } catch (err) {
        console.warn("Prediction error:", err);
        return null;
    }
};
