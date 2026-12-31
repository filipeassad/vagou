import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
  useParams,
  type ActionFunction,
  type LoaderFunction,
} from 'react-router';
import { ApiError, request } from '../../api/client.ts';
import type { paths } from '../../api/schema.d.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { ChoiceChips } from '../../components/ChoiceChips.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { TextField } from '../../components/TextField.tsx';
import { UnitPicker } from '../../components/UnitPicker.tsx';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { loadMe } from '../../lib/me.ts';
import styles from '../pages.module.css';

type PublicCondo =
  paths['/v1/public/condominiums/{code}']['get']['responses'][200]['content']['application/json'];

type LoaderData = { found: false } | { found: true; condo: PublicCondo; loggedInAs: string | null };

export const relationOptions = [
  { value: 'owner', label: 'Proprietário' },
  { value: 'tenant', label: 'Inquilino' },
] as const;

/** Mesmo `pattern` da API (plano da API, seção 9, item 9): só para retorno rápido. */
export const PHONE_PATTERN = '[0-9()+\\- ]{8,20}';

/**
 * `/c/:code` (req. 6–9). Mostra o condomínio com os blocos e unidades dele. Quem já tem
 * sessão e já tem vínculo com este condomínio vai direto para ele.
 */
export function qrSignupLoader(session: Session): LoaderFunction {
  return async ({ params }) => {
    const code = (params.code ?? '').toUpperCase();
    await session.ready();
    let condo: PublicCondo;
    try {
      condo = await request(
        session.api.GET('/v1/public/condominiums/{code}', { params: { path: { code } } }),
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return { found: false };
      throw error;
    }
    if (!session.isAuthenticated()) return { found: true, condo, loggedInAs: null };

    const me = await loadMe(session);
    const existing = me.memberships.find((m) => m.condominium.public_code === code);
    if (existing) throw redirect(`/condominios/${existing.condominium.id}`);
    return { found: true, condo, loggedInAs: me.name } satisfies LoaderData;
  };
}

/** Depois de cadastrar, vai para o condomínio (tela de espera). */
async function goToMembership(session: Session, membershipId: string) {
  const me = await loadMe(session);
  const membership = me.memberships.find((m) => m.id === membershipId);
  return redirect(membership ? `/condominios/${membership.condominium.id}` : '/');
}

type Result = ActionError | { emailInUse: true; email: string };

export function qrSignupAction(session: Session): ActionFunction {
  return async ({ request: req, params }) => {
    const code = (params.code ?? '').toUpperCase();
    const form = await req.formData();
    const unit = {
      unit_id: field(form, 'unit_id'),
      unit_relation: field(form, 'unit_relation') as 'owner' | 'tenant',
    };

    try {
      // Já tem conta e está logado: só cria o vínculo pendente.
      if (session.isAuthenticated()) {
        const created = await request(
          session.api.POST('/v1/me/memberships', { body: { public_code: code, ...unit } }),
        );
        return goToMembership(session, created.membership_id);
      }

      const email = field(form, 'email').trim();
      const password = field(form, 'password');
      const created = await request(
        session.api.POST('/v1/public/condominiums/{code}/signup', {
          params: { path: { code } },
          body: {
            name: field(form, 'name').trim(),
            email,
            phone: field(form, 'phone').trim(),
            password,
            ...unit,
          },
        }),
      );
      // A API não faz login no cadastro: entra em seguida (plano da API, T16).
      await session.login(email, password);
      return goToMembership(session, created.membership_id);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_ALREADY_REGISTERED') {
        return { emailInUse: true, email: field(form, 'email').trim() } satisfies Result;
      }
      return actionError(error);
    }
  };
}

export function QrSignupPage() {
  const data = useLoaderData() as LoaderData;
  const result = useActionData() as Result | undefined;
  const submitting = useNavigation().state === 'submitting';
  const { code } = useParams();

  if (!data.found) {
    return (
      <div className={styles.stack}>
        <div>
          <Kicker>QR Code</Kicker>
          <h1>Não encontramos este condomínio</h1>
        </div>
        <Alert>
          Confira se o QR Code foi lido inteiro. Se o problema continuar, fale com o síndico.
        </Alert>
      </div>
    );
  }

  const { condo, loggedInAs } = data;
  const error = result && 'error' in result ? result.error : null;

  if (result && 'emailInUse' in result) {
    const voltar = encodeURIComponent(`/c/${code}`);
    return (
      <div className={styles.stack}>
        <div>
          <Kicker>{condo.name}</Kicker>
          <h1>Você já tem conta no Vagou</h1>
        </div>
        <Alert tone="info">
          O e-mail {result.email} já está cadastrado. Entre com a sua senha para pedir acesso ao{' '}
          {condo.name}.
        </Alert>
        <Link to={`/entrar?voltar=${voltar}`} className={styles.buttonLink}>
          Entrar e continuar
        </Link>
      </div>
    );
  }

  if (condo.blocks.every((b) => b.units.length === 0)) {
    return (
      <div className={styles.stack}>
        <div>
          <Kicker>{condo.name}</Kicker>
          <h1>Cadastro ainda não aberto</h1>
        </div>
        <Alert tone="info">
          O síndico ainda não cadastrou as unidades deste condomínio. Tente de novo mais tarde.
        </Alert>
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Cadastro</Kicker>
        <h1>{condo.name}</h1>
        <p className={styles.lead}>
          {loggedInAs
            ? `Você está entrando como ${loggedInAs}. Escolha a sua unidade.`
            : 'Crie a sua conta. O síndico confere e aprova o seu cadastro.'}
        </p>
      </div>

      {error && <Alert>{error.message}</Alert>}

      <Form method="post" className={styles.stack}>
        {!loggedInAs && (
          <Card className={styles.stack}>
            <TextField
              label="Nome completo"
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              required
              error={error?.fields.name}
            />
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
            <TextField
              label="Telefone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              pattern={PHONE_PATTERN}
              placeholder="(67) 99999-0000"
              required
              error={error?.fields.phone}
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
              error={error?.fields.password}
            />
          </Card>
        )}

        <Card className={styles.stack}>
          <UnitPicker blocks={condo.blocks} error={error?.fields.unit_id} />
          <ChoiceChips
            name="unit_relation"
            legend="Você é"
            options={relationOptions}
            defaultValue="owner"
            required
          />
        </Card>

        <Button type="submit" disabled={submitting}>
          {submitting ? 'Enviando…' : 'Enviar cadastro'}
        </Button>
      </Form>

      {!loggedInAs && (
        <p className={styles.note}>
          Já tem conta? <Link to={`/entrar?voltar=${encodeURIComponent(`/c/${code}`)}`}>Entre</Link>{' '}
          e volte para este link.
        </p>
      )}
    </div>
  );
}
