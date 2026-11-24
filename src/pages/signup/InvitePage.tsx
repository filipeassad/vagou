import { useEffect, useState } from 'react';
import {
  Form,
  Link,
  redirect,
  useActionData,
  useFetcher,
  useLocation,
  useNavigate,
  useNavigation,
  type ActionFunction,
} from 'react-router';
import { ApiError, request } from '../../api/client.ts';
import type { paths } from '../../api/schema.d.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { TextField } from '../../components/TextField.tsx';
import { UnitTag } from '../../components/UnitTag.tsx';
import { formatDateTime } from '../../lib/dates.ts';
import { actionError, field, tokenFromHash, type ActionError } from '../../lib/forms.ts';
import { relationLabel } from '../../lib/me.ts';
import { useSession } from '../../session-context.tsx';
import styles from '../pages.module.css';
import { PHONE_PATTERN } from './QrSignupPage.tsx';

type PublicInvite =
  paths['/v1/public/invites/lookup']['post']['responses'][200]['content']['application/json'];

/** Convite que não vale mais: tela final com a orientação da spec (req. 13, 14). */
const DEAD_INVITE = new Set([
  'INVITE_USED',
  'INVITE_EXPIRED',
  'INVITE_REVOKED',
  'INVITE_NOT_FOUND',
]);

type LookupResult = { invite: PublicInvite } | ActionError;
type AcceptResult = ActionError | { emailInUse: true; email: string };

/**
 * `/convite#token=...` (req. 10, 12–14). Intenções do formulário:
 * - `lookup`: mostra para qual condomínio e unidade é o convite;
 * - `accept-new`: cria a conta já aprovada e entra;
 * - `login-accept`: quem já tem conta entra aqui mesmo e aceita (o token não sai da tela);
 * - `accept-existing`: quem já está logado só aceita.
 */
export function inviteAction(session: Session): ActionFunction {
  return async ({ request: req }) => {
    const form = await req.formData();
    const intent = field(form, 'intent');
    const token = field(form, 'token');

    try {
      if (intent === 'lookup') {
        const invite = await request(
          session.api.POST('/v1/public/invites/lookup', { body: { token } }),
        );
        return { invite } satisfies LookupResult;
      }

      if (intent === 'accept-new') {
        const email = field(form, 'email').trim();
        const password = field(form, 'password');
        const accepted = await request(
          session.api.POST('/v1/public/invites/accept', {
            body: {
              token,
              name: field(form, 'name').trim(),
              email,
              phone: field(form, 'phone').trim(),
              password,
            },
          }),
        );
        await session.login(email, password);
        return redirect(`/condominios/${accepted.condominium.id}`);
      }

      if (intent === 'login-accept') {
        await session.login(field(form, 'email').trim(), field(form, 'password'));
      }
      const accepted = await request(
        session.api.POST('/v1/me/invites/accept', { body: { token } }),
      );
      return redirect(`/condominios/${accepted.condominium.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_ALREADY_REGISTERED') {
        return { emailInUse: true, email: field(form, 'email').trim() } satisfies AcceptResult;
      }
      return actionError(error);
    }
  };
}

export function InvitePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { authenticated } = useSession();
  const [token] = useState(() => tokenFromHash(location.hash));
  const lookup = useFetcher<LookupResult>();
  const result = useActionData() as AcceptResult | undefined;
  const submitting = useNavigation().state === 'submitting';
  // Escolha explícita da pessoa; sem escolha, depende de o e-mail já ter conta.
  const [mode, setMode] = useState<'new' | 'login' | null>(null);

  // O token sai da barra de endereço (W7) e fica só na memória desta tela.
  useEffect(() => {
    if (location.hash) {
      navigate({ pathname: location.pathname, search: location.search }, { replace: true });
    }
  }, [location.hash, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (token && lookup.state === 'idle' && !lookup.data) {
      void lookup.submit({ intent: 'lookup', token }, { method: 'post' });
    }
  }, [token, lookup]);

  const emailInUse = result && 'emailInUse' in result ? result.email : null;
  // Calculado na própria renderização (sem efeito): o aviso e o formulário de login
  // aparecem juntos, nunca o aviso com o formulário errado.
  const hasAccount = mode ? mode === 'login' : emailInUse !== null;

  if (!token) {
    return (
      <DeadInvite message="O link do convite está incompleto. Abra o link inteiro que o síndico enviou." />
    );
  }

  const lookupError = lookup.data && 'error' in lookup.data ? lookup.data.error : null;
  const acceptError = result && 'error' in result ? result.error : null;
  const deadError = [lookupError, acceptError].find((e) => e && DEAD_INVITE.has(e.code));
  if (deadError) return <DeadInvite message={deadError.message} />;
  if (lookupError) return <DeadInvite message={lookupError.message} />;

  const invite = lookup.data && 'invite' in lookup.data ? lookup.data.invite : null;
  if (!invite) {
    return (
      <div className={styles.stack}>
        <Kicker>Convite</Kicker>
        <p>Abrindo o convite…</p>
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Convite</Kicker>
        <h1>{invite.condominium.name}</h1>
        <p className={styles.lead}>
          O síndico convidou você. O cadastro entra já aprovado, sem esperar.
        </p>
      </div>

      <Card highlight>
        <div className={styles.row}>
          <UnitTag block={invite.unit.block.name} unit={invite.unit.number} />
          <span className={styles.muted}>{relationLabel[invite.unit_relation]}</span>
        </div>
        <p className={styles.lead}>Vale até {formatDateTime(invite.expires_at)}.</p>
      </Card>

      {acceptError && <Alert>{acceptError.message}</Alert>}
      {emailInUse && (
        <Alert tone="info">
          O e-mail {emailInUse} já tem conta no Vagou. Entre com a sua senha para aceitar o convite.
        </Alert>
      )}

      {authenticated ? (
        <Form method="post" className={styles.stack}>
          <input type="hidden" name="token" value={token} />
          <Button type="submit" name="intent" value="accept-existing" disabled={submitting}>
            {submitting ? 'Aceitando…' : 'Aceitar convite'}
          </Button>
        </Form>
      ) : hasAccount ? (
        <Form method="post" className={styles.stack} key="login">
          <input type="hidden" name="token" value={token} />
          <TextField
            label="E-mail"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            defaultValue={emailInUse ?? ''}
            required
          />
          <TextField
            label="Senha"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Button type="submit" name="intent" value="login-accept" disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar e aceitar'}
          </Button>
          <Button variant="secondary" onClick={() => setMode('new')}>
            Criar uma conta nova
          </Button>
        </Form>
      ) : (
        <Form method="post" className={styles.stack} key="new">
          <input type="hidden" name="token" value={token} />
          <Card className={styles.stack}>
            <TextField
              label="Nome completo"
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              required
              error={acceptError?.fields.name}
            />
            <TextField
              label="E-mail"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              required
              error={acceptError?.fields.email}
            />
            <TextField
              label="Telefone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              pattern={PHONE_PATTERN}
              placeholder="(67) 99999-0000"
              required
              error={acceptError?.fields.phone}
            />
            <TextField
              label="Senha"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              hint="Mínimo de 8 caracteres."
              error={acceptError?.fields.password}
            />
          </Card>
          <Button type="submit" name="intent" value="accept-new" disabled={submitting}>
            {submitting ? 'Criando…' : 'Criar conta e entrar'}
          </Button>
          <Button variant="secondary" onClick={() => setMode('login')}>
            Já tenho conta
          </Button>
        </Form>
      )}
    </div>
  );
}

function DeadInvite({ message }: { message: string }) {
  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Convite</Kicker>
        <h1>Este convite não vale mais</h1>
      </div>
      <Alert>{message}</Alert>
      <p>Peça um novo convite ao síndico do seu condomínio.</p>
      <Link to="/entrar" className={styles.buttonLinkSecondary}>
        Já tenho conta: entrar
      </Link>
    </div>
  );
}
