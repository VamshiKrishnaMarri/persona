import {
  Briefcase,
  Coffee,
  Dumbbell,
  Heart,
  PartyPopper,
  Plane,
  type LucideIcon,
} from 'lucide-react-native';
import type { StyleOccasion } from '@persona/types';

/** Presentation metadata for each occasion — icon + a one-line stylist cue. */
export interface OccasionMeta {
  readonly key: StyleOccasion;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly cue: string;
}

export const OCCASIONS: readonly OccasionMeta[] = [
  { key: 'office', label: 'Office', icon: Briefcase, cue: 'Polished & professional' },
  { key: 'casual', label: 'Casual', icon: Coffee, cue: 'Easy everyday wear' },
  { key: 'date', label: 'Date', icon: Heart, cue: 'Elevated & expressive' },
  { key: 'party', label: 'Party', icon: PartyPopper, cue: 'Bolder, with personality' },
  { key: 'travel', label: 'Travel', icon: Plane, cue: 'Comfortable & practical' },
  { key: 'gym', label: 'Gym', icon: Dumbbell, cue: 'Functional & ready to move' },
];
