import { Order } from "@/contexts/OrdersContext";
import { Settings } from "@/contexts/SettingsContext";

// ESC/POS Commands
const ESC = 0x1B;
const GS = 0x1D;

const cmdInit = [ESC, 0x40]; // Initialize printer
const cmdCenter = [ESC, 0x61, 0x01]; // Align center
const cmdLeft = [ESC, 0x61, 0x00]; // Align left
const cmdRight = [ESC, 0x61, 0x02]; // Align right
const cmdBoldOn = [ESC, 0x45, 0x01]; // Emphasized mode on
const cmdBoldOff = [ESC, 0x45, 0x00]; // Emphasized mode off
const cmdDoubleHeightWidth = [GS, 0x21, 0x11]; // Double height & width
const cmdNormalSize = [GS, 0x21, 0x00]; // Normal size
const cmdCut = [GS, 0x56, 0x00]; // Full cut

function encodeText(text: string): number[] {
  // Simples ASCII encoder. Caracteres acentuados precisam de page table, 
  // mas para simplificar usaremos a conversão básica.
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return Array.from(normalized).map(c => c.charCodeAt(0));
}

function createLine(text: string): number[] {
  return [...encodeText(text), 0x0A]; // 0x0A is Newline
}

export function generateReceiptBuffer(order: Order, settings: Settings): Uint8Array {
  const buffer: number[] = [];

  const addCmd = (cmd: number[]) => buffer.push(...cmd);
  const addText = (text: string) => buffer.push(...encodeText(text));
  const addLine = (text: string) => buffer.push(...createLine(text));
  const addDivider = () => addLine("-".repeat(48));

  // Init
  addCmd(cmdInit);
  
  // Cabeçalho da loja
  addCmd(cmdCenter);
  addCmd(cmdBoldOn);
  addLine(settings.storeName.toUpperCase());
  addCmd(cmdBoldOff);
  addLine(settings.storeAddress);
  addLine(`Tel: ${settings.storePhone}`);
  addLine(`Data: ${new Date(order.timestamp).toLocaleDateString('pt-BR')} - Hora: ${order.createdAt}`);
  addDivider();

  // Tipo de Pedido e Origem
  addCmd(cmdDoubleHeightWidth);
  const isDelivery = order.origin === "DELIVERY_APP" || order.origin === "DELIVERY_MANUAL";
  const typeText = order.origin === 'SALON' ? `MESA ${order.tableNumber || '-'}` : (isDelivery ? 'DELIVERY' : 'RETIRADA');
  addLine(typeText);
  addCmd(cmdNormalSize);
  
  addCmd(cmdBoldOn);
  addLine(`PEDIDO #${order.orderNumber}`);
  addCmd(cmdBoldOff);
  if (order.attendantName && order.origin === 'SALON') {
    addLine(`Atendente: ${order.attendantName}`);
  }
  addDivider();

  // Dados do Cliente
  addCmd(cmdLeft);
  if (order.customerName) {
    addCmd(cmdBoldOn);
    addLine(`Cliente: ${order.customerName.toUpperCase()}`);
    addCmd(cmdBoldOff);
  }
  if (isDelivery && order.address) {
    addLine("ENDERECO DE ENTREGA:");
    addCmd(cmdBoldOn);
    addLine(order.address);
    addCmd(cmdBoldOff);
  }
  addDivider();

  // Itens
  addLine("QTD ITEM                            TOTAL");
  addDivider();
  
  order.items.forEach(item => {
    // Layout basico: Qtd (3) Nome (30) Total (10)
    const qty = `${item.quantity}x `.padEnd(4);
    const name = item.name.toUpperCase().substring(0, 30);
    const total = `R$ ${(item.price * item.quantity).toFixed(2)}`.padStart(10);
    
    // Calcula espacamento
    const spaces = 48 - (qty.length + name.length + total.length);
    const line = qty + name + " ".repeat(Math.max(0, spaces)) + total;
    
    addCmd(cmdBoldOn);
    addLine(line);
    addCmd(cmdBoldOff);

    if (item.notes) {
      addLine(`   Obs: ${item.notes.toUpperCase()}`);
    }
  });
  addDivider();

  // Financeiro
  addCmd(cmdRight);
  addLine(`Subtotal: R$ ${order.subtotal.toFixed(2)}`);
  if (order.deliveryFee > 0) addLine(`Taxa Ent: R$ ${order.deliveryFee.toFixed(2)}`);
  if (order.discount > 0) addLine(`Desconto: -R$ ${order.discount.toFixed(2)}`);
  
  addCmd(cmdDoubleHeightWidth);
  addLine(`TOTAL: R$ ${order.total.toFixed(2)}`);
  addCmd(cmdNormalSize);
  addDivider();

  // Pagamento
  addCmd(cmdCenter);
  addLine("FORMA DE PAGAMENTO:");
  addCmd(cmdBoldOn);
  const payMethod = order.paymentMethod === 'PIX' ? 'PIX' : 
           order.paymentMethod === 'CREDIT_CARD' ? 'CARTAO CREDITO' : 
           order.paymentMethod === 'DEBIT_CARD' ? 'CARTAO DEBITO' : 
           order.paymentMethod === 'ONLINE_PAID' ? 'PAGO ONLINE' : 
           'DINHEIRO';
  addLine(payMethod);
  addCmd(cmdBoldOff);
  addDivider();

  // Footer
  addLine("*** GESTORJET SAAS ***");
  addLine("Nao possui valor fiscal.");
  addLine("Obrigado pela preferencia!");

  // Feed de papel (pula linhas para corte)
  buffer.push(0x0A, 0x0A, 0x0A, 0x0A, 0x0A);
  
  // Cut
  addCmd(cmdCut);

  return new Uint8Array(buffer);
}
