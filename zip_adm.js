const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const sourceDir = 'c:\\Users\\User\\Downloads\\HUP SIT\\GestorJet';
const destZip = 'c:\\Users\\User\\Downloads\\HUP SIT\\GestorJet.zip';

console.log('Iniciando compactação com adm-zip...');

if (fs.existsSync(destZip)) {
    fs.unlinkSync(destZip);
}

const zip = new AdmZip();
const excludeFolders = ['node_modules', '.next', 'dist', '.git', 'whatsapp_sessions'];

function addFolderToZip(folderPath, zipPath) {
    const files = fs.readdirSync(folderPath);
    for (const file of files) {
        if (excludeFolders.includes(file)) continue;
        if (file === 'GestorJet.zip' || file === 'GestorJet_Deploy.zip') continue;

        const fullPath = path.join(folderPath, file);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            addFolderToZip(fullPath, path.join(zipPath, file));
        } else {
            zip.addLocalFile(fullPath, zipPath);
        }
    }
}

addFolderToZip(sourceDir, '');

console.log('Gravando arquivo zip (isso pode demorar uns segundos)...');
zip.writeZip(destZip);
console.log(`Zip criado com sucesso em: ${destZip}`);
