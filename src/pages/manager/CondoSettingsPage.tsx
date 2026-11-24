import { useState } from 'react';
import {
  Link,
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
import { ChoiceChips } from '../../components/ChoiceChips.tsx';
import { UnitPicker } from '../../components/UnitPicker.tsx';
import { UnitTag } from '../../components/UnitTag.tsx';
import { useCondo } from '../../layouts/CondoLayout.tsx';
import { relationOptions } from '../signup/QrSignupPage.tsx';
import { CheckboxField } from '../../components/CheckboxField.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { SelectField } from '../../components/SelectField.tsx';
import { TextField } from '../../components/TextField.tsx';
import { actionError, field, type ActionError } from '../../lib/forms.ts';
import { timezoneOptions } from '../../lib/timezones.ts';
import { requireManager } from '../../lib/me.ts';
import styles from '../pages.module.css';

type Condo =
  paths['/v1/condominiums/{cid}']['get']['responses'][200]['content']['application/json'];
type Block =
  paths['/v1/condominiums/{cid}/blocks']['get']['responses'][200]['content']['application/json']['items'][number];
type LoaderData = { condo: Condo; blocks: Block[] };

export function condoSettingsLoader(session: Session): LoaderFunction {
  return async ({ request: req, params }) => {
    await requireManager(session, req, params.cid);
    const path = { params: { path: { cid: params.cid! } } };
    const [condo, blocks] = await Promise.all([
      request(session.api.GET('/v1/condominiums/{cid}', path)),
      request(session.api.GET('/v1/condominiums/{cid}/blocks', path)),
    ]);
    return { condo, blocks: blocks.items } satisfies LoaderData;
  };
}

type Result = ActionError | { ok: true; message?: string };

/** Dados e regras do condomínio (req. 2, 3, 13), blocos e unidades (req. 2). */
export function condoSettingsAction(session: Session): ActionFunction {
  return async ({ request: req, params }) => {
    const form = await req.formData();
    const cid = params.cid!;
    const blockPath = { params: { path: { cid, blockId: field(form, 'block_id') } } };
    const unitPath = { params: { path: { cid, unitId: field(form, 'unit_id') } } };
    try {
      switch (field(form, 'intent')) {
        case 'update-condo':
          await request(
            session.api.PATCH('/v1/condominiums/{cid}', {
              params: { path: { cid } },
              body: {
                name: field(form, 'name').trim(),
                address: field(form, 'address').trim(),
                timezone: field(form, 'timezone'),
                tenants_can_list_spots: field(form, 'tenants_can_list_spots') === 'on',
                invite_validity_days: Number(field(form, 'invite_validity_days')),
              },
            }),
          );
          return { ok: true, message: 'Dados salvos.' } satisfies Result;
        case 'create-block':
          await request(
            session.api.POST('/v1/condominiums/{cid}/blocks', {
              params: { path: { cid } },
              body: { name: field(form, 'name').trim() },
            }),
          );
          break;
        case 'rename-block':
          await request(
            session.api.PATCH('/v1/condominiums/{cid}/blocks/{blockId}', {
              ...blockPath,
              body: { name: field(form, 'name').trim() },
            }),
          );
          break;
        case 'delete-block':
          await request(session.api.DELETE('/v1/condominiums/{cid}/blocks/{blockId}', blockPath));
          break;
        case 'create-unit':
          await request(
            session.api.POST('/v1/condominiums/{cid}/units', {
              params: { path: { cid } },
              body: { block_id: field(form, 'block_id'), number: field(form, 'number').trim() },
            }),
          );
          break;
        case 'update-unit':
          await request(
            session.api.PATCH('/v1/condominiums/{cid}/units/{unitId}', {
              ...unitPath,
              body: { number: field(form, 'number').trim() },
            }),
          );
          break;
        case 'set-my-unit':
          // T23 da API: o síndico informa a própria unidade, sem mudar de situação.
          await request(
            session.api.PATCH('/v1/condominiums/{cid}/memberships/me', {
              params: { path: { cid } },
              body: {
                unit_id: field(form, 'unit_id'),
                unit_relation: field(form, 'unit_relation') as 'owner' | 'tenant',
              },
            }),
          );
          return { ok: true, message: 'Unidade salva.' } satisfies Result;
        case 'delete-unit':
          await request(session.api.DELETE('/v1/condominiums/{cid}/units/{unitId}', unitPath));
          break;
        default:
          throw new Error('Ação desconhecida');
      }
    } catch (error) {
      return actionError(error);
    }
    return { ok: true } satisfies Result;
  };
}

export function CondoSettingsPage() {
  const { condo, blocks } = useLoaderData() as LoaderData;

  return (
    <div className={styles.stack}>
      <div>
        <Kicker>Condomínio</Kicker>
        <h1>{condo.name}</h1>
      </div>

      <CondoForm condo={condo} />

      <h2>Blocos e unidades</h2>
      <p className={styles.muted}>
        O cadastro pelo QR Code e os convites só oferecem as unidades cadastradas aqui.
      </p>
      {blocks.map((block) => (
        <BlockCard key={block.id} block={block} />
      ))}
      {/* A chave muda quando um bloco é criado: o campo volta vazio. */}
      <NewBlockForm key={blocks.length} />

      <MyUnitForm blocks={blocks} />

      <h2>Mais</h2>
      <Link to="../portaria" relative="path" className={styles.buttonLinkSecondary}>
        Acesso da portaria
      </Link>
      <Link to="../qr-code" relative="path" className={styles.buttonLinkSecondary}>
        Cartaz do QR Code
      </Link>
    </div>
  );
}

/**
 * O síndico também é morador (spec, Perfis). Com a unidade informada, ao passar o papel
 * ele continua morador aprovado dela (req. 5; item 10 da revisão da API, opção b).
 */
function MyUnitForm({ blocks }: { blocks: Block[] }) {
  const { membership } = useCondo();
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== 'idle';
  const error = fetcher.data && 'error' in fetcher.data ? fetcher.data.error : null;
  if (!blocks.some((b) => b.units.length > 0)) return null;

  return (
    <fetcher.Form method="post" className={styles.stack} aria-label="Minha unidade">
      <h2>Minha unidade</h2>
      <Card className={styles.stack}>
        {membership.unit ? (
          <div className={styles.row}>
            <span>Você mora em</span>
            <UnitTag block={membership.unit.block.name} unit={membership.unit.number} />
          </div>
        ) : (
          <p className={styles.muted}>
            Se você mora aqui, informe a sua unidade: ao passar o papel de síndico, você continua
            morador dela. Sem unidade, você sai do condomínio na troca.
          </p>
        )}
        <UnitPicker
          blocks={blocks}
          defaultUnitId={membership.unit?.id ?? null}
          error={error?.fields.unit_id}
        />
        <ChoiceChips
          name="unit_relation"
          legend="Você é"
          options={relationOptions}
          defaultValue={membership.unit_relation ?? 'owner'}
          required
        />
      </Card>
      <ResultAlert data={fetcher.data} />
      <Button type="submit" name="intent" value="set-my-unit" disabled={busy}>
        {busy ? 'Salvando…' : 'Salvar minha unidade'}
      </Button>
    </fetcher.Form>
  );
}

function ResultAlert({ data }: { data: Result | undefined }) {
  if (!data) return null;
  if ('error' in data) return <Alert>{data.error.message}</Alert>;
  return data.message ? <Alert tone="ok">{data.message}</Alert> : null;
}

function CondoForm({ condo }: { condo: Condo }) {
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== 'idle';
  const error = fetcher.data && 'error' in fetcher.data ? fetcher.data.error : null;
  return (
    <fetcher.Form method="post" className={styles.stack} aria-label="Dados do condomínio">
      <Card className={styles.stack}>
        <TextField
          label="Nome"
          name="name"
          defaultValue={condo.name}
          maxLength={120}
          required
          error={error?.fields.name}
        />
        <TextField
          label="Endereço"
          name="address"
          defaultValue={condo.address}
          maxLength={300}
          required
          error={error?.fields.address}
        />
        <SelectField
          label="Fuso horário"
          name="timezone"
          defaultValue={condo.timezone}
          options={timezoneOptions(condo.timezone)}
          error={error?.fields.timezone}
        />
        <TextField
          label="Validade dos convites (dias)"
          name="invite_validity_days"
          type="number"
          inputMode="numeric"
          min={1}
          max={90}
          defaultValue={condo.invite_validity_days}
          required
          error={error?.fields.invite_validity_days}
        />
        <CheckboxField
          label="Inquilinos podem anunciar vagas"
          name="tenants_can_list_spots"
          defaultChecked={condo.tenants_can_list_spots}
          hint="Desligar tira na hora a permissão de anunciar de todos os inquilinos."
        />
      </Card>
      <ResultAlert data={fetcher.data} />
      <Button type="submit" name="intent" value="update-condo" disabled={busy}>
        {busy ? 'Salvando…' : 'Salvar dados'}
      </Button>
    </fetcher.Form>
  );
}

function NewBlockForm() {
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== 'idle';

  return (
    <fetcher.Form method="post" className={styles.stack} aria-label="Novo bloco">
      <Card className={styles.stack}>
        <TextField
          label="Novo bloco ou torre"
          name="name"
          placeholder="Ex.: Bloco 3, Torre B"
          maxLength={60}
          required
        />
        <ResultAlert data={fetcher.data} />
        <Button type="submit" name="intent" value="create-block" disabled={busy}>
          Adicionar bloco
        </Button>
      </Card>
    </fetcher.Form>
  );
}

function BlockCard({ block }: { block: Block }) {
  const fetcher = useFetcher<Result>();
  const busy = fetcher.state !== 'idle';
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Card className={styles.stack} role="region" aria-label={block.name}>
      <div className={styles.row}>
        <h3>{block.name}</h3>
        <span className={styles.muted}>
          {block.units.length} {block.units.length === 1 ? 'unidade' : 'unidades'}
        </span>
      </div>

      <div className={styles.unitList}>
        {block.units.map((unit) => (
          <UnitChip key={unit.id} unit={unit} />
        ))}
      </div>

      <fetcher.Form
        method="post"
        className={styles.inline}
        aria-label={`Nova unidade em ${block.name}`}
        key={block.units.length}
      >
        <input type="hidden" name="block_id" value={block.id} />
        <TextField
          label="Nova unidade"
          name="number"
          placeholder="Ex.: 101"
          maxLength={20}
          required
        />
        <Button type="submit" name="intent" value="create-unit" disabled={busy}>
          Adicionar
        </Button>
      </fetcher.Form>

      <ResultAlert data={fetcher.data} />

      {renaming ? (
        <fetcher.Form method="post" className={styles.stack} onSubmit={() => setRenaming(false)}>
          <input type="hidden" name="block_id" value={block.id} />
          <TextField
            label="Nome do bloco"
            name="name"
            defaultValue={block.name}
            maxLength={60}
            required
          />
          <Button type="submit" name="intent" value="rename-block" disabled={busy}>
            Salvar nome
          </Button>
          <Button variant="secondary" onClick={() => setRenaming(false)}>
            Voltar
          </Button>
        </fetcher.Form>
      ) : confirmDelete ? (
        <fetcher.Form method="post" className={styles.stack}>
          <input type="hidden" name="block_id" value={block.id} />
          <Alert tone="warn">Excluir o {block.name}? Só dá para excluir bloco sem unidades.</Alert>
          <Button type="submit" name="intent" value="delete-block" disabled={busy}>
            Confirmar exclusão
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            Cancelar
          </Button>
        </fetcher.Form>
      ) : (
        <div className={styles.inline}>
          <Button variant="secondary" onClick={() => setRenaming(true)}>
            Renomear
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDelete(true)}>
            Excluir bloco
          </Button>
        </div>
      )}
    </Card>
  );
}

function UnitChip({ unit }: { unit: Block['units'][number] }) {
  const fetcher = useFetcher<Result>();
  const [editing, setEditing] = useState(false);
  const busy = fetcher.state !== 'idle';

  if (!editing) {
    return (
      <span className={styles.unitItem}>
        <button
          type="button"
          className={styles.unitChip}
          onClick={() => setEditing(true)}
          aria-label={`Editar unidade ${unit.number}`}
        >
          {unit.number}
        </button>
        {fetcher.data && 'error' in fetcher.data && (
          <span role="alert" className={styles.unitError}>
            {fetcher.data.error.message}
          </span>
        )}
      </span>
    );
  }

  return (
    <fetcher.Form
      method="post"
      className={styles.unitEdit}
      onSubmit={() => setEditing(false)}
      aria-label={`Unidade ${unit.number}`}
    >
      <input type="hidden" name="unit_id" value={unit.id} />
      <TextField
        label={`Número da unidade ${unit.number}`}
        name="number"
        defaultValue={unit.number}
        maxLength={20}
        required
      />
      <div className={styles.inline}>
        <Button type="submit" name="intent" value="update-unit" disabled={busy}>
          Salvar
        </Button>
        <Button
          variant="secondary"
          type="submit"
          name="intent"
          value="delete-unit"
          formNoValidate
          disabled={busy}
        >
          Excluir
        </Button>
        <Button variant="secondary" onClick={() => setEditing(false)}>
          Voltar
        </Button>
      </div>
    </fetcher.Form>
  );
}
