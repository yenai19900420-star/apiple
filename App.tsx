import React, { useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Loader } from '@react-three/drei';
import Experience from './components/Experience';
import Overlay from './components/Overlay';
import GestureControl from './components/GestureControl';
import { TreeMorphState, ParticleSizeMode } from './types';

const App: React.FC = () => {
  const [treeState, setTreeState] = useState<TreeMorphState>(TreeMorphState.SCATTERED);
  const [modelUrl, setModelUrl] = useState<string | null>(null);
  const [modelType, setModelType] = useState<'glb' | 'obj' | 'ply' | null>(null);
  const [particleSizeMode, setParticleSizeMode] = useState<ParticleSizeMode>(ParticleSizeMode.RANDOM);

  const toggleState = () => {
    setTreeState((prev) => 
      prev === TreeMorphState.SCATTERED 
        ? TreeMorphState.TREE_SHAPE 
        : TreeMorphState.SCATTERED
    );
  };

  const handleGesture = (newState: TreeMorphState) => {
    setTreeState(newState);
  };

  const handleModelUpload = (url: string, type: 'glb' | 'obj' | 'ply') => {
    setModelUrl(url);
    setModelType(type);
  };

  const toggleParticleMode = () => {
    setParticleSizeMode((prev) => 
      prev === ParticleSizeMode.RANDOM 
        ? ParticleSizeMode.UNIFORM 
        : ParticleSizeMode.RANDOM
    );
  };

  return (
    <>
      <div className="relative w-full h-full bg-gradient-to-b from-black via-[#001008] to-[#002010]">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 2, 18], fov: 45 }}
          gl={{ antialias: false, toneMappingExposure: 1.5 }}
        >
          <Suspense fallback={null}>
            <Experience 
              treeState={treeState} 
              modelUrl={modelUrl} 
              modelType={modelType}
              particleSizeMode={particleSizeMode}
            />
          </Suspense>
        </Canvas>
        
        <Overlay 
          treeState={treeState} 
          onToggle={toggleState} 
          onModelUpload={handleModelUpload}
          hasLoadedModel={!!modelUrl}
          particleSizeMode={particleSizeMode}
          onToggleParticleMode={toggleParticleMode}
        />

        <GestureControl onGesture={handleGesture} />
        
        <Loader 
          containerStyles={{ background: '#000502' }} 
          innerStyles={{ width: '400px', background: '#022010', border: '1px solid #D4AF37' }} 
          barStyles={{ background: '#D4AF37', height: '5px' }}
          dataStyles={{ color: '#D4AF37', fontFamily: 'serif' }}
        />
      </div>
    </>
  );
};

export default App;