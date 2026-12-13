import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { passwordChecks } from '../lib/passwordRules';
import { colors, fonts } from '../theme';

const OK_COLOR = '#067647';

/** Lista de requisitos de la contraseña que se van tildando mientras la persona escribe. */
export function PasswordChecklist({ password }: { password: string }) {
  return (
    <View style={styles.list} accessibilityLabel="Requisitos de la contraseña">
      {passwordChecks(password).map((check) => (
        <View key={check.key} style={styles.row}>
          <Feather
            name={check.ok ? 'check-circle' : 'circle'}
            size={16}
            color={check.ok ? OK_COLOR : colors.disabled}
          />
          <Text style={[styles.text, check.ok && styles.textOk]}>{check.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  textOk: { color: OK_COLOR, fontFamily: fonts.semibold },
});
