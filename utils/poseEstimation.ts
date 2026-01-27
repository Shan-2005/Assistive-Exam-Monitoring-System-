
export const calculatePose = (landmarks: any[]) => {
  if (!landmarks || landmarks.length < 468) return { yaw: 0, pitch: 0, roll: 0 };

  // landmarks[1] is nose tip
  // landmarks[152] is chin
  // landmarks[33] is left eye
  // landmarks[263] is right eye
  const nose = landmarks[1];
  const chin = landmarks[152];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];

  // Yaw: horizontal rotation (looking left/right)
  // We compare the horizontal distance between nose and eyes
  const leftDist = Math.abs(nose.x - leftEye.x);
  const rightDist = Math.abs(nose.x - rightEye.x);
  // Normalize difference. Negative is looking left, positive is looking right.
  const yaw = ((rightDist - leftDist) / (rightDist + leftDist)) * 100;

  // Pitch: vertical rotation (looking up/down)
  const eyeCenterY = (leftEye.y + rightEye.y) / 2;
  const upperDist = Math.abs(nose.y - eyeCenterY);
  const lowerDist = Math.abs(nose.y - chin.y);
  const pitch = ((upperDist - lowerDist) / (upperDist + lowerDist)) * 100;

  // Roll: tilt (leaning head)
  const roll = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * (180 / Math.PI);

  return { 
    yaw: parseFloat(yaw.toFixed(2)), 
    pitch: parseFloat(pitch.toFixed(2)), 
    roll: parseFloat(roll.toFixed(2)) 
  };
};
