import { MercadoPagoConfig, Payment, Preference, PaymentRefund } from 'mercadopago';

// Instância padrão do SDK não inicializada
// Será instanciada dinamicamente com o token do lojista na hora do uso
export function getMercadoPagoClient(accessToken: string) {
  return new MercadoPagoConfig({ accessToken, options: { timeout: 10000 } });
}

export type CreatePixPaymentData = {
  transactionAmount: number;
  description: string;
  email: string;
  externalReference: string; // Order ID or OrderNumber
};

/**
 * Cria um pagamento via PIX retornando o QRCode Base64 e o QRCode Copia e Cola
 */
export async function createPixPayment(accessToken: string, data: CreatePixPaymentData) {
  try {
    const client = getMercadoPagoClient(accessToken);
    const payment = new Payment(client);
    
    // Na API v2 do Mercado Pago, a criação de PIX exige first_name e email válidos. 
    // Passaremos dados dummy caso não tenhamos.
    const body = {
      transaction_amount: Number(data.transactionAmount.toFixed(2)),
      description: data.description,
      payment_method_id: 'pix',
      payer: {
        email: data.email || 'comprador@gestorjet.com.br',
        first_name: 'Comprador',
      },
      external_reference: data.externalReference,
    };

    const response = await payment.create({ body });
    
    return {
      success: true,
      id: response.id,
      status: response.status,
      qrCodeBase64: response.point_of_interaction?.transaction_data?.qr_code_base64,
      qrCode: response.point_of_interaction?.transaction_data?.qr_code,
      ticketUrl: response.point_of_interaction?.transaction_data?.ticket_url,
    };
  } catch (error: any) {
    console.error('Erro ao criar PIX MP:', error);
    return {
      success: false,
      error: error.message || 'Erro desconhecido ao criar PIX',
    };
  }
}

/**
 * Cria um estorno total de um pagamento
 */
export async function createRefund(accessToken: string, paymentId: number | string) {
  try {
    const client = getMercadoPagoClient(accessToken);
    const refund = new PaymentRefund(client);
    
    const response = await refund.create({ payment_id: Number(paymentId) });
    
    return {
      success: true,
      id: response.id,
      status: response.status,
    };
  } catch (error: any) {
    console.error('Erro ao criar Estorno MP:', error);
    return {
      success: false,
      error: error.message || 'Erro desconhecido ao processar estorno',
    };
  }
}

/**
 * Consulta o status de um pagamento
 */
export async function getPaymentStatus(accessToken: string, paymentId: number | string) {
  try {
    const client = getMercadoPagoClient(accessToken);
    const payment = new Payment(client);
    
    const response = await payment.get({ id: Number(paymentId) });
    
    return {
      success: true,
      status: response.status, // approved, pending, rejected, cancelled, refunded
      externalReference: response.external_reference,
    };
  } catch (error: any) {
    console.error('Erro ao consultar Pagamento MP:', error);
    return {
      success: false,
      error: error.message || 'Erro desconhecido ao consultar pagamento',
    };
  }
}
