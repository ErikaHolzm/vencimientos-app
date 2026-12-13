import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError } from '../api/client';
import { authApi } from '../api';
import { AuthLayout, authStyles } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { ResendCode } from '../components/ResendCode';
import { cleanCode, CODE_LENGTH } from '../lib/signupRules';
import type { RootStackParamList } from '../navigation';
import { useAuth } from '../state/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'VerifyEmail'>;

/** Después de registrarse (o de intentar entrar sin haber confirmado): pide el código que llegó al email. */
export function VerifyEmailScreen({ navigation, route }: Props) {
  const { email } = route.params;
  const { verifyEmail } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSubmit = code.length === CODE_LENGTH;

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    setBusy(true);
    try {
      await verifyEmail(email, code);
      // Con la sesión abierta, la navegación pasa sola a la pantalla principal.
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Revisá tu email"
      subtitle={
        <>
          Te mandamos un código de 6 números a <Text style={authStyles.emphasis}>{email}</Text>. Puede tardar un
          minuto; si no lo ves, revisá la carpeta de spam.
        </>
      }
      onBack={() => navigation.goBack()}
    >
      <View style={authStyles.form}>
        <Field
          label="Código"
          value={code}
          onChangeText={(text) => setCode(cleanCode(text))}
          placeholder="123456"
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH + 4}
          autoFocus
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {error}
          </Text>
        ) : null}
        <Button label="Confirmar email" onPress={() => void submit()} disabled={!canSubmit} loading={busy} />
      </View>
      <ResendCode onResend={() => authApi.resendVerification(email)} />
    </AuthLayout>
  );
}
