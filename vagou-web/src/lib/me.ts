import { redirect } from 'react-router';
import { request } from '../api/client.ts';
import type { paths } from '../api/schema.d.ts';
import type { Session } from '../api/session.ts';

/** Usuário logado e vínculos (`GET /v1/me`). */
export type Me = paths['/v1/me']['get']['responses'][200]['content']['application/json'];
export type MyMembership = Me['memberships'][number];

const inFlight = new WeakMap<Session, Promise<Me>>();

/**
 * `GET /v1/me`, uma chamada por vez: os loaders de uma navegação rodam em paralelo (o da
 * área logada e o da tela) e dividem a mesma resposta. A navegação seguinte busca de novo.
 */
export function loadMe(session: Session): Promise<Me> {
  const current = inFlight.get(session);
  if (current) return current;
  const call = request(session.api.GET('/v1/me')).finally(() => inFlight.delete(session));
  inFlight.set(session, call);
  return call;
}

/** Sem sessão → tela de login, voltando para cá depois (W3). */
export async function requireMe(session: Session, req: Request): Promise<Me> {
  await session.ready();
  if (!session.isAuthenticated()) {
    const url = new URL(req.url);
    throw redirect(`/entrar?voltar=${encodeURIComponent(url.pathname + url.search)}`);
  }
  return loadMe(session);
}

/**
 * Vínculo do usuário com o condomínio da URL. Sem vínculo (removido, ou condomínio de
 * outra pessoa) → volta para o início (req. 24 e 26). A API confere de novo em toda rota.
 */
export async function requireMembership(session: Session, req: Request, cid: string | undefined) {
  const me = await requireMe(session, req);
  const membership = me.memberships.find((m) => m.condominium.id === cid);
  if (!membership) throw redirect('/');
  return { me, membership };
}

/** Telas de gestão: só o síndico aprovado; os outros voltam para o início do condomínio. */
export async function requireManager(session: Session, req: Request, cid: string | undefined) {
  const result = await requireMembership(session, req, cid);
  if (result.membership.role !== 'manager' || result.membership.status !== 'approved') {
    throw redirect(`/condominios/${cid}`);
  }
  return result;
}

export const roleLabel: Record<MyMembership['role'], string> = {
  resident: 'Morador',
  manager: 'Síndico',
  front_desk: 'Portaria',
};

export const relationLabel = { owner: 'Proprietário', tenant: 'Inquilino' } as const;
