import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { authApi } from '../api';
import { ApiError } from '../api/client';
import { AuthLayout, authStyles } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { isPlausibleEmail } from '../lib/signupRules';
import type { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

/** Pide el email y manda un código para elegir una contraseña nueva. */
export function ForgotPasswordScreen({ navigation, route }: Props) {
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSubmit = isPlausibleEmail(email);

  const submit = async () => {
    if (!canSubmit) return;
    const clean = email.trim().toLowerCase();
    setError(null);
    setBusy(true);
    try {
      // El servidor responde igual exista o no la cuenta: no se puede usar para averiguar qué emails están registrados.
      await authApi.forgotPassword(clean);
      navigation.navigate('ResetPassword', { email: clean });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Recuperar contraseña"
      subtitle="Escribí el email de tu cuenta y te mandamos un código para elegir una contraseña nueva."
      onBack={() => navigation.goBack()}
    >
      <View style={authStyles.form}>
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
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {error}
          </Text>
        ) : null}
        <Button label="Mandar código" onPress={() => void submit()} disabled={!canSubmit} loading={busy} />
      </View>
    </AuthLayout>
  );
}
