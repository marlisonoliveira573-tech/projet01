const fs = require('fs');
const file = 'c:/Users/User/Downloads/HUP SIT/GestorJet/frontend/src/components/views/CustomerView.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace primary variations
content = content.replace(/bg-primary\/(\d+)/g, 'bg-foreground/');
content = content.replace(/text-primary-foreground/g, 'text-background');
content = content.replace(/bg-primary(?!-)/g, 'bg-foreground');
content = content.replace(/text-primary(?!-)/g, 'text-foreground');
content = content.replace(/fill-primary/g, 'fill-foreground');
content = content.replace(/border-primary(?!\/)/g, 'border-foreground');
content = content.replace(/border-primary\/(\d+)/g, 'border-foreground/');
content = content.replace(/shadow-primary\/(\d+)/g, 'shadow-foreground/');
content = content.replace(/from-primary\/\[([^\]]+)\]/g, 'from-foreground/[]');

// Replace blue variations
content = content.replace(/text-blue-500/g, 'text-foreground');
content = content.replace(/bg-blue-500\/10/g, 'bg-foreground/10');
content = content.replace(/text-blue-600/g, 'text-foreground');

fs.writeFileSync(file, content);
console.log('Replaced successfully.');
