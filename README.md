# One More

Testfassung einer Web-App, die Liegestütze mit der Handykamera zählt. Das Kamerabild wird nur auf dem Gerät ausgewertet und nicht verschickt.

```
npm install
npm run dev     # am Rechner
npm run handy   # https im eigenen WLAN, mit Testaufnahmen
npm test
```

Grundlage ist [Rep State](https://github.com/montasim/repstate) (MIT-Lizenz, siehe `LICENSE`). Die Körpererkennung kommt von [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache-2.0), der QR-Code von [uqr](https://github.com/unjs/uqr) (MIT).
