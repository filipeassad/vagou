import {
  Link,
  useFetcher,
  useLoaderData,
  type ActionFunction,
  type LoaderFunction,
} from 'react-router';
import { request } from '../../api/client.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { TextField } from '../../components/TextField.tsx';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { requireManager } from '../../lib/me.ts';
import styles from '../pages.module.css';

type LoaderData = { email: string | null };

export function frontDeskLoader(session: Session): LoaderFunction {
  return async ({ request: req, params }) => {
    await requireManager(session, req, params.cid);
    const access = await request(
      session.api.GET('/v1/condominiums/{cid}/front-desk', {
        params: { path: { cid: params.cid! } },
      }),
    );
    return { email: access.email } satisfies LoaderData;
  };
}

type Result = ActionError | { saved: string };

/** Req. 4: o síndico cria ou troca o acesso da portaria (e-mail e senha). */
export function frontDeskAction(session: Session): ActionFunction {
  return async ({ request: req, params }) => {
    const form = await req.formData();
    try {
      const access = await request(
        session.api.PUT('/v1/condominiums/{cid}/front-desk', {
          params: { path: { cid: params.cid! } },
          body: { email: field(form, 'email').trim(), password: field(form, 'password') },
        }),
      );
      return { saved: access.email ?? '' } satisfies Result;
    } catch (error) {
      return actionError(error);
    }
  };
}

export function FrontDeskPage() {
  const { email } = useLoaderData() as LoaderData;
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== 'idle';
  const data = fetcher.data;
  const error = data && 'error' in data ? data.error : null;

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Portaria</Kicker>
        <h1>Acesso da portaria</h1>
        <p className={styles.lead}>
          Uma conta própria da portaria, separada da sua. Ela só consulta passes: não reserva nem
          anuncia vagas e não vê CPF nem valores.
        </p>
      </div>

      <Card>
        {email ? (
          <p>
            Acesso atual: <strong>{email}</strong>
          </p>
        ) : (
          <p>A portaria ainda não tem acesso.</p>
        )}
      </Card>

      {data && 'saved' in data && (
        <Alert tone="ok">
          Acesso salvo para {data.saved}. Passe o e-mail e a senha para a portaria pessoalmente.
        </Alert>
      )}
      {error && <Alert>{error.message}</Alert>}

      {/* A chave muda depois de salvar: a senha digitada não fica no campo. */}
      <fetcher.Form
        method="post"
        className={styles.stack}
        key={data && 'saved' in data ? data.saved : 'form'}
      >
        <Card className={styles.stack}>
          <TextField
            label="E-mail da portaria"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            defaultValue={email ?? ''}
            maxLength={254}
            required
            error={error?.fields.email}
          />
          <TextField
            label="Senha da portaria"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
            hint="Mínimo de 8 caracteres. Trocar o e-mail ou a senha desconecta a portaria."
            error={error?.fields.password}
          />
        </Card>
        <Button type="submit" disabled={busy}>
          {busy ? 'Salvando…' : email ? 'Trocar acesso' : 'Criar acesso'}
        </Button>
      </fetcher.Form>

      <Link to="../condominio" relative="path" className={styles.buttonLinkSecondary}>
        Voltar
      </Link>
    </div>
  );
}
