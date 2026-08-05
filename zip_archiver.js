const fs = require('fs');
const archiver = require('archiver');
const path = require('path');

const sourceDir = 'c:\\Users\\User\\Downloads\\HUP SIT\\GestorJet';
const destZip = 'c:\\Users\\User\\Downloads\\HUP SIT\\GestorJet.zip';

console.log('Iniciando compactação via Archiver (Node.js)...');

if (fs.existsSync(destZip)) {
    fs.unlinkSync(destZip);
}

const output = fs.createWriteStream(destZip);
const archive = archiver('zip', {
    zlib: { level: 9 } // compactação máxima
});

output.on('close', function() {
    console.log(`Compactação finalizada com sucesso! Arquivo gerado: ${destZip}`);
    console.log(`Tamanho final: ${(archive.pointer() / 1024 / 1024).toFixed(2)} MB`);
});

archive.on('error', function(err) {
    throw err;
});

archive.pipe(output);

// Adicionar a pasta do projeto ignorando node_modules, dist, .next e whatsapp_sessions
archive.glob('**/*', {
    cwd: sourceDir,
    ignore: [
        '**/node_modules/**',
        '**/.next/**',
        '**/dist/**',
        '**/.git/**',
        'whatsapp_sessions/**',
        'GestorJet.zip',
        'GestorJet_Deploy.zip'
    ]
});

archive.finalize();
