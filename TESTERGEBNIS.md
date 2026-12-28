# Testergebnis Kamera-Erkennung

Stand: 28.12.2026, iPhone (Safari), Hochformat, eine Testperson. Die Aufnahmen bleiben lokal in `aufnahmen/` und gehören nicht ins Repository.

| Satz | echt | gezählt |
|---|---|---|
| schräg von vorne, normal | 5 | 5 |
| schräg von vorne, normal (2. Runde) | 5 | 5 |
| schräg von vorne, schnell | 5 | 5 |
| ganz von vorne, normal (Beine verdeckt, zählt absichtlich nicht) | 5 | 0 |
| schräg von vorne, auf Knien | 0 | 0 |
| im Stehen Arme beugen | 0 | 0 |
| Video aus Rep State, von der Seite | 4 | 4 |

Die Grenzwerte (`PUSHUP` in `pushup-engine.ts`) sind an diesen Aufnahmen eingestellt. In der 2. Runde lief der normale Satz schon am Handy richtig (5), der schnelle erst nach einer Korrektur (vorher 1).

Gezählt wird nur, wenn Knie und Knöchel mindestens in der Hälfte der Bilder eines Liegestützes zu sehen sind (entschieden am 28.12.2026).

Offen: andere Personen, Android, Querformat, wenig Licht, zweite Person im Bild.
