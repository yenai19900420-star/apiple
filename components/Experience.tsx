import React, { useRef, Suspense } from 'react';
import { OrbitControls, Environment, PerspectiveCamera, ContactShadows } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import ImportedModel from './ImportedModel';
import { TreeMorphState, ParticleSizeMode } from '../types';

interface ExperienceProps {
  treeState: TreeMorphState;
  modelUrl: string | null;
  modelType: 'glb' | 'obj' | 'ply' | null;
  particleSizeMode: ParticleSizeMode;
}

const Experience: React.FC<ExperienceProps> = ({ treeState, modelUrl, modelType, particleSizeMode }) => {
  return (
    <>
      {/* Cinematic Camera Setup */}
      <PerspectiveCamera makeDefault position={[0, 4, 24]} fov={35} />
      <OrbitControls 
        enablePan={false} 
        minPolarAngle={Math.PI / 4} 
        maxPolarAngle={Math.PI / 2}
        minDistance={10}
        maxDistance={40}
        autoRotate={treeState === TreeMorphState.TREE_SHAPE}
        autoRotateSpeed={0.5}
      />

      {/* Lighting - Luxury Lobby Atmosphere */}
      <Environment preset="lobby" background={false} blur={0.6} />
      
      {/* Key Lights */}
      <ambientLight intensity={0.4} color="#ffffff" />
      
      <spotLight 
        position={[10, 20, 10]} 
        angle={0.25} 
        penumbra={1} 
        intensity={200} 
        color="#F7E7CE" 
        castShadow 
      />
      <spotLight 
        position={[-10, 5, 10]} 
        angle={0.5} 
        penumbra={1} 
        intensity={100} 
        color="#D4AF37" 
      />

      {/* Scene Content */}
      <group position={[0, -4, 0]}>
        {modelUrl ? (
          /* Render imported model */
          <Suspense fallback={null}>
            <ImportedModel 
              url={modelUrl} 
              type={modelType || 'glb'} 
              treeState={treeState} 
              particleSizeMode={particleSizeMode} 
            />
          </Suspense>
        ) : (
          /* Landing state / Instructions */
          <group position={[0, 4, 0]}>
             <mesh>
               <sphereGeometry args={[0.1]} />
               <meshStandardMaterial color="#D4AF37" emissive="#D4AF37" />
             </mesh>
          </group>
        )}
        
        {/* Ground Reflections */}
        <ContactShadows 
          opacity={0.7} 
          scale={30} 
          blur={2} 
          far={10} 
          resolution={256} 
          color="#000000" 
        />
      </group>

      {/* Post Processing for Glow and Cinema Feel */}
      <EffectComposer enableNormalPass={false}>
        <Bloom 
          luminanceThreshold={1.8}
          mipmapBlur 
          intensity={0.3}
          radius={0.4}
        />
        <Vignette eskil={false} offset={0.1} darkness={1.1} />
        <Noise opacity={0.02} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};

export default Experience;