import { Rise } from '@/components/entry/parts';
import { Lily2, LilyFonts } from '@/constants/lily';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Shared onboarding step: progress dots, a serif question, a list of choices,
 * and an off-white continue pill. Used by every single- and multi-select step so the
 * screens stay identical apart from their copy.
 */
export function LilyChoiceStep({
  step,
  totalSteps = 7,
  question,
  options,
  selected,
  onSelect,
  multi = false,
  onNext,
  nextLabel = 'Next',
  busy = false,
  footnote,
}: {
  step: number;
  totalSteps?: number;
  question: string;
  options: string[];
  /** A string for single-select, an array for multi-select. */
  selected: string | string[];
  onSelect: (option: string) => void;
  multi?: boolean;
  onNext: () => void;
  nextLabel?: string;
  busy?: boolean;
  footnote?: string;
}) {
  const isSelected = (option: string) =>
    multi ? (selected as string[]).includes(option) : selected === option;

  const canContinue = multi ? (selected as string[]).length > 0 : !!selected;

  const handleSelect = (option: string) => {
    Haptics.selectionAsync();
    onSelect(option);
  };

  const handleNext = () => {
    if (!canContinue || busy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onNext();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Lily2.ground }}>
      {/* Progress — thin hairline bar */}
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`Step ${step} of ${totalSteps}`}
        style={{ marginTop: 20, marginHorizontal: 22, height: 2, borderRadius: 1, backgroundColor: Lily2.hairline }}
      >
        <View
          style={{
            width: `${(step / totalSteps) * 100}%`,
            height: 2,
            borderRadius: 1,
            backgroundColor: Lily2.text,
          }}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: 28,
          paddingBottom: 32,
        }}
      >
        <Rise>
          <Text
            style={{
              fontFamily: LilyFonts.serif,
              fontSize: 34,
              lineHeight: 38,
              letterSpacing: -0.3,
              color: Lily2.text,
              marginBottom: 26,
            }}
          >
            {question}
          </Text>
        </Rise>

        <View style={{ gap: 10 }}>
          {options.map((option) => {
            const on = isSelected(option);
            return (
              <Pressable
                key={option}
                onPress={() => handleSelect(option)}
                accessibilityRole={multi ? 'checkbox' : 'radio'}
                accessibilityState={multi ? { checked: on } : { selected: on }}
                style={({ pressed }) => ({
                  minHeight: 56,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 16,
                  paddingVertical: 14,
                  paddingHorizontal: 18,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: on ? Lily2.text : Lily2.hairline,
                  backgroundColor: pressed ? Lily2.surfaceRaised : Lily2.surface,
                })}
              >
                <Text
                  style={{
                    flex: 1,
                    fontSize: 15,
                    lineHeight: 22,
                    fontFamily: on ? LilyFonts.sansMedium : LilyFonts.sans,
                    color: on ? Lily2.text : Lily2.textSecondary,
                  }}
                >
                  {option}
                </Text>

                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: multi ? 6 : 10,
                    borderWidth: 1.5,
                    borderColor: on ? Lily2.text : 'rgba(255,255,255,0.22)',
                    backgroundColor: on ? Lily2.text : 'transparent',
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 }}>
        <Pressable
          onPress={handleNext}
          disabled={!canContinue || busy}
          accessibilityRole="button"
          accessibilityLabel={nextLabel}
          accessibilityState={{ disabled: !canContinue || busy }}
          style={({ pressed }) => ({
            height: 54,
            borderRadius: 100,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? Lily2.ctaPressed : Lily2.cta,
            opacity: !canContinue ? 0.3 : 1,
          })}
        >
          {busy ? (
            <ActivityIndicator color={Lily2.ctaText} />
          ) : (
            <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
              {nextLabel}
            </Text>
          )}
        </Pressable>

        {!!footnote && (
          <Text
            style={{
              textAlign: 'center',
              fontSize: 12,
              fontFamily: LilyFonts.sans,
              color: Lily2.textFaint,
              marginTop: 12,
            }}
          >
            {footnote}
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}
