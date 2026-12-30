# Launch

Rules were read on 2026-12-30. Check again before posting. The drafts are starting points: put them in your own words, and only say things that are true of you. Hacker News in particular expects people to write their own posts and comments.

## Five places

### 1. Mountain Project, Gym Climbing forum
https://www.mountainproject.com/forum

**Rules:** the [general policies](https://www.mountainproject.com/help/33/general-policies) and [forum guidelines](https://www.mountainproject.com/help/32/forum) say nothing about sharing your own tool. A forum member has claimed business promotion is not allowed, without pointing to a rule. This is free, so keep it a question and reply to everyone.

> **Colorblind climbers: does this help you read a gym route?**
>
> There was a thread here in 2023 about gyms marking routes only by color, and someone described reaching for the next hold and finding out it was pink, not purple.
>
> I built a free web page for that. You take a photo of the wall, tap one hold, and it outlines every hold of that color in white and grays out the rest. No account, and the photo stays on your phone.
>
> It gets confused by chalk, by people standing in the shot, and by pale blue next to pale purple. I'd like to know where it fails on your gym's wall, or whether you'd never bother taking a photo.
>
> https://huehold.vercel.app

### 2. Hacker News, Show HN
https://news.ycombinator.com/showhn.html

**Rules:** it must be something you made, that people can try without signing up, and you must be around to discuss it. Landing pages are out. Never ask anyone to upvote or comment. "Please don't use HN primarily for promotion."

> **Show HN: Tap one climbing hold, see the whole route (for colorblind climbers)**
>
> Gyms usually mark routes by hold color alone, and colorblind climbers here have described not being able to classify the holds in the middle of a purple route next to a blue one.
>
> I built a page that takes a wall photo and outlines every hold matching the one you tap. It runs in the browser: OKLab, graph-based segmentation, then merging neighbouring regions by average color. There is no model and no upload. A 12-megapixel photo took under a second on my laptop.
>
> The weak spot is that it knows color, not holds, so a red shirt counts. Criticism of the matching is very welcome.

### 3. Lemmy, Bouldering
https://lemmy.world/c/bouldering

**Rules:** the community lists none. The [site terms](https://legal.lemmy.world/tos/) allow recommending products if it is relevant, useful to members and "created for community engagement rather than being a one-way message". Stay and reply.

> **Do any colorblind climbers here have a trick for telling holds apart?**
>
> The answers I found were asking a friend, watching someone climb it first, or a laser pointer. I built a free page as another option: photo of the wall, tap a hold, and the matching ones get outlined.
>
> What do you do now, and would this beat it? It struggles with chalky holds and with people in the photo.
>
> https://huehold.vercel.app

### 4. Lemmy, Climbing
https://lemmy.world/c/climbing

**Rules:** none listed; the same site terms apply. Post a few days after the first one, not the same day.

> **If your gym marks routes only by color, try this on your wall and tell me where it breaks**
>
> Red and green holds can look the same if you're colorblind, and most gyms use nothing but color. I built a free tool that outlines a route from one tap on a photo.
>
> I've only tested it on a handful of photos. Different lighting and wall colors are what I need. Tell me the color it got wrong and what the wall looked like.
>
> https://huehold.vercel.app

### 5. Tildes, ~hobbies
https://tildes.net/~hobbies

**Rules:** you need an account by invitation. Sharing your own work is "generally fine (in moderation), but it shouldn't be the primary reason that you post on the site" ([code of conduct](https://docs.tildes.net/policies/code-of-conduct)). Skip this one unless you are already a member.

> **A small tool for reading gym climbing routes when you're colorblind**
>
> Indoor routes are usually marked by hold color and nothing else. I built a page that outlines a route in a photo after you tap one hold.
>
> I'm curious about the wider problem too: what else in daily life depends on color alone when a shape or a label would have been easy?
>
> https://huehold.vercel.app

**Not on the list:** Lobsters blocks self-promotion by new users for 70 days. r/ColorBlind, r/bouldering and r/indoorbouldering are good fits, but their current rules could not be read automatically. Open each Rules page yourself first.

## Message for 10 people

Best: colorblind climbers you know, then friends who climb, then gym staff and setters.

> Hey, do you know anyone colorblind who climbs? I built a free page that shows which holds are on a route from a photo: https://huehold.vercel.app. Could you try it on your gym's wall and tell me the first thing that annoys you?

Then ask:

1. Tell me about the last time you couldn't tell which holds were on your route. What did you do?
2. How often does that happen in a normal session?
3. What have you tried so far, and why did you keep it or stop?

## 20-second demo video

| Seconds | Shot |
|---|---|
| 0–3 | A real gym wall through a red-green colorblindness filter. Text: "Which holds are red?" |
| 3–6 | Phone comes up and takes the photo in Huehold |
| 6–10 | One tap. The route is outlined and everything else goes gray. Hold still. |
| 10–14 | Compare It: tap a hold, "Different" |
| 14–17 | The climber follows the outlined route |
| 17–20 | huehold.vercel.app. Text: "Free. Photos stay on your phone." |

Film with nobody else on the wall and ask the gym first.

## First 7 days

There is no analytics yet. To add it for free: Vercel dashboard, huehold project, Analytics, Enable. Then add this line before `</body>` in `index.html` and deploy:

`<script defer src="/_vercel/insights/script.js"></script>`

It counts visits without cookies. Change "nothing is tracked" in the page's privacy note at the same time, because it will no longer be true.

Until then, count replies, GitHub issues and what people tell you.

| Result after 7 days | Do this |
|---|---|
| 3 or more colorblind climbers used it on their own wall and would again | Continue. Fix the most repeated complaint first. |
| People try it, but clothes, wall or wrong matches annoy them | Change: replace the color regions with a trained hold detector. |
| People like it but never take a photo at the gym | Change: talk to setters about a printable color check for new routes. |
| Fewer than 3 colorblind climbers try it after all the posts and messages, or they say asking a friend is fine | Drop it. |
