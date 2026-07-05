const fs = require('fs');

const indexHtml = fs.readFileSync('index.html', 'utf8');

const overlayMatch = indexHtml.match(/<!-- MOBILE NAV OVERLAY -->[\s\S]*?<\/div>\s*<\/div>/);
const bottomNavMatch = indexHtml.match(/<!-- BOTTOM NAV -->[\s\S]*?<\/nav>/);

if (!overlayMatch || !bottomNavMatch) {
    console.error("Overlay or bottom nav not found in index.html");
    process.exit(1);
}

const overlayStr = overlayMatch[0];
const bottomNavStr = bottomNavMatch[0];

const filesToUpdate = ['passport-photo.html', 'image-compressor.html'];

for (let file of filesToUpdate) {
    let content = fs.readFileSync(file, 'utf8');
    let hasChanges = false;
    
    if (!content.includes('<!-- MOBILE NAV OVERLAY -->')) {
        content = content.replace('</header>', `</header>\n\n${overlayStr}`);
        hasChanges = true;
    }
    
    if (!content.includes('<!-- BOTTOM NAV -->')) {
        content = content.replace('<footer>© 2026 Smart Biodata Builder</footer>', `<footer>© 2026 Smart Biodata Builder</footer>\n\n${bottomNavStr}`);
        hasChanges = true;
    }
    
    if (hasChanges) {
        fs.writeFileSync(file, content);
        console.log(`Updated ${file}`);
    }
}
