import React, { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { TreeMorphState } from '../types';

interface GestureControlProps {
  onGesture: (state: TreeMorphState) => void;
}

const GestureControl: React.FC<GestureControlProps> = ({ onGesture }) => {
  const [isActive, setIsActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>(null);
  const lastState = useRef<TreeMorphState | null>(null);
  const stateBuffer = useRef<{ state: TreeMorphState; count: number }>({ state: TreeMorphState.SCATTERED, count: 0 });

  const initHandLandmarker = async () => {
    setIsLoading(true);
    try {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
      );
      landmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.7,
        minHandPresenceConfidence: 0.7,
        minTrackingConfidence: 0.7
      });
      console.log("Hand Landmarker initialized");
    } catch (error) {
      console.error("Error initializing hand landmarker:", error);
    }
    setIsLoading(false);
  };

  const startCamera = async () => {
    if (!videoRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      videoRef.current.srcObject = stream;
      videoRef.current.play();
      setIsActive(true);
    } catch (error) {
      console.error("Error starting camera:", error);
      alert("Please allow camera access for gesture control.");
    }
  };

  const detectGestures = () => {
    if (!videoRef.current || !landmarkerRef.current || videoRef.current.readyState < 2) {
      requestRef.current = requestAnimationFrame(detectGestures);
      return;
    }

    const startTimeMs = performance.now();
    const results = landmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);

    if (results.landmarks && results.landmarks.length > 0) {
      const landmarks = results.landmarks[0];
      
      // Basic gesture detection: Fist vs Open Hand
      // We check the distance between fingertips (8, 12, 16, 20) and the palm base (0)
      // Landmarks: 8, 12, 16, 20 are fingertips
      // Landmark 0 is the wrist
      
      const palmBase = landmarks[0];
      const fingerTips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
      
      let extendedFingers = 0;
      fingerTips.forEach((tip) => {
        const dist = Math.sqrt(
          Math.pow(tip.x - palmBase.x, 2) + 
          Math.pow(tip.y - palmBase.y, 2)
        );
        if (dist > 0.25) extendedFingers++; // Threshold for extended finger
      });

      // Simple logic: 
      // 0 finger extended -> Fist -> Assemble (TREE_SHAPE)
      // 4 or 5 fingers extended -> Open -> Disassemble (SCATTERED)
      
      let detectedState: TreeMorphState | null = null;
      if (extendedFingers === 0) {
        detectedState = TreeMorphState.TREE_SHAPE;
      } else if (extendedFingers >= 4) {
        detectedState = TreeMorphState.SCATTERED;
      }

      if (detectedState) {
        if (stateBuffer.current.state === detectedState) {
          stateBuffer.current.count++;
          // Require more frames for Assembly to be sure (it's often a false positive)
          const requiredFrames = detectedState === TreeMorphState.TREE_SHAPE ? 15 : 5;
          if (stateBuffer.current.count >= requiredFrames && detectedState !== lastState.current) {
            onGesture(detectedState);
            lastState.current = detectedState;
          }
        } else {
          stateBuffer.current = { state: detectedState, count: 1 };
        }
      }
    }

    requestRef.current = requestAnimationFrame(detectGestures);
  };

  useEffect(() => {
    initHandLandmarker();
  }, []);

  useEffect(() => {
    if (isActive && landmarkerRef.current) {
      requestRef.current = requestAnimationFrame(detectGestures);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isActive]);

  const toggleGesture = () => {
    if (isActive) {
      setIsActive(false);
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    } else {
      startCamera();
    }
  };

  return (
    <div className="fixed bottom-12 left-12 z-50 pointer-events-auto flex flex-col items-start space-y-4">
      {/* Hidden video element for processing */}
      <video ref={videoRef} className="hidden" aria-hidden="true" playsInline />
      
      <button
        onClick={toggleGesture}
        disabled={isLoading}
        className={`
          flex items-center space-x-3 px-4 py-2 rounded-full border border-[#D4AF37] 
          bg-black bg-opacity-40 backdrop-blur-md transition-all duration-300
          hover:bg-[#D4AF37] hover:bg-opacity-20
          ${isActive ? 'border-[#00ff66] text-[#00ff66]' : 'text-[#D4AF37]'}
        `}
      >
        <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-[#00ff66] animate-pulse' : 'bg-[#D4AF37]'}`} />
        <span className="font-serif text-[10px] tracking-widest uppercase">
          {isLoading ? 'Loading AI...' : isActive ? 'Gesture: ON' : 'Gesture Control'}
        </span>
      </button>

      {isActive && (
         <div className="bg-black bg-opacity-60 p-3 rounded-lg border border-[#D4AF37] border-opacity-30 backdrop-blur-xl">
            <p className="text-[#F7E7CE] text-[9px] uppercase tracking-tighter">
               ✊ Fist: Assemble
            </p>
            <p className="text-[#F7E7CE] text-[9px] uppercase tracking-tighter mt-1">
               🖐️ Open: Explode
            </p>
         </div>
      )}
    </div>
  );
};

export default GestureControl;
