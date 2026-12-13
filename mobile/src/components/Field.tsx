import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, radius } from '../theme';

interface Props extends Omit<TextInputProps, 'style' | 'secureTextEntry'> {
  label: string;
  /** Campo de contraseña: se oculta lo escrito y aparece un botón para mostrarlo. */
  password?: boolean;
  /** Mensaje debajo del campo (por ejemplo, un error de validación). */
  hint?: string | null;
  hintTone?: 'error' | 'ok';
}

/** Campo de texto con etiqueta. 16 pt de fuente evita que iOS haga zoom al enfocar. */
export function Field({ label, password = false, hint, hintTone = 'error', ...inputProps }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.disabled}
          style={[styles.input, password && styles.inputWithButton]}
          secureTextEntry={password && !visible}
          {...inputProps}
        />
        {password ? (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
            hitSlop={6}
            style={styles.eye}
          >
            <Feather name={visible ? 'eye-off' : 'eye'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {hint ? (
        <Text style={[styles.hint, hintTone === 'ok' ? styles.hintOk : styles.hintError]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  inputRow: { justifyContent: 'center' },
  input: {
    height: 56,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.surface,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
  },
  inputWithButton: { paddingRight: 56 },
  eye: { position: 'absolute', right: 6, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: fonts.semibold, fontSize: 13 },
  hintError: { color: colors.danger },
  hintOk: { color: '#067647' },
});
