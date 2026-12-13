import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';

interface Props {
  title: string;
  subtitle: ReactNode;
  /** Si se pasa, muestra un botón para volver arriba a la izquierda. */
  onBack?: () => void;
  children: ReactNode;
}

/** Estructura común de las pantallas sin sesión: ingresar, registrarse, confirmar el email, recuperar la contraseña. */
export function AuthLayout({ title, subtitle, onBack, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + (onBack ? 8 : 56), paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver" style={styles.back}>
            <Feather name="chevron-left" size={22} color={colors.ink} />
          </Pressable>
        ) : null}
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const authStyles = StyleSheet.create({
  form: { gap: 20 },
  error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
  info: { fontFamily: fonts.semibold, fontSize: 14, color: '#067647' },
  link: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted, textAlign: 'center' },
  linkStrong: { fontFamily: fonts.bold, color: colors.primary },
  emphasis: { fontFamily: fonts.bold, color: colors.ink },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { paddingHorizontal: 24, gap: 36 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -12,
  },
  header: { gap: 8 },
  title: { fontFamily: fonts.extrabold, fontSize: 34, letterSpacing: -0.5, color: colors.ink },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.muted },
});
