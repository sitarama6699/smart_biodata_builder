const fs = require('fs');
try {
    const html = fs.readFileSync('pdf.html', 'utf8');
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) {
        fs.writeFileSync('out.txt', "No script tag found");
        process.exit(0);
    }
    const scriptContent = scriptMatch[1];
    
    try {
        new Function(scriptContent);
        fs.writeFileSync('out.txt', "Syntax OK");
    } catch (e) {
        fs.writeFileSync('out.txt', "Syntax error: " + e.toString());
    }
} catch (e) {
    fs.writeFileSync('out.txt', "Exception: " + e.toString());
}