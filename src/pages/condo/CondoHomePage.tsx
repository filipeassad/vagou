import {
  Form,
  useActionData,
  useLoaderData,
  useNavigation,
  type ActionFunction,
  type LoaderFunction,
} from 'react-router';
import { request } from '../../api/client.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { ChoiceChips } from '../../components/ChoiceChips.tsx';
import { UnitPicker, type BlockOption } from '../../components/UnitPicker.tsx';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { requireMembership } from '../../lib/me.ts';
import { relationOptions } from '../signup/QrSignupPage.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { StatusPill } from '../../components/StatusPill.tsx';
import { UnitTag } from '../../components/UnitTag.tsx';
import { useCondo } from '../../layouts/CondoLayout.tsx';
import { relationLabel, type MyMembership } from '../../lib/me.ts';
import styles from '../pages.module.css';

type HomeData = { blocks: BlockOption[] | null };

/**
 * Recusado: carrega os blocos e unidades pela rota pública, com o `public_code` que vem em
 * `/v1/me` (T24 da API), para o morador corrigir o cadastro (req. 18).
 */
export function condoHomeLoader(session: Session): LoaderFunction {
  return async ({ request: req, params }) => {
    const { membership } = await requireMembership(session, req, params.cid);
    if (membership.status !== 'rejected') return { blocks: null } satisfies HomeData;
    const condo = await request(
      session.api.GET('/v1/public/condominiums/{code}', {
        params: { path: { code: membership.condominium.public_code } },
      }),
    );
    return { blocks: condo.blocks } satisfies HomeData;
  };
}

/** Reenvia o cadastro corrigido: volta a pendente e o síndico é avisado de novo (req. 18). */
export function condoHomeAction(session: Session): ActionFunction {
  return async ({ request: req, params }) => {
    const form = await req.formData();
    try {
      await request(
        session.api.PATCH('/v1/condominiums/{cid}/memberships/me', {
          params: { path: { cid: params.cid! } },
          body: {
            unit_id: field(form, 'unit_id'),
            unit_relation: field(form, 'unit_relation') as 'owner' | 'tenant',
          },
        }),
      );
    } catch (error) {
      return actionError(error);
    }
    return null;
  };
}

/**
 * `/condominios/:cid`: a tela depende da situação do vínculo (req. 15, 18). Pendente e
 * recusado não veem vagas; a portaria só vê a própria entrada.
 */
export function CondoHomePage() {
  const { membership } = useCondo();

  if (membership.role === 'front_desk') return <FrontDeskHome membership={membership} />;
  if (membership.status === 'pending') return <PendingHome membership={membership} />;
  if (membership.status === 'rejected') return <RejectedHome membership={membership} />;
  return <ApprovedHome membership={membership} />;
}

function UnitLine({ membership }: { membership: MyMembership }) {
  if (!membership.unit) return null;
  return (
    <div className={styles.row}>
      <UnitTag block={membership.unit.block.name} unit={membership.unit.number} />
      {membership.unit_relation && (
        <span className={styles.muted}>{relationLabel[membership.unit_relation]}</span>
      )}
    </div>
  );
}

function PendingHome({ membership }: { membership: MyMembership }) {
  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Cadastro enviado</Kicker>
        <h1>Aguardando aprovação do síndico</h1>
      </div>
      <Card>
        <UnitLine membership={membership} />
        <p className={styles.lead}>
          O síndico do {membership.condominium.name} vai conferir se você mora nessa unidade. Você
          recebe um e-mail assim que ele aprovar.
        </p>
      </Card>
      <p className={styles.note}>Enquanto isso, não dá para ver, anunciar nem reservar vagas.</p>
    </div>
  );
}

function RejectedHome({ membership }: { membership: MyMembership }) {
  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Cadastro recusado</Kicker>
        <h1>O síndico não aprovou o seu cadastro</h1>
      </div>
      <Card>
        <UnitLine membership={membership} />
        {membership.rejection_reason ? (
          <p className={styles.lead}>
            <strong>Motivo:</strong> {membership.rejection_reason}
          </p>
        ) : (
          <p className={styles.lead}>O síndico não informou o motivo.</p>
        )}
      </Card>
      <ResubmitForm membership={membership} />
    </div>
  );
}

/** Corrigir unidade/vínculo e reenviar para o síndico (req. 18). */
function ResubmitForm({ membership }: { membership: MyMembership }) {
  const { blocks } = useLoaderData() as HomeData;
  const result = useActionData() as ActionError | null | undefined;
  const submitting = useNavigation().state === 'submitting';
  if (!blocks) return null;

  return (
    <Form method="post" className={styles.stack}>
      <h2>Corrigir e enviar de novo</h2>
      {result && <Alert>{result.error.message}</Alert>}
      <Card className={styles.stack}>
        <UnitPicker
          blocks={blocks}
          defaultUnitId={membership.unit?.id ?? null}
          error={result?.error.fields.unit_id}
        />
        <ChoiceChips
          name="unit_relation"
          legend="Você é"
          options={relationOptions}
          defaultValue={membership.unit_relation ?? 'owner'}
          required
        />
      </Card>
      <Button type="submit" disabled={submitting}>
        {submitting ? 'Enviando…' : 'Enviar para o síndico'}
      </Button>
    </Form>
  );
}

function ApprovedHome({ membership }: { membership: MyMembership }) {
  return (
    <div className={styles.stack}>
      <div>
        <Kicker>{membership.role === 'manager' ? 'Síndico' : 'Morador'}</Kicker>
        <h1>Bem-vindo ao {membership.condominium.name}</h1>
      </div>
      <Card>
        <UnitLine membership={membership} />
        <div className={styles.row} style={{ marginTop: membership.unit ? 12 : 0 }}>
          <span>Anunciar vagas</span>
          {membership.can_list_spots ? (
            <StatusPill tone="ok">Liberado</StatusPill>
          ) : (
            <StatusPill tone="info">Só reservar</StatusPill>
          )}
        </div>
      </Card>
      <Card highlight>
        <h3>Vagas chegam em breve</h3>
        <p className={styles.lead}>
          A busca, o anúncio e a reserva de vagas entram na próxima etapa do Vagou.
        </p>
      </Card>
    </div>
  );
}

function FrontDeskHome({ membership }: { membership: MyMembership }) {
  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Portaria</Kicker>
        <h1>Portaria do {membership.condominium.name}</h1>
      </div>
      <Card highlight>
        <h3>Painel de validação em breve</h3>
        <p className={styles.lead}>
          A consulta de passes por placa chega na próxima etapa. Este acesso não reserva nem anuncia
          vagas.
        </p>
      </Card>
      <Alert tone="info">
        Este aparelho fica conectado por até 30 dias. Em computador compartilhado, use{' '}
        <strong>Sair</strong> no fim do turno.
      </Alert>
    </div>
  );
}
