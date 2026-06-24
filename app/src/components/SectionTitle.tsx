import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { theme } from '../theme';

interface SectionTitleProps {
  title: string;
  action?: () => void;
  actionLabel?: string;
}

export const SectionTitle: React.FC<SectionTitleProps> = ({ title, action, actionLabel }) => {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
      <Text style={{ 
        fontSize: theme.typography.sizes.title2, 
        fontWeight: theme.typography.weights.bold, 
        color: theme.colors.text.primary 
      }}>
        {title}
      </Text>
      {action && actionLabel && (
        <Pressable onPress={action}>
          <Text style={{ 
            fontSize: theme.typography.sizes.headline, 
            fontWeight: theme.typography.weights.regular, 
            color: theme.colors.brand.primary 
          }}>
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
};
