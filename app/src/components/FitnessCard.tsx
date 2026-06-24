import React, { useState } from 'react';
import { View, Text, Modal, Pressable, ScrollView, Dimensions, Animated, Image, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../theme';
import { useSlideUpFade } from '../utils/animations';

const { width } = Dimensions.get('window');

interface SlideData {
  title: string;
  subtitle: string;
  category: string;
  backgroundColor: string;
  tips: string[];
  icon: keyof typeof Feather.glyphMap;
  image?: any;
}

interface FitnessCardProps {
  slides: SlideData[];
}

export const FitnessCard: React.FC<FitnessCardProps> = ({ slides }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const scrollX = React.useRef(new Animated.Value(0)).current;

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    {
      useNativeDriver: false,
      listener: (event: any) => {
        const slideSize = event.nativeEvent.layoutMeasurement.width;
        const index = Math.floor(event.nativeEvent.contentOffset.x / slideSize);
        setActiveIndex(Math.min(Math.max(index, 0), slides.length - 1));
      }
    }
  );

  return (
    <View style={{ width: '100%', height: 180, borderRadius: theme.borderRadius.xl, overflow: 'hidden', backgroundColor: theme.colors.bg.elevated }}>
      <Animated.ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        bounces={false}
      >
        {slides.map((slide, index) => (
          <Pressable key={index} onPress={() => setModalVisible(true)}>
            <View style={{ width: width - 32, height: 180, backgroundColor: slide.backgroundColor, overflow: 'hidden' }}>
              {slide.image && (
                <Image
                  source={slide.image}
                  style={[StyleSheet.absoluteFill, { opacity: 0.6 }]}
                  resizeMode="cover"
                />
              )}
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.8)']}
                style={StyleSheet.absoluteFill}
              />
              <View style={{ padding: 20, flex: 1, justifyContent: 'flex-end' }}>
                <Text style={{ fontSize: theme.typography.sizes.caption1, color: 'rgba(255,255,255,0.7)', letterSpacing: 1.2, marginBottom: 6, textTransform: 'uppercase' }}>
                  {slide.category}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                  <Feather name={slide.icon} size={20} color="#FFF" style={{ marginRight: 8 }} />
                  <Text style={{ fontSize: theme.typography.sizes.title3, fontWeight: theme.typography.weights.bold, color: '#FFF' }}>
                    {slide.title}
                  </Text>
                </View>
                <Text style={{ fontSize: theme.typography.sizes.footnote, color: 'rgba(255,255,255,0.8)' }}>
                  {slide.subtitle}
                </Text>
              </View>
            </View>
          </Pressable>
        ))}
      </Animated.ScrollView>

      {/* Pagination Dots */}
      <View style={{ position: 'absolute', bottom: 16, flexDirection: 'row', alignSelf: 'center' }}>
        {slides.map((_, i) => {
          const isActive = i === activeIndex;
          return (
            <View
              key={i}
              style={{
                width: isActive ? 16 : 5,
                height: 5,
                borderRadius: 2.5,
                backgroundColor: isActive ? theme.colors.text.primary : theme.colors.text.primary + '40',
                marginHorizontal: 3,
              }}
            />
          );
        })}
      </View>

      <TipsModal visible={modalVisible} onClose={() => setModalVisible(false)} slide={slides[activeIndex]} />
    </View>
  );
};

interface TipsModalProps {
  visible: boolean;
  onClose: () => void;
  slide: SlideData;
}

const TipsModal: React.FC<TipsModalProps> = ({ visible, onClose, slide }) => {
  const animatedStyle = useSlideUpFade();

  if (!slide) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.colors.bg.base, paddingTop: 16 }}>
        {/* Drag handle */}
        <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: theme.colors.bg.separator, alignSelf: 'center', marginBottom: 16 }} />
        
        <Pressable onPress={onClose} style={{ position: 'absolute', top: 16, right: 16, padding: 8, zIndex: 10 }}>
          <Feather name="x" size={24} color={theme.colors.text.secondary} />
        </Pressable>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
          <Text style={{ fontSize: theme.typography.sizes.caption1, color: theme.colors.text.secondary, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 8 }}>
            {slide.category}
          </Text>
          <Text style={{ fontSize: theme.typography.sizes.largeTitle, fontWeight: theme.typography.weights.bold, color: theme.colors.text.primary, marginBottom: 32 }}>
            {slide.title}
          </Text>

          {slide.tips.map((tip, index) => (
            <View key={index}>
              <View style={{ flexDirection: 'row', marginBottom: 20 }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.brand.primary, alignItems: 'center', justifyContent: 'center', marginRight: 16, marginTop: 2 }}>
                  <Text style={{ fontSize: theme.typography.sizes.footnote, fontWeight: theme.typography.weights.black, color: theme.colors.text.primary }}>
                    {index + 1}
                  </Text>
                </View>
                <Text style={{ flex: 1, fontSize: theme.typography.sizes.body, color: theme.colors.text.primary, lineHeight: 24 }}>
                  {tip}
                </Text>
              </View>
              {index < slide.tips.length - 1 && (
                <View style={{ height: 1, backgroundColor: theme.colors.bg.separator, marginLeft: 40, marginBottom: 20 }} />
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
};
