import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { spacing } from '../theme/tokens';

type Gap = keyof typeof spacing;
type Align = 'flex-start' | 'center' | 'flex-end' | 'stretch' | 'baseline';
type Justify =
  'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly';

export interface FlexProps {
  children?: ReactNode;
  gap?: Gap;
  align?: Align;
  justify?: Justify;
  wrap?: boolean;
  flex?: number;
  style?: ViewStyle;
}

function flexStyle(direction: 'row' | 'column', p: FlexProps): ViewStyle {
  return {
    flexDirection: direction,
    gap: p.gap !== undefined ? spacing[p.gap] : undefined,
    alignItems: p.align,
    justifyContent: p.justify,
    flexWrap: p.wrap === true ? 'wrap' : undefined,
    flex: p.flex,
  };
}

/** Horizontal flex row with token gap. */
export function Row(p: FlexProps): JSX.Element {
  return <View style={[flexStyle('row', p), p.style]}>{p.children}</View>;
}

/** Vertical flex column with token gap. */
export function Column(p: FlexProps): JSX.Element {
  return <View style={[flexStyle('column', p), p.style]}>{p.children}</View>;
}

/** Vertical stack — a Column that defaults to a comfortable gap. */
export function Stack(p: FlexProps): JSX.Element {
  return <Column {...p} gap={p.gap ?? 'md'} />;
}

/** Fixed gap (by token) or a flexible spacer that pushes siblings apart. */
export function Spacer({ size = 'md', flex = false }: { size?: Gap; flex?: boolean }): JSX.Element {
  return <View style={flex ? { flex: 1 } : { width: spacing[size], height: spacing[size] }} />;
}

/** Page content container — standard horizontal page padding. */
export function Container({
  children,
  style,
}: {
  children?: ReactNode;
  style?: ViewStyle;
}): JSX.Element {
  return <View style={[{ flex: 1, paddingHorizontal: spacing.lg }, style]}>{children}</View>;
}
