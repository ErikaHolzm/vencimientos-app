import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../api/client';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { PasswordChecklist } from '../components/PasswordChecklist';
import { isStrongPassword } from '../lib/passwordRules';
import { isPlausibleEmail, isValidName, MAX_NAME, nameProblem, normalizeName } from '../lib/signupRules';
import { useAuth } from '../state/AuthContext';
import { colors, fonts } from '../theme';

export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState('');
  // Los avisos de email y confirmación aparecen recién al salir del campo, no mientras se escribe.
  const [emailTouched, setEmailTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';
  const emailOk = isPlausibleEmail(email);
  const passwordsMatch = confirm.length > 0 && confirm === password;
  // Al registrarse se piden nombre, email con forma válida, contraseña segura y repetida igual.
  // Al ingresar alcanza con que no estén vacíos.
  const canSubmit = isRegister
    ? isValidName(name) && emailOk && isStrongPassword(password) && passwordsMatch
    : email.trim().length > 0 && password.length > 0;

  const emailHint = isRegister && emailTouched && email.trim().length > 0 && !emailOk ? 'Revisá el email: parece incompleto' : null;
  const confirmHint =
    confirm.length === 0 ? null : passwordsMatch ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden';

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (isRegister) await register(normalizeName(name), email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(isRegister ? 'login' : 'register');
    setError(null);
    setConfirm('');
    setEmailTouched(false);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Vencimientos</Text>
          <Text style={styles.subtitle}>
            {isRegister
              ? 'Creá tu cuenta para guardar tus recordatorios.'
              : 'Ingresá para ver tus recordatorios.'}
          </Text>
        </View>

        <View style={styles.form}>
          {isRegister ? (
            <Field
              label="Nombre"
              value={name}
              onChangeText={setName}
              placeholder="Cómo querés que te llamemos"
              autoCapitalize="words"
              autoCorrect={false}
              textContentType="name"
              autoComplete="name"
              maxLength={MAX_NAME + 10}
              hint={nameProblem(name)}
            />
          ) : null}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="nombre@ejemplo.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            onBlur={() => setEmailTouched(true)}
            hint={emailHint}
          />
          <Field
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            placeholder={isRegister ? 'Elegí una contraseña segura' : 'Tu contraseña'}
            password
            autoCapitalize="none"
            autoCorrect={false}
            textContentType={isRegister ? 'newPassword' : 'password'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            onSubmitEditing={() => !isRegister && canSubmit && void submit()}
          />
          {isRegister ? (
            <>
              <PasswordChecklist password={password} />
              <Field
                label="Repetí la contraseña"
                value={confirm}
                onChangeText={setConfirm}
                placeholder="Para confirmar que la escribiste bien"
                password
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                autoComplete="new-password"
                hint={confirmHint}
                hintTone={passwordsMatch ? 'ok' : 'error'}
                onSubmitEditing={() => canSubmit && void submit()}
              />
            </>
          ) : null}

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}

          <Button
            label={isRegister ? 'Crear cuenta' : 'Ingresar'}
            onPress={() => void submit()}
            disabled={!canSubmit}
            loading={busy}
          />
        </View>

        <Pressable onPress={switchMode} accessibilityRole="button" style={styles.switch}>
          <Text style={styles.switchText}>
            {isRegister ? '¿Ya tenés cuenta? ' : '¿Todavía no tenés cuenta? '}
            <Text style={styles.switchLink}>{isRegister ? 'Ingresá' : 'Registrate'}</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { paddingHorizontal: 24, gap: 36 },
  header: { gap: 8 },
  title: { fontFamily: fonts.extrabold, fontSize: 34, letterSpacing: -0.5, color: colors.ink },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.muted },
  form: { gap: 20 },
  error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.danger },
  switch: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  switchText: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  switchLink: { fontFamily: fonts.bold, color: colors.primary },
});
