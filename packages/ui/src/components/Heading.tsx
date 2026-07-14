import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '../tokens';

export interface HeadingProps {
  /** Text to render. */
  children: string;
}

/**
 * Display-weight heading using the Persona type ramp. A primitive, not a
 * feature component — it carries styling only.
 */
export function Heading({ children }: HeadingProps): JSX.Element {
  return <Text style={styles.heading}>{children}</Text>;
}

const styles = StyleSheet.create({
  heading: {
    color: colors.onSurface,
    fontSize: typography.size.display,
    fontWeight: typography.weight.semibold,
  },
});
