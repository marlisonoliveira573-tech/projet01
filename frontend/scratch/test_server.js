const http = require("http");

function postJson(path, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const options = {
      hostname: "localhost",
      port: 3002,
      path: path,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
        "Accept": "application/json",
        // Simulate local server action headers
        "Next-Action": "1",
        "Origin": "http://localhost:3002"
      }
    };
    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => resolve({ status: res.statusCode, body: data }));
    });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

async function main() {
  console.log("=== TESTE DIRETO DA API DE LOGIN (HTTP) ===\n");

  try {
    // Test the /api/couriers endpoint to check server is alive
    const check = await new Promise((resolve, reject) => {
      const req = http.request({ hostname: "localhost", port: 3002, path: "/courier", method: "GET" }, res => {
        resolve({ status: res.statusCode });
      });
      req.on("error", reject);
      req.end();
    });
    console.log(`Servidor acessível? ${check.status === 200 ? "✅ SIM" : "❌ NÃO"} (Status: ${check.status})\n`);
  } catch (e) {
    console.log(`❌ Servidor NÃO acessível: ${e.message}`);
    console.log("   O servidor precisa estar rodando na porta 3002.\n");
  }
}

main().catch(console.error);
