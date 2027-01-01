import { Type, type Static } from 'typebox';
import { Email } from './auth.ts';
import { DateTime } from './common.ts';

const Name = Type.String({ minLength: 1, maxLength: 120 });

export const CreateCondominiumBody = Type.Object({
  name: Name,
  address: Type.String({ minLength: 1, maxLength: 300 }),
  timezone: Type.Optional(
    Type.String({
      default: 'America/Sao_Paulo',
      description: 'Fuso IANA usado para exibir horários (restrições técnicas)',
    }),
  ),
  manager: Type.Object({
    name: Name,
    email: Email,
    phone: Type.Optional(Type.String({ minLength: 8, maxLength: 20 })),
  }),
});
export type CreateCondominiumBody = Static<typeof CreateCondominiumBody>;

export const AdminCondominium = Type.Object({
  id: Type.String({ format: 'uuid' }),
  name: Type.String(),
  address: Type.String(),
  public_code: Type.String({ description: 'Código do link do QR Code de cadastro (req. 6)' }),
  timezone: Type.String(),
  created_at: DateTime,
  manager: Type.Union([
    Type.Object({
      id: Type.String({ format: 'uuid' }),
      name: Type.String(),
      email: Type.String(),
      password_set: Type.Boolean({
        description:
          'O síndico já definiu a senha. Se não, o admin pode gerar um link novo (POST .../manager/setup-link)',
      }),
    }),
    Type.Null(),
  ]),
});

export const AdminCondominiumList = Type.Object({ items: Type.Array(AdminCondominium) });

/** Link de definir senha do síndico, para o admin entregar por WhatsApp ou copiar. */
export const ManagerSetupLink = Type.Object({
  url: Type.String({ description: 'Link de definir senha (token no fragmento `#token=`)' }),
  expires_at: DateTime,
});
