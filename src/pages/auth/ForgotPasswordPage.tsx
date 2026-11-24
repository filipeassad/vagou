import { Form, Link, useActionData, useNavigation, type ActionFunction } from 'react-router';
import { request } from '../../api/client.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { TextField } from '../../components/TextField.tsx';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import styles from '../pages.module.css';

type Result = ActionError | { sent: true };

/**
 * Req. 21. A API responde igual exista o e-mail ou não; a tela também (não revela quem
 * tem conta).
 */
export function forgotPasswordAction(session: Session): ActionFunction {
  return async ({ request: req }) => {
    const form = await req.formData();
    try {
      await request(
        session.api.POST('/v1/auth/forgot-password', {
          body: { email: field(form, 'email').trim() },
        }),
      );
    } catch (error) {
      return actionError(error);
    }
    return { sent: true } satisfies Result;
  };
}

export function ForgotPasswordPage() {
  const result = useActionData() as Result | undefined;
  const submitting = useNavigation().state === 'submitting';
  const error = result && 'error' in result ? result.error : null;

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Esqueci minha senha</Kicker>
        <h1>Vamos criar uma senha nova</h1>
        <p className={styles.lead}>Informe o e-mail do seu cadastro e enviaremos um link.</p>
      </div>

      {result && 'sent' in result ? (
        <>
          <Alert tone="ok">
            Se houver uma conta com esse e-mail, o link já está a caminho. Confira a caixa de
            entrada e o spam; o link vale por 30 minutos.
          </Alert>
          <p className={styles.note}>Não chegou? Espere um minuto antes de pedir de novo.</p>
        </>
      ) : (
        <>
          {error && <Alert>{error.message}</Alert>}
          <Form method="post" className={styles.stack}>
            <TextField
              label="E-mail"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              required
              error={error?.fields.email}
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Enviando…' : 'Enviar link'}
            </Button>
          </Form>
        </>
      )}

      <p className={styles.center}>
        <Link to="/entrar">Voltar para o login</Link>
      </p>
    </div>
  );
}
