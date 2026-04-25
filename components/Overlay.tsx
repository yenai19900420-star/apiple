import React from 'react';
import { TreeMorphState, ParticleSizeMode } from '../types';

interface OverlayProps {
  treeState: TreeMorphState;
  onToggle: () => void;
  onModelUpload: (url: string, type: 'glb' | 'obj' | 'ply') => void;
  hasLoadedModel: boolean;
  particleSizeMode: ParticleSizeMode;
  onToggleParticleMode: () => void;
}

const Overlay: React.FC<OverlayProps> = ({ 
  treeState, 
  onToggle, 
  onModelUpload, 
  hasLoadedModel,
  particleSizeMode,
  onToggleParticleMode 
}) => {
  const isTree = treeState === TreeMorphState.TREE_SHAPE;
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const fileName = file.name.toLowerCase();
      if (fileName.endsWith('.glb') || fileName.endsWith('.gltf')) {
        const url = URL.createObjectURL(file);
        onModelUpload(url, 'glb');
      } else if (fileName.endsWith('.obj')) {
        const url = URL.createObjectURL(file);
        onModelUpload(url, 'obj');
      } else if (fileName.endsWith('.ply')) {
        const url = URL.createObjectURL(file);
        onModelUpload(url, 'ply');
      } else {
        alert('Please upload a .glb, .gltf, .obj, or .ply file.');
      }
    }
  };

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none flex flex-col justify-end p-8 z-10">
      
      {/* Controls */}
      <div className="flex flex-col items-center mb-12 pointer-events-auto space-y-4">
        <div className="flex space-x-4">
          <button
            onClick={onToggle}
            className={`
              group relative px-6 py-3 bg-transparent overflow-hidden transition-all duration-500
              border border-[#D4AF37] hover:border-[#F7E7CE] rounded-xl
            `}
          >
            {/* Button Background Animation */}
            <div className={`
              absolute inset-0 bg-[#D4AF37] transition-transform duration-500 ease-in-out origin-left
              ${isTree ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}
              opacity-10
            `} />
            
            <span className={`
              relative z-10 font-serif text-xs tracking-[0.2em] uppercase transition-colors duration-300
              ${isTree ? 'text-[#F7E7CE]' : 'text-[#D4AF37] group-hover:text-[#F7E7CE]'}
            `}>
              {isTree ? 'Disassemble' : 'Assemble Tree'}
            </span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className={`
              group relative px-6 py-3 bg-transparent overflow-hidden transition-all duration-500
              border border-[#D4AF37] hover:border-[#F7E7CE] rounded-xl
              ${hasLoadedModel ? 'bg-[#D4AF37] bg-opacity-10' : ''}
            `}
          >
            <span className="relative z-10 font-serif text-xs tracking-[0.2em] uppercase text-[#D4AF37] group-hover:text-[#F7E7CE]">
              {hasLoadedModel ? 'Change Model' : 'Import GLB/OBJ/PLY'}
            </span>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".glb,.gltf,.obj,.ply" 
              onChange={handleFileChange}
            />
          </button>

          <button
            onClick={onToggleParticleMode}
            className={`
              group relative px-6 py-3 bg-transparent overflow-hidden transition-all duration-500
              border border-[#D4AF37] hover:border-[#F7E7CE] rounded-xl
            `}
          >
            <span className="relative z-10 font-serif text-xs tracking-[0.2em] uppercase text-[#D4AF37] group-hover:text-[#F7E7CE]">
              Size: {particleSizeMode === ParticleSizeMode.RANDOM ? 'Random' : 'Uniform'}
            </span>
          </button>
        </div>

        <div className="text-[#004225] text-[10px] tracking-widest font-bold bg-[#D4AF37] px-3 py-1 bg-opacity-80 rounded-full shadow-lg">
           {isTree ? 'LIVE VIEW' : 'CHAOS MODE'}
        </div>
      </div>

      {/* Decorative Borders */}
      <div className="absolute top-8 left-8 w-[1px] h-32 bg-gradient-to-b from-[#D4AF37] to-transparent opacity-50" />
      <div className="absolute top-8 left-8 h-[1px] w-32 bg-gradient-to-r from-[#D4AF37] to-transparent opacity-50" />
      <div className="absolute bottom-8 right-8 w-[1px] h-32 bg-gradient-to-t from-[#D4AF37] to-transparent opacity-50" />
      <div className="absolute bottom-8 right-8 h-[1px] w-32 bg-gradient-to-l from-[#D4AF37] to-transparent opacity-50" />
    </div>
  );
};

export default Overlay;