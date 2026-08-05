const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const sourceDir = 'c:\\Users\\User\\Downloads\\HUP SIT\\GestorJet';
const destZip = 'c:\\Users\\User\\Downloads\\HUP SIT\\GestorJet_Deploy.zip';
const tempDir = path.join('c:\\Users\\User\\Downloads\\HUP SIT', 'TempGestorJet');

console.log('Creating ZIP file. This may take a moment...');

try {
  if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
  }
  
  const excludeFolders = ['node_modules', '.next', 'dist', '.git', 'whatsapp_sessions'];
  
  function copyRecursiveSync(src, dest) {
    const exists = fs.existsSync(src);
    const stats = exists && fs.statSync(src);
    const isDirectory = exists && stats.isDirectory();
    
    if (isDirectory) {
      const folderName = path.basename(src);
      if (excludeFolders.includes(folderName)) return;
      
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest);
      }
      fs.readdirSync(src).forEach(function(childItemName) {
        copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
      });
    } else {
      fs.copyFileSync(src, dest);
    }
  }
  
  copyRecursiveSync(sourceDir, tempDir);
  console.log('Copied files to temp directory.');
  
  if (fs.existsSync(destZip)) {
      fs.unlinkSync(destZip);
  }
  
  console.log('Zipping...');
  execSync(`powershell -Command "Compress-Archive -Path '${tempDir}\\*' -DestinationPath '${destZip}'"`);
  console.log('Zip created successfully at: ' + destZip);
  
  // Cleanup
  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log('Done!');
} catch (e) {
  console.error('Error:', e);
}
