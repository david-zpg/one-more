# Testergebnis Kamera-Erkennung

Stand: 28.12.2026, iPhone (Safari), Hochformat, eine Testperson. Die Aufnahmen bleiben lokal in `aufnahmen/` und gehören nicht ins Repository.

| Satz | echt | gezählt |
|---|---|---|
| schräg von vorne, normal | 5 | 5 |
| schräg von vorne, normal (2. Runde) | 5 | 5 |
| schräg von vorne, schnell | 5 | 5 |
| ganz von vorne, normal | 5 | 5 |
| schräg von vorne, auf Knien | 0 | 0 |
| im Stehen Arme beugen | 0 | 0 |
| Video aus Rep State, von der Seite | 4 | 4 |

Die Grenzwerte (`PUSHUP` in `pushup-engine.ts`) sind an diesen Aufnahmen eingestellt. In der 2. Runde lief der normale Satz schon am Handy richtig (5), der schnelle erst nach einer Korrektur (vorher 1).

Es zählt auch, wenn die Beine nicht zu sehen sind (gelockert am 28.12.2026). Knie-Liegestütze erkennt die App deshalb nur, wenn die Beine im Bild sind.

## Langsame Handys (29.12.2026)

Eine Android-Aufnahme (etwa 9 Bilder pro Sekunde, Erkennung fällt unten oft kurz aus) ergab 0 von 10. Der Zähler glättet seitdem nach Zeit statt nach Bildern, übersteht Ausfälle bis 1,2 Sekunden und verlangt bei tiefen Liegestützen von vorne weniger Ellenbogenbeugung.

| Aufnahme | echt | vorher | jetzt |
|---|---|---|---|
| Android | 10 | 0 | 6 |
| iPhone, zweite Person | 12 | 10 | 12 |
| dieselbe, auf 9 Bilder/s gebremst (Mittel) | 12 | 0,2 | 11 |
| schräg von vorne, schnell, auf 9 Bilder/s gebremst (Mittel) | 5 | 1,6 | 5 |
| auf Knien und Arme beugen im Stehen, alle Varianten | 0 | 0 | 0 |

Gebremst heißt nachgerechnet aus gespeicherten Körperpunkten. Ein Test auf einem echten Android-Handy mit der neuen Fassung fehlt noch.

Offen: Android, Querformat, wenig Licht, zweite Person im Bild.
