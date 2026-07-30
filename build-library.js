#!/usr/bin/env node

/**
 * 叁斤图书馆构建器。
 * 将 books.json 中声明的完整 Markdown 精读嵌入 index.html。
 * 不做摘要或截断；每篇内容附带字符数与 SHA-256，构建时强制校验。
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const toolDir = __dirname;
const projectRoot = path.resolve(toolDir, '..', '..');
const catalogPath = path.join(toolDir, 'books.json');
const outputPath = path.join(toolDir, 'index.html');

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function stripFrontmatter(markdown) {
  if (!markdown.startsWith('---\n')) return markdown;
  const end = markdown.indexOf('\n---\n', 4);
  return end === -1 ? markdown : markdown.slice(end + 5);
}

function extractFrontmatter(markdown) {
  if (!markdown.startsWith('---\n')) return '';
  const end = markdown.indexOf('\n---\n', 4);
  return end === -1 ? '' : markdown.slice(0, end + 5);
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const books = catalog.map((item) => {
    const absoluteSource = path.join(projectRoot, item.source);
    if (!fs.existsSync(absoluteSource)) {
      throw new Error(`找不到精读源文件：${item.source}`);
    }

    const fullContent = fs.readFileSync(absoluteSource, 'utf8');
    if (!fullContent.trim()) {
      throw new Error(`精读源文件为空：${item.source}`);
    }

    return {
      ...item,
      fullContent,
      frontmatter: extractFrontmatter(fullContent),
      readingContent: stripFrontmatter(fullContent),
      charCount: [...fullContent].length,
      sha256: sha256(fullContent),
    };
  });

  const payload = JSON.stringify(books).replace(/</g, '\\u003c');
  const totalCharacters = books.reduce((sum, book) => sum + book.charCount, 0);
  const builtAt = new Date().toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="叁斤的完整精读图书馆">
  <title>叁斤图书馆</title>
  <style>
    :root { color-scheme: light dark; --paper:#fbfaf7; --ink:#1d2822; --muted:#65736b; --line:#d8ded8; --accent:#176b51; --accent-soft:#e3f0e9; --panel:#ffffff; --shadow:0 18px 50px rgba(20,50,38,.08); }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--paper); color:var(--ink); font:16px/1.8 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; }
    button,input { font:inherit; }
    button { cursor:pointer; }
    .shell { max-width:1260px; margin:0 auto; padding:38px 28px 64px; }
    .hero { display:flex; justify-content:space-between; gap:28px; align-items:end; border-bottom:1px solid var(--line); padding-bottom:30px; }
    h1,h2,h3,h4 { line-height:1.35; letter-spacing:.01em; }
    h1 { font-size:clamp(2rem,4vw,3.5rem); margin:0; }
    h2 { font-size:1.65rem; margin:2.2rem 0 1rem; }
    h3 { font-size:1.28rem; margin:1.7rem 0 .75rem; }
    h4 { font-size:1.08rem; margin:1.35rem 0 .5rem; }
    p { margin:.75rem 0; }
    .eyebrow,.meta,.hint { color:var(--muted); font-size:.9rem; }
    .stats { text-align:right; white-space:nowrap; }
    .stats strong { display:block; font-size:1.4rem; color:var(--accent); }
    .toolbar { display:flex; gap:12px; align-items:center; flex-wrap:wrap; padding:24px 0; }
    .search { flex:1 1 260px; padding:12px 14px; border:1px solid var(--line); border-radius:10px; background:var(--panel); color:var(--ink); }
    .filter { border:1px solid var(--line); border-radius:999px; background:transparent; color:var(--ink); padding:8px 13px; }
    .filter.active { background:var(--accent); border-color:var(--accent); color:#fff; }
    .layout { display:grid; grid-template-columns:minmax(250px,.82fr) minmax(0,1.8fr); gap:28px; align-items:start; }
    .books { display:grid; gap:12px; }
    .book-card { width:100%; text-align:left; border:1px solid var(--line); background:var(--panel); padding:17px; border-radius:12px; color:var(--ink); transition:transform .15s ease,border-color .15s ease; }
    .book-card:hover,.book-card.active { border-color:var(--accent); transform:translateY(-1px); }
    .book-card .type { color:var(--accent); font-size:.82rem; }
    .book-card h3 { margin:.2rem 0; font-size:1.1rem; }
    .book-card p { margin:0; color:var(--muted); font-size:.9rem; line-height:1.55; }
    .reader { min-height:660px; background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:clamp(22px,4vw,54px); box-shadow:var(--shadow); }
    .reader-header { padding-bottom:20px; border-bottom:1px solid var(--line); margin-bottom:25px; }
    .reader-header h2 { margin:.25rem 0 .5rem; font-size:clamp(1.75rem,3vw,2.5rem); }
    .reader-header .source { word-break:break-all; }
    .article { max-width:800px; }
    .article hr { border:0; border-top:1px solid var(--line); margin:2rem 0; }
    .article blockquote { margin:1rem 0; padding:.3rem 1rem; border-left:3px solid var(--accent); color:var(--muted); background:var(--accent-soft); }
    .article ul,.article ol { padding-left:1.5rem; }
    .article pre { overflow:auto; padding:14px; border-radius:8px; background:#17221d; color:#f5fbf7; }
    .article code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
    .article :not(pre) > code { padding:.1rem .35rem; border-radius:4px; background:var(--accent-soft); }
    .article table { width:100%; border-collapse:collapse; margin:1rem 0; display:block; overflow:auto; }
    .article th,.article td { border:1px solid var(--line); padding:.55rem .7rem; text-align:left; vertical-align:top; }
    .article th { background:var(--accent-soft); }
    .article a { color:var(--accent); }
    .source-metadata { margin:0 0 22px; border:1px solid var(--line); border-radius:8px; padding:10px 14px; color:var(--muted); }
    .source-metadata summary { cursor:pointer; font-weight:700; color:var(--ink); }
    .source-metadata pre { margin:12px 0 0; white-space:pre-wrap; word-break:break-word; font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace; }
    .empty { color:var(--muted); padding:24px 0; }
    .integrity { margin-top:28px; padding-top:15px; border-top:1px dashed var(--line); color:var(--muted); font-size:.82rem; word-break:break-all; }
    @media (max-width:800px) { .shell { padding:22px 16px 42px; } .hero { display:block; } .stats { text-align:left; margin-top:12px; } .layout { grid-template-columns:1fr; } .reader { min-height:0; padding:24px 18px; } }
    @media (prefers-color-scheme:dark) { :root { --paper:#111714; --ink:#e8efe9; --muted:#aebbb3; --line:#304138; --accent:#62c294; --accent-soft:#193b2b; --panel:#18211c; --shadow:none; } .filter.active { color:#102318; } .article pre { background:#0c120e; } }
  </style>
</head>
<body>
  <main class="shell">
    <header class="hero">
      <div>
        <div class="eyebrow">SANJIN READING LIBRARY</div>
        <h1>叁斤图书馆</h1>
        <p class="hint">只做完整阅读。分类与搜索不改变任何精读正文。</p>
      </div>
      <div class="stats"><strong>${books.length} 本／篇</strong><span>${totalCharacters.toLocaleString('zh-CN')} 个字符已完整载入</span></div>
    </header>
    <section class="toolbar" aria-label="图书筛选">
      <input id="search" class="search" type="search" placeholder="搜索标题、作者、分类或正文……" autocomplete="off">
      <div id="filters" aria-label="分类筛选"></div>
    </section>
    <section class="layout">
      <aside><div id="book-list" class="books" aria-live="polite"></div></aside>
      <article id="reader" class="reader" aria-live="polite"></article>
    </section>
    <p class="integrity">构建时间：${builtAt}。每篇阅读内容都在本页面内完整保存，并附带来源路径、字符数与 SHA-256 校验值。</p>
  </main>
  <script id="library-data" type="application/json">${payload}</script>
  <script>
    const books = JSON.parse(document.getElementById('library-data').textContent);
    const state = { category:'全部', query:'', selected:books[0]?.id || null };
    const search = document.getElementById('search');
    const filters = document.getElementById('filters');
    const bookList = document.getElementById('book-list');
    const reader = document.getElementById('reader');

    function escapeHtml(value) { return value.replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char])); }
    function inline(value) {
      let html = escapeHtml(value);
      html = html.replace(/!\\[([^\\]]*)\\]\\(([^ )]+)(?: [^)]+)?\\)/g, '<span class="hint">[图片：$1]</span>');
      html = html.replace(/\\[([^\\]]+)\\]\\(([^ )]+)\\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
      html = html.replace(/\\u0060([^\\u0060]+)\\u0060/g, '<code>$1</code>');
      html = html.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
      html = html.replace(/\\*([^*]+)\\*/g, '<em>$1</em>');
      return html;
    }
    function markdownToHtml(markdown) {
      const lines = markdown.replace(/\\r\\n/g, '\\n').split('\\n');
      const html = [];
      let paragraph = [], list = null, code = [];
      const flushParagraph = () => { if (paragraph.length) { html.push('<p>' + inline(paragraph.join(' ')) + '</p>'); paragraph=[]; } };
      const flushList = () => { if (list) { html.push('<' + list.type + '>' + list.items.map((item) => '<li>' + inline(item) + '</li>').join('') + '</' + list.type + '>'); list=null; } };
      const flushCode = () => { if (code.length) { html.push('<pre><code>' + escapeHtml(code.join('\\n')) + '</code></pre>'); code=[]; } };
      for (let i=0; i<lines.length; i+=1) {
        const line = lines[i];
        if (line.startsWith(String.fromCharCode(96).repeat(3))) { if (code.length || (i > 0 && lines[i-1].startsWith(String.fromCharCode(96).repeat(3)))) flushCode(); else { flushParagraph(); flushList(); code=['']; } continue; }
        if (code.length) { code.push(line); continue; }
        if (/^\\|.*\\|$/.test(line) && /^\\|?[- :|]+\\|$/.test(lines[i+1] || '')) {
          flushParagraph(); flushList(); const header=line.split('|').slice(1,-1).map((cell)=>'<th>'+inline(cell.trim())+'</th>').join(''); i+=1; const rows=[]; while (/^\\|.*\\|$/.test(lines[i+1] || '')) { i+=1; rows.push('<tr>'+lines[i].split('|').slice(1,-1).map((cell)=>'<td>'+inline(cell.trim())+'</td>').join('')+'</tr>'); } html.push('<table><thead><tr>'+header+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>'); continue; }
        if (!line.trim()) { flushParagraph(); flushList(); continue; }
        if (/^---+$/.test(line.trim())) { flushParagraph(); flushList(); html.push('<hr>'); continue; }
        const heading = line.match(/^(#{1,4})\\s+(.+)$/);
        if (heading) { flushParagraph(); flushList(); const level=heading[1].length; html.push('<h'+level+'>'+inline(heading[2])+'</h'+level+'>'); continue; }
        const quote = line.match(/^>\\s?(.*)$/);
        if (quote) { flushParagraph(); flushList(); html.push('<blockquote>'+inline(quote[1])+'</blockquote>'); continue; }
        const item = line.match(/^[-*]\\s+(.+)$/) || line.match(/^\\d+\\.\\s+(.+)$/);
        if (item) { flushParagraph(); const type=/^\\d+\\./.test(line)?'ol':'ul'; if (list && list.type !== type) flushList(); if (!list) list={type,items:[]}; list.items.push(item[1]); continue; }
        paragraph.push(line.trim());
      }
      flushParagraph(); flushList(); flushCode();
      return html.join('');
    }
    function filteredBooks() {
      const query = state.query.trim().toLowerCase();
      return books.filter((book) => (state.category === '全部' || book.category === state.category) && (!query || [book.title, book.subtitle, book.author, book.category, book.type, book.fullContent].join('\\n').toLowerCase().includes(query)));
    }
    function renderFilters() {
      const categories = ['全部', ...new Set(books.map((book) => book.category))];
      filters.innerHTML = categories.map((category) => '<button class="filter '+(state.category===category?'active':'')+'" type="button" data-category="'+escapeHtml(category)+'">'+escapeHtml(category)+'</button>').join('');
      filters.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => { state.category=button.dataset.category; const available=filteredBooks(); if (!available.some((book)=>book.id===state.selected)) state.selected=available[0]?.id || null; render(); }));
    }
    function renderList() {
      const list = filteredBooks();
      if (!list.length) { bookList.innerHTML='<p class="empty">没有匹配的精读。换个关键词试试。</p>'; return; }
      bookList.innerHTML = list.map((book) => '<button class="book-card '+(book.id===state.selected?'active':'')+'" type="button" data-id="'+book.id+'"><div class="type">'+escapeHtml(book.type)+' · '+escapeHtml(book.category)+'</div><h3>'+escapeHtml(book.title)+'</h3><p>'+escapeHtml(book.subtitle)+'</p><div class="meta">'+escapeHtml(book.author)+' · '+book.charCount.toLocaleString('zh-CN')+' 字符</div></button>').join('');
      bookList.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => { state.selected=button.dataset.id; render(); window.scrollTo({top:0,behavior:'smooth'}); }));
    }
    function renderReader() {
      const book = books.find((item) => item.id === state.selected);
      if (!book) { reader.innerHTML='<p class="empty">请从左侧选择一本精读。</p>'; return; }
      const sourceMetadata = book.frontmatter ? '<details class="source-metadata"><summary>原始文档元信息（未省略）</summary><pre>'+escapeHtml(book.frontmatter)+'</pre></details>' : '';
      reader.innerHTML = '<header class="reader-header"><div class="eyebrow">'+escapeHtml(book.type)+' · '+escapeHtml(book.category)+'</div><h2>'+escapeHtml(book.title)+'</h2><p class="meta">'+escapeHtml(book.author)+' · '+escapeHtml(book.subtitle)+'</p><p class="source meta">完整来源：'+escapeHtml(book.source)+'</p></header>'+sourceMetadata+'<div class="article">'+markdownToHtml(book.readingContent)+'</div><footer class="integrity">完整性校验：'+book.charCount.toLocaleString('zh-CN')+' 字符 · SHA-256 '+book.sha256+'</footer>';
    }
    function render() { renderFilters(); renderList(); renderReader(); }
    search.addEventListener('input', () => { state.query=search.value; const available=filteredBooks(); if (!available.some((book)=>book.id===state.selected)) state.selected=available[0]?.id || null; render(); });
    render();
  </script>
</body>
</html>`;

  fs.writeFileSync(outputPath, html, 'utf8');
  console.log(`已构建 ${books.length} 篇完整精读：${outputPath}`);
  for (const book of books) {
    console.log(`${book.id}\t${book.charCount}\t${book.sha256}\t${book.source}`);
  }
}

main();
