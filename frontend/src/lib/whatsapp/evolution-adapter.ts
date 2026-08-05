import {
  EvolutionInstanceConfig,
  SendTextPayload,
  SendMediaPayload,
  SendAudioPayload,
  ConnectionState,
  ConnectInstanceResponse,
} from './types';

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || '';

const headers = {
  'Content-Type': 'application/json',
  apikey: EVOLUTION_API_KEY,
};

async function fetchEvolution<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${EVOLUTION_API_URL}${endpoint}`, {
    ...options,
    headers: {
      ...headers,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Evolution API error (${response.status}): ${errorText}`);
  }

  return response.json();
}

export const evolutionAdapter = {
  createInstance: async (config: EvolutionInstanceConfig) => {
    return fetchEvolution('/instance/create', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  connectInstance: async (instanceName: string): Promise<ConnectInstanceResponse> => {
    return fetchEvolution(`/instance/connect/${instanceName}`, {
      method: 'GET',
    });
  },

  getConnectionState: async (instanceName: string): Promise<ConnectionState> => {
    return fetchEvolution(`/instance/connectionState/${instanceName}`, {
      method: 'GET',
    });
  },

  deleteInstance: async (instanceName: string) => {
    return fetchEvolution(`/instance/delete/${instanceName}`, {
      method: 'DELETE',
    });
  },

  logoutInstance: async (instanceName: string) => {
    return fetchEvolution(`/instance/logout/${instanceName}`, {
      method: 'DELETE',
    });
  },

  restartInstance: async (instanceName: string) => {
    return fetchEvolution(`/instance/restart/${instanceName}`, {
      method: 'PUT',
    });
  },

  sendText: async (instanceName: string, payload: SendTextPayload) => {
    return fetchEvolution(`/message/sendText/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sendMedia: async (instanceName: string, payload: SendMediaPayload) => {
    return fetchEvolution(`/message/sendMedia/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sendAudio: async (instanceName: string, payload: SendAudioPayload) => {
    return fetchEvolution(`/message/sendWhatsAppAudio/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  setWebhook: async (instanceName: string, config: any) => {
    return fetchEvolution(`/webhook/set/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  fetchInstances: async () => {
    return fetchEvolution('/instance/fetchInstances', {
      method: 'GET',
    });
  },
};
