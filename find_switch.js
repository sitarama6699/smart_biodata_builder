const fs = require('fs');
const content = fs.readFileSync('pdf.html', 'utf8');
const lines = content.split(/\r?\n/);
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('pdfContent.innerHTML') || lines[i].includes('switch')) {
        console.log(`${i+1}: ${lines[i].trim()}`);
    }
}
