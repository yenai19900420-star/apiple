import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMorphState, THEME } from '../types';

// Custom Shader Material for Luxury Particles
const ParticlesMaterial = {
  uniforms: {
    uTime: { value: 0 },
    uColorEmerald: { value: new THREE.Color(THEME.emerald) },
    uColorGold: { value: new THREE.Color(THEME.gold) },
    uMixFactor: { value: 0 }, // 0 = Scattered, 1 = Tree
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
  },
  vertexShader: `
    uniform float uTime;
    uniform float uMixFactor;
    uniform float uPixelRatio;
    
    attribute vec3 aPositionScatter;
    attribute vec3 aPositionTree;
    attribute float aRandom;
    attribute float aSize;
    
    varying float vRandom;
    varying vec3 vPos;
    varying float vBlink;

    // Cubic easing for smoother transition
    float easeInOutCubic(float x) {
      return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0;
    }

    void main() {
      vRandom = aRandom;
      
      // Smooth interpolation
      float t = easeInOutCubic(uMixFactor);
      
      // Flow effect for scattered state
      float flowSpeed = 0.4;
      float angle = uTime * flowSpeed + aRandom * 6.28;
      float dist = length(aPositionScatter.xz);
      vec3 flowPos = aPositionScatter;
      
      if (uMixFactor < 0.99) {
        flowPos.x = cos(angle) * dist;
        flowPos.z = sin(angle) * dist;
        flowPos.y += sin(uTime * 0.5 + aRandom * 12.0) * 1.5;
      }

      // Mix based on transition
      vec3 pos = mix(flowPos, aPositionTree, t);
      
      // Gentle floating animation (reduced when in tree shape)
      float floatSpeed = 0.5;
      float floatAmp = (0.1 + aRandom * 0.1) * (1.0 - t * 0.8);
      pos.y += sin(uTime * floatSpeed + aRandom * 10.0) * floatAmp;
      pos.x += cos(uTime * floatSpeed * 0.5 + aRandom * 5.0) * floatAmp * 0.5;
      
      vPos = pos;
      
      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      
      // Size attenuation
      gl_PointSize = aSize * uPixelRatio * (60.0 / -mvPosition.z);
      
      // Blinking effect
      vBlink = sin(uTime * 2.5 + aRandom * 100.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uColorEmerald;
    uniform vec3 uColorGold;
    
    varying float vRandom;
    varying vec3 vPos;
    varying float vBlink;

    void main() {
      // Circular soft particle
      float r = distance(gl_PointCoord, vec2(0.5));
      if (r > 0.5) discard;
      
      float alpha = 1.0 - smoothstep(0.3, 0.5, r);
      
      // Mix colors based on position.
      // Reduced gold influence to keep the tree looking greener.
      // Only the very random tips or specific blinking ones get gold.
      float goldMix = vRandom * 0.15 + clamp(vPos.y * 0.05, 0.0, 0.1);
      
      vec3 baseColor = mix(uColorEmerald, uColorGold, goldMix);
      
      // Add glitter brightness
      float brightness = 1.0 + step(0.95, vBlink) * 2.0; 
      
      gl_FragColor = vec4(baseColor * brightness, alpha * 0.95);
      
      // Tonal mapping simulation
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
};

interface TreeParticlesProps {
  treeState: TreeMorphState;
  count?: number;
}

const TreeParticles: React.FC<TreeParticlesProps> = ({ treeState, count = 2000 }) => {
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  
  // Target transition value
  const targetMix = treeState === TreeMorphState.TREE_SHAPE ? 1 : 0;

  const { positionsTree, positionsScatter, randoms, sizes } = useMemo(() => {
    const posTree = new Float32Array(count * 3);
    const posScatter = new Float32Array(count * 3);
    const rands = new Float32Array(count);
    const szs = new Float32Array(count);

    const radiusBase = 5;
    const height = 12;

    for (let i = 0; i < count; i++) {
      // --- Tree Shape (Cone Spiral) ---
      // Normalized height (0 to 1)
      const hNorm = i / count; 
      // y goes from 0 to height
      const y = hNorm * height; 
      // Radius decreases as height increases
      const r = radiusBase * (1 - hNorm) + (Math.random() * 0.8); // Slightly thicker volume
      // Spiral angle
      const theta = hNorm * Math.PI * 40 + Math.random() * Math.PI * 2;
      
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      
      posTree[i * 3] = x;
      posTree[i * 3 + 1] = y;
      posTree[i * 3 + 2] = z;

      // --- Scattered Shape (Random Sphere) ---
      // Rejection sampling for uniform sphere distribution
      let sx, sy, sz, d;
      do {
        sx = (Math.random() - 0.5) * 35; // Wider scatter
        sy = (Math.random() - 0.5) * 35 + 10;
        sz = (Math.random() - 0.5) * 35;
        d = sx * sx + sy * sy + sz * sz;
      } while (d > 25 * 25); 

      posScatter[i * 3] = sx;
      posScatter[i * 3 + 1] = sy;
      posScatter[i * 3 + 2] = sz;

      // --- Attributes ---
      rands[i] = Math.random();
      // Sizes: Mostly small foliage, some larger accents
      szs[i] = Math.random() > 0.9 ? 12 + Math.random() * 10 : 3 + Math.random() * 4; 
    }

    return {
      positionsTree: posTree,
      positionsScatter: posScatter,
      randoms: rands,
      sizes: szs
    };
  }, [count]);

  useFrame((state, delta) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value += delta;
      
      // Smoothly interpolate the mix factor towards the target state
      const current = shaderRef.current.uniforms.uMixFactor.value;
      const speed = 1.2; // Slightly slower transition for grandeur
      
      if (Math.abs(current - targetMix) > 0.001) {
        shaderRef.current.uniforms.uMixFactor.value = THREE.MathUtils.lerp(current, targetMix, delta * speed);
      } else {
        shaderRef.current.uniforms.uMixFactor.value = targetMix;
      }
    }
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positionsTree} itemSize={3} />
        <bufferAttribute attach="attributes-aPositionTree" count={count} array={positionsTree} itemSize={3} />
        <bufferAttribute attach="attributes-aPositionScatter" count={count} array={positionsScatter} itemSize={3} />
        <bufferAttribute attach="attributes-aRandom" count={count} array={randoms} itemSize={1} />
        <bufferAttribute attach="attributes-aSize" count={count} array={sizes} itemSize={1} />
      </bufferGeometry>
      <shaderMaterial
        ref={shaderRef}
        attach="material"
        args={[ParticlesMaterial]}
        transparent
        depthWrite={false}
        blending={THREE.NormalBlending} /* Changed to NormalBlending for better color visibility */
      />
    </points>
  );
};

export default TreeParticles;