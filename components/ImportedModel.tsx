import React, { useLayoutEffect, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader';
import { TreeMorphState, ParticleSizeMode } from '../types';

// Custom Shader for Imported Model Particles
const ModelParticlesMaterial = {
  uniforms: {
    uTime: { value: 0 },
    uMixFactor: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
  },
  vertexShader: `
    uniform float uTime;
    uniform float uMixFactor;
    uniform float uPixelRatio;
    
    attribute vec3 aPositionScatter;
    attribute vec3 aColor;
    attribute float aRandom;
    attribute float aSize;
    
    varying float vRandom;
    varying float vBlink;
    varying vec3 vColor;

    float easeInOutCubic(float x) {
      return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0;
    }

    void main() {
      vRandom = aRandom;
      vColor = aColor;
      float t = easeInOutCubic(uMixFactor);
      
      // Expansive orbital flow
      float flowSpeed = 0.15 + aRandom * 0.1;
      float angle = uTime * flowSpeed + aRandom * 6.28;
      
      vec2 rotated = vec2(
        cos(angle) * aPositionScatter.x - sin(angle) * aPositionScatter.z,
        sin(angle) * aPositionScatter.x + cos(angle) * aPositionScatter.z
      );
      
      vec3 flowPos = vec3(rotated.x, aPositionScatter.y + sin(uTime * 0.3 + aRandom * 10.0) * 8.0, rotated.y);

      // Interpolate positions
      vec3 pos = mix(flowPos, position, t);
      
      // Turbulence during transition
      float transitionNoise = sin(uMixFactor * 3.14159);
      pos.x += sin(uTime * 1.2 + aRandom * 20.0) * transitionNoise * 2.0;
      pos.y += cos(uTime * 1.3 + aRandom * 15.0) * transitionNoise * 2.0;
      pos.z += sin(uTime * 1.1 + aRandom * 25.0) * transitionNoise * 2.0;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      
      float sizeMult = mix(1.6, 1.0, t);
      gl_PointSize = aSize * sizeMult * uPixelRatio * (15.0 / -mvPosition.z);
      vBlink = sin(uTime * 2.5 + aRandom * 100.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vRandom;
    varying float vBlink;

    void main() {
      float r = distance(gl_PointCoord, vec2(0.5));
      if (r > 0.45) discard;
      float alpha = 1.0 - smoothstep(0.1, 0.45, r);
      
      // Extremely faint alpha for high-density particles
      float brightness = 0.5 + step(0.99, vBlink) * 0.2;
      gl_FragColor = vec4(vColor * brightness, alpha * 0.15);
      
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
};

interface ImportedModelProps {
  url: string;
  type: 'glb' | 'obj' | 'ply';
  treeState: TreeMorphState;
  particleSizeMode: ParticleSizeMode;
}

const ImportedModel: React.FC<ImportedModelProps> = ({ url, type, treeState, particleSizeMode }) => {
  const loader = type === 'glb' ? GLTFLoader : type === 'obj' ? OBJLoader : PLYLoader;
  const model = useLoader(loader as any, url);
  
  const scene = React.useMemo(() => {
    if (type === 'glb') return (model as any).scene as THREE.Group;
    if (type === 'obj') return model as THREE.Group;
    
    // PLYLoader returns a BufferGeometry
    const geometry = model as THREE.BufferGeometry;
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xFFFFFF }));
    const group = new THREE.Group();
    group.add(mesh);
    return group;
  }, [model, type]);
  const groupRef = useRef<THREE.Group>(null);
  const solidRef = useRef<THREE.Group>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  const currentMix = useRef(treeState === TreeMorphState.TREE_SHAPE ? 1 : 0);
  
  const [pointData, setPointData] = useState<{ 
    positions: Float32Array; 
    scatter: Float32Array; 
    colors: Float32Array;
    randoms: Float32Array;
    sizes: Float32Array;
  } | null>(null);

  useLayoutEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 10 / maxDim; // Larger for high density
    scene.scale.setScalar(scale);

    const center = box.getCenter(new THREE.Vector3());
    scene.position.x -= center.x * scale;
    scene.position.y -= center.y * scale;
    scene.position.z -= center.z * scale;

    const totalParticles = 200000;
    const positions = new Float32Array(totalParticles * 3);
    const scatter = new Float32Array(totalParticles * 3);
    const colors = new Float32Array(totalParticles * 3);
    const randoms = new Float32Array(totalParticles);
    const sizes = new Float32Array(totalParticles);

    // Collect meshes
    const meshes: { mesh: THREE.Mesh; area: number }[] = [];
    let totalArea = 0;
    
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const geometry = mesh.geometry;
        if (!geometry.attributes.position) return;
        
        let area = 0;
        const pos = geometry.attributes.position;
        const index = geometry.index;
        
        if (index) {
          for (let i = 0; i < index.count; i += 3) {
            const v1 = new THREE.Vector3().fromBufferAttribute(pos, index.getX(i));
            const v2 = new THREE.Vector3().fromBufferAttribute(pos, index.getX(i+1));
            const v3 = new THREE.Vector3().fromBufferAttribute(pos, index.getX(i+2));
            area += new THREE.Triangle(v1, v2, v3).getArea();
          }
        } else {
          for (let i = 0; i < pos.count; i += 3) {
            const v1 = new THREE.Vector3().fromBufferAttribute(pos, i);
            const v2 = new THREE.Vector3().fromBufferAttribute(pos, i+1);
            const v3 = new THREE.Vector3().fromBufferAttribute(pos, i+2);
            area += new THREE.Triangle(v1, v2, v3).getArea();
          }
        }
        
        meshes.push({ mesh, area });
        totalArea += area;
      }
    });

    if (meshes.length === 0) return;

    // Sample points proportional to surface area
    let sampledCount = 0;
    for (const { mesh, area } of meshes) {
      const meshParticles = Math.floor((area / totalArea) * totalParticles);
      if (meshParticles === 0) continue;

      const geometry = mesh.geometry;
      const posAttr = geometry.attributes.position;
      const indexAttr = geometry.index;
      const matrix = mesh.matrixWorld;
      
      const mat = mesh.material as any;
      const baseColor = mat.color || new THREE.Color(1, 1, 1);
      const colorAttr = geometry.attributes.color;

      for (let i = 0; i < meshParticles && sampledCount < totalParticles; i++) {
        const triIdx = Math.floor(Math.random() * (indexAttr ? indexAttr.count / 3 : posAttr.count / 3));
        let vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
        let cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color();

        if (indexAttr) {
          const i1 = indexAttr.getX(triIdx * 3);
          const i2 = indexAttr.getX(triIdx * 3 + 1);
          const i3 = indexAttr.getX(triIdx * 3 + 2);
          vA.fromBufferAttribute(posAttr, i1);
          vB.fromBufferAttribute(posAttr, i2);
          vC.fromBufferAttribute(posAttr, i3);
          if (colorAttr) {
            cA.fromBufferAttribute(colorAttr, i1);
            cB.fromBufferAttribute(colorAttr, i2);
            cC.fromBufferAttribute(colorAttr, i3);
          }
        } else {
          vA.fromBufferAttribute(posAttr, triIdx * 3);
          vB.fromBufferAttribute(posAttr, triIdx * 3 + 1);
          vC.fromBufferAttribute(posAttr, triIdx * 3 + 2);
          if (colorAttr) {
            cA.fromBufferAttribute(colorAttr, triIdx * 3);
            cB.fromBufferAttribute(colorAttr, triIdx * 3 + 1);
            cC.fromBufferAttribute(colorAttr, triIdx * 3 + 2);
          }
        }

        let u = Math.random(), v = Math.random();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const w = 1 - u - v;

        const point = new THREE.Vector3()
          .addScaledVector(vA, u).addScaledVector(vB, v).addScaledVector(vC, w)
          .applyMatrix4(matrix);

        const currentIdx = sampledCount;
        positions[currentIdx * 3] = point.x;
        positions[currentIdx * 3 + 1] = point.y;
        positions[currentIdx * 3 + 2] = point.z;

        if (colorAttr) {
          colors[currentIdx * 3] = cA.r * u + cB.r * v + cC.r * w;
          colors[currentIdx * 3 + 1] = cA.g * u + cB.g * v + cC.g * w;
          colors[currentIdx * 3 + 2] = cA.b * u + cB.b * v + cC.b * w;
        } else {
          colors[currentIdx * 3] = baseColor.r;
          colors[currentIdx * 3 + 1] = baseColor.g;
          colors[currentIdx * 3 + 2] = baseColor.b;
        }

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 50 + Math.random() * 70;
        scatter[currentIdx * 3] = r * Math.sin(phi) * Math.cos(theta);
        scatter[currentIdx * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) + 5;
        scatter[currentIdx * 3 + 2] = r * Math.cos(phi);

        randoms[currentIdx] = Math.random();
        sizes[currentIdx] = particleSizeMode === ParticleSizeMode.RANDOM ? (Math.random() * 3.0 + 1.0) : 2.0;
        
        sampledCount++;
      }
    }

    setPointData({ positions, scatter, colors, randoms, sizes });
  }, [scene, url, particleSizeMode]);

  // Update sizes when mode changes
  useLayoutEffect(() => {
    if (!pointsRef.current || !pointData) return;
    const sizeAttr = pointsRef.current.geometry.attributes.aSize;
    if (sizeAttr) {
      for (let i = 0; i < pointData.sizes.length; i++) {
        sizeAttr.array[i] = particleSizeMode === ParticleSizeMode.RANDOM ? (Math.random() * 3.0 + 1.0) : 2.0;
      }
      sizeAttr.needsUpdate = true;
    }
  }, [particleSizeMode, pointData]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const targetMix = treeState === TreeMorphState.TREE_SHAPE ? 1 : 0;
    // Slower lerp for a more "expensive" feel, especially when assembling
    const lerpSpeed = treeState === TreeMorphState.TREE_SHAPE ? 0.8 : 1.2;
    currentMix.current = THREE.MathUtils.lerp(currentMix.current, targetMix, delta * lerpSpeed);
    const t = currentMix.current;

    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value += delta;
      shaderRef.current.uniforms.uMixFactor.value = t;
    }

    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.4 * (1 - t);
    groupRef.current.rotation.y += delta * 0.15;
    groupRef.current.scale.setScalar(0.1 + 0.9 * t);

    if (solidRef.current) {
      solidRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.Material) {
            mat.opacity = THREE.MathUtils.smoothstep(t, 0.4, 1.0) * 0.1;
            mat.transparent = true;
          }
        }
      });
      solidRef.current.visible = t > 0.4;
    }
  });

  return (
    <group ref={groupRef} position={[0, 4, 0]}>
      <group ref={solidRef}>
        <primitive object={scene} />
      </group>
      
      {pointData && (
        <points key={url} ref={pointsRef}>
          <bufferGeometry>
            <bufferAttribute 
              attach="attributes-position" 
              count={pointData.positions.length / 3} 
              array={pointData.positions} 
              itemSize={3} 
            />
            <bufferAttribute 
              attach="attributes-aPositionScatter" 
              count={pointData.scatter.length / 3} 
              array={pointData.scatter} 
              itemSize={3} 
            />
            <bufferAttribute 
              attach="attributes-aColor" 
              count={pointData.colors.length / 3} 
              array={pointData.colors} 
              itemSize={3} 
            />
            <bufferAttribute 
              attach="attributes-aRandom" 
              count={pointData.randoms.length} 
              array={pointData.randoms} 
              itemSize={1} 
            />
            <bufferAttribute 
              attach="attributes-aSize" 
              count={pointData.sizes.length} 
              array={pointData.sizes} 
              itemSize={1} 
            />
          </bufferGeometry>
          <shaderMaterial
            ref={shaderRef}
            attach="material"
            args={[ModelParticlesMaterial]}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}
    </group>
  );
};

export default ImportedModel;
