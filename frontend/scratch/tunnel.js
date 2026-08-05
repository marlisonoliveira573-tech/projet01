const localtunnel = require('localtunnel');

(async () => {
  const tunnel = await localtunnel({ port: 3002 });
  
  console.log("=== HTTPS TUNNEL ESTABLISHED ===");
  console.log("URL:", tunnel.url);
  
  tunnel.on('close', () => {
    console.log("Tunnel closed");
  });
})();
