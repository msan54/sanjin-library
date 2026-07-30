#!/usr/bin/env node

/** 验证网页内嵌正文和书目源文件逐篇完全一致。 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const toolDir = __dirname;
const projectRoot = path.resolve(toolDir, '..', '..');
const indexPath = path.join(toolDir, 'index.html');

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

if (!fs.existsSync(indexPath)) {
  throw new Error('找不到 index.html。请先运行 node build-library.js。');
}

const html = fs.readFileSync(indexPath, 'utf8');
const dataMatch = html.match(/<script id="library-data" type="application\/json">([\s\S]*?)<\/script>/);
if (!dataMatch) {
  throw new Error('index.html 中没有找到内嵌书目数据。');
}

const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (!inlineScripts.length) {
  throw new Error('index.html 中没有找到阅读页脚本。');
}

// 仅编译，不执行依赖浏览器 document 的页面脚本。
new Function(inlineScripts.at(-1)[1]);

const embedded = JSON.parse(dataMatch[1]);
let failures = 0;
for (const book of embedded) {
  const sourcePath = path.join(projectRoot, book.source);
  const source = fs.readFileSync(sourcePath, 'utf8');
  const charCount = [...source].length;
  const hash = sha256(source);
  const pass = book.fullContent === source && book.charCount === charCount && book.sha256 === hash;
  console.log(`${pass ? '✅' : '❌'} ${book.title}：${charCount} 字符，${hash}`);
  if (!pass) failures += 1;
}

if (failures) {
  throw new Error(`完整性校验失败：${failures} 篇网页正文与源 Markdown 不一致。`);
}

console.log(`完整性校验通过：${embedded.length} 篇精读均为全量嵌入，未截断。`);
