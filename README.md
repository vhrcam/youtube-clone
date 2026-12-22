# YouTube clone

A full-stack YouTube clone built with Next.js. It has real accounts, real video uploads that get transcoded into adaptive HLS streams, and the look and feel of YouTube's desktop site.

## What works so far

- Google-style sign-in (email, then password), account creation and the Create your channel dialog
- Masthead with search suggestions and search history, the Create menu, the notifications bell and an account menu with device, dark and light themes
- Guide sidebar that collapses to the mini guide like YouTube's, with the drawer on narrower screens
- Home feed with topic chips, a Shorts shelf, red resume bars on watched videos, and Not interested / Don't recommend channel; channel pages, search results with filters and the subscriptions feed; community posts with polls, the Explore pages (Music, Movies & TV, Live, Gaming, News, Sports, Courses, Fashion & Beauty and Podcasts), Your clips and Settings
- Video pipeline: one ffmpeg pass makes up to six HLS renditions (1080p down to 144p) with fMP4 segments, storyboard sprite sheets for scrubbing previews and three auto thumbnails
- The watch page: a custom HLS player (quality, speed, captions, chapters, storyboard previews, theater mode, miniplayer, keyboard shortcuts), likes, Share and Save, and comments with replies; Watch later, Liked videos, playlists, watch history and the You page; YouTube Studio for uploading, editing, subtitles, podcasts and courses, moderating comments and analytics, plus going live from your camera or from streaming software like OBS, with rewind, live chat and a saved replay, and promoting videos as ads with simulated payments

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, libSQL (SQLite) with FTS5 search, ffmpeg and hls.js.

## Run it

Needs Node 24 and ffmpeg (`brew install ffmpeg`).

```bash
npm install
npm run seed   # creates the accounts, downloads the sample videos and transcodes them
npm run dev    # http://localhost:3007
```

Sign in with `tot@example.com` / `test1234`.

## Sample videos

The seed uses openly licensed footage, credited in each video's description:

- NASA Image and Video Library (public domain), plus concert recordings, open-source gameplay and Polygoon newsreels from Wikimedia Commons (CC BY, CC BY-SA and public domain)
- Sintel, Big Buck Bunny, Cosmos Laundromat, Caminandes 2 and Spring, © Blender Foundation, CC BY 3.0 and 4.0

This is a learning project. It isn't affiliated with YouTube or Google.
