import React, { useEffect, useState } from 'react'
import { View, StyleSheet } from 'react-native'
import { Canvas, Circle, Rect, Group } from '@shopify/react-native-skia'
import {
  useSharedValue,
  useDerivedValue,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated'
import type { Conditions } from './effects'
export function Effects({ kind, still, sun }: Conditions) {
  const [{ width: w, height: h }, size] = useState({ width: 0, height: 0 })
  const p = useSharedValue(0)
  const windy = kind === 'wind',
    snow = kind === 'snow',
    wet = snow || kind === 'rain' || windy
  useEffect(() => {
    p.value = 0
    if (!still && wet)
      p.value = withRepeat(
        withTiming(1, { duration: windy ? 3600 : snow ? 9300 : 1300, easing: Easing.linear }),
        -1,
        false,
      )
    return () => cancelAnimation(p)
  }, [kind, still])
  const move = useDerivedValue(() => [
    { translateX: windy ? p.value * w : snow ? 8 * Math.sin(p.value * 2 * Math.PI) : 0 },
    { translateY: windy ? 0 : p.value * h },
  ])
  const far = useDerivedValue(() => [
    { translateX: windy ? ((p.value * 2) % 1) * w : snow ? -6 * Math.sin(p.value * 4 * Math.PI) : 0 },
    { translateY: windy ? 0 : ((p.value * 2) % 1) * h },
  ])
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => size(e.nativeEvent.layout)}>
      {w > 0 && h > 0 && (
        <Canvas style={StyleSheet.absoluteFill}>
          {kind === 'clear' && sun >= 0 && sun <= 1 && (
            <Group>
              {[44, 28, 15].map((r, i) => (
                <Circle
                  key={r}
                  cx={w * (0.1 + 0.8 * sun)}
                  cy={h * (0.68 - 0.52 * Math.sin(sun * Math.PI))}
                  r={r}
                  color={['#ffc56717', '#ffc5672e', '#ffc56788'][i]}
                />
              ))}
            </Group>
          )}
          {wet && (
            <Group>
              {[move, far].map((motion, layer) => (
                <Group key={layer} transform={motion}>
                  {Array.from({ length: 42 }, (_, i) => {
                    const n = (i % 21) + layer * 21,
                      x = ((n * 67) % w) - (i >= 21 && windy ? w : 0),
                      y = ((n * 37) % h) - (i >= 21 && !windy ? h : 0)
                    return snow ? (
                      <Circle key={i} cx={x} cy={y} r={1 + layer + (n % 2)} color="#fffaf0cd" />
                    ) : (
                      <Rect
                        key={i}
                        x={x}
                        y={y}
                        width={windy ? 23 + layer * 13 : 1}
                        height={windy ? 1 : 10 + layer * 6}
                        color="#fffaf0aa"
                      />
                    )
                  })}
                </Group>
              ))}
            </Group>
          )}
          {snow && <Rect x={0} y={h - 4} width={w} height={4} color="#fffaf0cc" />}
        </Canvas>
      )}
    </View>
  )
}
