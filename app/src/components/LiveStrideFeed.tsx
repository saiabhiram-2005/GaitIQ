import React, { useRef } from 'react';
import { View, Text, FlatList, StyleSheet, Animated } from 'react-native';
import { StrideData } from '../data/mockData';
import { theme } from '../theme';

interface LiveStrideFeedProps {
  strides: StrideData[];
  maxRows?: number;
}

const StrideRow: React.FC<{ stride: StrideData; index: number; isAlternate: boolean }> = ({
  stride,
  index,
  isAlternate,
}) => {
  const translateY = useRef(new Animated.Value(20)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 250,
        delay: index * 30,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 250,
        delay: index * 30,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const isHighAsym = stride.asymmetry > 15;
  const isModAsym = stride.asymmetry > 5;

  const asymColor = isHighAsym
    ? theme.colors.semantic.danger
    : isModAsym
    ? theme.colors.semantic.warning
    : theme.colors.text.tertiary;

  return (
    <Animated.View
      style={[
        styles.row,
        {
          backgroundColor: isAlternate ? theme.colors.bg.subtle : theme.colors.bg.surface,
          borderLeftColor: isHighAsym ? theme.colors.semantic.danger : 'transparent',
          borderLeftWidth: 3,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <Text style={styles.strideNum}>#{stride.strideNumber}</Text>
      <Text style={[styles.cell, { color: theme.colors.chart.left }]}>
        {stride.leftStance}
        <Text style={styles.cellUnit}>ms</Text>
      </Text>
      <Text style={[styles.cell, { color: theme.colors.chart.right }]}>
        {stride.rightStance}
        <Text style={styles.cellUnit}>ms</Text>
      </Text>
      <Text style={[styles.asymCell, { color: asymColor }]}>
        {stride.asymmetry}%
      </Text>
    </Animated.View>
  );
};

export const LiveStrideFeed: React.FC<LiveStrideFeedProps> = ({
  strides,
  maxRows = 8,
}) => {
  const displayStrides = strides.slice(0, maxRows);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.row, styles.header]}>
        <Text style={styles.headerCell}>STRIDE</Text>
        <Text style={styles.headerCell}>L STANCE</Text>
        <Text style={styles.headerCell}>R STANCE</Text>
        <Text style={styles.headerCell}>ASYM</Text>
      </View>
      {/* Rows */}
      {displayStrides.map((stride, index) => (
        <StrideRow
          key={stride.id}
          stride={stride}
          index={index}
          isAlternate={index % 2 === 1}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.line.subtle,
  },
  header: {
    backgroundColor: theme.colors.bg.elevated,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.line.default,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.space[3],
    paddingVertical: theme.space[2],
  },
  headerCell: {
    flex: 1,
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.wider,
  },
  strideNum: {
    flex: 1,
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.medium,
    color: theme.colors.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
  cell: {
    flex: 1,
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.semibold,
    fontVariant: ['tabular-nums'],
  },
  cellUnit: {
    fontSize: theme.type.size.micro,
    color: theme.colors.text.tertiary,
  },
  asymCell: {
    flex: 1,
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.bold,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
});
