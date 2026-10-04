import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Path, G, Circle, Line, Text as SvgText, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { formatNumber, abbreviateNumber } from '@/utils/formatters';

// ─── Bar Chart ──────────────────────────────────────────────────────────────────

interface BarChartData {
  label: string;
  income: number;
  expense: number;
  net: number;
}

interface BarChartProps {
  data: BarChartData[];
  height?: number;
}

export function BarChart({ data, height = 200 }: BarChartProps) {
  const chartWidth = data.length * 60 + 40;
  const padding = { top: 20, right: 10, bottom: 30, left: 10 };
  const chartH = height - padding.top - padding.bottom;

  const maxVal = useMemo(() => {
    const all = data.flatMap(d => [d.income, d.expense]);
    return Math.max(...all, 1);
  }, [data]);

  const barW = 14;
  const groupW = 40;
  const barGap = 2;

  return (
    <View>
      <Svg width={Math.max(chartWidth, 300)} height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
        <Defs>
          <LinearGradient id="barIncome" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.profit} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.profit} stopOpacity="0.4" />
          </LinearGradient>
          <LinearGradient id="barExpense" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.loss} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.loss} stopOpacity="0.4" />
          </LinearGradient>
        </Defs>
        {Array.from({ length: 5 }).map((_, i) => {
          const y = padding.top + (chartH / 4) * i;
          const val = maxVal - (maxVal / 4) * i;
          return (
            <React.Fragment key={`grid-${i}`}>
              <Line
                x1={padding.left}
                y1={y}
                x2={chartWidth - padding.right}
                y2={y}
                stroke={colors.border}
                strokeWidth={0.5}
                strokeDasharray="4,4"
              />
              {i < 4 && (
                <SvgText
                  x={padding.left}
                  y={y + 4}
                  fill={colors.textMuted}
                  fontSize={9}
                  textAnchor="start"
                >
                  {abbreviateNumber(Math.round(val))}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
        {data.map((d, idx) => {
          const groupX = padding.left + idx * groupW + 8;
          const incomeH = (d.income / maxVal) * chartH;
          const expenseH = (d.expense / maxVal) * chartH;
          return (
            <G key={d.label}>
              <Rect
                x={groupX}
                y={padding.top + chartH - incomeH}
                width={barW}
                height={incomeH}
                rx={4}
                fill="url(#barIncome)"
              />
              <Rect
                x={groupX + barW + barGap}
                y={padding.top + chartH - expenseH}
                width={barW}
                height={expenseH}
                rx={4}
                fill="url(#barExpense)"
              />
              <SvgText
                x={groupX + barW + 1}
                y={height - 8}
                fill={colors.textMuted}
                fontSize={9}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
      <View style={chartStyles.legend}>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: colors.profit }]} />
          <Text style={chartStyles.legendText}>درآمد</Text>
        </View>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: colors.loss }]} />
          <Text style={chartStyles.legendText}>هزینه</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Pie Chart ──────────────────────────────────────────────────────────────────

interface PieData {
  label: string;
  value: number;
  color: string;
  icon: string;
}

interface PieChartProps {
  data: PieData[];
  size?: number;
}

export function PieChart({ data: rawData, size = 180 }: PieChartProps) {
  const data = useMemo(() => rawData.filter(d => d.value > 0), [rawData]);
  const total = useMemo(() => data.reduce((s, d) => s + d.value, 0) || 1, [data]);
  const radius = size / 2 - 2;
  const cx = size / 2;
  const cy = size / 2;

  const slices = useMemo(() => {
    let startAngle = -Math.PI / 2;
    return data.map((d) => {
      const sliceAngle = (d.value / total) * Math.PI * 2;
      const endAngle = startAngle + sliceAngle;

      const x1 = cx + radius * Math.cos(startAngle);
      const y1 = cy + radius * Math.sin(startAngle);
      const x2 = cx + radius * Math.cos(endAngle);
      const y2 = cy + radius * Math.sin(endAngle);

      const largeArc = sliceAngle > Math.PI ? 1 : 0;

      const pathData = [
        `M ${cx} ${cy}`,
        `L ${x1} ${y1}`,
        `A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`,
        'Z',
      ].join(' ');

      const midAngle = startAngle + sliceAngle / 2;
      const labelR = radius * 0.65;
      const lx = cx + labelR * Math.cos(midAngle);
      const ly = cy + labelR * Math.sin(midAngle);

      const result = { pathData, color: d.color, label: d.label, percent: (d.value / total) * 100, lx, ly, value: d.value };
      startAngle = endAngle;
      return result;
    });
  }, [data, total, radius, cx, cy]);

  const legendColors: string[] = ['#4FC3F7', '#FFB74D', '#F48FB1', '#EF5350', '#BA68C8', '#AED581', '#64B5F6', '#FF8A65', '#90A4AE'];

  return (
    <View style={pieStyles.container}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map((s, i) => (
          <G key={i}>
            <Path d={s.pathData} fill={s.color} stroke={colors.background} strokeWidth={2} />
            {s.percent > 10 && (
              <SvgText
                x={s.lx}
                y={s.ly}
                fill={colors.background}
                fontSize={10}
                fontWeight="bold"
                textAnchor="middle"
                alignmentBaseline="central"
              >
                {`${Math.round(s.percent)}%`}
              </SvgText>
            )}
          </G>
        ))}
        <Circle cx={cx} cy={cy} r={radius * 0.35} fill={colors.background} />
        <SvgText
          x={cx}
          y={cy - 8}
          fill={colors.text}
          fontSize={16}
          fontWeight="bold"
          textAnchor="middle"
          alignmentBaseline="central"
        >
          {data.length}
        </SvgText>
        <SvgText
          x={cx}
          y={cy + 10}
          fill={colors.textMuted}
          fontSize={9}
          textAnchor="middle"
          alignmentBaseline="central"
        >
          دسته
        </SvgText>
      </Svg>
      <View style={pieStyles.legendList}>
        {slices.map((s, i) => (
          <View key={i} style={pieStyles.legendRow}>
            <View style={[pieStyles.dot, { backgroundColor: s.color }]} />
            <Text style={pieStyles.legendLabel} numberOfLines={1}>{s.label}</Text>
            <Text style={pieStyles.legendValue}>{abbreviateNumber(s.value)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Line Chart ─────────────────────────────────────────────────────────────────

interface LineData {
  month: string;
  income: number;
  expense: number;
}

interface LineChartProps {
  data: LineData[];
  height?: number;
}

export function LineChart({ data, height = 200 }: LineChartProps) {
  const chartWidth = Math.max(data.length * 55 + 40, 300);
  const padding = { top: 20, right: 10, bottom: 30, left: 10 };
  const chartH = height - padding.top - padding.bottom;
  const chartW = chartWidth - padding.left - padding.right;

  const allValues = useMemo(() => data.flatMap(d => [d.income, d.expense]), [data]);
  const maxVal = Math.max(...allValues, 1);
  const minVal = Math.min(...allValues, 0);
  const range = maxVal - minVal || 1;

  const incomeLine = useMemo(() => {
    return data.map((d, i) => {
      const x = padding.left + (i / Math.max(data.length - 1, 1)) * chartW;
      const y = padding.top + chartH - ((d.income - minVal) / range) * chartH;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');
  }, [data, chartW, chartH, padding, minVal, range]);

  const expenseLine = useMemo(() => {
    return data.map((d, i) => {
      const x = padding.left + (i / Math.max(data.length - 1, 1)) * chartW;
      const y = padding.top + chartH - ((d.expense - minVal) / range) * chartH;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');
  }, [data, chartW, chartH, padding, minVal, range]);

  return (
    <View>
      <Svg width={chartWidth} height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
        <Defs>
          <LinearGradient id="areaIncome" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.profit} stopOpacity="0.15" />
            <Stop offset="1" stopColor={colors.profit} stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="areaExpense" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.loss} stopOpacity="0.1" />
            <Stop offset="1" stopColor={colors.loss} stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Grid */}
        {Array.from({ length: 4 }).map((_, i) => {
          const y = padding.top + (chartH / 3) * i;
          return (
            <Line
              key={i}
              x1={padding.left}
              y1={y}
              x2={chartWidth - padding.right}
              y2={y}
              stroke={colors.border}
              strokeWidth={0.5}
              strokeDasharray="4,4"
            />
          );
        })}

        {/* Area fills */}
        {incomeLine && (
          <Path
            d={`${incomeLine} L ${padding.left + chartW} ${padding.top + chartH} L ${padding.left} ${padding.top + chartH} Z`}
            fill="url(#areaIncome)"
          />
        )}
        {expenseLine && (
          <Path
            d={`${expenseLine} L ${padding.left + chartW} ${padding.top + chartH} L ${padding.left} ${padding.top + chartH} Z`}
            fill="url(#areaExpense)"
          />
        )}

        {/* Lines */}
        <Path d={incomeLine} stroke={colors.profit} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={expenseLine} stroke={colors.loss} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />

        {/* Dots */}
        {data.map((d, i) => {
          const ix = padding.left + (i / Math.max(data.length - 1, 1)) * chartW;
          const iy = padding.top + chartH - ((d.income - minVal) / range) * chartH;
          const ex = padding.left + (i / Math.max(data.length - 1, 1)) * chartW;
          const ey = padding.top + chartH - ((d.expense - minVal) / range) * chartH;
          return (
            <G key={i}>
              <Circle cx={ix} cy={iy} r={3} fill={colors.profit} />
              <Circle cx={ex} cy={ey} r={3} fill={colors.loss} />
            </G>
          );
        })}

        {/* X Labels */}
        {data.map((d, i) => (
          <SvgText
            key={i}
            x={padding.left + (i / Math.max(data.length - 1, 1)) * chartW}
            y={height - 8}
            fill={colors.textMuted}
            fontSize={9}
            textAnchor="middle"
          >
            {d.month}
          </SvgText>
        ))}
      </Svg>
      <View style={chartStyles.legend}>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: colors.profit }]} />
          <Text style={chartStyles.legendText}>درآمد</Text>
        </View>
        <View style={chartStyles.legendItem}>
          <View style={[chartStyles.legendDot, { backgroundColor: colors.loss }]} />
          <Text style={chartStyles.legendText}>هزینه</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────────

const chartStyles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
    marginTop: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '500' as const,
  },
});

const pieStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  legendList: {
    width: '100%',
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '500' as const,
    textAlign: 'right',
  },
  legendValue: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '600' as const,
  },
});
