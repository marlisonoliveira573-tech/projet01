require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Permite qualquer origem em dev
    methods: ["GET", "POST"]
  }
});

// Mantém o estado atual (opcional, útil para quem se conecta depois)
const couriersLocations = {}; // { courierId: { lat, lng, lastUpdate } }

io.on('connection', (socket) => {
  console.log(`[Socket] Novo cliente conectado: ${socket.id}`);

  // Entregador ou Restaurante se junta a uma sala do Tenant
  socket.on('join_tenant', (tenantId) => {
    socket.join(tenantId);
    console.log(`[Socket] Cliente ${socket.id} entrou na sala do tenant: ${tenantId}`);
    
    // Envia a última posição conhecida ao entrar
    const tenantCouriers = Object.entries(couriersLocations)
      .filter(([_, data]) => data.tenantId === tenantId)
      .map(([id, data]) => ({ id, ...data }));
    
    socket.emit('initial_locations', tenantCouriers);
  });

  // Entregador enviando atualização de GPS
  socket.on('update_location', (data) => {
    const { tenantId, courierId, lat, lng } = data;
    if (tenantId && courierId) {
      if (couriersLocations[courierId]) {
        couriersLocations[courierId].lat = lat;
        couriersLocations[courierId].lng = lng;
        couriersLocations[courierId].lastUpdate = Date.now();
      } else {
        couriersLocations[courierId] = { tenantId, lat, lng, lastUpdate: Date.now() };
      }
      
      // Repassa imediatamente para todos da sala do Tenant (exceto o próprio remetente)
      socket.to(tenantId).emit('courier_location_updated', {
        courierId,
        lat,
        lng,
        lastUpdate: Date.now()
      });
    }
  });

  // Atualização de Status do Pedido (Entregador -> Restaurante/Cliente)
  socket.on('order_status_update', (data) => {
    const { tenantId, orderId, status } = data;
    if (tenantId) {
      // Repassa para a sala do Tenant e possível sala do Cliente
      io.to(tenantId).emit('order_status_changed', { orderId, status });
    }
  });

  // Entregador atualizando status online/offline
  socket.on('courier_status_update', (data) => {
    const { tenantId, courierId, status } = data;
    if (tenantId && courierId) {
      if (couriersLocations[courierId]) {
        couriersLocations[courierId].status = status;
        couriersLocations[courierId].lastUpdate = Date.now();
      }
      socket.to(tenantId).emit('courier_status_updated', { courierId, status });
    }
  });

  socket.on('disconnect', () => {
    console.log(`[Socket] Cliente desconectado: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3002;

server.listen(PORT, () => {
  console.log(`🚀 Realtime Service rodando na porta ${PORT}`);
});
