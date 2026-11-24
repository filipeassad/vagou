import { useEffect, useState } from 'react';
import {
  Form,
  Link,
  useActionData,
  useLocation,
  useNavigate,
  useNavigation,
  type ActionFunction,
} from 'react-router';
import { request } from '../../api/client.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { TextField } from '../../components/TextField.tsx';
import { actionError, field, tokenFromHash, type ActionError } from '../../lib/forms.ts';
import styles from '../pages.module.css';

type Result = ActionError | { done: true };

/** Req. 21 (redefinir) e req. 1 (síndico define a primeira senha): mesma rota da API. */
export function resetPasswordAction(session: Session): ActionFunction {
  return async ({ request: req }) => {
    const form = await req.formData();
    try {
      await request(
        session.api.POST('/v1/auth/reset-password', {
          body: { token: field(form, 'token'), password: field(form, 'password') },
        }),
      );
    } catch (error) {
      return actionError(error);
    }
    return { done: true } satisfies Result;
  };
}

const texts = {
  reset: {
    kicker: 'Senha nova',
    title: 'Crie uma senha nova',
    done: 'Senha alterada. Por segurança, saímos da sua conta em todos os aparelhos.',
  },
  set: {
    kicker: 'Primeiro acesso',
    title: 'Defina a sua senha',
    done: 'Senha definida. Agora é só entrar com o seu e-mail.',
  },
} as const;

/**
 * `/redefinir-senha#token=...` e `/definir-senha#token=...` (links dos e-mails). O token
 * sai da barra de endereço assim que a tela abre (W7) e vai escondido no formulário.
 */
export function ResetPasswordPage({ mode }: { mode: 'reset' | 'set' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => tokenFromHash(location.hash));
  const result = useActionData() as Result | undefined;
  const submitting = useNavigation().state === 'submitting';
  const text = texts[mode];

  useEffect(() => {
    if (location.hash) {
      navigate({ pathname: location.pathname, search: location.search }, { replace: true });
    }
  }, [location.hash, location.pathname, location.search, navigate]);

  if (result && 'done' in result) {
    return (
      <div className={styles.stack}>
        <div>
          <Kicker>{text.kicker}</Kicker>
          <h1>Tudo certo!</h1>
        </div>
        <Alert tone="ok">{text.done}</Alert>
        <Link to="/entrar" className={styles.buttonLink}>
          Entrar
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className={styles.stack}>
        <div>
          <Kicker>{text.kicker}</Kicker>
          <h1>Link incompleto</h1>
        </div>
        <Alert>
          Abra o link direto do e-mail, sem cortar o final. Se não der certo, peça um novo.
        </Alert>
        <Link to="/esqueci-senha" className={styles.buttonLink}>
          Pedir um novo link
        </Link>
      </div>
    );
  }

  const error = result && 'error' in result ? result.error : null;
  return (
    <div className={styles.stack}>
      <div>
        <Kicker>{text.kicker}</Kicker>
        <h1>{text.title}</h1>
      </div>

      {error && (
        <Alert>
          {error.message}
          {error.code === 'INVALID_RESET_TOKEN' && (
            <>
              {' '}
              <Link to="/esqueci-senha">Pedir um novo link</Link>
            </>
          )}
        </Alert>
      )}

      <Form method="post" className={styles.stack}>
        <input type="hidden" name="token" value={token} />
        <TextField
          label="Senha nova"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          hint="Mínimo de 8 caracteres. Uma frase fácil de lembrar funciona bem."
          error={error?.fields.password}
        />
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Salvando…' : 'Salvar senha'}
        </Button>
      </Form>
    </div>
  );
}
