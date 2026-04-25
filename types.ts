export enum TreeMorphState {
  SCATTERED = 'SCATTERED',
  TREE_SHAPE = 'TREE_SHAPE'
}

export enum ParticleSizeMode {
  RANDOM = 'RANDOM',
  UNIFORM = 'UNIFORM'
}

export interface DualPosition {
  tree: [number, number, number];
  scatter: [number, number, number];
}

export const THEME = {
  emerald: '#004225',
  deepGreen: '#012012',
  gold: '#D4AF37',
  goldHighlight: '#F7E7CE',
  accentRed: '#8a0e0e'
};