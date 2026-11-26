// Inlines src files into one self-contained HTML file.
const fs = require('fs');
const path = require('path');

const root = __dirname;
const tpl = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const out = tpl.replace(/<!--INLINE:([^>]+)-->/g, (_, file) => {
  const body = fs.readFileSync(path.join(root, file.trim()), 'utf8');
  return file.endsWith('.css') ? `<style>\n${body}\n</style>` : `<script>\n${body}\n</script>`;
});
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/vocab-header.html'), out);
fs.writeFileSync(path.join(root, 'dist/index.html'), out);   // home page for web hosting
console.log('Built dist/vocab-header.html', (out.length / 1024).toFixed(1) + ' KB');
