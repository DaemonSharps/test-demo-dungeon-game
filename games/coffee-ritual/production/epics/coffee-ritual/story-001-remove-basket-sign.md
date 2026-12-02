# Story 001 — Убрать табличку с корзины и подсказку «Подойди ближе»

> **Epic**: [Coffee Ritual — «Пауза на кофе»](EPIC.md)
> **Status**: Complete
> **Last Updated**: 2026-12-02
> **Layer**: Presentation
> **Type**: UI
> **Estimate**: S
> **Manifest Version**: N/A (minimal — no control manifest)

## Context

**GDD**: [design/game-brief.md](../../../design/game-brief.md#features)

**Requirement**: Brief MVP feature 4

Игрок попросил убрать табличку на передней стенке корзины и сообщение о расстоянии при попытке взять товар или открыть кассу. Задача относится к продуктовому магазину.

**ADR Governing Implementation**: N/A (minimal — no ADRs)

**ADR Decision Summary**: N/A (minimal — no ADRs)

**ADR Version**: N/A (minimal — no ADRs)

**Engine**: Web · **Risk**: NOT ASSESSED (no VERSION.md risk rating for this project's stack)

**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)

**Control Manifest Rules**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [x] При входе в магазин игрок видит корзину без таблички. После добавления упаковки табличка также отсутствует.
- [x] Нажатие на товар за пределами досягаемости не добавляет упаковку в корзину.
- [x] Нажатие на кассу за пределами досягаемости не открывает терминал.
- [x] При обеих попытках сообщение «Подойди ближе» отсутствует на экране и в сообщениях для экранного диктора.
- [x] Подойдя достаточно близко, игрок может взять товар, открыть кассу и оплатить покупку.

## Implementation Notes

В сцене магазина табличке соответствует объект `basket-message-card`. В обработчике взаимодействия ветка `hit.tooFar` вызывает `announce()`, который выводит текст на табличку и передаёт его в область `role="status"`. При реализации проверить оба канала.

## Files

- `shop-scene.js` — удалены табличка, подложка и крепления корзины.
- `shop-experience.js` — нажатия вне досягаемости игнорируются без сообщения.
- `../../tests/coffee-shop-scene.test.mjs` — проверка пустой и наполненной корзины без таблички.
- `../../tests/coffee-shop-controls.test.mjs` — проверка дальних нажатий и взаимодействия вблизи.

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above.*

## Test Evidence

При приёмке сохранить в `production/qa/evidence/` снимок корзины с товаром в магазине. Отдельно проверить попытки взаимодействия издалека и покупку вблизи по критериям выше.

## Dependencies

Предшествующих задач нет.

## Completion Notes

**Completed**: 2026-12-02

**Criteria**: 5/5. В Chrome проверены пустая корзина при входе, добавление воды, нажатия издалека на товар и кассу, сообщения для экранного диктора и оплата вблизи.

**Test Evidence**: [Корзина с водой в магазине](../../qa/evidence/story-001-remove-basket-sign/basket-with-water.png).

**Deviations**: нет.

**Reviewed by**: самопроверка при закрытии в режиме `solo`.

## Calls beyond the design

- Дополнительных решений по дизайну не было.
