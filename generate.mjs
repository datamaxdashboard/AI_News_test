import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(root, '..', '..');
const assetVersions = Object.fromEntries(['pilot.css', 'pilot.js'].map(file => [file,
  crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex').slice(0, 10)]));
const defaultInput = String.raw`C:\Users\User\Desktop\NEWS_MARKETING\newsroom\handoff\digest_2_visual_pilot_2026-12-07`;
const input = path.resolve(process.argv[2] || process.env.DIGEST_2_HANDOFF || defaultInput);
const textFile = path.join(input, 'digest_2_text.md');
const linksFile = path.join(input, 'source_links.md');
if (!fs.existsSync(textFile) || !fs.existsSync(linksFile)) {
  throw new Error(`Не найдены digest_2_text.md и source_links.md в ${input}`);
}

const rubricOrder = [
  ['product_news', 'Новости продуктов'],
  ['user_experience', 'Пользовательский опыт'],
  ['insights', 'Инсайты'],
  ['creative_ai', 'Креатив + ИИ'],
  ['cases', 'Кейсы'],
  ['regulation', 'Рынок и регулирование'],
];
const rubricByLabel = new Map(rubricOrder.map(([id, label]) => [label.toUpperCase(), id]));
const rubricNames = Object.fromEntries(rubricOrder);
const overridesPath = path.join(root, 'rubric-overrides.json');
const overrides = fs.existsSync(overridesPath)
  ? JSON.parse(fs.readFileSync(overridesPath, 'utf8'))
  : { storyRubrics: {} };
const displayOverrides = JSON.parse(fs.readFileSync(path.join(root, 'display-overrides.json'), 'utf8'));
const dateReplacements = JSON.parse(fs.readFileSync(path.join(root, 'date-replacements.json'), 'utf8'));
const editorialPath = path.join(root, 'editorial-overrides.json');
const editorialOverrides = fs.existsSync(editorialPath)
  ? JSON.parse(fs.readFileSync(editorialPath, 'utf8'))
  : { stories: {} };
const primarySourcesPath = path.join(root, 'primary-source-overrides.json');
if (!fs.existsSync(primarySourcesPath)) {
  throw new Error('Нет списка первоисточников: primary-source-overrides.json');
}
const primarySourceOverrides = JSON.parse(fs.readFileSync(primarySourcesPath, 'utf8'));
const sourceCorrections = JSON.parse(fs.readFileSync(path.join(root, 'source-corrections.json'), 'utf8'));

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function inlineText(value) {
  return escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
}

function inlineMarkdown(value) {
  const links = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let html = '';
  let position = 0;
  for (const match of value.matchAll(links)) {
    html += inlineText(value.slice(position, match.index));
    html += `<a href="${escapeHtml(match[2])}" target="_blank" rel="noopener noreferrer">${inlineText(match[1])}</a>`;
    position = match.index + match[0].length;
  }
  return html + inlineText(value.slice(position));
}

function parseLinks(value) {
  return [...value.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)]
    .map(match => ({ label: match[1], url: match[2] }));
}

function readerSourceLabel(label) {
  return label.replace(/(?:,\s*|\s+от\s+|\s+)\d{1,2}\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+\d{4}(?:\s+года)?)?$/iu, '').trim();
}

function parseStories(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const stories = [];
  let period = '';
  let rubric = '';
  let current = null;
  function finish() {
    if (!current) return;
    const raw = current.raw.join('\n').trim();
    const previewMatch = raw.match(/^\*\*Короткое описание для превью\.\*\*\s*(.+)$/m);
    const tagsMatch = raw.match(/^Теги:\s*(.+)$/m);
    const sourceMatch = raw.match(/^Источники:\s*(.+)$/m);
    if (!previewMatch || !tagsMatch || !sourceMatch) {
      throw new Error(`Неполный материал ${current.number}: ${current.title}`);
    }
    const body = raw
      .replace(/^\*\*Короткое описание для превью\.\*\*[^\n]*\n?/m, '')
      .replace(/^Теги:[^\n]*\n?/m, '')
      .replace(/^Источники:[^\n]*\n?/m, '')
      .trim()
      .split(/\n\s*\n/)
      .map(block => block.trim())
      .filter(Boolean);
    if (body.length < 2) throw new Error(`Слишком короткий текст ${current.number}`);
    const sources = parseLinks(sourceMatch[1]);
    if (!sources.length) throw new Error(`Нет ссылок в материале ${current.number}`);
    stories.push({
      number: current.number,
      title: current.title,
      period: current.period,
      sourceRubric: current.rubric,
      rubric: current.rubric,
      preview: previewMatch[1],
      body,
      tags: tagsMatch[1].split(',').map(tag => tag.trim()).filter(Boolean),
      sources,
    });
    current = null;
  }
  for (const line of lines) {
    if (/^# (?:26 октября|23 ноября)/.test(line)) {
      finish();
      period = line.slice(2).trim();
    } else if (line.startsWith('## ')) {
      finish();
      rubric = rubricByLabel.get(line.slice(3).trim().toUpperCase());
      if (!rubric) throw new Error(`Неизвестная рубрика: ${line}`);
    } else if (line.startsWith('### ')) {
      finish();
      if (!period || !rubric) throw new Error(`Нет периода или рубрики перед ${line}`);
      current = {
        number: String(stories.length + 1).padStart(2, '0'),
        title: line.slice(4).trim(), period, rubric, raw: [],
      };
    } else if (current) {
      current.raw.push(line);
    }
  }
  finish();
  for (const story of stories) {
    const override = overrides.storyRubrics?.[story.number];
    if (override) {
      if (!(override in rubricNames)) throw new Error(`Неверная рубрика для ${story.number}: ${override}`);
      story.rubric = override;
    }
  }
  return stories;
}

function loadVisuals(file) {
  if (!fs.existsSync(file)) return {};
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Некорректный манифест: ${file}`);
  }
  return parsed;
}

const markdown = fs.readFileSync(textFile, 'utf8');
const sourceLinksText = fs.readFileSync(linksFile, 'utf8');
const stories = parseStories(markdown);
if (stories.length !== 32) throw new Error(`Ожидалось 32 материала, найдено ${stories.length}`);
const textUrls = stories.flatMap(story => story.sources.map(source => source.url));
const linkListUrls = parseLinks(sourceLinksText).map(link => link.url);
if (textUrls.length !== 50 || linkListUrls.length !== 50 ||
    textUrls.some((url, index) => url !== linkListUrls[index])) {
  throw new Error('Список источников в Markdown не совпадает с source_links.md (ожидалось 50 ссылок в одинаковом порядке)');
}

for (const [number, correction] of Object.entries(sourceCorrections.stories || {})) {
  const story = stories.find(item => item.number === number);
  const source = story?.sources.find(item => item.url === correction.from);
  if (!source || !/^https:\/\//.test(correction.to || '') || !correction.label) {
    throw new Error(`Некорректная поправка ссылки в материале ${number}`);
  }
  source.url = correction.to;
  source.label = correction.label;
}

for (const story of stories) {
  const selected = primarySourceOverrides.stories?.[story.number];
  if (!Array.isArray(selected) || selected.length === 0 || new Set(selected).size !== selected.length) {
    throw new Error(`Для материала ${story.number} нужен непустой список уникальных первоисточников`);
  }
  story.primarySources = selected.map(url => {
    const source = story.sources.find(item => item.url === url);
    if (!source) throw new Error(`Первоисточник ${story.number} отсутствует в редакционном списке: ${url}`);
    const label = readerSourceLabel(source.label);
    if (!label || /\b\d{1,2}\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\b/iu.test(label)) {
      throw new Error(`В подписи первоисточника ${story.number} осталась точная дата`);
    }
    return { label, url };
  });
}

for (const story of stories) {
  const editorial = editorialOverrides.stories?.[story.number];
  if (editorial) {
    for (const key of ['title', 'preview', 'body']) {
      if (editorial[key] === undefined) continue;
      if (key === 'body' && (!Array.isArray(editorial.body) || editorial.body.length < 2)) {
        throw new Error(`Некорректный текст материала ${story.number}`);
      }
      story[key] = editorial[key];
    }
  }
  const replacements = dateReplacements.stories?.[story.number] || [];
  for (const { from, to } of replacements) {
    let matches = 0;
    for (const key of ['title', 'preview']) {
      if (story[key].includes(from)) { story[key] = story[key].replace(from, to); matches += 1; }
    }
    story.body = story.body.map(block => {
      if (block.includes(from)) { matches += 1; return block.replace(from, to); }
      return block;
    });
    if (matches !== 1) throw new Error(`Замена даты ${story.number} должна встретиться ровно один раз: ${from}`);
  }
  if (story.number === '06') {
    const oldText = 'О запуске сообщили RB.RU и управляющий директор Lamoda по продукту и данным Татьяна Умряева в авторской колонке Forbes Экспертиза.';
    const newText = 'О запуске рассказала управляющий директор Lamoda по продукту и данным Татьяна Умряева в авторской колонке Forbes Экспертиза.';
    if (!story.body[0].includes(oldText)) throw new Error('Не найдено упоминание RB.RU в материале 06');
    story.body[0] = story.body[0].replace(oldText, newText);
  }
  story.period = story.period.startsWith('26 октября')
    ? 'Конец октября — начало ноября 2026 года'
    : 'Конец ноября — начало декабря 2026 года';
  const datePattern = /\b\d{1,2}\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\b/iu;
  const readerText = [story.title, story.preview, story.period, ...story.body].join(' ');
  if (datePattern.test(readerText)) throw new Error(`В материале ${story.number} осталась точная дата`);
}

const editorialVisuals = loadVisuals(path.join(root, 'assets', 'editorial', 'manifest.json'));
const sourceVisuals = loadVisuals(path.join(root, 'assets', 'source', 'manifest.json'));
const remoteVisuals = loadVisuals(path.join(root, 'assets', 'remote-preview', 'manifest.json'));
const handoffReadme = fs.readFileSync(path.join(input, 'README.md'), 'utf8');
const visualCount = { editorial: 0, source: 0, remotePreview: 0 };
const absentVisuals = [];
for (const story of stories) {
  story.visuals = [];
  for (const [kind, manifest] of [['editorial', editorialVisuals], ['source', sourceVisuals], ['remote-preview', remoteVisuals]]) {
    for (const visual of manifest[story.number] || []) {
      const remote = kind === 'remote-preview';
      if (remote ? (!/^https:\/\//.test(visual.src || '') || !handoffReadme.includes(visual.src)) :
          (!visual.src?.startsWith(`assets/${kind}/`) || path.isAbsolute(visual.src) || visual.src.includes('..'))) {
        throw new Error(`Небезопасный путь визуала ${story.number}: ${visual.src}`);
      }
      if (!visual.alt || !/^https:\/\//.test(visual.sourceUrl || '')) {
        throw new Error(`Не указаны alt или HTTPS-источник визуала ${story.number}: ${visual.src}`);
      }
      if (visual.sourceUrls && (!Array.isArray(visual.sourceUrls) ||
          visual.sourceUrls.some(source => !source.label || !/^https:\/\//.test(source.url || '')))) {
        throw new Error(`Некорректный список источников визуала ${story.number}: ${visual.src}`);
      }
      if (!remote && !fs.existsSync(path.join(root, visual.src))) {
        absentVisuals.push({ story: story.number, src: visual.src });
        continue;
      }
      if (displayOverrides.hiddenVisuals?.includes(story.number)) continue;
      const caption = displayOverrides.captions?.[story.number]?.[story.visuals.length] ?? '';
      story.visuals.push({ ...visual, kind, caption });
      visualCount[remote ? 'remotePreview' : kind] += 1;
    }
  }
}

function figureHtml(visual, prefix) {
  const remote = visual.kind === 'remote-preview';
  const scrollable = visual.kind === 'editorial' ? ' visual-scroller--diagram' : '';
  const imageSrc = remote ? visual.src : `${prefix}${visual.src}`;
  const mediaHost = remote ? new URL(visual.sourceUrl).hostname.replace(/^www\./, '') : '';
  const mediaPublishers = {
    'retail.ru': 'Retail.ru',
    'clarity.microsoft.com': 'Microsoft Clarity',
    'about.ads.microsoft.com': 'Microsoft Advertising',
    'corporate.walmart.com': 'Walmart',
    'just-ai.com': 'Just AI',
    'developers.google.com': 'Google Search Central',
    'forbusiness.snapchat.com': 'Snapchat for Business',
    'vk.company.ru': 'VK',
    'b2b.yandex.ru': 'Яндекс Реклама',
  };
  const mediaSource = remote ? `<span class="media-credit">Источник: <a href="${escapeHtml(visual.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(mediaPublishers[mediaHost] || mediaHost)} ↗</a></span>` : '';
  return `<figure class="story-visual story-visual--${escapeHtml(visual.kind)}"${remote ? ' data-remote-preview="true"' : ''}>
    <div class="visual-scroller${scrollable}" tabindex="0" aria-label="Изображение к материалу. При необходимости прокрутите его по горизонтали.">
      <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(visual.alt)}" loading="lazy"${remote ? ' data-remote-image="true" referrerpolicy="no-referrer"' : ''}>
      ${remote ? '<div class="remote-fallback" role="status"><p>Изображение не загрузилось.</p></div>' : ''}
    </div>
    ${scrollable ? '<div class="visual-scroll-hint" aria-hidden="true">Прокрутите изображение по горизонтали →</div>' : ''}
    ${visual.caption || mediaSource ? `<figcaption>${visual.caption ? `<span class="visual-caption">${escapeHtml(visual.caption)}</span>` : ''}${mediaSource}</figcaption>` : ''}
  </figure>`;
}

function bodyBlockHtml(block) {
  if (block.startsWith('> ')) return `<blockquote>${inlineMarkdown(block.slice(2))}</blockquote>`;
  if (/^#{4,6} /.test(block)) return `<h2>${inlineMarkdown(block.replace(/^#{4,6} /, ''))}</h2>`;
  if (/^(?:- |\* )/m.test(block)) {
    return `<ul>${block.split('\n').filter(Boolean).map(line => `<li>${inlineMarkdown(line.replace(/^(?:- |\* )/, ''))}</li>`).join('')}</ul>`;
  }
  return `<p>${inlineMarkdown(block.replace(/\n/g, ' '))}</p>`;
}

function articleBodyHtml(story) {
  const after = new Map();
  for (const visual of story.visuals) {
    const match = /^after:(\d+)$/.exec(visual.placement || 'after:1');
    const index = Math.min(Number(match?.[1] ?? 1), story.body.length - 1);
    after.set(index, [...(after.get(index) || []), visual]);
  }
  return story.body.map((block, index) => {
    const visuals = after.get(index) || [];
    const figures = visuals.map(visual => figureHtml(visual, '../../')).join('');
    return bodyBlockHtml(block) + (story.number === '04' && visuals.length === 2
      ? `<div class="visual-pair" aria-label="Два примера работы Walmart Sparky">${figures}</div>` : figures);
  }).join('\n') + (story.number === '27' ? `<section class="article-video" aria-label="Ролик Rambler&Co">
    <a class="video-card" href="${escapeHtml(sourceCorrections.stories['27'].to)}" target="_blank" rel="noopener noreferrer" aria-label="Смотреть имиджевый ролик Rambler&Co в VK Видео (откроется в новой вкладке)">
      <span class="video-card-play" aria-hidden="true">▶</span>
      <span class="video-card-text"><strong>Имиджевый ИИ-ролик Rambler&Co</strong><span>Смотреть в VK Видео ↗</span></span>
    </a>
    <p class="media-credit">Источник: VK Видео / Adindex.ru</p>
  </section>` : '');
}

function pageHead(title, prefix, description) {
  return `<!doctype html><html lang="ru"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${escapeHtml(title)} · Дайджест № 2</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="stylesheet" href="${prefix}pilot.css?v=${assetVersions['pilot.css']}"><script src="${prefix}pilot.js?v=${assetVersions['pilot.js']}" defer></script>
  </head><body><a class="skip-link" href="#main">Перейти к содержанию</a>
  <header class="site-header"><div class="shell header-inner">
    <a class="brand-lockup" href="${prefix}index.html" aria-label="Дайджест № 2 — на главную">
      <img class="true-digital-mark" src="${prefix}assets/brand/true-digital-logo.png" alt="True Digital">
      <img class="artics-mark" src="${prefix}assets/brand/artics-logo.png" alt="Артикс">
    </a>
    <nav aria-label="Навигация выпуска"><a href="${prefix}index.html">Выпуск № 2</a><a href="${prefix}index.html#contents">Рубрики</a></nav>
  </div></header>`;
}

function pageFoot(prefix) {
  return `<footer class="site-footer"><div class="shell footer-inner"><div class="footer-brand">
      <img src="${prefix}assets/brand/true-digital-logo.png" alt="True Digital">
      <img src="${prefix}assets/brand/artics-logo.png" alt="Артикс">
    </div><p>ИИ в маркетинге · Выпуск № 2</p></div></footer>
    <button class="back-to-top" type="button" aria-label="Наверх"><span aria-hidden="true">↑</span><span>наверх</span></button>
  </body></html>`;
}

function articleHtml(story, index) {
  const tags = story.tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('');
  const primaryLinks = story.primarySources.map(source => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(source.label)} (откроется в новой вкладке)">${escapeHtml(source.label)} <span aria-hidden="true">↗</span></a></li>`).join('');
  const previous = stories[index - 1];
  const next = stories[index + 1];
  return pageHead(story.title, '../../', story.preview) + `<main id="main" class="shell article-page">
    <a class="back-link" href="../../index.html#story-${story.number}">← К выпуску</a>
    <div class="article-meta"><span>Выпуск № 2</span><span>${escapeHtml(rubricNames[story.rubric])}</span><span>${escapeHtml(story.period)}</span></div>
    <h1>${escapeHtml(story.title)}</h1><p class="article-lead">${inlineMarkdown(story.preview)}</p>
    <div class="article-tags" aria-label="Теги">${tags}</div>
    <div class="article-body">${articleBodyHtml(story)}</div>
    <section class="primary-sources" aria-labelledby="primary-sources-title"><h2 id="primary-sources-title">${story.primarySources.length === 1 ? 'Первоисточник' : 'Первоисточники'}</h2><ul>${primaryLinks}</ul></section>
    <nav class="article-neighbors" aria-label="Соседние материалы">
      ${previous ? `<a href="../${previous.number}/index.html">← ${escapeHtml(previous.title)}</a>` : '<span></span>'}
      ${next ? `<a href="../${next.number}/index.html">${escapeHtml(next.title)} →</a>` : '<span></span>'}
    </nav>
  </main>` + pageFoot('../../');
}

function storyRow(story) {
  return `<article class="story-row" id="story-${story.number}" data-search="${escapeHtml([story.title, story.preview, story.tags.join(' ')].join(' ').toLocaleLowerCase('ru'))}">
    <a class="story-link" href="stories/${story.number}/index.html">
      <div class="story-title"><span class="story-number">${story.number}</span><h3>${escapeHtml(story.title)}</h3></div>
      <div class="story-summary"><p>${inlineMarkdown(story.preview)}</p></div>
      <span class="story-arrow" aria-hidden="true">↘</span>
    </a>
  </article>`;
}

function indexHtml() {
  const nav = rubricOrder.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('');
  const sections = rubricOrder.map(([id, label]) => {
    const subset = stories.filter(story => story.rubric === id);
    if (id === 'product_news') subset.sort((a, b) => (a.number === '12' ? -1 : b.number === '12' ? 1 : Number(a.number) - Number(b.number)));
    if (!subset.length) return '';
    return `<section id="${id}" class="rubric-section" data-rubric="${id}">
      <div class="rubric-head"><h2>${label}</h2><span class="rubric-count">${subset.length} ${subset.length === 1 ? 'материал' : subset.length < 5 ? 'материала' : 'материалов'}</span></div>
      <div class="story-list">${subset.map(storyRow).join('')}</div></section>`;
  }).join('');
  return pageHead('ИИ в маркетинге. Выпуск № 2', '', '32 материала о продуктах, опыте, исследованиях и практике ИИ в маркетинге.') +
    `<main id="main"><section class="issue-hero"><div class="shell hero-inner">
      <p class="issue-kicker">ВЫПУСК № 2</p>
      <h1>ИИ В МАРКЕТИНГЕ</h1><p class="hero-subtitle">Ежемесячный дайджест</p>
      <div class="hero-bottom"><div><strong>32 материала</strong><span>Шесть рубрик</span></div>
        <a href="#contents">Смотреть выпуск <span aria-hidden="true">↘</span></a></div>
    </div></section><div class="shell issue-content">
      <div class="issue-intro"><p class="kicker">ВЫПУСК № 2</p><h2>Подборка по двум периодам: продукты, опыт, исследования и практика</h2>
      <p>Материалы охватывают конец октября — начало ноября и конец ноября — начало декабря 2026 года.</p></div>
      <nav class="rubric-nav" id="contents" aria-label="Рубрики выпуска">${nav}</nav>
      <div class="search-panel"><label for="story-search">Поиск по материалам</label><input id="story-search" type="search" placeholder="Заголовок, тема или бренд" autocomplete="off"><span id="search-count" role="status" aria-live="polite">32 материала</span></div>
      ${sections}<p id="search-empty" class="search-empty" hidden>По этому запросу материалов нет.</p>
    </div></main>` + pageFoot('');
}

const brandAssets = [
  ['assets/true-digital-logo.png', 'assets/brand/true-digital-logo.png'],
  ['assets/artics-logo.png', 'assets/brand/artics-logo.png'],
  ['assets/fonts/Manrope-Regular.ttf', 'assets/brand/Manrope-Regular.ttf'],
  ['assets/fonts/Manrope-Medium.ttf', 'assets/brand/Manrope-Medium.ttf'],
  ['assets/fonts/Manrope-SemiBold.ttf', 'assets/brand/Manrope-SemiBold.ttf'],
];
for (const [from, to] of brandAssets) {
  const target = path.join(root, to);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(repoRoot, from), target);
}
fs.writeFileSync(path.join(root, 'index.html'), indexHtml(), 'utf8');
for (const [index, story] of stories.entries()) {
  const folder = path.join(root, 'stories', story.number);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'index.html'), articleHtml(story, index), 'utf8');
}
fs.writeFileSync(path.join(root, 'stories.json'), JSON.stringify(stories, null, 2) + '\n', 'utf8');
const report = {
  storyCount: stories.length,
  sourceCount: textUrls.length,
  primarySourceCount: stories.reduce((count, story) => count + story.primarySources.length, 0),
  periodCount: new Set(stories.map(story => story.period)).size,
  rubricCounts: Object.fromEntries(rubricOrder.map(([id]) => [id, stories.filter(story => story.rubric === id).length])),
  visualCount,
  absentVisuals,
  storiesWithoutVisual: stories.filter(story => story.visuals.length === 0).map(story => story.number),
  storiesWithoutLocalVisual: stories.filter(story => !story.visuals.some(visual => visual.kind !== 'remote-preview')).map(story => story.number),
  storiesWithRemotePreview: stories.filter(story => story.visuals.some(visual => visual.kind === 'remote-preview')).map(story => story.number),
  sourceTextSha256: crypto.createHash('sha256').update(markdown).digest('hex'),
  sourceLinksSha256: crypto.createHash('sha256').update(sourceLinksText).digest('hex'),
};
fs.writeFileSync(path.join(root, 'build-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`Пробная версия: ${stories.length} материалов, ${textUrls.length} источников, ${visualCount.editorial} локальных редакционных SVG, ${visualCount.source} локальных исходных файлов, ${visualCount.remotePreview} внешних кандидатов.`);
if (absentVisuals.length) console.warn(`Отсутствуют локальные файлы для ${absentVisuals.length} визуалов (см. build-report.json).`);
