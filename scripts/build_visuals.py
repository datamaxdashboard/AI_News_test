"""Build original editorial SVG visuals for the isolated digest 2 preview.

All data and captions come from the supplied handoff. These SVGs are editorial
redrawings, never representations of a product interface.
"""

from __future__ import annotations

import html
import json
import textwrap
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "editorial"
OUT.mkdir(parents=True, exist_ok=True)

INK = "#343437"
MUTED = "#66666b"
RED = "#a81c3e"
PALE = "#f8e9ed"
LINE = "#d8d8dc"
SOFT = "#f5f5f6"


def e(value: object) -> str:
    return html.escape(str(value), quote=True)


def text(x: int, y: int, value: str, size: int = 22, *, weight: int = 400,
         color: str = INK, anchor: str = "start") -> str:
    return (f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" '
            f'font-weight="{weight}" text-anchor="{anchor}">{e(value)}</text>')


def lines(x: int, y: int, value: str, width: int = 30, size: int = 22,
          *, weight: int = 400, color: str = INK, line: int = 30) -> str:
    chunks = textwrap.wrap(value, width=width, break_long_words=False,
                           break_on_hyphens=False)
    return "".join(text(x, y + i * line, part, size, weight=weight, color=color)
                   for i, part in enumerate(chunks))


def rect(x: int, y: int, w: int, h: int, *, fill: str = "#fff",
         stroke: str = LINE, radius: int = 16) -> str:
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" '
            f'fill="{fill}" stroke="{stroke}"/>')


def bar(x: int, y: int, width: int, value: float, *, max_value: float = 100,
        height: int = 17, color: str = RED) -> str:
    fill_width = max(0, round(width * value / max_value))
    return (f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="{height//2}" fill="{SOFT}"/>'
            f'<rect x="{x}" y="{y}" width="{fill_width}" height="{height}" rx="{height//2}" fill="{color}"/>')


def arrow(x1: int, y1: int, x2: int, y2: int) -> str:
    return (f'<path d="M{x1} {y1} L{x2} {y2}" stroke="{RED}" stroke-width="2" '
            'fill="none" marker-end="url(#arrow)"/>')


def frame(title: str, kicker: str, body: str, footer: str, *, height: int = 580,
          width: int = 1080) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 {width} {height}" width="{width}" height="{height}">
<title>{e(title)}</title>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="{RED}"/></marker></defs>
<style>text{{font-family:Manrope,Inter,Arial,sans-serif}} </style>
<rect width="{width}" height="{height}" fill="#fff"/>
<rect x="1" y="1" width="{width-2}" height="{height-2}" rx="20" fill="none" stroke="{LINE}"/>
{text(48, 78, title, 30, weight=700)}
<path d="M48 105 H{width-48}" stroke="{LINE}"/>
{body}
</svg>'''


def save(n: str, name: str, svg: str) -> str:
    path = OUT / f"{n}-{name}.svg"
    path.write_text(svg, encoding="utf-8")
    return f"assets/editorial/{path.name}"


manifest: dict[str, list[dict[str, str]]] = {}


def add(n: str, name: str, svg: str, typ: str, caption: str, source: str,
        alt: str, placement: str) -> None:
    src = save(n, name, svg)
    manifest.setdefault(n, []).append({"src": src, "type": typ,
                                          "caption": caption, "sourceUrl": source,
                                          "alt": alt, "placement": placement})


# 06 — Lamoda: the source has no confirmed contemporary interface capture.
body = ""
steps = [
    ("Заказы", "Ранее купленные вещи"),
    ("Мои вещи", "Просмотр и удаление неактуального"),
    ("Образы", "Сохранение сочетаний"),
    ("Каталог", "Рекомендации к гардеробу"),
]
for i, (head, detail) in enumerate(steps):
    x = 48 + i * 252
    body += rect(x, 183, 226, 218, fill=PALE if i == 1 else "#fff")
    body += text(x + 20, 244, f"0{i+1}", 34, weight=700, color=RED)
    body += text(x + 20, 291, head, 23, weight=700)
    body += lines(x + 20, 331, detail, 21, 17, color=MUTED, line=24)
    if i < 3:
        body += arrow(x + 232, 292, x + 248, 292)
add("06", "lamoda-path", frame("Как устроен виртуальный гардероб", "Редакционная схема", body,
                                 "По сообщению RB.RU и авторской колонке Lamoda, ноябрь 2026."),
    "editorial-scheme", "",
    "https://rb.ru/news/lamoda-zapustila-virtualnyj-garderob-ii-instrument-sistematiziruet-pokupki-i-pomozhet-sobrat-gotovye-obrazy/",
    "Заказы Lamoda переходят в раздел «Мои вещи», затем пользователь сохраняет сочетания в «Образах» и получает рекомендации из каталога.", "after:1")


# 07 — a donut for the total sample, then a different subgroup and qualitative causes.
body = rect(48, 160, 296, 305, fill=SOFT) + rect(390, 160, 296, 305, fill=PALE) + rect(732, 160, 296, 305, fill=SOFT)
body += '<circle cx="196" cy="270" r="68" fill="none" stroke="#e1e2e4" stroke-width="22"/>'
body += '<circle cx="196" cy="270" r="68" fill="none" stroke="#a81c3e" stroke-width="22" stroke-dasharray="102.54 427.26" transform="rotate(-90 196 270)"/>'
body += text(196, 281, "24%", 45, weight=700, color=INK, anchor="middle")
body += lines(72, 388, "всех опрошенных покупали по совету ИИ", 24, 19, line=26)
body += text(538, 290, "46%", 64, weight=700, color=RED, anchor="middle")
body += lines(414, 358, "покупавших вернули хотя бы одну покупку", 24, 19, line=27)
body += text(756, 223, "Главные причины", 25, weight=700)
body += text(756, 293, "•", 28, weight=700, color=RED)
body += lines(784, 289, "Не совпало с описанием", 21, 19, line=25)
body += text(756, 372, "•", 28, weight=700, color=RED)
body += lines(784, 368, "Не подошёл размер", 21, 19, line=25)
body += arrow(350, 313, 383, 313) + arrow(692, 313, 725, 313)
add("07", "returns-bases", frame("Покупки по совету ИИ и возвраты", "Разные базы расчёта", body,
                                 "Blue Yonder, опрос сентября 2026 года; США: 2 000 респондентов."),
    "editorial-chart", "",
    "https://blueyonder.com/media/2026/nearly-half-of-americans-who-shop-with-ai",
    "24% из 2000 опрошенных американцев покупали по совету ИИ. Из покупавших 46% вернули хотя бы одну покупку. Главные причины возвратов — расхождение с описанием и неподходящий размер.", "after:1")


# 08 — comparison criteria without invented vendor scores.
body = ""
criteria = [
    ("Охват моделей", "Какие модели и ответы отслеживаются"),
    ("Получение ответа", "API модели или автоматизированный браузер"),
    ("Устойчивость", "Как формируются запросы и нормализуются ответы"),
    ("Частота", "Как часто обновляется измерение"),
]
for i, (head, detail) in enumerate(criteria):
    x = 48 + (i % 2) * 498
    y = 172 + (i // 2) * 169
    body += rect(x, y, 476, 143, fill=PALE if i == 0 else "#fff")
    body += text(x + 22, y + 45, head, 23, weight=700, color=RED)
    body += lines(x + 22, y + 82, detail, 38, 19, color=MUTED, line=25)
add("08", "aeo-criteria", frame("Как агентства выбирают AEO-сервис", "Редакционная матрица", body,
                                "По интервью VML и Omnicom для Marketing Brew, 3 ноября 2026."),
    "editorial-scheme", "",
    "https://www.marketingbrew.com/stories/agencies-evaluating-aeo-platforms",
    "Матрица из четырёх критериев: охват моделей, способ получения ответов, устойчивость измерения и частота обновления.", "after:2")


# 09 — process depiction, with provenance of the 85% estimate.
body = ""
for i, (head, detail) in enumerate([
    ("ИИ-черновик", "Быстрый сбор и структура"),
    ("Объём растёт", "Задача теряется"),
    ("Редактура", "Команда уточняет цель и ограничения"),
]):
    x = 48 + i * 338
    body += rect(x, 196, 315, 209, fill=PALE if i == 1 else "#fff")
    body += text(x + 24, 249, f"0{i+1}", 31, weight=700, color=RED)
    body += text(x + 24, 295, head, 24, weight=700, color=RED if i == 1 else INK)
    body += lines(x + 24, 333, detail, 26, 21 if i == 1 else 19,
                  weight=700 if i == 1 else 400,
                  color=INK if i == 1 else MUTED, line=26)
    if i < 2:
        body += arrow(x + 316, 305, x + 333, 305)
add("09", "brief-process", frame("Почему ИИ-бриф требует ручной проверки", "Редакционная схема", body,
                                  "По репортажу Digiday, 5 ноября 2026; оценка одного агентства."),
    "editorial-scheme", "",
    "https://digiday.com/marketing/a-little-bit-ridiculous-agencies-find-ai-overuse-is-leading-to-brief-bloat/",
    "ИИ-черновик превращается в объёмный бриф, после чего команда вручную уточняет задачу и ограничения. 85% — оценка главы M&C Saatchi для собственного потока брифов.", "after:1")


# 10 — purchases and purchasers remain separate units.
body = rect(48, 178, 476, 289, fill=SOFT) + rect(556, 178, 476, 289, fill=SOFT)
body += text(76, 222, "ПОКУПКИ", 19, weight=700, color=RED)
body += text(76, 298, "1 613", 53, weight=700)
body += text(76, 328, "post-view покупки", 19, color=MUTED)
body += text(76, 394, "720", 43, weight=700, color=RED)
body += text(190, 392, "расчётный инкремент", 18)
body += text(584, 222, "ПОКУПАТЕЛИ", 19, weight=700, color=RED)
body += text(584, 298, "1 141", 53, weight=700)
body += text(584, 328, "люди с целевым действием", 19, color=MUTED)
body += text(584, 394, "773", 43, weight=700, color=RED)
body += text(698, 392, "расчётный прирост", 18)
add("10", "jarvi-kpi", frame("Результат кампании Jarvi: две единицы", "Кейс / модельная оценка", body,
                              "E-Promo и Hybrid в Sostav, ноябрь 2026; модель TargetADS, не эксперимент."),
    "editorial-chart", "",
    "https://www.sostav.ru/publication/kejs-jarvi-e-promo-i-hybrid-1613-pokupok-posle-pokaza-720-raschetnyj-inkrement-88218.html",
    "Кейс Jarvi: 1613 post-view покупок, из них 720 — модельная оценка дополнительного результата. Отдельно: 1141 покупатель с целевым действием и 773 человека расчётного прироста.", "after:4")


# 11 — no artificial equivalence between training and answer sourcing.
body = ""
for i, (head, detail, sub) in enumerate([
    ("Google", "Общий сигнал для обучения", "План: 2027 год"),
    ("OpenAI", "Общий сигнал для обучения", "План: ближайшие месяцы"),
    ("Microsoft", "AI Training и AI Grounding", "План: с 1 февраля 2027"),
]):
    x = 48 + i * 338
    body += rect(x, 178, 315, 269, fill=PALE if i == 2 else "#fff")
    body += text(x + 22, 234, head, 29, weight=700, color=RED)
    body += lines(x + 22, 289, detail, 15, 21, weight=600, line=30)
    body += lines(x + 22, 379, sub, 27, 18, color=MUTED, line=25)
add("11", "ai-preferences", frame("Сигнал издателя: планы трёх платформ", "Редакционная таблица", body,
                                  "По заявлениям Google, OpenAI и Microsoft от 30 октября 2026."),
    "editorial-scheme", "Планы поддержки общего сигнала и отдельные настройки Microsoft.",
    "https://developers.google.com/search/blog/2026/10/ai-training-control",
    "Google планирует учитывать общий сигнал отказа от обучения ИИ в 2027 году; OpenAI — в ближайшие месяцы. Microsoft разделяет AI Training и AI Grounding, старт учёта указан с 1 февраля 2027 года.", "after:2")
manifest["11"][0]["sourceUrls"] = [
    {"label": "Google", "url": "https://developers.google.com/search/blog/2026/10/ai-training-control"},
    {"label": "OpenAI", "url": "https://openai.com/index/helping-websites-express-ai-training-preferences/"},
    {"label": "Microsoft Bing", "url": "https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/"},
]


# 12 — verified order of models from Yandex's own release.
body = ""
for i, (head, detail) in enumerate([
    ("Argus", "Интересы человека"),
    ("Gorgona", "Польза для рекламодателя"),
    ("HIMERA", "Состав и оформление блока"),
]):
    x = 48 + i * 338
    body += rect(x, 182, 316, 214, fill=PALE if i == 2 else "#fff")
    body += text(x + 23, 246, head, 27, weight=700, color=RED)
    body += lines(x + 23, 296, detail, 18, 21, line=28)
    if i < 2:
        body += arrow(x + 318, 291, x + 334, 291)
body += lines(48, 466, "HIMERA передаёт перспективные варианты финальной модели ранжирования.", 80, 18, color=MUTED)
add("12", "himera-models", frame("Три этапа подбора рекламного блока", "Редакционная схема", body,
                                 "Яндекс, первичный релиз от 4 декабря 2026."),
    "editorial-scheme", "Разделение задач моделей Argus, Gorgona и HIMERA",
    "https://ir.yandex.ru/press-releases?id=04-12-2026-02&year=2026",
    "Argus оценивает интересы пользователя, Gorgona прогнозирует пользу для рекламодателя, HIMERA выбирает компоновку блока перед финальным ранжированием.", "after:1")


# 14 — beta workflow, human approval shown explicitly.
body = ""
for i, (head, detail) in enumerate([
    ("Marketing Cloud", "Данные и рабочий процесс"),
    ("ChatGPT", "Подготовка кампании"),
    ("Сотрудник", "Проверка и подтверждение"),
]):
    x = 48 + i * 338
    body += rect(x, 183, 316, 216, fill=PALE if i == 2 else "#fff")
    body += text(x + 22, 248, head, 25, weight=700, color=RED)
    body += lines(x + 22, 300, detail, 26, 21, line=28)
    if i < 2:
        body += arrow(x + 319, 293, x + 333, 293)
body += text(48, 464, "Плагин Salesforce в ChatGPT — beta; действия ограничены правами пользователя.", 17, color=MUTED)
add("14", "salesforce-flow", frame("Кампания через плагин Salesforce", "Редакционная схема", body,
                                    "OpenAI, анонс партнёрства от 2 декабря 2026."),
    "editorial-scheme", "Последовательность подготовки кампании через beta-плагин Salesforce в ChatGPT.",
    "https://openai.com/index/expanding-our-salesforce-partnership/",
    "Данные Marketing Cloud доступны в ChatGPT для подготовки кампании; сотрудник проверяет и подтверждает предложенные действия. Плагин находится в beta.", "after:1")


# 18 — no imitation of an actual ads manager interface.
body = ""
for i, (head, detail) in enumerate([
    ("Сайт Emergent", "Опубликованный сайт"),
    ("Ads Agent", "План и материалы"),
    ("Владелец", "Бюджет и запуск"),
    ("После запуска", "Результаты и правки"),
]):
    x = 48 + i * 252
    body += rect(x, 182, 226, 228, fill=PALE if i == 2 else "#fff")
    body += text(x + 19, 235, f"0{i+1}", 29, weight=700, color=RED)
    body += lines(x + 19, 280, head, 20, 21, weight=700, line=25)
    body += lines(x + 19, 337, detail, 20, 18, color=MUTED, line=25)
    if i < 3:
        body += arrow(x + 228, 291, x + 248, 291)
body += text(48, 463, "Расходы начинаются после подтверждения владельцем настроек и бюджета.", 17, color=MUTED)
add("18", "emergent-flow", frame("Как Ads Agent готовит кампанию", "Редакционная схема", body,
                                 "Emergent, описание Ads Agent от 3 декабря 2026."),
    "editorial-scheme", "Этапы работы Ads Agent без имитации рекламного кабинета.",
    "https://emergent.sh/google-ads-ai-agent",
    "Ads Agent анализирует опубликованный сайт, готовит план и материалы, владелец подтверждает бюджет и запуск, затем агент показывает результаты и предлагает правки.", "after:1")


# 22 — use-case bars from a multiple-answer survey of 50 advertisers.
values = [
    ("Генерация контента", 70), ("Отчётность и инсайты", 58),
    ("Персонализация креатива", 36), ("Сегментация аудитории", 30),
    ("Конкуренты и рынок", 30), ("Ставки и оптимизация", 26),
    ("Прогноз кампаний", 24), ("Медиапланирование", 20),
]
body = ""
for i, (label, value) in enumerate(values):
    y = 176 + i * 66
    body += text(48, y + 19, label, 19, weight=600)
    body += bar(381, y + 2, 550, value, height=22)
    body += text(989, y + 22, f"{value}%", 22, weight=700, color=INK, anchor="end")
add("22", "ai-use-cases", frame("Где рекламодатели применяют ИИ", "Доли ответов", body,
                                 "АЦ РИР для АКАР и «Русбренда»; 50 рекламодателей, июль–август 2026; множественный выбор.", height=790),
    "editorial-chart", "",
    "https://akarussia.ru/wp-content/uploads/2026/12/issledovanie_dinamiki_reklamnogo_rynka_2026.pdf",
    "Среди 50 опрошенных рекламодателей 70% используют ИИ для генерации контента, 58% для отчётности и инсайтов, 36% для персонализации креатива, далее значения 30%, 30%, 26%, 24% и 20% для других задач.", "after:1")


# 24 — the unit is query share by type, not brand mention share.
body = ""
for i, (label, value) in enumerate([
    ("Информационные запросы", 78),
    ("Выбор терапии", 74),
    ("Брендовые и транзакционные", 58),
]):
    y = 210 + i * 105
    body += text(49, y, label, 22, weight=600)
    body += bar(430, y - 22, 476, value, height=27)
    body += text(1004, y + 2, f"{value}%", 27, weight=700, color=RED, anchor="end")
add("24", "neuroanswers", frame("Где появляются нейроответы", "Доля запросов с нейроответом", body,
                                "IKS by Okkam в AdIndex, декабрь 2026; категории запросов о простуде и терапии."),
    "editorial-chart", "",
    "https://adindex.ru/news/researches/2026/12/2/351854.phtml",
    "Нейроответы обнаружены в 78% информационных запросов о простуде, 74% запросов о выборе терапии и 58% брендовых и транзакционных запросов.", "after:1")


# 25 — scale is 0–5, never mixed with the separate 0–100 culture scores.
body = ""
for i, (label, value) in enumerate([
    ("Поддержка руководства", 4.10),
    ("Возможность эксперимента", 3.70),
    ("Обучение работе с ИИ", 3.07),
]):
    y = 202 + i * 105
    body += text(48, y, label, 23, weight=600)
    body += f'<path d="M430 {y-5} H930" stroke="{LINE}" stroke-width="4" stroke-linecap="round"/>'
    body += f'<circle cx="{430 + round(value / 5 * 500)}" cy="{y-5}" r="12" fill="{RED}"/>'
    body += text(1010, y + 6, f"{value:.2f}".replace(".", ","), 27, weight=700, color=RED, anchor="end")
body += text(430, 525, "0", 17, color=MUTED) + text(930, 525, "5", 17, color=MUTED, anchor="end")
add("25", "ai-culture", frame("Как сотрудники оценивают условия работы с ИИ", "Шкала 0–5", body,
                               "НИУ ВШЭ в AdIndex, ноябрь 2026; сотрудники 22 компаний, число ответивших не указано.", height=650),
    "editorial-chart", "",
    "https://adindex.ru/news/researches/2026/11/26/351585.phtml",
    "Сотрудники 22 компаний оценили поддержку ИИ руководством в 4,10 из 5, возможность экспериментировать в 3,70 и обучение в 3,07; число респондентов не указано.", "after:1")


# 26 — method schematic, no numerical result is claimed.
body = rect(48, 188, 302, 209) + rect(388, 188, 302, 209, fill=PALE) + rect(728, 188, 302, 209)
body += text(72, 244, "Сигналы", 25, weight=700, color=RED)
body += lines(72, 287, "Панель и цифровые данные", 25, 21, line=30)
body += text(412, 244, "Калибровка", 25, weight=700, color=RED)
body += lines(412, 287, "Синтетическая популяция", 24, 21, line=30)
body += text(752, 244, "Измерение", 25, weight=700, color=RED)
body += lines(752, 287, "Охват и частота", 24, 21, line=30)
body += arrow(352, 294, 380, 294) + arrow(693, 294, 720, 294)
add("26", "synthetic-populations", frame("Как Ipsos описывает синтетическую популяцию", "Схема метода", body,
                                          "Ipsos, методологическая статья от 25 ноября 2026."),
    "editorial-scheme", "",
    "https://www.ipsos.com/en/how-synthetic-populations-are-strengthening-audience-measurement",
    "Панельные наблюдения и цифровые сигналы проходят калибровку в синтетической популяции для расчёта охвата и частоты; это не генерация ответов вымышленных респондентов.", "after:2")


# 29 — overlapping groups are not additive; common spend is shown once.
body = rect(48, 180, 475, 307, fill=SOFT) + rect(556, 180, 475, 307, fill=PALE)
for x, head, payments, revenue, roas in [
    (72, "ТОЛЬКО НОВЫЕ КЛИЕНТЫ", "46 оплат", "2 595 186 ₽", "237%"),
    (580, "ВЕСЬ ТРАФИК", "133 оплаты", "7 331 096 ₽", "669%"),
]:
    body += text(x, 225, head, 18, weight=700, color=RED)
    body += text(x, 293, payments, 35, weight=700)
    body += text(x, 350, revenue, 30, weight=700)
    body += text(x, 409, f"ROAS {roas}", 24, weight=600)
body += text(48, 535, "Общий расход: 1 096 056 ₽. Весь трафик включает новых клиентов.", 18, color=MUTED)
add("29", "zerocoder-kpi", frame("Кейс «Зерокодера»: две группы учёта", "Авторские KPI", body,
                                   "По кейсу автора на Cossa, 110 дней с 1 мая по 18 августа 2026.", height=630),
    "editorial-chart", "",
    "https://www.cossa.ru/cases/352494/",
    "Новые клиенты: 46 оплат, 2 595 186 рублей выручки, ROAS 237%. Весь трафик, включая новых: 133 оплаты, 7 331 096 рублей, ROAS 669%. Общий расход 1 096 056 рублей.", "after:4")


# 30 — rebased indices, not absolute conversion rates or paid orders.
body = ""
for i, (label, july) in enumerate([
    ("Показы", 176), ("Post-click CR", 278), ("Post-view CR", 154),
]):
    y = 203 + i * 104
    body += text(48, y + 4, label, 22, weight=600)
    body += bar(365, y - 20, 565, 100, max_value=300, height=18, color="#a6a6aa")
    body += bar(365, y + 6, 565, july, max_value=300, height=24)
    body += text(1005, y + 26, str(july), 26, weight=700, color=RED, anchor="end")
body += text(48, 528, "Серый — июнь 100; коралловый — июль. Показаны индексы, а не уровни CR.", 17, color=MUTED)
add("30", "polysorb-index", frame("«Полисорб»: июль к июню", "Индекс / июнь = 100", body,
                                   "Soloway, Arena и «Полисорб» в AdIndex, июнь–июль 2026; целевые действия на сайте.", height=650),
    "editorial-chart", "",
    "https://adindex.ru/case/2026/12/1/351818.phtml",
    "При базе июнь 100 июльский индекс показов 176, post-click CR 278, post-view CR 154. Абсолютные уровни конверсии не показаны.", "after:4")


# 32 — legal timeline: two effective dates and product groups.
body = f'<path d="M148 310 H935" stroke="{LINE}" stroke-width="4"/>'
for x, date, detail in [
    (259, "27 ноября", "Пища, лекарства, косметика"),
    (785, "10 декабря", "Медицинские изделия"),
]:
    body += f'<circle cx="{x}" cy="310" r="17" fill="{RED}"/>'
    body += text(x, 247, date, 28, weight=700, color=RED, anchor="middle")
    body += lines(x - 140, 370, detail, 28, 21, line=29)
body += lines(48, 466, "Запрещено выдавать вымышленного ИИ-эксперта за реального рекомендателя товара.", 86, 18, color=MUTED)
add("32", "korea-timeline", frame("Южная Корея: этапы применения запрета", "Нормы для рекламы", body,
                                    "По официальному сообщению корейского ведомства MFDS, ноябрь 2026."),
    "editorial-scheme", "Две даты применения нормы по группам товаров.",
    "https://e-health.go.kr/gh/heNws/selectBbsDtlViewInfo.do?bbsId=U00186&bbsNo=422423&menuId=200048",
    "С 27 ноября норма касается рекламы пищевой продукции, лекарств и косметики, с 10 декабря — медицинских изделий; предмет запрета — ложное представление вымышленного ИИ-эксперта как реального рекомендателя.", "after:2")


# These four materials no longer display an editorial diagram in the pilot.
for number in ("11", "14", "18", "32"):
    for visual in manifest.pop(number, []):
        (ROOT / visual["src"]).unlink(missing_ok=True)
(OUT / "23-nrf-matrix.svg").unlink(missing_ok=True)

(OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Created {sum(map(len, manifest.values()))} SVGs for {len(manifest)} stories in {OUT}")
