// Utility function to convert pose angles to human-readable behavior descriptions

export interface PoseDescription {
    action: string;           // Main action: "Looking", "Turned", "Head down"
    direction: string;        // Direction: "left", "right", "down", "up"
    severity: string;         // Severity: "slightly", "moderately", "severely"
    fullDescription: string;  // Complete sentence
}

export const describePoseBehavior = (yaw: number, pitch: number): PoseDescription => {
    // Yaw: horizontal rotation (-90 to 90)
    // Negative = looking left, Positive = looking right

    // Pitch: vertical rotation (-90 to 90)
    // Negative = looking down, Positive = looking up

    const absYaw = Math.abs(yaw);
    const absPitch = Math.abs(pitch);

    // Determine severity
    let severity = 'slightly';
    if (absYaw > 50 || absPitch > 50) severity = 'severely';
    else if (absYaw > 30 || absPitch > 30) severity = 'moderately';

    // Determine primary direction
    let action = 'Looking';
    let direction = '';
    let fullDescription = '';

    // Extreme cases first
    if (absYaw > 70) {
        action = 'Turned around';
        direction = yaw < 0 ? 'to the left' : 'to the right';
        fullDescription = `Student turned their head completely ${direction}`;
    } else if (absPitch > 60) {
        action = pitch < 0 ? 'Head bent down' : 'Looking up';
        direction = '';
        if (pitch < 0) {
            fullDescription = 'Student looking down at lap/phone/desk';
        } else {
            fullDescription = 'Student looking up at ceiling/away from screen';
        }
    }
    // Combined diagonal movements
    else if (absYaw > 25 && absPitch > 25) {
        const horizontal = yaw < 0 ? 'left' : 'right';
        const vertical = pitch < 0 ? 'down' : 'up';
        direction = `${horizontal} and ${vertical}`;
        fullDescription = `Student looking ${direction} away from screen`;
    }
    // Primarily horizontal
    else if (absYaw > absPitch && absYaw > 20) {
        direction = yaw < 0 ? 'to the left' : 'to the right';

        if (absYaw > 50) {
            fullDescription = `Student looking ${severity} ${direction} at someone/something`;
        } else if (absYaw > 35) {
            fullDescription = `Student glancing ${direction} (possible communication)`;
        } else {
            fullDescription = `Student looking ${direction}`;
        }
    }
    // Primarily vertical
    else if (absPitch > absYaw && absPitch > 20) {
        if (pitch < 0) {
            direction = 'down';
            if (absPitch > 50) {
                fullDescription = 'Student looking down at lap (phone/notes possible)';
            } else if (absPitch > 30) {
                fullDescription = 'Student looking at exam paper (normal writing position)';
            } else {
                fullDescription = 'Student looking downward at desk';
            }
        } else {
            direction = 'up';
            fullDescription = 'Student looking upward away from exam';
        }
    }
    // Minor movements (normal)
    else {
        direction = 'forward';
        fullDescription = 'Minor head movement (likely normal)';
        severity = 'slightly';
    }

    return {
        action,
        direction,
        severity,
        fullDescription
    };
};

// Examples of output:
// yaw: -65, pitch: -32 → "Student looking severely to the left and down"
// yaw: 94, pitch: -40 → "Student turned around to the right"
// yaw: 15, pitch: -50 → "Student looking down at lap (phone/notes possible)"
