const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = process.env.PORT || 3000;

// Inicializa a aplicação Next.js
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  // Campaign worker agora é gerenciado pelo WhatsApp Integration Service (Evolution API)
  const httpServer = createServer((req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Erro ao lidar com requisição HTTP', err);
      res.statusCode = 500;
      res.end('internal server error');
    }
  });

  // Inicializa o Socket.io acoplado ao servidor HTTP do Next.js
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const couriersLocations = {}; // { courierId: { tenantId, lat, lng, speed, heading, accuracy, battery, status, lastUpdate } }
  
  // Fila para gravação em batch no banco
  const locationHistoryBuffer = [];
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  // Salva no banco de dados a cada 15 segundos se houver dados
  setInterval(async () => {
    if (locationHistoryBuffer.length > 0) {
      const batch = locationHistoryBuffer.splice(0, locationHistoryBuffer.length);
      try {
        await prisma.courierLocationHistory.createMany({
          data: batch
        });
        console.log(`[Socket] Salvo ${batch.length} localizações de entregadores no banco.`);
      } catch (err) {
        console.error('[Socket] Erro ao salvar log de localizações:', err);
      }
    }
  }, 15000);

  io.on('connection', (socket) => {
    console.log(`[Socket] Novo cliente conectado: ${socket.id}`);

    socket.on('join_tenant', (tenantId) => {
      socket.join(tenantId);
      console.log(`[Socket] Cliente ${socket.id} entrou na sala do tenant: ${tenantId}`);
      
      const tenantCouriers = Object.entries(couriersLocations)
        .filter(([_, data]) => data.tenantId === tenantId)
        .map(([id, data]) => ({ id, ...data }));
      
      socket.emit('initial_locations', tenantCouriers);
    });

    socket.on('update_location', (data) => {
      const { tenantId, courierId, lat, lng, speed, heading, accuracy, battery, status } = data;
      
      if (tenantId && courierId) {
        const now = Date.now();
        
        if (!couriersLocations[courierId]) {
          couriersLocations[courierId] = { tenantId, lat, lng, speed, heading, accuracy, battery, status: status || 'AVAILABLE', lastUpdate: now };
        } else {
          Object.assign(couriersLocations[courierId], { lat, lng, speed, heading, accuracy, battery, lastUpdate: now });
          if (status) couriersLocations[courierId].status = status;
        }
        
        // Coloca na fila para salvar no banco
        locationHistoryBuffer.push({
          courierId,
          lat,
          lng,
          speed: speed || null,
          heading: heading || null,
          accuracy: accuracy || null,
          battery: battery || null,
          timestamp: new Date()
        });
        
        // Emite para o dashboard em tempo real
        socket.to(tenantId).emit('courier_location_updated', {
          courierId,
          lat,
          lng,
          speed,
          heading,
          accuracy,
          battery,
          status: couriersLocations[courierId].status,
          lastUpdate: now
        });
      }
    });

    socket.on('courier_status_change', (data) => {
      const { tenantId, courierId, status } = data;
      if (tenantId && courierId) {
        if (couriersLocations[courierId]) {
          couriersLocations[courierId].status = status;
          couriersLocations[courierId].lastUpdate = Date.now();
        }
        socket.to(tenantId).emit('courier_status_updated', { courierId, status });
        
        // Atualiza no banco o status
        prisma.courier.update({
          where: { id: courierId },
          data: { status }
        }).catch(err => console.error(err));
      }
    });

    socket.on('order_status_update', (data) => {
      const { tenantId, orderId, status } = data;
      if (tenantId) {
        io.to(tenantId).emit('order_status_changed', { orderId, status });
      }
    });

    socket.on('courier_rejected_order', (data) => {
      const { tenantId, orderId, orderNumber, courierName } = data;
      if (tenantId) {
        // Notifica o dashboard da gestão (quem estiver na sala tenantId)
        io.to(tenantId).emit('admin_notification', {
          title: 'Entrega Recusada',
          message: `O entregador ${courierName} recusou o pedido #${orderNumber}.`,
          type: 'warning',
          orderId
        });
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Cliente desconectado: ${socket.id}`);
    });
  });

  httpServer.once('error', (err) => {
    console.error(err);
    process.exit(1);
  });

  httpServer.listen(port, () => {
    console.log(`> Servidor Integrado rodando em http://${hostname}:${port}`);
  });
});
