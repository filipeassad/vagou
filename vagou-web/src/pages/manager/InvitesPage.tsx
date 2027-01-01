import { useState } from 'react';
import {
  Form,
  useActionData,
  useFetcher,
  useLoaderData,
  useNavigation,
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
import { StatusPill, type Tone } from '../../components/StatusPill.tsx';
import { TextField } from '../../components/TextField.tsx';
import { UnitPicker, type BlockOption } from '../../components/UnitPicker.tsx';
import { UnitTag } from '../../components/UnitTag.tsx';
import { useCondo } from '../../layouts/CondoLayout.tsx';
import { copyText } from '../../lib/clipboard.ts';
import { formatDateTime } from '../../lib/dates.ts';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { relationLabel, requireManager } from '../../lib/me.ts';
import { relationOptions } from '../signup/QrSignupPage.tsx';
import styles from '../pages.module.css';

type Invite =
  paths['/v1/condominiums/{cid}/invites']['get']['responses'][200]['content']['application/json']['items'][number];
type CreatedInvite = Invite & { invite_url: string };

type LoaderData = {
  invites: Invite[];
  blocks: BlockOption[];
  tenantsCanListSpots: boolean;
  validityDays: number;
};

export function invitesLoader(session: Session): LoaderFunction {
  return async ({ request: req, params }) => {
    await requireManager(session, req, params.cid);
    const path = { params: { path: { cid: params.cid! } } };
    const [list, blocks, condo] = await Promise.all([
      request(session.api.GET('/v1/condominiums/{cid}/invites', path)),
      request(session.api.GET('/v1/condominiums/{cid}/blocks', path)),
      request(session.api.GET('/v1/condominiums/{cid}', path)),
    ]);
    return {
      invites: list.items,
      blocks: blocks.items,
      tenantsCanListSpots: condo.tenants_can_list_spots,
      validityDays: condo.invite_validity_days,
    } satisfies LoaderData;
  };
}

type Result = ActionError | { created: CreatedInvite } | { sent: CreatedInvite } | { ok: true };

/** Gerar (req. 10, 17), enviar por e-mail (req. 11) e cancelar (req. 14). */
export function invitesAction(session: Session): ActionFunction {
  return async ({ request: req, params }) => {
    const form = await req.formData();
    const cid = params.cid!;
    try {
      switch (field(form, 'intent')) {
        case 'create': {
          const created = await request(
            session.api.POST('/v1/condominiums/{cid}/invites', {
              params: { path: { cid } },
              body: {
                unit_id: field(form, 'unit_id'),
                unit_relation: field(form, 'unit_relation') as 'owner' | 'tenant',
                can_list_spots: field(form, 'can_list_spots') === 'on',
              },
            }),
          );
          return { created } satisfies Result;
        }
        case 'send': {
          const sent = await request(
            session.api.POST('/v1/condominiums/{cid}/invites/{id}/send', {
              params: { path: { cid, id: field(form, 'id') } },
              body: {
                channel: 'email',
                recipient: { name: field(form, 'name').trim(), email: field(form, 'email').trim() },
              },
            }),
          );
          return { sent } satisfies Result;
        }
        case 'revoke':
          await request(
            session.api.POST('/v1/condominiums/{cid}/invites/{id}/revoke', {
              params: { path: { cid, id: field(form, 'id') } },
            }),
          );
          return { ok: true } satisfies Result;
        default:
          throw new Error('Ação desconhecida');
      }
    } catch (error) {
      return actionError(error);
    }
  };
}

const statusPill: Record<Invite['status'], { tone: Tone; label: string }> = {
  pending: { tone: 'warn', label: 'Aguardando uso' },
  used: { tone: 'ok', label: 'Usado' },
  expired: { tone: 'danger', label: 'Vencido' },
  revoked: { tone: 'info', label: 'Cancelado' },
};

export function InvitesPage() {
  const { invites, blocks, tenantsCanListSpots, validityDays } = useLoaderData() as LoaderData;
  const result = useActionData() as Result | undefined;
  const submitting = useNavigation().state === 'submitting';
  const [relation, setRelation] = useState<'owner' | 'tenant'>('owner');
  const tenantBlocked = relation === 'tenant' && !tenantsCanListSpots;
  const error = result && 'error' in result ? result.error : null;
  const created = result && 'created' in result ? result.created : null;
  const hasUnits = blocks.some((b) => b.units.length > 0);

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Convites</Kicker>
        <h1>Convidar um morador</h1>
        <p className={styles.lead}>
          Cada convite cadastra uma pessoa, já aprovada, na unidade escolhida. Vale por{' '}
          {validityDays} {validityDays === 1 ? 'dia' : 'dias'}.
        </p>
      </div>

      {created && <ShareInvite invite={created} title="Convite gerado" />}
      {error && <Alert>{error.message}</Alert>}

      {hasUnits ? (
        <Form method="post" className={styles.stack} key={created?.id ?? 'novo'}>
          <Card className={styles.stack}>
            <UnitPicker blocks={blocks} error={error?.fields.unit_id} />
            <ChoiceChips
              name="unit_relation"
              legend="A pessoa é"
              options={relationOptions}
              value={relation}
              onChange={setRelation}
            />
            <CheckboxField
              key={String(tenantBlocked)}
              label="Pode anunciar vagas"
              name="can_list_spots"
              disabled={tenantBlocked}
              hint={
                tenantBlocked
                  ? 'Este condomínio não permite que inquilinos anunciem vagas.'
                  : undefined
              }
            />
          </Card>
          <Button type="submit" name="intent" value="create" disabled={submitting}>
            {submitting ? 'Gerando…' : 'Gerar convite'}
          </Button>
        </Form>
      ) : (
        <Alert tone="info">Cadastre os blocos e as unidades na aba Condomínio para convidar.</Alert>
      )}

      <h2>Convites</h2>
      {invites.length === 0 && <p>Nenhum convite ainda.</p>}
      {invites.map((invite) => (
        <InviteCard key={invite.id} invite={invite} />
      ))}
    </div>
  );
}

function unitLabel(invite: Invite) {
  return `${invite.unit.block.name} · ${invite.unit.number}`;
}

/**
 * Link recém-gerado: copiar, abrir o WhatsApp do síndico com a mensagem pronta (req. 11)
 * ou pedir que a plataforma envie por e-mail. O link só aparece agora: a API guarda o hash.
 */
function ShareInvite({ invite, title }: { invite: CreatedInvite; title: string }) {
  const { membership } = useCondo();
  const [copied, setCopied] = useState(false);
  const expires = formatDateTime(invite.expires_at, membership.condominium.timezone);
  const message =
    `Olá! Este é o seu convite para entrar no Vagou do ${membership.condominium.name} ` +
    `(${unitLabel(invite)}). Vale até ${expires}: ${invite.invite_url}`;

  async function copy() {
    setCopied(await copyText(invite.invite_url));
  }

  return (
    <Card highlight className={styles.stack} role="region" aria-label={title}>
      <div className={styles.row}>
        <h3>{title}</h3>
        <UnitTag block={invite.unit.block.name} unit={invite.unit.number} />
      </div>
      <p className={styles.muted}>
        Vale até {expires}. Guarde ou compartilhe agora: este link não aparece de novo.
      </p>
      <input
        className={styles.linkBox}
        readOnly
        value={invite.invite_url}
        aria-label="Link do convite"
        onFocus={(e) => e.currentTarget.select()}
      />
      <Button onClick={copy}>{copied ? 'Link copiado' : 'Copiar link'}</Button>
      <a
        className={styles.buttonLinkSecondary}
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noreferrer"
      >
        Enviar pelo WhatsApp
      </a>
    </Card>
  );
}

function InviteCard({ invite }: { invite: Invite }) {
  const { membership } = useCondo();
  const fetcher = useFetcher<Result>();
  const [sending, setSending] = useState(false);
  const busy = fetcher.state !== 'idle';
  const data = fetcher.data;
  const error = data && 'error' in data ? data.error : null;
  const sent = data && 'sent' in data ? data.sent : null;
  const pill = statusPill[invite.status];
  const tz = membership.condominium.timezone;
  const label = `Convite ${unitLabel(invite)}`;

  return (
    <Card className={styles.stack} role="article" aria-label={label}>
      <div className={styles.row}>
        <UnitTag block={invite.unit.block.name} unit={invite.unit.number} />
        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
      </div>
      <p className={styles.muted}>
        {relationLabel[invite.unit_relation]}
        {invite.can_list_spots ? ' · pode anunciar' : ''}
        <br />
        {invite.status === 'used' && invite.used_by
          ? `Usado por ${invite.used_by.name}`
          : `Vale até ${formatDateTime(invite.expires_at, tz)}`}
        {invite.recipient_email && (
          <>
            <br />
            Enviado para {invite.recipient_email}
          </>
        )}
      </p>

      {sent && (
        <>
          <Alert tone="ok">
            Enviado para {sent.recipient_email}. O link anterior deixou de valer.
          </Alert>
          <ShareInvite invite={sent} title="Link novo" />
        </>
      )}
      {error && (
        <Alert>
          {error.message}
          {error.code === 'INVITE_SEND_FAILED' &&
            ' O link anterior deixou de valer: se precisar do link agora, cancele este convite e gere outro.'}
        </Alert>
      )}

      {invite.status === 'pending' && !sending && (
        <div className={styles.stack}>
          <Button variant="secondary" onClick={() => setSending(true)} disabled={busy}>
            Enviar por e-mail
          </Button>
          <fetcher.Form method="post">
            <input type="hidden" name="id" value={invite.id} />
            <Button variant="secondary" type="submit" name="intent" value="revoke" disabled={busy}>
              Cancelar convite
            </Button>
          </fetcher.Form>
        </div>
      )}

      {invite.status === 'pending' && sending && (
        <fetcher.Form method="post" className={styles.stack} onSubmit={() => setSending(false)}>
          <input type="hidden" name="id" value={invite.id} />
          <TextField label="Nome de quem recebe" name="name" maxLength={100} required />
          <TextField
            label="E-mail de quem recebe"
            name="email"
            type="email"
            inputMode="email"
            maxLength={254}
            required
          />
          <p className={styles.muted}>O envio gera um link novo; o anterior deixa de valer.</p>
          <Button type="submit" name="intent" value="send" disabled={busy}>
            {busy ? 'Enviando…' : 'Enviar'}
          </Button>
          <Button variant="secondary" onClick={() => setSending(false)}>
            Voltar
          </Button>
        </fetcher.Form>
      )}
    </Card>
  );
}
