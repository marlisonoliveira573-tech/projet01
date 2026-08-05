export const PERMISSIONS = {
  // Meus Pedidos
  VIEW_ORDERS: 'VIEW_ORDERS',
  CREATE_ORDER: 'CREATE_ORDER',
  EDIT_ORDER: 'EDIT_ORDER',
  CHANGE_ORDER_STATUS: 'CHANGE_ORDER_STATUS',
  CANCEL_ORDER: 'CANCEL_ORDER',
  PRINT_ORDER: 'PRINT_ORDER',
  DELETE_ORDER: 'DELETE_ORDER',

  // Delivery
  VIEW_DELIVERY: 'VIEW_DELIVERY',
  CREATE_DELIVERY: 'CREATE_DELIVERY',
  EDIT_DELIVERY: 'EDIT_DELIVERY',
  DISPATCH_ORDER: 'DISPATCH_ORDER',
  CANCEL_DELIVERY: 'CANCEL_DELIVERY',

  // Balcão
  VIEW_SALON: 'VIEW_SALON',
  CREATE_SALON_ORDER: 'CREATE_SALON_ORDER',
  EDIT_SALON_ORDER: 'EDIT_SALON_ORDER',
  CANCEL_SALON_ORDER: 'CANCEL_SALON_ORDER',
  FINISH_SALE: 'FINISH_SALE',

  // Mesas
  VIEW_TABLES: 'VIEW_TABLES',
  OPEN_TABLE: 'OPEN_TABLE',
  TRANSFER_TABLE: 'TRANSFER_TABLE',
  CLOSE_TABLE: 'CLOSE_TABLE',
  CANCEL_TABLE_ITEM: 'CANCEL_TABLE_ITEM',
  PRINT_BILL: 'PRINT_BILL',

  // Produtos
  VIEW_PRODUCTS: 'VIEW_PRODUCTS',
  CREATE_PRODUCT: 'CREATE_PRODUCT',
  EDIT_PRODUCT: 'EDIT_PRODUCT',
  CHANGE_PRICE: 'CHANGE_PRICE',
  CHANGE_STOCK: 'CHANGE_STOCK',
  DELETE_PRODUCT: 'DELETE_PRODUCT',

  // Central WhatsApp
  VIEW_CHATS: 'VIEW_CHATS',
  REPLY_CHATS: 'REPLY_CHATS',
  SEND_MESSAGES: 'SEND_MESSAGES',
  CREATE_AUTO_MESSAGES: 'CREATE_AUTO_MESSAGES',
  CLOSE_CHAT: 'CLOSE_CHAT',

  // Entregadores
  VIEW_COURIERS: 'VIEW_COURIERS',
  CREATE_COURIER: 'CREATE_COURIER',
  EDIT_COURIER: 'EDIT_COURIER',
  DELETE_COURIER: 'DELETE_COURIER',
  ASSIGN_DELIVERY: 'ASSIGN_DELIVERY',
  TRACK_LOCATION: 'TRACK_LOCATION',

  // Cupons
  VIEW_COUPONS: 'VIEW_COUPONS',
  CREATE_COUPON: 'CREATE_COUPON',
  EDIT_COUPON: 'EDIT_COUPON',
  ACTIVATE_COUPON: 'ACTIVATE_COUPON',
  DELETE_COUPON: 'DELETE_COUPON',

  // Campanhas
  VIEW_CAMPAIGNS: 'VIEW_CAMPAIGNS',
  CREATE_CAMPAIGN: 'CREATE_CAMPAIGN',
  EDIT_CAMPAIGN: 'EDIT_CAMPAIGN',
  SCHEDULE_CAMPAIGN: 'SCHEDULE_CAMPAIGN',
  DELETE_CAMPAIGN: 'DELETE_CAMPAIGN',

  // Categorias
  VIEW_CATEGORIES: 'VIEW_CATEGORIES',
  CREATE_CATEGORY: 'CREATE_CATEGORY',
  EDIT_CATEGORY: 'EDIT_CATEGORY',
  DELETE_CATEGORY: 'DELETE_CATEGORY',

  // Clientes
  VIEW_CUSTOMERS: 'VIEW_CUSTOMERS',
  CREATE_CUSTOMER: 'CREATE_CUSTOMER',
  EDIT_CUSTOMER: 'EDIT_CUSTOMER',
  DELETE_CUSTOMER: 'DELETE_CUSTOMER',
  VIEW_CUSTOMER_HISTORY: 'VIEW_CUSTOMER_HISTORY',

  // Dashboard
  VIEW_DASHBOARD: 'VIEW_DASHBOARD',
  VIEW_REPORTS: 'VIEW_REPORTS',
  EXPORT_DATA: 'EXPORT_DATA',

  // Financeiro
  VIEW_FINANCE: 'VIEW_FINANCE',
  REGISTER_INCOME: 'REGISTER_INCOME',
  REGISTER_EXPENSE: 'REGISTER_EXPENSE',
  EDIT_FINANCE: 'EDIT_FINANCE',
  DELETE_FINANCE: 'DELETE_FINANCE',
  CLOSE_REGISTER: 'CLOSE_REGISTER',
  OPEN_REGISTER: 'OPEN_REGISTER',
  ISSUE_FINANCE_REPORTS: 'ISSUE_FINANCE_REPORTS',

  // Estoque
  VIEW_STOCK: 'VIEW_STOCK',
  ADD_STOCK: 'ADD_STOCK',
  REMOVE_STOCK: 'REMOVE_STOCK',
  ADJUST_STOCK: 'ADJUST_STOCK',
  INVENTORY: 'INVENTORY',
  DELETE_STOCK_MOVEMENT: 'DELETE_STOCK_MOVEMENT',

  // Configurações
  VIEW_SETTINGS: 'VIEW_SETTINGS',
  EDIT_STORE_INFO: 'EDIT_STORE_INFO',
  CONFIG_DELIVERY: 'CONFIG_DELIVERY',
  CONFIG_WHATSAPP: 'CONFIG_WHATSAPP',
  CONFIG_PRINTERS: 'CONFIG_PRINTERS',
  EDIT_GENERAL_SETTINGS: 'EDIT_GENERAL_SETTINGS',

  // Colaboradores (Nova Aba)
  VIEW_EMPLOYEES: 'VIEW_EMPLOYEES',
  CREATE_EMPLOYEE: 'CREATE_EMPLOYEE',
  EDIT_EMPLOYEE: 'EDIT_EMPLOYEE',
  DELETE_EMPLOYEE: 'DELETE_EMPLOYEE',
  VIEW_PAYMENTS: 'VIEW_PAYMENTS',
  MANAGE_ROLES: 'MANAGE_ROLES',
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const PERMISSIONS_MAP: Record<Permission, { label: string, category: string }> = {
  // Meus Pedidos
  VIEW_ORDERS: { label: 'Visualizar Pedidos', category: 'Meus Pedidos' },
  CREATE_ORDER: { label: 'Criar Pedido', category: 'Meus Pedidos' },
  EDIT_ORDER: { label: 'Editar Pedido', category: 'Meus Pedidos' },
  CHANGE_ORDER_STATUS: { label: 'Alterar Status do Pedido', category: 'Meus Pedidos' },
  CANCEL_ORDER: { label: 'Cancelar Pedido', category: 'Meus Pedidos' },
  PRINT_ORDER: { label: 'Imprimir Pedido', category: 'Meus Pedidos' },
  DELETE_ORDER: { label: 'Deletar Pedido', category: 'Meus Pedidos' },

  // Delivery
  VIEW_DELIVERY: { label: 'Visualizar Delivery', category: 'Delivery' },
  CREATE_DELIVERY: { label: 'Criar Delivery', category: 'Delivery' },
  EDIT_DELIVERY: { label: 'Editar Delivery', category: 'Delivery' },
  DISPATCH_ORDER: { label: 'Despachar Pedido', category: 'Delivery' },
  CANCEL_DELIVERY: { label: 'Cancelar Delivery', category: 'Delivery' },

  // Balcão
  VIEW_SALON: { label: 'Visualizar Balcão', category: 'Balcão' },
  CREATE_SALON_ORDER: { label: 'Criar Pedido Balcão', category: 'Balcão' },
  EDIT_SALON_ORDER: { label: 'Editar Pedido Balcão', category: 'Balcão' },
  CANCEL_SALON_ORDER: { label: 'Cancelar Pedido Balcão', category: 'Balcão' },
  FINISH_SALE: { label: 'Finalizar Venda', category: 'Balcão' },

  // Mesas
  VIEW_TABLES: { label: 'Visualizar Mesas', category: 'Mesas' },
  OPEN_TABLE: { label: 'Abrir Mesa', category: 'Mesas' },
  TRANSFER_TABLE: { label: 'Transferir Mesa', category: 'Mesas' },
  CLOSE_TABLE: { label: 'Fechar Mesa', category: 'Mesas' },
  CANCEL_TABLE_ITEM: { label: 'Cancelar Item', category: 'Mesas' },
  PRINT_BILL: { label: 'Imprimir Conta', category: 'Mesas' },

  // Produtos
  VIEW_PRODUCTS: { label: 'Visualizar Produtos', category: 'Produtos' },
  CREATE_PRODUCT: { label: 'Criar Produto', category: 'Produtos' },
  EDIT_PRODUCT: { label: 'Editar Produto', category: 'Produtos' },
  CHANGE_PRICE: { label: 'Alterar Preço', category: 'Produtos' },
  CHANGE_STOCK: { label: 'Alterar Estoque', category: 'Produtos' },
  DELETE_PRODUCT: { label: 'Deletar Produto', category: 'Produtos' },

  // Central WhatsApp
  VIEW_CHATS: { label: 'Visualizar Chats', category: 'Central WhatsApp' },
  REPLY_CHATS: { label: 'Responder Chats', category: 'Central WhatsApp' },
  SEND_MESSAGES: { label: 'Enviar Mensagens', category: 'Central WhatsApp' },
  CREATE_AUTO_MESSAGES: { label: 'Criar Msg Automáticas', category: 'Central WhatsApp' },
  CLOSE_CHAT: { label: 'Fechar Chat', category: 'Central WhatsApp' },

  // Entregadores
  VIEW_COURIERS: { label: 'Visualizar Entregadores', category: 'Entregadores' },
  CREATE_COURIER: { label: 'Cadastrar Entregador', category: 'Entregadores' },
  EDIT_COURIER: { label: 'Editar Entregador', category: 'Entregadores' },
  DELETE_COURIER: { label: 'Deletar Entregador', category: 'Entregadores' },
  ASSIGN_DELIVERY: { label: 'Atribuir Entrega', category: 'Entregadores' },
  TRACK_LOCATION: { label: 'Rastrear Localização', category: 'Entregadores' },

  // Cupons
  VIEW_COUPONS: { label: 'Visualizar Cupons', category: 'Cupons' },
  CREATE_COUPON: { label: 'Criar Cupom', category: 'Cupons' },
  EDIT_COUPON: { label: 'Editar Cupom', category: 'Cupons' },
  ACTIVATE_COUPON: { label: 'Ativar/Desativar Cupom', category: 'Cupons' },
  DELETE_COUPON: { label: 'Deletar Cupom', category: 'Cupons' },

  // Campanhas
  VIEW_CAMPAIGNS: { label: 'Visualizar Campanhas', category: 'Campanhas' },
  CREATE_CAMPAIGN: { label: 'Criar Campanha', category: 'Campanhas' },
  EDIT_CAMPAIGN: { label: 'Editar Campanha', category: 'Campanhas' },
  SCHEDULE_CAMPAIGN: { label: 'Agendar Campanha', category: 'Campanhas' },
  DELETE_CAMPAIGN: { label: 'Deletar Campanha', category: 'Campanhas' },

  // Categorias
  VIEW_CATEGORIES: { label: 'Visualizar Categorias', category: 'Categorias' },
  CREATE_CATEGORY: { label: 'Criar Categoria', category: 'Categorias' },
  EDIT_CATEGORY: { label: 'Editar Categoria', category: 'Categorias' },
  DELETE_CATEGORY: { label: 'Deletar Categoria', category: 'Categorias' },

  // Clientes
  VIEW_CUSTOMERS: { label: 'Visualizar Clientes', category: 'Clientes' },
  CREATE_CUSTOMER: { label: 'Criar Cliente', category: 'Clientes' },
  EDIT_CUSTOMER: { label: 'Editar Cliente', category: 'Clientes' },
  DELETE_CUSTOMER: { label: 'Deletar Cliente', category: 'Clientes' },
  VIEW_CUSTOMER_HISTORY: { label: 'Histórico do Cliente', category: 'Clientes' },

  // Dashboard
  VIEW_DASHBOARD: { label: 'Visualizar Dashboard', category: 'Dashboard' },
  VIEW_REPORTS: { label: 'Visualizar Relatórios', category: 'Dashboard' },
  EXPORT_DATA: { label: 'Exportar Dados', category: 'Dashboard' },

  // Financeiro
  VIEW_FINANCE: { label: 'Visualizar Financeiro', category: 'Financeiro' },
  REGISTER_INCOME: { label: 'Registrar Receita', category: 'Financeiro' },
  REGISTER_EXPENSE: { label: 'Registrar Despesa', category: 'Financeiro' },
  EDIT_FINANCE: { label: 'Editar Lançamento', category: 'Financeiro' },
  DELETE_FINANCE: { label: 'Deletar Lançamento', category: 'Financeiro' },
  CLOSE_REGISTER: { label: 'Fechar Caixa', category: 'Financeiro' },
  OPEN_REGISTER: { label: 'Abrir Caixa', category: 'Financeiro' },
  ISSUE_FINANCE_REPORTS: { label: 'Emitir Relatórios', category: 'Financeiro' },

  // Estoque
  VIEW_STOCK: { label: 'Visualizar Estoque', category: 'Estoque' },
  ADD_STOCK: { label: 'Adicionar Estoque', category: 'Estoque' },
  REMOVE_STOCK: { label: 'Remover Estoque', category: 'Estoque' },
  ADJUST_STOCK: { label: 'Ajustar Estoque', category: 'Estoque' },
  INVENTORY: { label: 'Inventário', category: 'Estoque' },
  DELETE_STOCK_MOVEMENT: { label: 'Deletar Movimentação', category: 'Estoque' },

  // Configurações
  VIEW_SETTINGS: { label: 'Visualizar Configurações', category: 'Configurações' },
  EDIT_STORE_INFO: { label: 'Editar Loja', category: 'Configurações' },
  CONFIG_DELIVERY: { label: 'Configurar Delivery', category: 'Configurações' },
  CONFIG_WHATSAPP: { label: 'Configurar WhatsApp', category: 'Configurações' },
  CONFIG_PRINTERS: { label: 'Configurar Impressoras', category: 'Configurações' },
  EDIT_GENERAL_SETTINGS: { label: 'Configurações Gerais', category: 'Configurações' },

  // Colaboradores (Nova Aba)
  VIEW_EMPLOYEES: { label: 'Visualizar Colaboradores', category: 'Colaboradores' },
  CREATE_EMPLOYEE: { label: 'Cadastrar Colaborador', category: 'Colaboradores' },
  EDIT_EMPLOYEE: { label: 'Editar Colaborador', category: 'Colaboradores' },
  DELETE_EMPLOYEE: { label: 'Deletar Colaborador', category: 'Colaboradores' },
  VIEW_PAYMENTS: { label: 'Visualizar Pagamentos', category: 'Colaboradores' },
  MANAGE_ROLES: { label: 'Gerenciar Cargos', category: 'Colaboradores' },
};
