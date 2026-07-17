import { View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen, Heading } from '@persona/ui';

/**
 * Placeholder landing screen proving the foundation renders end-to-end:
 * workspace UI package (@persona/ui), NativeWind styling, navigation, and safe
 * areas all wired. No product logic — that begins in Sprint 2.
 */
export function HomeScreen(): JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <Screen>
      <View className="flex-1 justify-center gap-3" style={{ paddingTop: insets.top }}>
        <Heading>Persona</Heading>
        <Text className="text-base text-ivory/60">
          Foundation ready. Soon: “What should I wear today?”
        </Text>
      </View>
    </Screen>
  );
}
