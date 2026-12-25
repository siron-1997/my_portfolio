import { DepthOfField, EffectComposer } from '@react-three/postprocessing';
export default function FocusEffect(props: {
  worldFocusDistance: number;
  worldFocusRange: number;
  bokehScale: number;
  height: number;
}) {
  return (
    <EffectComposer>
      <DepthOfField {...props} />
    </EffectComposer>
  );
}
