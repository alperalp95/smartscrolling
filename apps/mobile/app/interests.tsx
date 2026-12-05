import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { InterestTile } from '../components/onboarding/interest-tile';
import { Button } from '../components/ui/button';
import { GradientButton } from '../components/ui/gradient';
import { IconButton } from '../components/ui/icon-button';
import { Screen } from '../components/ui/screen';
import { TopBar } from '../components/ui/top-bar';
import { showDialog } from '../src/lib/dialog';
import { INTEREST_CATEGORIES, type InterestKey } from '../src/lib/interests';
import { haptic, useEnterStyle } from '../src/lib/motion';
import { updateUserInterests } from '../src/lib/userPreferences';
import { useAuthStore } from '../src/store/authStore';
import { useFeedStore } from '../src/store/feedStore';
import { useOnboardingStore } from '../src/store/onboardingStore';
import { colors, space, type } from '../src/theme';
import { motion } from '../src/theme/motion';

const COLUMNS = 2;

const ROWS = INTEREST_CATEGORIES.reduce<(typeof INTEREST_CATEGORIES)[number][][]>(
  (rows, category, index) => {
    if (index % COLUMNS === 0) rows.push([]);
    rows[rows.length - 1].push(category);
    return rows;
  },
  [],
);

export default function InterestsScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isSettings = mode === 'settings';
  const user = useAuthStore((state) => state.user);
  const storedInterests = useOnboardingStore((state) => state.selectedInterests);
  const setSelectedInterests = useOnboardingStore((state) => state.setSelectedInterests);
  const completeInterestPicker = useOnboardingStore((state) => state.completeInterestPicker);
  const [selected, setSelected] = useState<InterestKey[]>(storedInterests);
  const [isSaving, setIsSaving] = useState(false);

  const count = selected.length;
  const titleEnter = useEnterStyle(0);
  const subtitleEnter = useEnterStyle(1);

  function toggle(key: InterestKey) {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  function skip() {
    completeInterestPicker();
    router.replace('/');
  }

  function commitLocally() {
    const unchanged =
      selected.length === storedInterests.length &&
      selected.every((key) => storedInterests.includes(key));
    setSelectedInterests(selected);
    completeInterestPicker();
    if (isSettings && unchanged) return;
    void useFeedStore.getState().applyInterestsChange();
  }

  async function save() {
    if (!count || isSaving) return;
    if (!isSettings) {
      commitLocally();
      haptic.success();
      if (user) {
        updateUserInterests(user.id, selected).catch((error) => {
          console.warn('İlgi alanları hesaba kaydedilemedi', error);
        });
      }
      router.replace('/');
      return;
    }
    setIsSaving(true);
    try {
      if (user) await updateUserInterests(user.id, selected);
    } catch (error) {
      setIsSaving(false);
      showDialog({
        title: 'Kaydedilemedi',
        message:
          error instanceof Error ? error.message : 'İlgi alanları kaydedilirken bir hata oluştu.',
      });
      return;
    }
    commitLocally();
    setIsSaving(false);
    haptic.success();
    router.back();
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={s.root} testID="interests-screen">
        <TopBar
          left={
            isSettings ? (
              <IconButton
                name="chevron-back"
                onPress={() => router.back()}
                accessibilityLabel="Geri"
                testID="interests-back"
              />
            ) : undefined
          }
          right={
            isSettings ? undefined : (
              <Button variant="ghost" label="Atla" onPress={skip} testID="interests-skip" />
            )
          }
        />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
          <Reanimated.View style={titleEnter}>
            <Text style={s.title} accessibilityRole="header">
              Neyi merak ediyorsun?
            </Text>
          </Reanimated.View>
          <Reanimated.View style={subtitleEnter}>
            <Text style={s.subtitle}>
              Akışın seçtiğin alanlarla başlasın. İstediğin zaman Ayarlar'dan değiştirebilirsin.
            </Text>
          </Reanimated.View>
          <View style={s.grid}>
            {ROWS.map((row) => (
              <View key={row[0].key} style={s.row}>
                {row.map((category) => (
                  <InterestTile
                    key={category.key}
                    enterIndex={2 + INTEREST_CATEGORIES.indexOf(category)}
                    label={category.label}
                    icon={category.icon}
                    selected={selected.includes(category.key)}
                    onPress={() => toggle(category.key)}
                    testID={`interest-tile-${category.key}`}
                  />
                ))}
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={s.footer}>
          <Reanimated.Text
            key={count ? 'some' : 'none'}
            entering={FadeIn.duration(motion.duration.fast)}
            style={s.count}
          >
            {count ? `${count} alan seçildi` : 'En az bir alan seç'}
          </Reanimated.Text>
          <GradientButton
            label={isSettings ? 'Kaydet' : 'Başla'}
            onPress={() => void save()}
            disabled={!count || isSaving}
            testID={isSettings ? 'interests-save' : 'interests-start'}
          />
        </View>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: space.screen, paddingBottom: space.lg },
  title: { ...type.cardTitle, color: colors.text },
  subtitle: { ...type.body, color: colors.textSecondary, marginTop: space.sm },
  grid: { marginTop: space.xxl, gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  footer: { paddingHorizontal: space.screen, paddingBottom: space.lg, gap: space.md },
  count: { ...type.caption, color: colors.textSecondary, textAlign: 'center' },
});
