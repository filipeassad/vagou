import { useState } from 'react';
import {
  redirect,
  useFetcher,
  useLoaderData,
  type ActionFunction,
  type LoaderFunction,
} from 'react-router';
import { request } from '../../api/client.ts';
import type { paths } from '../../api/schema.d.ts';
import type { Session } from '../../api/session.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { SelectField } from '../../components/SelectField.tsx';
import { StatusPill } from '../../components/StatusPill.tsx';
import { TextField } from '../../components/TextField.tsx';
import layout from '../../layouts/layouts.module.css';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { requireMe } from '../../lib/me.ts';
import { DEFAULT_TIMEZONE } from '../../lib/dates.ts';
import { timezoneOptions } from '../../lib/timezones.ts';
import styles from '../pages.module.css';

type AdminCondo =
  paths['/v1/admin/condominiums']['get']['responses'][200]['content']['application/json']['items'][number];
type LoaderData = { condos: AdminCondo[] };

/** Só o admin da plataforma (`is_admin`); os outros voltam ao início. A API confere de novo. */
export function adminLoader(session: Session): LoaderFunction {
  return async ({ request: req }) => {
    const me = await requireMe(session, req);
    if (!me.is_admin) throw redirect('/');
    const list = await request(session.api.GET('/v1/admin/condominiums'));
    return { condos: list.items } satisfies LoaderData;
  };
}

type Result = ActionError | { created: AdminCondo } | { transferred: string };

/** Req. 1 (cadastrar condomínio e síndico) e req. 5 (trocar o síndico pelo admin). */
export function adminAction(session: Session): ActionFunction {
  return async ({ request: req }) => {
    const form = await req.formData();
    try {
      if (field(form, 'intent') === 'create') {
        const phone = field(form, 'manager_phone').trim();
        const created = await request(
          session.api.POST('/v1/admin/condominiums', {
            body: {
              name: field(form, 'name').trim(),
              address: field(form, 'address').trim(),
              timezone: field(form, 'timezone') || DEFAULT_TIMEZONE,
              manager: {
                name: field(form, 'manager_name').trim(),
                email: field(form, 'manager_email').trim(),
                ...(phone && { phone }),
              },
            },
          }),
        );
        return { created } satisfies Result;
      }
      const transfer = await request(
        session.api.POST('/v1/admin/condominiums/{cid}/manager', {
          params: { path: { cid: field(form, 'cid') } },
          body: { email: field(form, 'email').trim() },
        }),
      );
      return { transferred: transfer.manager.name } satisfies Result;
    } catch (error) {
      return actionError(error);
    }
  };
}

export function AdminPage() {
  const { condos } = useLoaderData() as LoaderData;

  return (
    <main className={layout.main}>
      <div className={styles.stack}>
        <div>
          <Kicker>Admin</Kicker>
          <h1>Condomínios</h1>
          <p className={styles.lead}>
            Cadastre o condomínio e o síndico. O síndico recebe um e-mail para definir a senha e
            cuida do resto (blocos, unidades e moradores).
          </p>
        </div>

        <NewCondoForm />

        <h2>Cadastrados ({condos.length})</h2>
        {condos.length === 0 && <p>Nenhum condomínio ainda.</p>}
        {condos.map((condo) => (
          <CondoCard key={condo.id} condo={condo} />
        ))}
      </div>
    </main>
  );
}

function NewCondoForm() {
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== 'idle';
  const data = fetcher.data;
  const error = data && 'error' in data ? data.error : null;
  const created = data && 'created' in data ? data.created : null;

  return (
    <>
      {created && (
        <Alert tone="ok">
          {created.name} cadastrado. {created.manager?.name ?? 'O síndico'} recebeu um e-mail para
          definir a senha. Código do QR Code: <strong>{created.public_code}</strong>.
        </Alert>
      )}
      <fetcher.Form
        method="post"
        className={styles.stack}
        aria-label="Novo condomínio"
        key={created?.id ?? 'novo'}
      >
        <Card className={styles.stack}>
          <h3>Novo condomínio</h3>
          <TextField
            label="Nome do condomínio"
            name="name"
            maxLength={120}
            required
            error={error?.fields.name}
          />
          <TextField
            label="Endereço"
            name="address"
            maxLength={300}
            required
            error={error?.fields.address}
          />
          <SelectField
            label="Fuso horário"
            name="timezone"
            defaultValue={DEFAULT_TIMEZONE}
            options={timezoneOptions()}
          />
          <h3>Síndico</h3>
          <TextField
            label="Nome do síndico"
            name="manager_name"
            maxLength={120}
            required
            error={error?.fields['manager.name']}
          />
          <TextField
            label="E-mail do síndico"
            name="manager_email"
            type="email"
            inputMode="email"
            maxLength={254}
            required
            error={error?.fields['manager.email']}
          />
          <TextField
            label="Telefone do síndico (opcional)"
            name="manager_phone"
            type="tel"
            inputMode="tel"
            maxLength={20}
            error={error?.fields['manager.phone']}
          />
        </Card>
        {error && <Alert>{error.message}</Alert>}
        <Button type="submit" name="intent" value="create" disabled={busy}>
          {busy ? 'Cadastrando…' : 'Cadastrar condomínio'}
        </Button>
      </fetcher.Form>
    </>
  );
}

function CondoCard({ condo }: { condo: AdminCondo }) {
  const fetcher = useFetcher<Result>();
  const [changing, setChanging] = useState(false);
  const busy = fetcher.state !== 'idle';
  const data = fetcher.data;
  const error = data && 'error' in data ? data.error : null;

  return (
    <Card className={styles.stack} role="article" aria-label={condo.name}>
      <div className={styles.row}>
        <h3>{condo.name}</h3>
        <span className={styles.qrCode}>{condo.public_code}</span>
      </div>
      <p className={styles.muted}>{condo.address}</p>
      {condo.manager ? (
        <p>
          Síndico: <strong>{condo.manager.name}</strong>{' '}
          <span className={styles.muted}>({condo.manager.email})</span>
        </p>
      ) : (
        <StatusPill tone="warn">Sem síndico</StatusPill>
      )}

      {data && 'transferred' in data && (
        <Alert tone="ok">{data.transferred} agora é o síndico.</Alert>
      )}
      {error && <Alert>{error.message}</Alert>}

      {changing ? (
        <fetcher.Form method="post" className={styles.stack} onSubmit={() => setChanging(false)}>
          <input type="hidden" name="cid" value={condo.id} />
          <TextField
            label="E-mail do novo síndico"
            name="email"
            type="email"
            inputMode="email"
            hint="Precisa ser morador aprovado do condomínio."
            required
          />
          <Button type="submit" name="intent" value="transfer" disabled={busy}>
            Confirmar troca
          </Button>
          <Button variant="secondary" onClick={() => setChanging(false)}>
            Cancelar
          </Button>
        </fetcher.Form>
      ) : (
        <Button variant="secondary" onClick={() => setChanging(true)} disabled={busy}>
          {condo.manager ? 'Trocar síndico' : 'Definir síndico'}
        </Button>
      )}
    </Card>
  );
}
