const fs = require('fs');

const indexHtml = fs.readFileSync('index.html', 'utf8');
const overlayMatch = indexHtml.match(/<!-- MOBILE NAV OVERLAY -->[\s\S]*?<\/div>\s*<\/div>/);
if (!overlayMatch) {
    console.error("Overlay not found in index.html");
    process.exit(1);
}
const overlayStr = overlayMatch[0];

const files = fs.readdirSync('.').filter(f => f.endsWith('.html'));

let changedFiles = [];
for (let file of files) {
    let content = fs.readFileSync(file, 'utf8');
    let hasChanges = false;
    
    // Add non-zoomable viewport meta tag
    if (content.includes('<meta name="viewport"')) {
        let oldContent = content;
        content = content.replace(/<meta name="viewport" content="[^"]*">/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">');
        if (oldContent !== content) hasChanges = true;
    }

    // pdf.html might not be a standard page, it might be a template for printing
    if (file !== 'pdf.html' && file !== 'view.html') {
        if (!content.includes('hamburger-btn') && content.includes('</header>')) {
            content = content.replace(/<\/nav>\s*<\/header>/, 
`  <button class="hamburger-btn" id="hamburgerBtn" onclick="toggleMobileNav()" aria-label="Open menu">\n      <span></span><span></span><span></span>\n    </button>\n  </nav>\n</header>\n\n${overlayStr}`);
            hasChanges = true;
        }
    }
    
    if (hasChanges) {
        fs.writeFileSync(file, content);
        changedFiles.push(file);
    }
}
console.log("Changed files:", changedFiles.join(', '));
