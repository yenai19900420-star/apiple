import React, { useMemo, useRef, useState, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMorphState, THEME } from '../types';

interface OrnamentData {
  positionTree: THREE.Vector3;
  positionScatter: THREE.Vector3;
  rotation: THREE.Euler;
  scale: number;
  type: 'sphere' | 'box';
  color: THREE.Color;
  speed: number;
}

interface InstancedOrnamentsProps {
  treeState: TreeMorphState;
  count: number;
}

const InstancedOrnaments: React.FC<InstancedOrnamentsProps> = ({ treeState, count }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const [data] = useState<OrnamentData[]>(() => {
    const temp: OrnamentData[] = [];
    const radiusBase = 5.2; // Slightly wider than tree foliage
    const height = 11;
    
    for (let i = 0; i < count; i++) {
      const isBox = Math.random() > 0.7; // 30% Boxes (Gifts), 70% Spheres
      
      // Tree Position
      const hNorm = Math.random(); 
      const y = hNorm * height;
      const r = radiusBase * (1 - hNorm) + 0.2;
      const theta = Math.random() * Math.PI * 2;
      
      const pTree = new THREE.Vector3(
        r * Math.cos(theta),
        y,
        r * Math.sin(theta)
      );

      // Scatter Position
      const pScatter = new THREE.Vector3(
        (Math.random() - 0.5) * 25,
        (Math.random() - 0.5) * 25 + 10,
        (Math.random() - 0.5) * 25
      );

      // Color Palette
      const palette = [THEME.gold, THEME.goldHighlight, THEME.accentRed];
      const colorHex = palette[Math.floor(Math.random() * palette.length)];

      temp.push({
        positionTree: pTree,
        positionScatter: pScatter,
        rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, 0),
        scale: Math.random() * 0.4 + 0.2,
        type: isBox ? 'box' : 'sphere',
        color: new THREE.Color(colorHex),
        speed: Math.random() * 0.5 + 0.2
      });
    }
    return temp;
  });

  // Separate boxes and spheres geometry for simplicity or use one instanced mesh?
  // To keep it clean, we'll use two InstancedMeshes: one for spheres, one for boxes.
  // This component will act as a wrapper/controller.
  
  return (
    <group>
      <OrnamentsGroup data={data.filter(d => d.type === 'sphere')} geometry="sphere" treeState={treeState} />
      <OrnamentsGroup data={data.filter(d => d.type === 'box')} geometry="box" treeState={treeState} />
    </group>
  );
};

const OrnamentsGroup: React.FC<{ data: OrnamentData[], geometry: 'sphere' | 'box', treeState: TreeMorphState }> = ({ data, geometry, treeState }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Need to track current interpolation factor per frame
  const currentMix = useRef(treeState === TreeMorphState.TREE_SHAPE ? 1 : 0);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    
    // Set colors once
    data.forEach((d, i) => {
      meshRef.current!.setColorAt(i, d.color);
    });
    meshRef.current.instanceColor!.needsUpdate = true;
  }, [data]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const targetMix = treeState === TreeMorphState.TREE_SHAPE ? 1 : 0;
    // Lerp the mix factor
    currentMix.current = THREE.MathUtils.lerp(currentMix.current, targetMix, delta * 1.5);
    
    // Ease function for position
    const t = currentMix.current;
    const easeT = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    data.forEach((d, i) => {
      // Interpolate Position
      dummy.position.lerpVectors(d.positionScatter, d.positionTree, easeT);
      
      // Floating effect when scattered, stable when tree
      if (t < 0.95) {
        dummy.position.y += Math.sin(state.clock.elapsedTime * d.speed + i) * 0.02 * (1 - t);
        dummy.rotation.x = d.rotation.x + state.clock.elapsedTime * d.speed * 0.5 * (1 - t);
        dummy.rotation.y = d.rotation.y + state.clock.elapsedTime * d.speed * 0.5 * (1 - t);
      } else {
        // Locked rotation when in tree form
        dummy.rotation.copy(d.rotation);
      }

      dummy.scale.setScalar(d.scale * (geometry === 'box' ? 1.2 : 1)); // Boxes slightly larger
      
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  const matProps = {
    color: "#fff",
    roughness: 0.15,
    metalness: 0.9,
    envMapIntensity: 1.5,
    emissive: geometry === 'sphere' ? new THREE.Color(THEME.gold).multiplyScalar(0.2) : new THREE.Color("#000"),
  };

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, data.length]} castShadow receiveShadow>
      {geometry === 'sphere' ? <sphereGeometry args={[0.5, 32, 32]} /> : <boxGeometry args={[0.8, 0.8, 0.8]} />}
      <meshPhysicalMaterial {...matProps} />
    </instancedMesh>
  );
}

export default InstancedOrnaments;