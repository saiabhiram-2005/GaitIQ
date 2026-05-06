import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { theme } from '../theme';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: string;
  onActionPress?: () => void;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  action,
  onActionPress,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.accentBar} />
      <View style={styles.textBlock}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title.toUpperCase()}</Text>
          {action && (
            <Pressable
              onPress={onActionPress}
              android_ripple={null}
              hitSlop={8}
            >
              <Text style={styles.action}>{action}</Text>
            </Pressable>
          )}
        </View>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: theme.space[4],
    gap: theme.space[3],
  },
  accentBar: {
    width: 2,
    height: '100%',
    minHeight: 20,
    backgroundColor: theme.colors.brand.primary,
    borderRadius: 1,
  },
  textBlock: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.secondary,
    letterSpacing: theme.type.tracking.wider,
  },
  subtitle: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
    marginTop: 2,
    letterSpacing: theme.type.tracking.wide,
  },
  action: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.accent,
    letterSpacing: theme.type.tracking.wide,
    fontWeight: theme.type.weight.medium,
  },
});
