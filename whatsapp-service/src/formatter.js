// src/formatter.js

function formatBrazilianNumber(phone) {
  // Remove tudo que não for dígito
  let cleanNumber = phone.replace(/\D/g, '');

  // Se já começar com 55 e tiver tamanho adequado, mantém
  if (cleanNumber.startsWith('55') && cleanNumber.length >= 12) {
    return cleanNumber;
  }

  // Se não tem 55, adiciona
  if (cleanNumber.length === 10 || cleanNumber.length === 11) {
    return '55' + cleanNumber;
  }

  // Fallback
  return cleanNumber;
}

module.exports = { formatBrazilianNumber };
