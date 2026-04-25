import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMorphState, THEME } from '../types';

interface TopStarProps {
  treeState: TreeMorphState;
}

const TopStar: React.FC<TopStarProps> = ({ treeState }) => {
  const groupRef = useRef<THREE.Group>(null);
  
  // Positions
  const posTree = new THREE.Vector3(0, 12.2, 0); // Sits right at the peak
  const posScatter = new THREE.Vector3(0, 25, 5); // Floats high up when scattered
  
  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const targetPos = treeState === TreeMorphState.TREE_SHAPE ? posTree : posScatter;
    
    // Smooth lerp position with a bit of spring-like lag
    groupRef.current.position.lerp(targetPos, delta * 2.5);
    
    // Constant majestic rotation
    groupRef.current.rotation.y += delta * 0.4;
    
    // Subtle floating bob
    if (treeState === TreeMorphState.TREE_SHAPE) {
      groupRef.current.position.y += Math.sin(state.clock.elapsedTime * 2) * 0.005;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Inner Core - Solid Gold */}
      <mesh>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial 
          color={THEME.gold} 
          emissive={THEME.goldHighlight}
          emissiveIntensity={3}
          toneMapped={false}
        />
      </mesh>
      
      {/* Outer Halo - Wireframe/Glassy */}
      <mesh rotation={[0, Math.PI / 4, 0]} scale={1.4}>
        <octahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial 
          color={THEME.gold} 
          emissive={THEME.gold}
          emissiveIntensity={0.5}
          wireframe
          transparent
          opacity={0.3}
        />
      </mesh>

      {/* Point light to illuminate top foliage */}
      <pointLight color={THEME.goldHighlight} intensity={40} distance={15} decay={2} />
    </group>
  );
};

export default TopStar;