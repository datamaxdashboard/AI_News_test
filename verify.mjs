import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const stories = JSON.parse(fs.readFileSync(path.join(root, 'stories.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(path.join(root, 'build-report.json'), 'utf8'));
const captions = JSON.parse(fs.readFileSync(path.join(root, 'display-overrides.json'), 'utf8')).captions;
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pilotJs = fs.readFileSync(path.join(root, 'pilot.js'), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const normalize = value => String(value).replace(/\s+/g, ' ').trim();
const decode = value => String(value)
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const textOf = html => normalize(decode(html.replace(/<[^>]+>/g, ' ')));
const markdownPlain = value => normalize(value
  .replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/g, '$1')
  .replace(/^#{4,6} /gm, '').replace(/^[-*>] /gm, '')
  .replace(/\*\*/g, '').replace(/(?<!\*)\*(?!\*)/g, ''));
const exactDate = /\b(?:[1-9]|[12]\d|3[01])\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)\b/i;
const serviceLabel = /(?:редакционн(?:ая|ый|ое|ой)\s+(?:схем|матриц|график)|не\s+утвержден|кандидат\s+для\s+сверки|внешний\s+экран\s+для\s+редакционной\s+оценки|исходный\s+файл|пробная\s+редакционная\s+сборка)/i;

function assert(ok, message) {
  if (!ok) throw new Error(message);
}

function verifyLocalLinks(file, html) {
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = match[1].split(/[?#]/)[0];
    if (!target || /^(https?:|mailto:)/.test(target)) continue;
    const resolved = path.resolve(path.dirname(file), target);
    assert(resolved.startsWith(root + path.sep) && fs.existsSync(resolved),
      `Не найдена локальная ссылка в ${file}: ${target}`);
  }
}

function verifyReaderCopy(html, label) {
  const visible = textOf(html);
  assert(!exactDate.test(visible), `Точная дата в читательском тексте ${label}: ${visible.match(exactDate)?.[0]}`);
  assert(!serviceLabel.test(visible), `Служебная подпись в читательском тексте ${label}: ${visible.match(serviceLabel)?.[0]}`);
  assert(!/<section class="sources"/.test(html), `Остался прежний неотобранный список источников: ${label}`);
}

assert(stories.length === 32 && report.storyCount === 32, 'Материалов должно быть 32');
assert(report.sourceCount === 50 && stories.reduce((n, story) => n + story.sources.length, 0) === 50,
  'В редакционных данных должно остаться 50 ссылок-источников');
assert(report.primarySourceCount === stories.reduce((n, story) => n + story.primarySources.length, 0),
  'Сводка отобранных первоисточников не совпадает с материалами');
assert(report.visualCount.editorial === 12 && report.visualCount.source === 0 && report.visualCount.remotePreview === 10,
  'Ожидались 12 локальных редакционных визуалов и 10 внешних экранов-кандидатов');
assert(pilotJs.includes("addEventListener('error', showFallback") && pilotJs.includes("figure.dataset.loadFailed = 'true'"),
  'Не найден обработчик ошибки внешнего изображения');
assert((home.match(/class="story-row"/g) || []).length === 32, 'На странице выпуска нужны 32 карточки');
assert(home.includes('name="robots" content="noindex,nofollow,noarchive"'), 'Выпуск должен иметь noindex');
verifyReaderCopy(home, 'выпуска');
verifyLocalLinks(path.join(root, 'index.html'), home);
const productSection = home.match(/<section id="product_news"[\s\S]*?<\/section>/)?.[0];
assert(productSection && productSection.match(/id="story-(\d+)"/)?.[1] === '12',
  'Новость Яндекса № 12 должна идти первой в «Новостях продуктов»');

for (const story of stories) {
  const page = path.join(root, 'stories', story.number, 'index.html');
  assert(fs.existsSync(page), `Нет страницы ${story.number}`);
  const html = fs.readFileSync(page, 'utf8');
  verifyLocalLinks(page, html);
  verifyReaderCopy(html, story.number);
  assert(html.includes(`<h1>${escape(story.title)}</h1>`), `Потерян заголовок ${story.number}`);
  assert(textOf(html).includes(markdownPlain(story.preview)), `Потеряно описание ${story.number}`);
  assert(html.includes('name="robots" content="noindex,nofollow,noarchive"'), `Нет noindex на ${story.number}`);
  assert((html.match(/<div class="article-body">/g) || []).length === 1, `Нет основного текста ${story.number}`);
  const bodyStart = html.indexOf('<div class="article-body">') + '<div class="article-body">'.length;
  const bodyEnd = html.indexOf('</div>\n    <section class="primary-sources"', bodyStart);
  assert(bodyEnd > bodyStart, `Не удалось отделить основной текст ${story.number}`);
  const visibleBody = textOf(html.slice(bodyStart, bodyEnd)
    .replace(/<figure[\s\S]*?<\/figure>/g, ' ')
    .replace(/<div class="story-video"[\s\S]*?<\/div>/g, ' '));
  for (const [index, block] of story.body.entries()) {
    assert(visibleBody.includes(markdownPlain(block)), `Потерян абзац ${index + 1} материала ${story.number}`);
  }
  assert(Array.isArray(story.primarySources) && story.primarySources.length > 0,
    `Для материала ${story.number} не указан первоисточник`);
  const sourceStart = html.indexOf('<section class="primary-sources"', bodyEnd);
  const sourceEnd = html.indexOf('</section>', sourceStart);
  const neighborStart = html.indexOf('<nav class="article-neighbors"', sourceEnd);
  assert(sourceStart > bodyEnd && sourceEnd > sourceStart && neighborStart > sourceEnd,
    `Первоисточники должны стоять после текста и перед навигацией: ${story.number}`);
  const sourceSection = html.slice(sourceStart, sourceEnd + '</section>'.length);
  const sourceLinks = [...sourceSection.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert(sourceLinks.length === story.primarySources.length,
    `Число ссылок на первоисточники не совпадает: ${story.number}`);
  const sourceHeading = story.primarySources.length === 1 ? 'Первоисточник' : 'Первоисточники';
  assert(new RegExp(`<h2[^>]*>${sourceHeading}<\\/h2>`).test(sourceSection),
    `Нет заголовка блока первоисточников ${story.number}`);
  for (const [index, source] of story.primarySources.entries()) {
    assert(story.sources.some(original => original.url === source.url),
      `Первоисточник ${story.number} отсутствует в редакционных данных: ${source.url}`);
    const linkLabel = textOf(sourceLinks[index][2].replace(/<span aria-hidden="true">[\s\S]*?<\/span>/g, ''));
    assert(sourceLinks[index][1] === escape(source.url) && linkLabel === source.label,
      `Неверная ссылка или подпись первоисточника ${story.number}: ${source.url}`);
    assert(!exactDate.test(source.label), `В подписи первоисточника ${story.number} осталась дата`);
  }
  for (const source of story.sources) {
    assert(/^https:\/\//.test(source.url), `Некорректная ссылка в редакционных данных ${story.number}`);
    if (!story.primarySources.some(primary => primary.url === source.url) &&
        !story.visuals.some(visual => visual.kind === 'remote-preview' && visual.sourceUrl === source.url)) {
      assert(!html.includes(`href="${escape(source.url)}"`), `Неотобранный источник виден читателю ${story.number}`);
    }
  }
  const expectedCaptions = captions[story.number] || [];
  const actualCaptions = story.visuals.map(visual => visual.caption).filter(Boolean);
  assert(JSON.stringify(actualCaptions) === JSON.stringify(expectedCaptions),
    `Подписи визуалов ${story.number}: ${JSON.stringify(actualCaptions)} вместо ${JSON.stringify(expectedCaptions)}`);
  const figures = [...html.matchAll(/<figure\b[\s\S]*?<\/figure>/g)].map(match => match[0]);
  assert(figures.length === story.visuals.length, `Число изображений не совпадает с манифестом ${story.number}`);
  for (const [index, visual] of story.visuals.entries()) {
    const figure = figures[index];
    if (visual.kind === 'remote-preview') {
      assert(/^https:\/\//.test(visual.src), `Внешний кандидат должен использовать HTTPS: ${visual.src}`);
      assert(figure.includes(`src="${escape(visual.src)}"`), `Внешний кандидат не вставлен: ${visual.src}`);
      assert(figure.includes('referrerpolicy="no-referrer"'), `У внешнего изображения нет no-referrer: ${story.number}`);
      assert(figure.includes('class="remote-fallback"'), `Нет запасного блока внешнего изображения: ${story.number}`);
      assert(!figure.includes(`href="${escape(visual.src)}"`), `Видна ссылка на исходный файл ${story.number}`);
      const links = [...figure.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
      assert(links.length === 1 && links[0][1] === escape(visual.sourceUrl),
        `Нужна только ссылка на публикацию под внешним изображением ${story.number}`);
      assert(/<span class="media-credit">Источник:\s*<a\b/.test(figure),
        `Нет подписи «Источник» у внешнего изображения ${story.number}`);
      const captionMatch = figure.match(/<span class="visual-caption">([\s\S]*?)<\/span>/);
      assert((captionMatch ? textOf(captionMatch[1]) : '') === visual.caption,
        `Неверная подпись внешнего изображения ${story.number}`);
    } else {
      assert(fs.existsSync(path.join(root, visual.src)), `Нет изображения ${visual.src}`);
      assert(figure.includes(`src="../../${escape(visual.src)}"`), `Визуал не вставлен: ${visual.src}`);
      assert(!/<a\b[^>]*href=/.test(figure), `У редакционного визуала ${story.number} не должно быть ссылок`);
    }
    assert(figure.includes(`alt="${escape(visual.alt)}"`), `Нет alt: ${visual.src}`);
  }
}

for (const number of ['11', '14', '18', '23', '32']) {
  const story = stories.find(item => item.number === number);
  assert(story?.visuals.length === 0, `Визуал ${number} должен быть убран`);
}
const walmartPage = fs.readFileSync(path.join(root, 'stories', '04', 'index.html'), 'utf8');
assert(walmartPage.includes('visual-pair') && (walmartPage.match(/data-remote-image="true"/g) || []).length === 2,
  'Два изображения Walmart должны быть на одном фоне рядом');
const videoPage = fs.readFileSync(path.join(root, 'stories', '27', 'index.html'), 'utf8');
assert(/<section class="article-video"/.test(videoPage) &&
  /<a class="video-card" href="https:\/\/vkvideo\.ru\/video-14899079_456247575\?t=0s"/.test(videoPage) &&
  /<p class="media-credit">Источник: VK Видео \/ Adindex\.ru<\/p>/.test(videoPage) &&
  !videoPage.includes('<iframe') && !videoPage.includes('rutube.ru'),
  'В материале № 27 нужна ссылка на VK Видео с подписью источника без неработающего плеера');
assert(stories.find(story => story.number === '27')?.title === 'Rambler&Co первым в медиасфере представил имиджевый ИИ-ролик',
  'Заголовок Rambler&Co не обновлён');
const nrf = stories.find(story => story.number === '23');
assert(nrf?.title.startsWith('В рамках сессии Национального рекламного форума обсудили') &&
  nrf.body.filter(block => block.startsWith('#### ')).length === 6 &&
  nrf.body.filter(block => block.startsWith('#### ')).every(block => /^(?:#### «Детский мир»|#### Яндекс Браузер|#### T2 AdTech|#### «М.Видео»|#### «Звук»|#### Whoosh)/.test(block)),
  'Материал НРФ должен быть структурирован по компаниям и темам');
const story11 = stories.find(story => story.number === '11');
assert(story11 && !/(?:2027|ближайшие месяцы)/.test(story11.body.join(' ')),
  'В материале № 11 остались сроки внедрения');

console.log(`Проверено: ${stories.length} материалов, ${report.primarySourceCount} ссылок на первоисточники, ${report.sourceCount} источников в редакционных данных, ${report.visualCount.editorial} локальных визуалов, ${report.visualCount.remotePreview} внешних экранов, noindex на всех страницах.`);
