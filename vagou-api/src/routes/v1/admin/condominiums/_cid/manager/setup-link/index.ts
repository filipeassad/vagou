import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { CondominiumParams } from '../../../../../../../schemas/condominiums.ts';
import { ManagerSetupLink } from '../../../../../../../schemas/admin.ts';

const ErrorRef = Type.Ref('ErrorResponse');

// POST /v1/admin/condominiums/:cid/manager/setup-link (login e is_admin: autohooks de /v1/admin)
const managerSetupLinkRoutes: FastifyPluginAsyncTypebox = async (fastify) => {
  fastify.post(
    '/',
    {
      schema: {
        tags: ['admin'],
        summary: 'Gerar link de definir senha do síndico (admin)',
        description:
          'Para o admin entregar o link por WhatsApp ou copiar. Gera um link novo (vale 7 dias) e invalida os anteriores. Só enquanto o síndico não definiu a senha: depois, 409 MANAGER_PASSWORD_ALREADY_SET (o síndico usa "Esqueci minha senha"). Condomínio sem síndico: 409 CONDOMINIUM_WITHOUT_MANAGER.',
        security: [{ bearerAuth: [] }],
        params: CondominiumParams,
        response: {
          200: ManagerSetupLink,
          401: ErrorRef,
          403: ErrorRef,
          404: ErrorRef,
          409: ErrorRef,
        },
      },
    },
    async (request) => fastify.adminService.managerSetupLink(request.params.cid),
  );
};

export default managerSetupLinkRoutes;
