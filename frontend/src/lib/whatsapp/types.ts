export interface EvolutionInstanceConfig {
  instanceName: string;
  qrcode?: boolean;
  integration?: string;
  webhook?: {
    url: string;
    byEvents: boolean;
    base64: boolean;
    events: string[];
  };
}

export interface WebhookEvent {
  event: string;
  instance: string;
  data: any;
  destination?: string;
  date_time?: string;
  server_url?: string;
  apikey?: string;
}

export interface SendMessageOptions {
  delay?: number;
  presence?: 'composing' | 'recording' | 'available' | 'unavailable';
}

export interface SendTextPayload {
  number: string;
  text: string;
  options?: SendMessageOptions;
}

export interface SendMediaPayload {
  number: string;
  mediatype: 'image' | 'video' | 'document' | 'audio';
  media: string;
  caption?: string;
  fileName?: string;
}

export interface SendAudioPayload {
  number: string;
  audio: string;
}

export interface ConnectionState {
  instance: {
    state: 'open' | 'close' | 'connecting';
  };
}

export interface ConnectInstanceResponse {
  base64: string;
  count: number;
}
