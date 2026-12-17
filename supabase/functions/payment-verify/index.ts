import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

/**
 * Payment Provider Abstraction Layer
 * Live online payments remain disabled until a concrete provider (e.g., Paystack, Hubtel,
 * Flutterwave, Stripe) is selected, configured via server secrets, and verified end-to-end.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const provider = Deno.env.get('PAYMENT_GATEWAY_PROVIDER');
  const secretKey = Deno.env.get('PAYMENT_GATEWAY_SECRET_KEY');

  if (!provider || !secretKey) {
    return jsonResponse(
      {
        configured: false,
        provider: null,
        error:
          'No online payment gateway is currently configured. Use verified direct payment recording (Cash / Bank Transfer) until a live provider is selected.',
      },
      501,
    );
  }

  return jsonResponse(
    {
      configured: false,
      provider,
      error: `Adapter for provider "${provider}" must be implemented and verified before accepting live online payments.`,
    },
    501,
  );
});
