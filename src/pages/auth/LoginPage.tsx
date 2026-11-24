import { useEffect, useState } from 'react';
import {
  Form,
  Link,
  redirect,
  useActionData,
  useNavigation,
  useSearchParams,
  type ActionFunction,
  type LoaderFunction,
} from 'react-router';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { TextField } from '../../components/TextField.tsx';
import { actionError, field, safeRedirect, type ActionError } from '../../lib/forms.ts';
import styles from '../pages.module.css';

/** Quem já entrou não precisa da tela de login. */
export function loginLoader(session: Session): LoaderFunction {
  return async ({ request }) => {
    await session.ready();
    if (!session.isAuthenticated()) return null;
    return redirect(safeRedirect(new URL(request.url).searchParams.get('voltar')));
  };
}

/** Req. 20 e 22: entra e volta para onde estava (`?voltar=`). */
export function loginAction(session: Session): ActionFunction {
  return async ({ request }) => {
    const form = await request.formData();
    try {
      await session.login(field(form, 'email').trim(), field(form, 'password'));
    } catch (error) {
      return actionError(error);
    }
    return redirect(safeRedirect(new URL(request.url).searchParams.get('voltar')));
  };
}

/** Depois de um bloqueio, o botão espera um pouco para a pessoa ler o aviso. */
const BLOCK_PAUSE_MS = 5000;

export function LoginPage() {
  const result = useActionData() as ActionError | undefined;
  const navigation = useNavigation();
  const [searchParams] = useSearchParams();
  const [paused, setPaused] = useState(false);
  const code = result?.error.code;

  useEffect(() => {
    if (code !== 'LOGIN_BLOCKED' && code !== 'RATE_LIMITED') return;
    setPaused(true);
    const timer = setTimeout(() => setPaused(false), BLOCK_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [result, code]);

  const submitting = navigation.state === 'submitting';
  const voltar = searchParams.get('voltar');

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Entrar</Kicker>
        <h1>Bem-vindo de volta</h1>
        <p className={styles.lead}>Use o e-mail e a senha do seu cadastro no Vagou.</p>
      </div>

      {voltar && !result && <Alert tone="info">Entre para continuar.</Alert>}
      {result && <Alert>{result.error.message}</Alert>}

      <Form method="post" className={styles.stack} replace>
        <TextField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          required
          error={result?.error.fields.email}
        />
        <TextField
          label="Senha"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          required
          error={result?.error.fields.password}
        />
        <Button type="submit" disabled={submitting || paused}>
          {submitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </Form>

      <p className={styles.center}>
        <Link to="/esqueci-senha">Esqueci minha senha</Link>
      </p>
      <p className={styles.note}>
        Ainda não tem conta? Use o QR Code do seu condomínio ou o convite que o síndico enviou.
      </p>
    </div>
  );
}
