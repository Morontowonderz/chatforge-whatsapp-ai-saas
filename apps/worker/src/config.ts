import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  whatsappVerifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'chatforge_verify',
  whatsappAppSecret: process.env.WHATSAPP_APP_SECRET || '',
  internalToken: process.env.CHATFORGE_INTERNAL_TOKEN || '',
  whatsappToken: process.env.WHATSAPP_TOKEN || '',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY || '',
  paystackBaseUrl: process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co',
  redisUrl: process.env.REDIS_URL || '',
  conversationWindow: 10,
  rateLimitPerLead: 5,
  rateLimitWindowMs: 10_000,
};

export function isMockMode() {
  return !config.whatsappToken;
}

/** Demo data must never reach a live WhatsApp connection or production worker. */
export function requiresLiveDatabase(settings: Pick<typeof config, 'nodeEnv' | 'whatsappToken'> = config): boolean {
  return settings.nodeEnv === 'production' || Boolean(settings.whatsappToken);
}
