import plexMono from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff?url'
import chakra from '@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff?url'
import type { ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { useState } from 'react'
import { useStore } from '../store'
import { COLORS } from './layout'

// Bundled fonts, so 3D text never depends on a CDN.
export const FONT_DISPLAY = chakra
export const FONT_MONO = plexMono

/** Neon colours shared by every zone sign. */
export const SIGN_TEXT: [number, number, number] = [1.8, 1.05, 0.45]
export const SIGN_RAIL: [number, number, number] = [2.1, 0.6, 0.42]

/** Neon sign board, centred on its position. */
export function Sign({ text, width, size }: { text: string; width: number; size: number }) {
  return (
    <>
      <mesh castShadow>
        <boxGeometry args={[width, 1.7, 0.6]} />
        <meshStandardMaterial color={COLORS.stoneDark} flatShading />
      </mesh>
      {[-0.78, 0.78].map((y) => (
        <mesh key={y} position={[0, y, 0.32]}>
          <boxGeometry args={[width - 0.2, 0.07, 0.07]} />
          <meshBasicMaterial color={SIGN_RAIL} toneMapped={false} />
        </mesh>
      ))}
      <Text font={FONT_DISPLAY} fontSize={size} position={[0, 0, 0.34]} anchorX="center" anchorY="middle" letterSpacing={0.08}>
        {text}
        <meshBasicMaterial color={SIGN_TEXT} toneMapped={false} />
      </Text>
    </>
  )
}

/** Hover state plus click handlers for clickable 3D objects. */
export function useClickable(onClick: () => void) {
  const [hovered, setHovered] = useState(false)
  return {
    hovered,
    handlers: {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (useStore.getState().mode === 'tour') return
        setHovered(true)
        document.body.style.cursor = 'pointer'
      },
      onPointerOut: () => {
        setHovered(false)
        document.body.style.cursor = ''
      },
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        // Ignore drags and anything during the tour.
        if (e.delta > 6 || useStore.getState().mode === 'tour') return
        onClick()
      },
    },
  }
}
