import { CloseX } from '@/components/lily/ui';
import { Lily2, LilyFonts } from '@/constants/lily';
import { format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { TouchableOpacity, ScrollView, Text, View } from 'react-native';
import Animated, { Easing, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const INTENSITY_LABELS = [
  'Too much',
  'Anxious',
  'Overwhelmed',
  'Strained',
  'Heavy',
  'Uneasy',
  'Neutral',
  'Light',
  'Okay',
  'At ease',
];

/** Same mint-family mapping as the summaries list — a hard day is never an alarm. */
function getEmotionInfo(intensity: any) {
  const value = Math.min(10, Math.max(1, Math.round(Number(intensity) || 7)));
  const label = INTENSITY_LABELS[value - 1] || INTENSITY_LABELS[6];

  if (value >= 8)
    return { label, color: Lily2.mint, tint: 'rgba(110,242,176,0.12)', value };
  if (value >= 4)
    return { label, color: Lily2.textSecondary, tint: 'rgba(255,255,255,0.07)', value };
  return { label, color: Lily2.accent, tint: 'rgba(63,191,127,0.14)', value };
}

export default function ExpandViewScreen() {
  const router = useRouter();
  const [isVisible, setIsVisible] = useState(true);
  const { date, summary, intensity, title } = useLocalSearchParams<{
    date?: string;
    summary?: string;
    intensity?: string;
    title?: string;
  }>();

  // Design `continueFromSession`: back to chat with the question pre-filled,
  // so the person can edit it before sending.
  const talkAboutThis = () => {
    const topic = (title || 'this conversation').trim().toLowerCase();
    router.navigate({ pathname: '/(chat)', params: { draft: `Can we talk more about ${topic}?` } });
  };

  const intensityValue = Math.min(Math.max(Number(intensity || 0), 0), 10);
  const emotion = getEmotionInfo(intensity);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => router.back(), 550);
  };

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground }}>
      {isVisible && (
        <Animated.View
          entering={SlideInDown.duration(600).delay(50)}
          exiting={SlideOutDown.duration(500).easing(Easing.in(Easing.ease))}
          style={{
            // Full height: at 92% the strip of black above read as a rendering gap
            // rather than a deliberate sheet, since the page behind is black too.
            flex: 1,
            backgroundColor: Lily2.ground,

            overflow: 'hidden',
          }}
        >
          <SafeAreaView style={{ flex: 1 }}>
            <View
              style={{
                paddingHorizontal: 22,
                paddingTop: 22,
                paddingBottom: 18,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: LilyFonts.serif,
                    fontSize: 30,
                    lineHeight: 34,
                    color: Lily2.text,
                  }}
                >
                  Session{'\n'}Summary
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    fontFamily: LilyFonts.sans,
                    color: Lily2.accent,
                    marginTop: 8,
                  }}
                >
                  {date ? format(new Date(date), 'MMMM d, yyyy • h:mm a') : ''}
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleClose}
                hitSlop={10}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: Lily2.surfaceButton,
                }}
              >
                <CloseX />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}
            >
              {/* Emotional state */}
              <View
                style={{
                  backgroundColor: Lily2.surface,
                  borderWidth: 1,
                  borderColor: Lily2.hairline,
                  borderRadius: 24,
                  padding: 18,
                  marginBottom: 24,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontFamily: LilyFonts.sansSemi,
                      color: Lily2.text,
                    }}
                  >
                    Emotional State
                  </Text>

                  <View
                    style={{
                      backgroundColor: emotion.tint,
                      borderRadius: 100,
                      paddingVertical: 6,
                      paddingHorizontal: 12,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: LilyFonts.sansMedium,
                        color: emotion.color,
                        letterSpacing: 0.4,
                      }}
                    >
                      {emotion.label}
                    </Text>
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <Text
                    style={{ fontSize: 12, fontFamily: LilyFonts.sans, color: Lily2.textFaint }}
                  >
                    Intensity
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: LilyFonts.sansSemi,
                      color: Lily2.accent,
                    }}
                  >
                    {intensityValue}/10
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {Array.from({ length: 10 }).map((_, i) => (
                    <View
                      key={i}
                      style={{
                        height: 6,
                        flex: 1,
                        borderRadius: 3,
                        backgroundColor:
                          i < intensityValue ? Lily2.accent : 'rgba(255,255,255,0.10)',
                      }}
                    />
                  ))}
                </View>
              </View>

              {/* What we discussed */}
              <View style={{ marginBottom: 24 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: Lily2.accent,
                      marginRight: 9,
                    }}
                  />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 16,
                      fontFamily: LilyFonts.sansSemi,
                      color: Lily2.text,
                    }}
                  >
                    What We Discussed
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: Lily2.surface,
                    borderWidth: 1,
                    borderColor: Lily2.hairline,
                    borderRadius: 24,
                    padding: 18,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      lineHeight: 24,
                      fontFamily: LilyFonts.sans,
                      color: Lily2.textChip,
                    }}
                  >
                    {summary
                      ? decodeURIComponent(summary)
                      : 'Detailed summary will be available soon.'}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={talkAboutThis}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  style={{
                    marginTop: 22,
                    height: 52,
                    borderRadius: 100,
                    backgroundColor: Lily2.cta,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 14.5, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
                    Talk about this
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      )}
    </View>
  );
}
