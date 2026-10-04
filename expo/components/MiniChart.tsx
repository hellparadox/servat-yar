import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Polyline, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '@/constants/theme';

interface MiniChartProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
}

export default React.memo(function MiniChart({ data, width = 80, height = 30, color }: MiniChartProps) {
  const chartColor = useMemo(() => {
    if (color) return color;
    if (data.length < 2) return colors.textMuted;
    return data[data.length - 1] >= data[0] ? colors.profit : colors.loss;
  }, [data, color]);

  const points = useMemo(() => {
    if (data.length < 2) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const padding = 2;
    const w = width - padding * 2;
    const h = height - padding * 2;

    return data
      .map((val, i) => {
        const x = padding + (i / (data.length - 1)) * w;
        const y = padding + h - ((val - min) / range) * h;
        return `${x},${y}`;
      })
      .join(' ');
  }, [data, width, height]);

  if (data.length < 2) return null;

  return (
    <View style={[styles.container, { width, height }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="chartGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={chartColor} stopOpacity="0.3" />
            <Stop offset="1" stopColor={chartColor} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Polyline
          points={points}
          fill="none"
          stroke="url(#chartGrad)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
