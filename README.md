# Huehold

**[huehold.vercel.app](https://huehold.vercel.app)**

Most climbing gyms mark a route by hold color alone. If you are colorblind, red and green or blue and purple holds can look the same, so you end up asking a friend, or falling because you grabbed the wrong route.

Take a photo of the wall and tap one hold. Huehold outlines every hold of that color in white and turns the rest gray, so you can read the route without seeing the color.

![The example wall with the red route outlined](docs/screenshot.png)

## What it does

- **Show its route:** tap a hold, or pick a color by name. Solid outlines match. Dashed outlines are close calls.
- **Compare it:** tap any hold to hear whether it is the same color as your route.
- **Add or remove:** fix anything it got wrong.
- **Name every hold:** writes the color name on each hold.
- **Save picture:** keep or send the marked photo.

It is free, needs no account, and works offline after the first visit. Photos are processed on your device and never uploaded.

## Limits

It reads color and nothing else. Chalk, shadow and colored light can fool it, clothes and skin can match a hold color, and two routes of the same color light up together. Check close calls up close, and ask gym staff when it matters for safety or a competition.

## Run it

```
npm install
npm run dev
```

`npm test` checks the color matching against a real wall photo with hand-marked holds. `npm run build && npm run preview`, then `npm run test:browser` in a second terminal, walks through the whole app in a browser.

Found something annoying? [Open an issue](https://github.com/ishaan-cherukuri/huehold/issues/new). Credits are in [CREDITS.md](CREDITS.md).
