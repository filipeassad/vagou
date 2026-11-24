import type { Me, MyMembership } from '../src/lib/me.ts';

export const CID = '11111111-1111-4111-8111-111111111111';
export const CID_B = '22222222-2222-4222-8222-222222222222';
export const UNIT_ID = '33333333-3333-4333-8333-333333333333';
export const BLOCK_ID = '44444444-4444-4444-8444-444444444444';

let seq = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

/** Vínculo de exemplo: morador aprovado, proprietário do Bloco 2 · 101 do Residencial A. */
export function membership(overrides: Partial<MyMembership> = {}): MyMembership {
  return {
    id: uuid(),
    role: 'resident',
    status: 'approved',
    can_list_spots: false,
    unit_relation: 'owner',
    rejection_reason: null,
    condominium: {
      id: CID,
      name: 'Residencial A',
      timezone: 'America/Sao_Paulo',
      public_code: 'K7M2Q9XA',
    },
    unit: { id: UNIT_ID, number: '101', block: { id: BLOCK_ID, name: 'Bloco 2' } },
    ...overrides,
  };
}

/** `GET /v1/me` de exemplo. */
export function me(memberships: MyMembership[] = [membership()], overrides: Partial<Me> = {}): Me {
  return {
    id: uuid(),
    name: 'Carla Souza',
    email: 'carla@example.com',
    phone: '67999990000',
    is_admin: false,
    memberships,
    ...overrides,
  };
}

/** Rota `GET /v1/me` para o `mockApi`. */
export const meRoute = (body: Me) => ({ 'GET /v1/me': { body } });
