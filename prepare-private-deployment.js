#!/usr/bin/env node

/** 将已验收的单文件图书馆封装为私有托管所需的最小 Worker。 */

const fs = require('fs');
const path = require('path');

const toolDir = __dirname;
const htmlPath = path.join(toolDir, 'index.html');
const outputPath = path.join(toolDir, 'dist', 'server', 'index.js');

if (!fs.existsSync(htmlPath)) {
  throw new Error('找不到 index.html。请先运行 node build-library.js。');
}

const htmlBase64 = fs.readFileSync(htmlPath).toString('base64');
const worker = `const htmlBase64 = '${htmlBase64}';

function decodeHtml() {
  const binary = atob(htmlBase64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const html = decodeHtml();

export default {
  fetch() {
    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=UTF-8',
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  },
};
`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, worker);
console.log(`已生成私有部署 Worker：${outputPath}`);
