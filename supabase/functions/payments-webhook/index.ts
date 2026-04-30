import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyWebhook, EventName, type PaddleEnv } from '../_shared/paddle.ts';

let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );
  }
  return _supabase;
}

// Map a price_id to a plan tier in profiles.plan
function priceIdToPlan(priceId: string): 'pro' | 'business' | null {
  if (priceId === 'pro_monthly' || priceId === 'pro_yearly') return 'pro';
  if (priceId === 'business_monthly' || priceId === 'business_yearly') return 'business';
  return null;
}

async function handleSubscriptionCreated(data: any, env: PaddleEnv) {
  const { id, customerId, items, status, currentBillingPeriod, customData } = data;
  const userId = customData?.userId;
  if (!userId) {
    console.error('No userId in customData');
    return;
  }
  const item = items[0];
  const priceId = item.price.importMeta?.externalId;
  const productId = item.product.importMeta?.externalId;
  if (!priceId || !productId) {
    console.warn('Skipping subscription: missing importMeta.externalId', {
      rawPriceId: item.price.id, rawProductId: item.product.id,
    });
    return;
  }

  await getSupabase().from('subscriptions').upsert({
    user_id: userId,
    paddle_subscription_id: id,
    paddle_customer_id: customerId,
    product_id: productId,
    price_id: priceId,
    status: status,
    current_period_start: currentBillingPeriod?.startsAt,
    current_period_end: currentBillingPeriod?.endsAt,
    environment: env,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'paddle_subscription_id' });

  // Business logic: update plan + reset credits to 0 for new billing cycle.
  const plan = priceIdToPlan(priceId);
  if (plan) {
    await getSupabase().from('profiles')
      .update({ plan, credits_used: 0, updated_at: new Date().toISOString() })
      .eq('id', userId);
    // Per-chatbot credit usage is the real meter — reset every bot too.
    await getSupabase().from('chatbots')
      .update({ credits_used: 0, credits_reset_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('user_id', userId);
  }
}

async function handleSubscriptionUpdated(data: any, env: PaddleEnv) {
  const { id, status, items, currentBillingPeriod, scheduledChange, customData } = data;

  await getSupabase().from('subscriptions')
    .update({
      status,
      current_period_start: currentBillingPeriod?.startsAt,
      current_period_end: currentBillingPeriod?.endsAt,
      cancel_at_period_end: scheduledChange?.action === 'cancel',
      price_id: items?.[0]?.price?.importMeta?.externalId ?? undefined,
      product_id: items?.[0]?.product?.importMeta?.externalId ?? undefined,
      updated_at: new Date().toISOString(),
    })
    .eq('paddle_subscription_id', id)
    .eq('environment', env);

  // Plan change (upgrade/downgrade) — apply the new tier and reset credits
  // for the new billing cycle. Skip if scheduled to cancel.
  const newPriceId = items?.[0]?.price?.importMeta?.externalId;
  const userId = customData?.userId;
  if (userId && newPriceId && scheduledChange?.action !== 'cancel') {
    const plan = priceIdToPlan(newPriceId);
    if (plan) {
      await getSupabase().from('profiles')
        .update({ plan, credits_used: 0, updated_at: new Date().toISOString() })
        .eq('id', userId);
      await getSupabase().from('chatbots')
        .update({ credits_used: 0, credits_reset_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('user_id', userId);
    }
  }
}

async function handleSubscriptionCanceled(data: any, env: PaddleEnv) {
  // Access continues until current_period_end (handled by has_active_subscription).
  // We do NOT immediately downgrade profiles.plan — that happens lazily when
  // useSubscription detects no active subscription, falling back to 'free'.
  await getSupabase().from('subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('paddle_subscription_id', data.id)
    .eq('environment', env);
}

async function handleTransactionCompleted(data: any, env: PaddleEnv) {
  const { items, customData } = data;
  const userId = customData?.userId;
  if (!userId || !items?.length) return;

  for (const item of items) {
    const priceId = item.price?.importMeta?.externalId;
    if (priceId === 'credits_10k') {
      // Credits are tracked PER CHATBOT. Add-on resets credits_used=0 on
      // every chatbot the user owns, giving each a fresh full quota.
      await getSupabase().from('chatbots')
        .update({ credits_used: 0, updated_at: new Date().toISOString() })
        .eq('user_id', userId);
      console.log(`Refreshed credits for all chatbots of user ${userId} (env=${env})`);
    }
  }
}

async function handleWebhook(req: Request, env: PaddleEnv) {
  const event = await verifyWebhook(req, env);
  switch (event.eventType) {
    case EventName.SubscriptionCreated:
      await handleSubscriptionCreated(event.data, env); break;
    case EventName.SubscriptionUpdated:
      await handleSubscriptionUpdated(event.data, env); break;
    case EventName.SubscriptionCanceled:
      await handleSubscriptionCanceled(event.data, env); break;
    case EventName.TransactionCompleted:
      await handleTransactionCompleted(event.data, env); break;
    default:
      console.log('Unhandled event:', event.eventType);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const url = new URL(req.url);
  const env = (url.searchParams.get('env') || 'sandbox') as PaddleEnv;
  try {
    await handleWebhook(req, env);
    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('Webhook error:', e);
    return new Response('Webhook error', { status: 400 });
  }
});