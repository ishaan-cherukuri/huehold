# Plan

**This helps colorblind gym climbers work out which holds belong to their route, which they currently struggle with because most gyms mark routes only by hold color.**

## Features, and the complaint behind each

| Feature | Answers |
|---|---|
| Tap a hold, and every hold of that color is outlined while the rest goes dark | "following the colour-coded routes can be confusing" |
| Color list in words, each with its own tape pattern | The tag says "green", but which ones are green? |
| Dashed "maybe" outlines | "some in the middle I won't be able to classify" |
| Check a hold: same, close call or different | "only to find out it's pink not purple" |
| Label every hold with its color | Reading the wall from the ground |
| Fix: add or remove holds | Chalk, shadows, two routes of one color |
| Save or share the marked photo | Remembering the route while climbing |

Everything runs on the phone, with no account, and works offline after the first visit.

## First 30 seconds

1. The page opens on a real wall with the red route already outlined.
2. "Tap any hold." The new route lights up straight away.
3. "Use your photo" opens the camera or library. The result appears in about a second.

## Smallest complete version

All of the above. **Cut:** live video, grades, accounts, saved walls, start and finish tags, ordering holds into a sequence, and automatic separation of two same-color routes (Fix covers it).

## Why come back or share

Gyms reset every few weeks, so there is always a new wall. The marked photo is useful to send to a partner.

## Stack

Vite and TypeScript with no framework, a web worker for the image work, and static hosting on Vercel. No backend, no keys, no model download.

## Milestones

- Tonight: matching engine with tests, full interface, deploy, live check, launch kit.
- Later, only if people use it: compare against a small on-device hold detector; live camera.
