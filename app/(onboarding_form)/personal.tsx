import { Lily2, LilyFonts } from '@/constants/lily';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { TouchableOpacity, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useOnboardingStore } from '../../state/onboardingStore';

const AGE_OPTIONS = ['Under 18', '18–24', '25–34', '35–44', '45+'];
const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];
const SUPPORT_OPTIONS = ['Just listen', 'Offer suggestions', 'Help me set goals'];

const TOTAL_STEPS = 7;

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>
      {children}
    </Text>
  );
}

function Chip({
  label,
  selected,
  onPress,
  width,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  width?: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        width: width as never,
        borderRadius: 14,
        paddingVertical: 13,
        paddingHorizontal: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: selected ? Lily2.text : Lily2.hairline,
        backgroundColor: Lily2.surface,
      }}
    >
      <Text
        style={{
          fontSize: 14,
          fontFamily: selected ? LilyFonts.sansMedium : LilyFonts.sans,
          color: selected ? Lily2.text : Lily2.textSecondary,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function PersonalDetails() {
  const router = useRouter();
  const setValue = useOnboardingStore((s) => s.setValue);

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [support, setSupport] = useState('');

  // Trimmed: without it a name of only spaces passed, and the server — which
  // now strips — would have stored an empty one.
  const trimmedName = name.trim();
  const isFormValid = !!(trimmedName && age && gender && support);

  function handleSelect(setter: (v: string) => void, value: string) {
    Haptics.selectionAsync();
    setter(value);
  }

  function handleContinue() {
    if (!isFormValid) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setValue('name', trimmedName);
    setValue('age', age);
    setValue('gender', gender);
    setValue('support_style', support);
    router.push('/(onboarding_form)/difficulty');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Lily2.ground }}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`Step 1 of ${TOTAL_STEPS}`}
        style={{ marginTop: 20, marginHorizontal: 22, height: 2, borderRadius: 1, backgroundColor: Lily2.hairline }}
      >
        <View style={{ width: `${100 / TOTAL_STEPS}%`, height: 2, borderRadius: 1, backgroundColor: Lily2.text }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 180 }}>
        <Text
          style={{
            fontFamily: LilyFonts.serif,
            fontSize: 34,
            lineHeight: 38,
            letterSpacing: -0.3,
            color: Lily2.text,
            paddingHorizontal: 24,
            paddingTop: 28,
            paddingBottom: 22,
          }}
        >
          Let’s get to know you a little.
        </Text>

        <View style={{ paddingHorizontal: 22, gap: 28 }}>
          {/* Name */}
          <View style={{ gap: 10 }}>
            <FieldLabel>Name</FieldLabel>
            <View
              style={{
                height: 54,
                borderRadius: 16,
                paddingHorizontal: 16,
                justifyContent: 'center',
                backgroundColor: Lily2.surface,
                borderWidth: 1,
                borderColor: Lily2.hairline,
              }}
            >
              <TextInput
                placeholder="What should I call you?"
                placeholderTextColor={Lily2.textGhost}
                value={name}
                onChangeText={setName}
                style={{
                  fontFamily: LilyFonts.sans,
                  fontSize: 15,
                  color: Lily2.text,
                  padding: 0,
                }}
              />
            </View>
          </View>

          {/* Age */}
          <View style={{ gap: 12 }}>
            <FieldLabel>Age</FieldLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {AGE_OPTIONS.map((opt) => (
                <Chip
                  key={opt}
                  label={opt}
                  width="31.5%"
                  selected={age === opt}
                  onPress={() => handleSelect(setAge, opt)}
                />
              ))}
            </View>
          </View>

          {/* Gender */}
          <View style={{ gap: 12 }}>
            <FieldLabel>Gender</FieldLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {GENDER_OPTIONS.map((opt) => (
                <Chip
                  key={opt}
                  label={opt}
                  width="48%"
                  selected={gender === opt}
                  onPress={() => handleSelect(setGender, opt)}
                />
              ))}
            </View>
          </View>

          {/* Support style */}
          <View style={{ gap: 12 }}>
            <FieldLabel>How can we best support you?</FieldLabel>
            <View style={{ gap: 8 }}>
              {SUPPORT_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  onPress={() => handleSelect(setSupport, opt)}
                  style={{
                    height: 54,
                    borderRadius: 16,
                    paddingHorizontal: 16,
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: support === opt ? Lily2.text : Lily2.hairline,
                    backgroundColor: Lily2.surface,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontFamily: support === opt ? LilyFonts.sansMedium : LilyFonts.sans,
                      color: support === opt ? Lily2.text : Lily2.textSecondary,
                    }}
                  >
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: Lily2.ground,
                    paddingTop: 18,
          paddingBottom: 30,
          paddingHorizontal: 22,
          alignItems: 'center',
          gap: 14,
        }}
      >
        <TouchableOpacity
          onPress={handleContinue}
          disabled={!isFormValid}
          style={{
            width: '100%',
            height: 54,
            borderRadius: 100,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: Lily2.cta,
            opacity: isFormValid ? 1 : 0.3,
          }}
          accessibilityRole="button"
          accessibilityLabel="Continue"
        >
          <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
            Continue
          </Text>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text
            style={{
              fontFamily: LilyFonts.sans,
              color: Lily2.textGhost,
              fontSize: 12,
              flexShrink: 1,
            }}
          >
            Your data is private and secure
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
