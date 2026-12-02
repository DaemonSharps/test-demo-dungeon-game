# Story 002 — Улучшить отражения на металле и стекле в режиме «Ультра»

> **Epic**: [Coffee Ritual — «Пауза на кофе»](EPIC.md)
> **Status**: Complete
> **Last Updated**: 2026-12-02
> **Layer**: Presentation
> **Type**: Visual/Feel
> **Estimate**: M
> **Manifest Version**: N/A (minimal — no control manifest)

## Context

**GDD**: [design/game-brief.md](../../../design/game-brief.md#features)

**Requirement**: Brief MVP feature 5

У стойки угловатые отражения мешают различить изгиб металла. На стекле кофемолки важно одновременно видеть отражение комнаты и зёрна внутри. Наблюдения игрока записаны в [списке полировки](../../../design/polish-list.md).

**ADR Governing Implementation**: N/A (minimal — no ADRs)

**ADR Decision Summary**: N/A (minimal — no ADRs)

**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web · **Risk**: NOT ASSESSED (no VERSION.md risk rating for this project's stack)

**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules**: N/A (minimal — no control manifest)

## Acceptance Criteria

Включить «Ультра» и медленно повернуть камеру у стойки, удерживая проверяемый предмет в кадре.

- [x] На стальном питчере блик следует изгибу стенки.
- [x] На металлическом кольце кофемолки блик следует по окружности.
- [x] На обеих металлических поверхностях контур отражения плавный, без угловатых пятен.
- [x] Во время поворота камеры блик на каждом из двух предметов движется непрерывно, без скачков между соседними ракурсами.
- [x] На стекле бункера видно отражение комнаты, а зёрна за стеклом различимы на протяжении всего поворота.

## Implementation Notes

Сопоставить поведение материалов питчера и кофемолки с тем, как в режиме «Ультра» сочетаются экранные отражения и карта окружения.

## Files

- `models/reference-pitcher.js` — параметры полированной стали корпуса, внутренней стенки и кромки.
- `models/reference-grinder.js` — отдельный материал кольца и тонкое стекло бункера.
- `surface-materials.js` — выбор фактуры для полированного металла на «Ультра».
- `screen-reflections.js` — тонкое стекло и сглаживание буферов цвета и глубины для отражений.
- `antialiasing.js` — настройка поддерживаемого MSAA для «Ультра».
- `render-quality.js` — предел разрешения графического пресета.
- `index.html`, `menu.js`, `menu-scene.js`, `app.js`, `cafe-location.js`, `models.js` — версии импортов при загрузке меню и сцены смены.
- `../../tests/coffee-app.test.mjs` — материалы и нормали шва питчера.
- `../../tests/coffee-surface-materials.test.mjs` — фактура стали при переключении качества.
- `../../tests/coffee-antialiasing.test.mjs`, `../../tests/coffee-render-quality.test.mjs` — выбор числа выборок, буферы отражений и пределы разрешения.

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above.*

## Test Evidence

Сохранить кадры питчера и кофемолки в `production/qa/evidence/story-002-ultra-reflections/`. Проверить плавность бликов и видимость зёрен в движении. Результат визуальной приёмки записать в `production/qa/evidence/story-002-ultra-reflections-evidence.md`.

## Dependencies

Предшествующих задач нет.

## Completion Notes

**Completed**: 2026-12-02

**Criteria**: 5/5. Автор игры принял визуальный результат после повторной проверки у стойки. Все 202 автотеста Coffee Ritual прошли.

**Test Evidence**: [Кадры до и после правки, поворот камеры и визуальная приёмка](../../qa/evidence/story-002-ultra-reflections-evidence.md).

**Reviewed by**: самопроверка при закрытии в режиме `solo`. Визуальный результат подтвердил автор игры.

## Calls beyond the design

- Для блика на питчере сглажены нормали шва и профиль у носика. Для стекла бункера отражение усилено по краям, чтобы зёрна оставались различимы в центре.
- В режиме «Ультра» буферы отражений используют до четырёх выборок MSAA в зависимости от поддержки устройства. Предел рендера — 3 686 400 пикселей при коэффициенте плотности до 2.
