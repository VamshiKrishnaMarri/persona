import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Chip, TextField, spacing } from '@persona/ui';
import type { VerifyWardrobeItemInput } from '../../api/wardrobe-api';
import {
  CATEGORIES,
  COLOR_FAMILIES,
  FORMALITIES,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  prettyLabel,
} from '../../attributes';
import type { ExtractedAttributes } from '../use-garment-capture';

function Field({ label, children }: { label: string; children: React.ReactNode }): JSX.Element {
  return (
    <View style={styles.field}>
      <AppText size={12} weight="medium" tone="secondary" tracking={0.5}>
        {label.toUpperCase()}
      </AppText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/**
 * Editable review of the AI-suggested garment attributes. Every detected
 * attribute can be changed (single-select chips for enums, multi-select for
 * seasons/occasions, text for name/subcategory) before saving. Emits the current
 * confirmed payload via `onChange`; detailed colours/materials are preserved
 * as detected (edited later in Garment Details).
 */
export function AttributeEditor({
  initial,
  initialName,
  onChange,
}: {
  initial: ExtractedAttributes;
  initialName?: string;
  onChange: (payload: VerifyWardrobeItemInput) => void;
}): JSX.Element {
  const [name, setName] = useState(
    initialName ??
      (initial.subcategory?.value !== undefined ? prettyLabel(initial.subcategory.value) : ''),
  );
  const [category, setCategory] = useState<string>(initial.category?.value ?? 'other');
  const [subcategory, setSubcategory] = useState(initial.subcategory?.value ?? '');
  const [pattern, setPattern] = useState<string | undefined>(initial.pattern?.value);
  const [formality, setFormality] = useState<string | undefined>(initial.formality?.value);
  const [colorFamily, setColorFamily] = useState<string | undefined>(
    initial.primaryColorFamily?.value,
  );
  const [seasons, setSeasons] = useState<string[]>(initial.seasons?.value ?? []);
  const [occasions, setOccasions] = useState<string[]>(initial.occasions?.value ?? []);

  useEffect(() => {
    onChange({
      name: name.trim() !== '' ? name.trim() : undefined,
      category: category as VerifyWardrobeItemInput['category'],
      subcategory: subcategory.trim() !== '' ? subcategory.trim() : undefined,
      pattern,
      formality,
      primaryColorFamily: colorFamily,
      seasons,
      occasions,
      colors: initial.colors?.value?.map((c) => ({ family: c.family, name: c.name, hex: c.hex })),
      materials: initial.materials?.value?.map((m) => ({ name: m.name, percentage: m.percentage })),
    });
  }, [
    name,
    category,
    subcategory,
    pattern,
    formality,
    colorFamily,
    seasons,
    occasions,
    initial,
    onChange,
  ]);

  const toggle =
    (list: string[], set: (v: string[]) => void) =>
    (value: string): void =>
      set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <View style={styles.wrap}>
      <TextField label="Name" value={name} onChangeText={setName} placeholder="Garment name" />
      <Field label="Category">
        {CATEGORIES.map((c) => (
          <Chip
            key={c}
            label={prettyLabel(c)}
            selected={category === c}
            onPress={() => setCategory(c)}
          />
        ))}
      </Field>
      <TextField
        label="Subcategory"
        value={subcategory}
        onChangeText={setSubcategory}
        placeholder="e.g. oxford shirt"
      />
      <Field label="Primary colour">
        {COLOR_FAMILIES.map((c) => (
          <Chip
            key={c}
            label={prettyLabel(c)}
            selected={colorFamily === c}
            onPress={() => setColorFamily(c)}
          />
        ))}
      </Field>
      <Field label="Pattern">
        {PATTERNS.map((p) => (
          <Chip
            key={p}
            label={prettyLabel(p)}
            selected={pattern === p}
            onPress={() => setPattern(p)}
          />
        ))}
      </Field>
      <Field label="Formality">
        {FORMALITIES.map((f) => (
          <Chip
            key={f}
            label={prettyLabel(f)}
            selected={formality === f}
            onPress={() => setFormality(f)}
          />
        ))}
      </Field>
      <Field label="Seasons">
        {SEASONS.map((s) => (
          <Chip
            key={s}
            label={prettyLabel(s)}
            selected={seasons.includes(s)}
            onPress={() => toggle(seasons, setSeasons)(s)}
          />
        ))}
      </Field>
      <Field label="Occasions">
        {OCCASIONS.map((o) => (
          <Chip
            key={o}
            label={prettyLabel(o)}
            selected={occasions.includes(o)}
            onPress={() => toggle(occasions, setOccasions)(o)}
          />
        ))}
      </Field>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
