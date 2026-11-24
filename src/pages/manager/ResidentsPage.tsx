import { useState } from 'react';
import {
  redirect,
  useFetcher,
  useLoaderData,
  useSearchParams,
  type ActionFunction,
  type LoaderFunction,
} from 'react-router';
import { request } from '../../api/client.ts';
import type { paths } from '../../api/schema.d.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { CheckboxField } from '../../components/CheckboxField.tsx';
import { ChoiceChips } from '../../components/ChoiceChips.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { StatusPill } from '../../components/StatusPill.tsx';
import { TextField } from '../../components/TextField.tsx';
import { UnitTag } from '../../components/UnitTag.tsx';
import { useCondo } from '../../layouts/CondoLayout.tsx';
import { formatDate } from '../../lib/dates.ts';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { relationLabel, requireManager } from '../../lib/me.ts';
import styles from '../pages.module.css';

export type Resident =
  paths['/v1/condominiums/{cid}/memberships']['get']['responses'][200]['content']['application/json']['items'][number];
type Status = Resident['status'];

type LoaderData = { residents: Resident[]; tenantsCanListSpots: boolean };

/** Lista completa (uma chamada) e a regra de inquilinos do condomínio (req. 3, 15, 17). */
export function residentsLoader(session: Session): LoaderFunction {
  return async ({ request: req, params }) => {
    await requireManager(session, req, params.cid);
    const path = { params: { path: { cid: params.cid! } } };
    const [list, condo] = await Promise.all([
      request(session.api.GET('/v1/condominiums/{cid}/memberships', path)),
      request(session.api.GET('/v1/condominiums/{cid}', path)),
    ]);
    return {
      residents: list.items,
      tenantsCanListSpots: condo.tenants_can_list_spots,
    } satisfies LoaderData;
  };
}

type ItemResult = ActionError | { ok: true };

/**
 * Ações do síndico sobre um morador (req. 16–18, 24). Cada cartão envia pelo seu próprio
 * `fetcher`: o erro aparece no cartão certo e a lista recarrega depois.
 */
export function residentsAction(session: Session): ActionFunction {
  return async ({ request: req, params }) => {
    const form = await req.formData();
    const path = { params: { path: { cid: params.cid!, id: field(form, 'id') } } };
    const canListSpots = field(form, 'can_list_spots') === 'on';
    try {
      switch (field(form, 'intent')) {
        case 'approve':
          await request(
            session.api.POST('/v1/condominiums/{cid}/memberships/{id}/approve', {
              ...path,
              body: { can_list_spots: canListSpots },
            }),
          );
          break;
        case 'reject': {
          const reason = field(form, 'reason').trim();
          await request(
            session.api.POST('/v1/condominiums/{cid}/memberships/{id}/reject', {
              ...path,
              body: reason ? { reason } : {},
            }),
          );
          break;
        }
        case 'set-can-list':
          await request(
            session.api.PATCH('/v1/condominiums/{cid}/memberships/{id}', {
              ...path,
              body: { can_list_spots: canListSpots },
            }),
          );
          break;
        case 'remove':
          await request(session.api.POST('/v1/condominiums/{cid}/memberships/{id}/remove', path));
          break;
        case 'transfer': {
          // Req. 5: depois da troca, quem passou o papel não tem mais as abas de gestão.
          const transfer = await request(
            session.api.POST('/v1/condominiums/{cid}/manager', {
              params: { path: { cid: params.cid! } },
              body: { membership_id: field(form, 'id') },
            }),
          );
          // Síndico sem unidade sai do condomínio (T15 da API): volta para o início.
          return redirect(
            transfer.previous_manager?.became === 'removed' ? '/' : `/condominios/${params.cid}`,
          );
        }
        default:
          throw new Error('Ação desconhecida');
      }
    } catch (error) {
      return actionError(error);
    }
    return { ok: true } satisfies ItemResult;
  };
}

const tabs = [
  { value: 'pending', label: 'Pendentes' },
  { value: 'approved', label: 'Aprovados' },
  { value: 'rejected', label: 'Recusados' },
] as const;

const emptyText: Record<Status, string> = {
  pending: 'Nenhum cadastro esperando aprovação.',
  approved: 'Nenhum morador aprovado ainda.',
  rejected: 'Nenhum cadastro recusado.',
};

export function ResidentsPage() {
  const { residents, tenantsCanListSpots } = useLoaderData() as LoaderData;
  const [searchParams, setSearchParams] = useSearchParams();
  const current = (tabs.find((t) => t.value === searchParams.get('status'))?.value ??
    'pending') as Status;
  const count = (status: Status) => residents.filter((r) => r.status === status).length;
  const visible = residents.filter((r) => r.status === current);

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Moradores</Kicker>
        <h1>Quem mora no condomínio</h1>
      </div>

      <ChoiceChips
        name="status"
        legend="Mostrar"
        options={tabs.map((t) => ({ value: t.value, label: `${t.label} (${count(t.value)})` }))}
        value={current}
        onChange={(status) => setSearchParams({ status }, { replace: true })}
      />

      {visible.length === 0 && <p>{emptyText[current]}</p>}
      {visible.map((resident) => (
        <ResidentCard
          key={resident.id}
          resident={resident}
          tenantsCanListSpots={tenantsCanListSpots}
        />
      ))}
    </div>
  );
}

function ResidentCard({
  resident,
  tenantsCanListSpots,
}: {
  resident: Resident;
  tenantsCanListSpots: boolean;
}) {
  const { membership } = useCondo();
  const fetcher = useFetcher<ItemResult>();
  const [rejecting, setRejecting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const busy = fetcher.state !== 'idle';
  const error = fetcher.data && 'error' in fetcher.data ? fetcher.data.error : null;
  const isManager = resident.role === 'manager';
  const tenantBlocked = resident.unit_relation === 'tenant' && !tenantsCanListSpots;
  const tenantHint = tenantBlocked
    ? 'Este condomínio não permite que inquilinos anunciem vagas.'
    : undefined;
  const name = resident.user.name;

  return (
    <Card className={styles.stack} aria-label={name} role="article">
      <div className={styles.row}>
        <h3>{name}</h3>
        {isManager && <StatusPill tone="info">Síndico</StatusPill>}
      </div>
      <div className={styles.row}>
        {resident.unit ? (
          <UnitTag block={resident.unit.block.name} unit={resident.unit.number} />
        ) : (
          <span className={styles.muted}>Sem unidade</span>
        )}
        {resident.unit_relation && (
          <span className={styles.muted}>{relationLabel[resident.unit_relation]}</span>
        )}
      </div>
      <p className={styles.muted}>
        <a href={`mailto:${resident.user.email}`}>{resident.user.email}</a>
        {resident.user.phone && (
          <>
            {' · '}
            <a href={`tel:${resident.user.phone}`}>{resident.user.phone}</a>
          </>
        )}
        <br />
        Cadastro em {formatDate(resident.created_at, membership.condominium.timezone)}
      </p>

      {resident.status === 'rejected' && resident.rejection_reason && (
        <p className={styles.muted}>
          <strong>Motivo da recusa:</strong> {resident.rejection_reason}
        </p>
      )}

      {error && <Alert>{error.message}</Alert>}

      {resident.status === 'pending' && !rejecting && (
        <fetcher.Form method="post" className={styles.stack}>
          <input type="hidden" name="id" value={resident.id} />
          <CheckboxField
            label="Pode anunciar vagas"
            name="can_list_spots"
            disabled={tenantBlocked}
            hint={tenantHint}
          />
          <Button type="submit" name="intent" value="approve" disabled={busy}>
            Aprovar
          </Button>
          <Button variant="secondary" onClick={() => setRejecting(true)} disabled={busy}>
            Recusar
          </Button>
        </fetcher.Form>
      )}

      {resident.status === 'pending' && rejecting && (
        <fetcher.Form method="post" className={styles.stack}>
          <input type="hidden" name="id" value={resident.id} />
          <TextField
            label="Motivo (o morador vai ver)"
            name="reason"
            maxLength={500}
            placeholder="Ex.: você mora no 202, não no 101"
          />
          <Button type="submit" name="intent" value="reject" disabled={busy}>
            Confirmar recusa
          </Button>
          <Button variant="secondary" onClick={() => setRejecting(false)} disabled={busy}>
            Voltar
          </Button>
        </fetcher.Form>
      )}

      {resident.status === 'approved' && (
        <fetcher.Form method="post">
          <input type="hidden" name="id" value={resident.id} />
          <input type="hidden" name="intent" value="set-can-list" />
          <CheckboxField
            label="Pode anunciar vagas"
            name="can_list_spots"
            // Enquanto envia, mostra o valor pedido; depois, o que a API gravou (se recusar,
            // a caixa volta sozinha).
            checked={
              fetcher.formData
                ? fetcher.formData.get('can_list_spots') === 'on'
                : resident.can_list_spots
            }
            // Só desliga para inquilino com a regra desligada; quem já anuncia pode ser desligado.
            disabled={busy || (tenantBlocked && !resident.can_list_spots)}
            hint={tenantHint}
            onChange={(e) => void fetcher.submit(e.currentTarget.form)}
          />
        </fetcher.Form>
      )}

      {!isManager && resident.status === 'approved' && !confirmTransfer && !confirmRemove && (
        <Button variant="secondary" onClick={() => setConfirmTransfer(true)} disabled={busy}>
          Passar o papel de síndico
        </Button>
      )}
      {!isManager && confirmTransfer && (
        <fetcher.Form method="post" className={styles.stack}>
          <input type="hidden" name="id" value={resident.id} />
          <Alert tone="warn">
            {name} passa a ser o síndico e você perde as permissões de síndico.{' '}
            {membership.unit
              ? 'Você continua morador da sua unidade.'
              : 'Você não informou a sua unidade: ao passar o papel, você sai do condomínio. Informe a sua unidade na aba Condomínio antes, se mora aqui.'}
          </Alert>
          <Button type="submit" name="intent" value="transfer" disabled={busy}>
            Confirmar troca de síndico
          </Button>
          <Button variant="secondary" onClick={() => setConfirmTransfer(false)} disabled={busy}>
            Cancelar
          </Button>
        </fetcher.Form>
      )}

      {!isManager && resident.status !== 'pending' && !confirmRemove && !confirmTransfer && (
        <Button variant="secondary" onClick={() => setConfirmRemove(true)} disabled={busy}>
          Remover do condomínio
        </Button>
      )}
      {!isManager && confirmRemove && (
        <fetcher.Form method="post" className={styles.stack}>
          <input type="hidden" name="id" value={resident.id} />
          <Alert tone="warn">
            {name} perde o acesso na hora. As vagas e reservas dele serão canceladas.
          </Alert>
          <Button type="submit" name="intent" value="remove" disabled={busy}>
            Confirmar remoção
          </Button>
          <Button variant="secondary" onClick={() => setConfirmRemove(false)} disabled={busy}>
            Cancelar
          </Button>
        </fetcher.Form>
      )}
    </Card>
  );
}
