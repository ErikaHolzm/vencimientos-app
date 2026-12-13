import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ApiError } from "../api/client";
import { AuthLayout, authStyles } from "../components/AuthLayout";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { PasswordChecklist } from "../components/PasswordChecklist";
import { isStrongPassword } from "../lib/passwordRules";
import {
  isPlausibleEmail,
  isValidName,
  MAX_NAME,
  nameProblem,
  normalizeName,
} from "../lib/signupRules";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../state/AuthContext";

type Props = NativeStackScreenProps<RootStackParamList, "Auth">;

export function AuthScreen({ navigation }: Props) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState("");
  // Los avisos de email y confirmación aparecen recién al salir del campo, no mientras se escribe.
  const [emailTouched, setEmailTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";
  const emailOk = isPlausibleEmail(email);
  const passwordsMatch = confirm.length > 0 && confirm === password;
  // Al registrarse se piden nombre, email con forma válida, contraseña segura y repetida igual.
  // Al ingresar alcanza con que no estén vacíos.
  const canSubmit = isRegister
    ? isValidName(name) &&
      emailOk &&
      isStrongPassword(password) &&
      passwordsMatch
    : email.trim().length > 0 && password.length > 0;

  const emailHint =
    isRegister && emailTouched && email.trim().length > 0 && !emailOk
      ? "Revisá el email: parece incompleto"
      : null;
  const confirmHint =
    confirm.length === 0
      ? null
      : passwordsMatch
        ? "Las contraseñas coinciden"
        : "Las contraseñas no coinciden";

  const submit = async () => {
    setError(null);
    setBusy(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      if (isRegister) {
        await register(normalizeName(name), cleanEmail, password);
        setBusy(false);
        navigation.navigate("VerifyEmail", { email: cleanEmail });
      } else {
        await login(cleanEmail, password);
      }
    } catch (err) {
      setBusy(false);
      // Contraseña correcta pero email sin confirmar: el servidor ya mandó un código nuevo.
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        navigation.navigate("VerifyEmail", { email: cleanEmail });
        return;
      }
      setError(
        err instanceof ApiError ? err.message : "Ocurrió un error inesperado.",
      );
    }
  };

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError(null);
    setConfirm("");
    setEmailTouched(false);
  };

  return (
    <AuthLayout
      title="Vencimientos"
      subtitle={
        isRegister
          ? "Creá tu cuenta para guardar tus recordatorios. Te vamos a mandar un código para confirmar tu email."
          : "Ingresá para ver tus recordatorios."
      }
    >
      <View style={authStyles.form}>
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
          placeholder={
            isRegister ? "Elegí una contraseña segura" : "Tu contraseña"
          }
          password
          autoCapitalize="none"
          autoCorrect={false}
          textContentType={isRegister ? "newPassword" : "password"}
          autoComplete={isRegister ? "new-password" : "current-password"}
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
              hintTone={passwordsMatch ? "ok" : "error"}
              onSubmitEditing={() => canSubmit && void submit()}
            />
          </>
        ) : null}

        {error ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {error}
          </Text>
        ) : null}

        <Button
          label={isRegister ? "Crear cuenta" : "Ingresar"}
          onPress={() => void submit()}
          disabled={!canSubmit}
          loading={busy}
        />
        {!isRegister ? (
          <Pressable
            onPress={() =>
              navigation.navigate("ForgotPassword", { email: email.trim() })
            }
            accessibilityRole="button"
            style={authStyles.link}
          >
            <Text style={[authStyles.linkText, authStyles.linkStrong]}>
              ¿Olvidaste tu contraseña?
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={switchMode}
        accessibilityRole="button"
        style={authStyles.link}
      >
        <Text style={authStyles.linkText}>
          {isRegister ? "¿Ya tenés cuenta? " : "¿Todavía no tenés cuenta? "}
          <Text style={authStyles.linkStrong}>
            {isRegister ? "Ingresá" : "Registrate"}
          </Text>
        </Text>
      </Pressable>
    </AuthLayout>
  );
}
