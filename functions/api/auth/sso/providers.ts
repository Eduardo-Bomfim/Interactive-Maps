/**
 * GET /api/auth/sso/providers
 * Returns configured status for supported SSO/OAuth providers.
 */
import type { AppPagesFunction } from '../../../_lib/env';
import { getConfiguredProviders } from '../../../_lib/oauth';
import { jsonResponse } from '../../../_lib/security';

export const onRequestGet: AppPagesFunction = async ({ env }) => {
  return jsonResponse({
    providers: getConfiguredProviders(env),
  });
};
