import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { authStyles } from './AuthLayout';

/** El servidor no manda más de un email por minuto: el botón espera lo mismo antes de habilitarse. */
const COOLDOWN_SECONDS = 60;

interface Props {
  onResend: () => Promise<void>;
}

/** «Reenviar código», con cuenta regresiva. Empieza esperando porque el código se acaba de mandar. */
export function ResendCode({ onResend }: Props) {
  const [secondsLeft, setSecondsLeft] = useState(COOLDOWN_SECONDS);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const resend = async () => {
    setStatus('sending');
    try {
      await onResend();
      setStatus('sent');
      setSecondsLeft(COOLDOWN_SECONDS);
    } catch {
      setStatus('error');
    }
  };

  const waiting = secondsLeft > 0 || status === 'sending';
  return (
    <Pressable
      onPress={() => void resend()}
      disabled={waiting}
      accessibilityRole="button"
      accessibilityState={{ disabled: waiting }}
      style={authStyles.link}
    >
      <Text style={authStyles.linkText}>
        {status === 'sent' ? 'Te mandamos un código nuevo. ' : status === 'error' ? 'No se pudo reenviar. ' : '¿No te llegó? '}
        {status === 'sending' ? (
          <Text>Enviando…</Text>
        ) : waiting ? (
          <Text>Podés pedir otro en {secondsLeft} s</Text>
        ) : (
          <Text style={authStyles.linkStrong}>Reenviar código</Text>
        )}
      </Text>
    </Pressable>
  );
}
