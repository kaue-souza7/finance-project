export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: PushSubscriptionKeys;
  userAgent?: string;
  oldEndpoint?: string;
}

export interface PushPreferences {
  enabled: boolean;
  dailyMotivation: boolean;
  dueReminders: boolean;
  invites: boolean;
  dailyTime: string;
}

export interface VapidPublicKeyResponse {
  publicKey: string;
}

export interface PushTestResponse {
  scheduled?: boolean;
  message?: string;
}
