export type AppScreen = 'editor' | 'loading' | 'camera';

export type CompilePhase = 'prep' | 'feat' | 'track' | 'done';

export interface TargetItem {
  id: string;
  title: string;
  subtitle: string;
  fileName: string;
  width: number;
  height: number;
  imageUrl: string;
  aspectVariant?: 'landscape' | 'portrait';
}

export interface CompiledTargetDescriptor {
  id: string;
  title: string;
  width: number;
  height: number;
  featurePoints: number;
  contrastScore: number;
}

export interface CompiledMindBundle {
  version: number;
  createdAt: string;
  sizeLabel: string;
  sizeBytes: number;
  sourceLabel: string;
  descriptors: CompiledTargetDescriptor[];
}
