import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { authApi } from '../api';
import { ApiError } from '../api/client';
import { AuthLayout, authStyles } from '../components/AuthLayout';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { PasswordChecklist } from '../components/PasswordChecklist';
import { ResendCode } from '../components/ResendCode';
import { isStrongPassword } from '../lib/passwordRules';
import { cleanCode, CODE_LENGTH } from '../lib/signupRules';
import type { RootStackParamList } from '../navigation';
import { useAuth } from '../state/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ResetPassword'>;

/** Código del email + contraseña nueva. Al terminar, la sesión queda abierta. */
export function ResetPasswordScreen({ navigation, route }: Props) {
  const { email } = route.params;
  const { resetPassword } = useAuth();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const passwordsMatch = confirm.length > 0 && confirm === password;
  const canSubmit = code.length === CODE_LENGTH && isStrongPassword(password) && passwordsMatch;
  const confirmHint =
    confirm.length === 0 ? null : passwordsMatch ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden';

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    setBusy(true);
    try {
      await resetPassword(email, code, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Nueva contraseña"
      subtitle={
        <>
          Si <Text style={authStyles.emphasis}>{email}</Text> tiene una cuenta, le llegó un código de 6 números. Puede
          tardar un minuto; revisá también la carpeta de spam.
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
        />
        <Field
          label="Contraseña nueva"
          value={password}
          onChangeText={setPassword}
          placeholder="Elegí una contraseña segura"
          password
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
        />
        <PasswordChecklist password={password} />
        <Field
          label="Repetí la contraseña"
          value={confirm}
          onChangeText={setConfirm}
          password
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          hint={confirmHint}
          hintTone={passwordsMatch ? 'ok' : 'error'}
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {error}
          </Text>
        ) : null}
        <Button label="Cambiar contraseña" onPress={() => void submit()} disabled={!canSubmit} loading={busy} />
      </View>
      <ResendCode onResend={() => authApi.forgotPassword(email)} />
    </AuthLayout>
  );
}
