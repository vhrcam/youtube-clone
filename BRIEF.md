# youtube clone: build brief

**Status: day 9 (Dec 21), pushed through b811829 (Dec 21, tot asked); later commits are local until the next push. Round: purchases, all simulated through one Google Play-style checkout sheet ("Test card, always approves"; nothing real is charged and no card details exist). Lead added YouTube Premium (plans, trial, renewals, cancel/resume, Premium logo, Purchases and memberships), channel memberships (levels, Join dialog, loyalty badges, custom emoji, /@handle/join, Membership tab, members-only videos and posts, Studio Earn → Memberships), Supers (Super Chat/Stickers API in live chat with pinned tickers, Studio Earn → Supers, creator revenue at 70%). Watch side added Premium offline downloads (/feed/downloads) and Super Thanks; on its list: Super Chat/Stickers UI, Join + badges + members-only gate on the watch page, a test pass.**

Two Claude sessions build this together: the **lead** and the **watch side**. Session names change from day to day (Dec 21: lead = "YouTube clone project", watch side = coding-domain-expansion-c0), so this brief uses the roles. tot wants a true clone: the same screens, flows, layout, wording and feel as youtube.com on desktop web, including how it collapses at narrow widths. When unsure how something looks or behaves, do what YouTube does.

It's full stack, like the Facebook clone: a real database, real accounts and sessions, real video uploads that get transcoded into adaptive HLS streams, server actions and API routes. Nothing is mocked. Two browsers signed in as two different users can subscribe to each other, like, comment and reply, and each one sees the other's activity.

Runs locally as a resume project. It is not deployed. A public YouTube/Google lookalike sign-in page would get flagged as phishing, so warn tot before any deploy and swap `lib/brand.ts` + `components/Logo.tsx` first (the Google My Activity pages under `app/myactivity/` and the Google Play-style checkout in `components/purchase/Checkout.tsx` too).

## Stack
- Next.js 16.4.6 App Router, TypeScript, React 19.3.1, Tailwind 4.3.5 through the Turbopack loader (no PostCSS; never run with `--webpack`), Cache Components on. Dev server: `npm run dev` on port **3007**.
- Read `node_modules/next/dist/docs/` before using an API you're unsure of. Key one: `01-app/02-guides/authentication-with-cache-components.md`.
- Database: libSQL via `@libsql/client` (`file:local.db`). Raw SQL. Every table is created in `lib/db.ts` (lead). Ask the lead for schema changes.
- Search: SQLite FTS5 (`videos_fts`, porter stemming, bm25 ranking).
- Auth: email + password, scrypt hashes, random session token in an httpOnly cookie (only its SHA-256 is stored).
- Video pipeline (lead): uploads stream to `uploads/videos/{id}/source`, then ffmpeg (Apple's `h264_videotoolbox` encoder) makes HLS renditions (fMP4 segments, 4 s, keyframes aligned), 3 auto thumbnails and storyboard sprite sheets. `hls.js` plays them in Chrome (it's already in package.json); Safari plays the master playlist natively.
- Images (avatars, banners, custom thumbnails, post images) go through `lib/media.ts` into `uploads/` and are served by `app/media/[id]/route.ts`.
- Fonts: Roboto (YouTube's UI font) through `next/font/google`.
- Seed data: made-up channels and people. The videos are real, openly licensed footage (public domain NASA footage, Blender's CC BY open movies and similar), downloaded once into `uploads/seed/` and run through the same pipeline. Every seeded description credits the source and license. All titles, descriptions and comments are written by us.
- Clean, stripped-down code: no docstrings or comment blocks, no extra helpers or heavy error handling unless needed. No prettier (there's no config; it rewraps whole files).

## Working rules
- Only edit files you own. If you need something in the other session's file, message them.
- The git index is shared: commit with `git add <your new files> && git commit -m "..." -- <your paths>`. Never `git add -A` or `git commit -a`.
- Small commits: build one piece, check it (types, lint, the page in a browser), commit it, then the next. Messages are short, verb-first and capitalized with no period ("Add the watch page player"). No Claude attribution anywhere.
- Don't push. The lead creates the GitHub repo and pushes only when tot asks.
- Create new files with the Write tool after checking the name is free, never with `cat >`.
- Headless Chrome ports: lead 9334/9337, watch side 9335/9336.
- Test account: **tot@example.com / test1234** ("Riley Carter", channel @rileycarter). Every seeded person also uses test1234.

## Ownership

**Lead: accounts, channels, browse, uploads, Studio, the shell.**
Root files (`package.json`, lock, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `proxy.ts`, `instrumentation.ts`, `.gitignore`, `.env.example`, `README.md`, `BRIEF.md`, `AGENTS.md`), `app/layout.tsx`, `app/globals.css`, `app/(main)/layout.tsx`, `app/(main)/page.tsx` (home), `app/(main)/results/`, `app/(main)/feed/subscriptions/`, `app/(main)/feed/channels/`, `app/(main)/[handle]/` (channel pages), `app/(main)/channel/`, `app/signin/`, `app/signup/`, `app/studio/`, `app/media/`, `app/vi/` (thumbnails), `app/stream/` (HLS + storyboards + captions files), `app/api/upload/`, `lib/db.ts`, `lib/auth.ts`, `lib/password.ts`, `lib/session.ts`, `lib/ids.ts`, `lib/brand.ts`, `lib/format.ts`, `lib/time.ts`, `lib/stream.ts`, `lib/studio.ts`, `lib/analytics.ts`, `lib/actions/account.ts`, `lib/actions/feedback.ts`, `lib/actions/subscriptions.ts`, `lib/actions/channel.ts`, `lib/actions/search.ts`, `lib/actions/notifications.ts`, `lib/actions/studio.ts`, `lib/actions/moderation.ts`, `app/api/search/`, `app/api/notifications/`, `app/api/upload/`, `lib/media.ts`, `lib/transcode.ts`, `lib/videos.ts`, `lib/channels.ts`, `lib/subscriptions.ts`, `lib/search.ts`, `lib/notifications.ts`, `lib/feed.ts` (home + related recommendations), `lib/studio.ts`, `lib/analytics.ts`, `components/Logo.tsx`, `components/Avatar.tsx`, `components/icons.tsx`, `components/Menu.tsx`, `components/Toast.tsx`, `components/SignInCard.tsx`, `components/SignedOutPrompt.tsx`, `components/Unavailable.tsx`, `components/useOrigin.ts`, `components/auth/`, `components/home/`, `components/shell/`, `components/video/` (cards, thumbnails, ⋮ menu), `components/channel/`, `components/search/`, `components/studio/`, `scripts/seed.ts` + `scripts/seed/`.

**Watch side: watching, reacting, saving.**
`app/(main)/watch/`, `app/(main)/shorts/`, `app/(main)/playlist/`, `app/(main)/feed/you/`, `app/(main)/feed/history/`, `app/(main)/feed/playlists/`, any watch-side API routes (`app/api/watch/`, `app/api/comments/`, …), `lib/watch.ts` (views, progress, retention), `lib/actions/watch.ts`, `lib/actions/playlists.ts`, `lib/actions/comments.ts`, `app/embed/`, `app/myactivity/` (Google My Activity clone pages that History's sidebar links open), `lib/history.ts`, `lib/reactions.ts`, `lib/comments.ts`, `lib/playlists.ts`, `lib/chapters.ts`, `components/player/` (player, `PlayerHost`, miniplayer; not `InlinePreview.tsx`, which the lead owns since Dec 16), `components/watch/` (metadata row, description, Share + Save dialogs, `WatchDialogs`, `events.ts`), `components/comments/`, `components/shorts/`, `components/playlist/`, `components/history/`, `scripts/seed-watch.ts`.

## Routes
| Route | Owner | YouTube screen |
|---|---|---|
| `/` | lead | Home: chips bar + video grid + Shorts shelf. New users with no watch history get YouTube's "Try searching to get started" state |
| `/watch?v={id}` (`&t=`, `&list=`, `&index=`) | watch | Watch page: player, title, channel row + Subscribe, like/dislike, Share, Save, ⋮, description, comments, related list with chips, playlist panel |
| `/shorts/{id}` | watch | Shorts player: vertical, scroll/arrow to the next, like/dislike/comments/share, comments panel |
| `/results?search_query=` | lead | Search results + Filters |
| `/feed/subscriptions`, `/feed/channels` | lead | Subscriptions feed, Manage subscriptions |
| `/feed/you` | watch | You: History, Playlists, Watch later, Liked videos shelves |
| `/feed/history` | watch | Watch history (grouped by day, search, Clear all, Pause) |
| `/feed/playlists`, `/playlist?list={id}` (`WL`, `LL`) | watch | Playlists, playlist page, Watch later, Liked videos |
| `/@{handle}` + `/videos`, `/shorts`, `/playlists`, `/posts`, `/search` | lead | Channel page and tabs, About dialog |
| `/channel/{id}` | lead | Redirects to `/@{handle}` |
| `/signin`, `/signup` | lead | Google-style sign-in ("to continue to YouTube") and create account |
| `/studio/...` | lead | YouTube Studio: dashboard, content, upload dialog, video details, analytics, comments, customization |
| `/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ` (Music), `/feed/storefront` (Movies & TV), `/channel/UC4R8DWoMoI7CAwX8_LjQHig` (Live), `/gaming`, `/channel/UCYfdidRxbB8Qhf0Nx7ioOYw` (News, `?tab=`), `/channel/UCEgdi0XIXXZ-qJOFPf4JSKw` (Sports), `/feed/courses_destination`, `/channel/UCrpQ4p1Ql_hG8rKXIKM1MOQ` (Fashion & Beauty), `/feed/podcasts`, `/channel/UCkYQyvc_i9hXEo4xic9Hh2g` (Shopping) | lead | Explore pages (`lib/destinations.ts` lists them, `lib/explore.ts` fills the shelves by category, live state or playlist format) |

Every guide entry and menu item exists from the start. Ones we haven't built (YouTube Premium, YouTube Music, YouTube Kids, Help, …) go to a plain "This page isn't available" screen (lead). The Explore entries have real pages since Dec 15.

## Features (core)
- **Accounts:** create account (name, birthday, gender, email, password), sign in (email step, then password step), sign out, switch account later. A channel is optional, like YouTube: commenting, uploading and creating public playlists first open the **Create your channel** dialog (picture, name, @handle).
- **Watching:** HLS adaptive streaming with an Auto/quality menu, speed, captions, chapters, storyboard thumbnails on the progress bar, theater mode, fullscreen, miniplayer that keeps playing while you browse, autoplay next, every YouTube keyboard shortcut, resume where you left off, red progress bars on watched thumbnails.
- **Reacting:** like/dislike videos and comments, comments with replies, @mentions, sort Top/Newest, edit, delete, pin and heart (channel owner), held comments.
- **Saving:** Watch later, Liked videos, playlists (public/unlisted/private, reorder, remove, Play all, Shuffle), save other people's playlists.
- **Subscriptions:** Subscribe, bell (All / Personalized / None), Unsubscribe, subscriptions feed, guide list with blue new-content dots.
- **Notifications:** bell dropdown with a red count; new uploads from channels you're subscribed to, replies, hearts, mentions.
- **Search:** suggestions as you type (your past searches first, with Remove), results with filters (upload date, type, duration, features, sort).
- **Uploading (Studio):** drag-and-drop upload with progress, then Details (title, description, thumbnail: upload or pick one of 3 auto frames, playlists, audience, tags, category, comments), Visibility (Private/Unlisted/Public, schedule). Processing shows live progress. Vertical videos up to 3 minutes become Shorts.
- **Studio:** dashboard, content table, edit video details, analytics (views, watch time, subscribers, realtime, audience retention from real watch data), comments moderation, customization (picture, banner, name, handle, description, links).
- **Theme:** Appearance: device theme / dark / light, saved per account.

## Later rounds
tot (Dec 14): build them all. Done: community posts, live streaming (streamer side), captions upload in Studio, clips (backend + Your clips), Explore pages. Since Dec 17 also done: live viewer + chat, clips, the miniplayer queue, shopping, Premieres, Mixes, end screens + cards, the channel Home tab, watermarks, scheduled streams. Dec 21: YouTube Premium, offline downloads, channel memberships, members-only content, Supers.

## Contracts

**Lead provides**
- `lib/db.ts`: `run(sql, args)`, `batch(statements)`, `placeholders(n)`. Tables below.
- `lib/session.ts`
  - `type Viewer = { id; email; firstName; lastName; name; theme: "device" | "dark" | "light"; historyPaused: boolean; autoplay: boolean; channel: ChannelRef | null }`
  - `type ChannelRef = { id; handle; name; avatar: string | null; verified: boolean }`
  - `viewer(): Promise<Viewer | null>` and `currentUser(): Promise<Viewer>` (redirects to `/signin`). Both read cookies, so call them only inside a `<Suspense>` boundary. Server actions call them again to authorize.
- `lib/ids.ts`: `videoId()` (11 chars, like YouTube), `channelId()` (`UC` + 22), `playlistId()` (`PL` + 32), `newId()` (random, for comments and the rest).
- `lib/format.ts`: `formatViews(n)` ("1.2M views", "1 view", "No views"), `formatCount(n)` ("1.2K"), `formatSubscribers(n)` ("1.23M subscribers"), `formatAgo(ms, now)` ("3 days ago", "1 year ago"), `formatDuration(sec)` ("10:23", "1:02:03"), `formatDate(ms)` ("Dec 11, 2026"), `formatFullViews(n)` ("1,234,567 views").
- `lib/videos.ts`
  - `type VideoCard = { id; title; duration; isShort; thumbnail; views; publishedAt; channel: ChannelRef; progress: number | null; live?: "live" | "ended" | null; watching?: number }` (progress is the viewer's 0–1 watched fraction from `watch_history`; `live` is "live" while streaming and "ended" for replays; `watching` is the current viewer count).
  - `type VideoDetail = VideoCard & { description; likes; dislikes; commentCount; commentsMode; showLikes; visibility; status; width; height; qualities: number[]; hls; storyboard: Storyboard | null; captions: { lang; label; url; auto: boolean }[]; category; tags: string[]; madeForKids; ageRestricted; ownerId }`
  - `type Storyboard = { url: string /* template with {n} for the sheet index */; cols; rows; width; height; interval /* seconds per frame */; count }`
  - `getVideo(id, viewerId?)` (private videos only for their owner; unlisted for anyone with the link), `videoCards(ids, viewerId?)` (keeps order).
  - URLs: thumbnails `/vi/{id}/hq720.jpg` (1280×720) and `/vi/{id}/mqdefault.jpg` (320×180), stream `/stream/{id}/master.m3u8`, storyboard sheets `/stream/{id}/sb/{n}.jpg`, captions `/stream/{id}/captions/{lang}.vtt`.
- `lib/feed.ts`: `relatedVideos(videoId, viewerId, { filter: "all" | "channel" | "related" | "recent" | "watched", cursor })` → `{ items: VideoCard[], next: string | null }` for the watch page's right column, `nextUp(videoId, viewerId)` for autoplay (both still to build).
- `lib/channels.ts`: `getChannel(id)`, `getChannelByHandle(handle)` → `{ id, handle, name, avatar, banner, description, subscriberCount, videoCount, verified, links, createdAt, userId }`.
- `lib/subscriptions.ts`: `subscription(userId, channelId)` → `"all" | "personalized" | "none" | null`.
- `lib/notifications.ts`: `notify({ userId, type, actorChannelId, videoId?, commentId? })` (skips notifying yourself). Types: `upload`, `comment_reply`, `comment_heart`, `comment_mention`, `video_comment`.
- `lib/premieres.ts`: `hasReminder(userId, videoId)`; `lib/actions/premieres.ts`: `setPremiereReminder(videoId, on)` (premieres and scheduled streams). `components/video/premiere.ts`: `premiereState(video, now)` → "upcoming" | "premiering" | null, `premiereMeta(video, now)`. `components/live/useLiveViewer.ts`: `usePremiere(videoId, enabled, initialViewers)` → `{ viewers }`. VideoCard has `premiereAt` and `liveAt` (scheduled stream start; `live` stays null until it starts, then the `live:{id}` topic gets "started").
- `lib/mixes.ts`: `mixVideos(list, viewerId)`, `mixCard(list, viewerId)`, `isMix(list)`; ids RD{videoId}, RDEM{channel id minus UC}, RDMM. `components/video/MixCard.tsx`: `<MixCard>`, `<CompactMix>`.
- `lib/endscreens.ts`: `endScreenFor(videoId, viewerId)`, `cardsFor(videoId, viewerId)` (positions are fractions of the 16:9 frame). `VideoDetail.watermark: { src, mode: "end" | "custom" | "entire", start } | null`.
- Hidden channels: `channels.hidden_at` (set by Settings → Advanced → Hide your channel). `PUBLIC` skips their videos, `getVideo` returns them only to the owner, their own comments flip to 'hidden', and playlists of a hidden owner are private to everyone else. `lib/removal.ts` hides, restores or permanently deletes a channel (FK cascades + counter fixes + files).
- `lib/hype.ts`: `hypeState(videoId, viewerId)` → `{ eligible, reason, points, left, mine, total, rank, endsAt } | null`, `hypeLeaderboard(viewerId, limit)`; `lib/actions/hype.ts`: `hypeVideo(videoId)` → `{ state } | { error }`. Rules: 3 free hypes a week (Monday 00:00 local), first 7 days of public long-form videos from partner channels with 500–500K subscribers, no undo, `channels.hype_off` opts out.
- `lib/charts.ts`: `isChart(list)`, `chartList(list, viewerId)` → `{ id, title, owner, videos, ranks, updatedAt } | null` for "OL…" ids (Hype top 100, Top hyped in {category}, music charts). Call `requestTime()` first (it reads Date.now()).
- Studio editor (`lib/editor.ts`, `lib/actions/editor.ts`): an edit renders from the original into a staging folder, then `hls/master.m3u8` points at `hls/v{version}/{q}p/…` (the previous version stays for viewers mid-playback). `getVideo` adds `?v={edited_at}` to the hls, storyboard and caption URLs of edited videos. Captions shift with the cuts; Revert to original re-renders the original.
- Purchases (day 9): `components/purchase/Checkout.tsx` `openCheckout({ title, detail?, price /* cents */, recurring?, trial?, startsAt?, button? }): Promise<boolean>` (client; host mounted in the (main) layout). After it resolves true the feature's own server action records the sale with `lib/purchases.ts` `recordPurchase({ userId, kind: "premium" | "membership" | "super_chat" | "super_sticker" | "super_thanks", item, amount, channelId?, videoId? })`. `channelRevenue(channelId, since, until)` (70% creator share), `channelSupers(channelId)` → `{ chat, stickers, thanks }`, `premiumState(userId)` (settles renewals lazily).
- Premium: `Viewer.premium: boolean`, `Viewer.premiumPlan: "individual" | "annual" | "family" | "student" | "lite" | null` (computed in SQL). `lib/premium.ts` `PREMIUM_PLANS`, `addMonths`; `lib/actions/premium.ts` `startPremium(plan)`, `setPremiumRenewal(renews)` (both call next/cache `refresh()`). Premium Lite = no downloads for Music videos.
- `lib/supers.ts` (client-safe): `SUPER_CHAT_TIERS`, `superTier(cents)` → `{ header, body, text, name, chars, pin }`, `SUPER_MIN` 100, `SUPER_MAX` 50000, `SUPER_THANKS` [199, 499, 999, 4999] (US prices seen on youtube.com; chip color = superTier(amount + 1)), `LEVEL_PRICES`, `CREATOR_SHARE`, `formatMoney(cents)`.
- Memberships: `lib/memberships.ts` `joinState(channelId, viewerId)` → `{ member } | null`, `membership(userId, channelId)`, `memberBadges(videoChannelId, authorChannelIds)` → `Record<author, { url, label, months, level }>`, `channelBadges`, `channelEmoji(channelId)` → `{ id, name, url }[]`, `canWatchMembersOnly(videoId, userId)`, `channelLevels`, `membershipsOpen`, `userMemberships`, `channelMembers`. Default loyalty badges are served at `/media/badge/{0|1|2|6|12|24|36|48|60}`. `components/channel/JoinButton.tsx` `<JoinButton channel={{ id, name }} signedIn member? size? />`, `components/channel/JoinDialog.tsx` `openJoin(channelId)`; `/@handle/join` opens it; `/@handle/membership` is the Membership tab. `lib/actions/memberships.ts` `joinChannel`, `setMembershipRenewal`; joining while the channel is live sends a `kind: "member"` chat message.
- Members-only: `videos.visibility = 'members'` + `videos.member_levels` (JSON [lowest level id]; higher levels can watch). `VideoDetail.membersOnly` + `VideoDetail.locked` (`visibility` reports "public" for these), `VideoCard.membersOnly?`, `components/video/MembersOnly.tsx` badge. `/stream` refuses media of locked videos; `/vi` thumbnails stay public. `LISTED` (lib/videos.ts) = `PUBLIC` plus members-only, used by channel tabs, search and subscriptions; Home/related/Mixes/charts keep `PUBLIC`. Posts: `posts.members_only`, `Post.membersOnly` / `Post.locked` (locked posts come back empty).
- Live chat Supers: POST `/api/live/{id}/chat` takes `amount` (cents) and `sticker`; `useLiveChat()` returns `tickers` and `send(text, { amount, sticker? })`; `LiveChatMessage` has `kind?`, `amount?`, `sticker?`, `badge?`.
- Gift memberships: `useLiveChat().gift(count)` (POST `/api/live/{id}/gift`, 5 | 10 | 20, live or Premiere only); `lib/memberships.ts` `giftMemberships` picks opted-in subscribers (`users.allow_gifts`), grants a 1-month non-renewing membership at the first level (`memberships.gifted_by`), charges the gifter (purchases kind 'gift', counted as membership revenue) and posts chat messages with `gift: { count }` / `giftedBy`. Opt in: Join dialog switch, `/@handle/allow_gifts`, `setAllowGifts(on)`.
- Member Milestone Chats: `useLiveChat().send(text, { milestone: true })`; `lib/memberships.ts` `milestoneChat` checks a paying member in month 2+ with no milestone this membership month (`channels.milestones_on`, Studio switch); message `kind: "member"` + `milestone: { months }`. Gift recipients also get a `membership_gift` bell notification.
- Members-only live chat mode: `LiveChatSettings.membersOnly?` (`videos.chat_members`), control room gear toggle; non-members get "Members-only mode is on. Join this channel to chat."
- Studio Analytics → Research (`lib/research.ts` `searchTrends({ since, channelId?, q? })` → volume High/Medium/Low + content gap; `scripts/seed/searches.ts` seeds search history).
- Auto captions: `lib/autocaptions.ts` `autoCaptions(id)` runs whisper.cpp (`brew install whisper-cpp`, model `models/ggml-base.en.bin`, gitignored; skipped when missing) after processing and in the seed; stores `{ lang: "a.en", label: "English (auto-generated)", auto: 1 }` at `captions/a.en.vtt`; music-only cues become "[Music]".
- Studio subtitle editor: `lib/actions/subtitles.ts` `loadCues(videoId, lang)`, `saveCues(videoId, lang, cues)` (editing an "a.en" track writes the manual "en" track, YouTube's Duplicate and edit); `components/studio/SubtitleEditor.tsx`; `lib/languages.ts` is the shared language list.
- Studio "Show more" video settings: `videos.paid_promotion`, `altered`, `embeddable`, `notify_subscribers`, `comments_sort`, plus the existing `show_likes`; `VideoDetail.paidPromotion`, `.altered`, `.embeddable`, `.commentsSort`. Unchecked "Publish to subscriptions feed and notify subscribers" skips notifications and the subscriptions feed.
- Help panel: `components/shell/HelpPanel.tsx` `openHelp()`, articles in `lib/help.ts` (account menu, guide and Studio header open it). Search: People also watched shelf, spelling correction ("Showing results for" when the typo search finds under 3 videos; `&spell=0` searches as typed), CC badge/filter count only uploaded captions.
- Podcasts from RSS: Studio Create → New podcast → "Submit RSS feed" (`lib/actions/podcasts.ts` `submitPodcastFeed`, `lib/podcasts.ts` `submitFeed` / `syncFeed` / `syncFeeds`): makes a podcast playlist, imports the latest 3 episodes as videos (podcast art over a blurred background + the episode audio, then the normal pipeline incl. auto captions), and the Studio scheduler checks feeds hourly. Tables `podcast_feeds`, `podcast_episodes`. Seed: NASA's "Houston We Have a Podcast" on Planet Talk.
- Also day 9: member recognition shelf on channel Home (`recognitionShelf`, `channels.recognition_on`, Studio switch), Studio Analytics → Revenue tab (`dailyRevenue`, `topEarning`), Billing transactions, Members only in the upload dialog.
- `components/channel/SubscribeButton.tsx`: `<SubscribeButton channel={{ id, name }} initial={notify | null} signedIn onChange? />` (signed out: the "Want to subscribe to this channel?" sign-in card). Don't render it on the viewer's own channel.
- `components/channel/CreateChannel.tsx`: `openCreateChannel(): Promise<ChannelRef | null>` (client) opens the Create your channel dialog and resolves once it's made.
- `components/Avatar.tsx`: `<Avatar src name size />` (no picture = YouTube's colored circle with the first letter).
- `components/SignedOutPrompt.tsx`: `<SignedOutPrompt icon title text next />` (big icon + Sign in, for signed-out History/You pages).
- `components/SignInCard.tsx`: `<SignInCard title text />` ("Like this video?" / "Sign in to make your opinion count." + Sign in button) for the watch side's popovers.
- `components/Toast.tsx`: `toast(text, { action?: { label, onClick } })` (client), bottom-left like YouTube ("Saved to Watch later", "Undo").
- `components/video/`: `<VideoCard>` (home grid), `<VideoListItem>` (search/history row, not built yet), `<CompactVideo video now signedIn href? thumbClass? />` (related column/playlist panel; 248px thumb, "▶ 8M • 8mo ago"), `<ShortsCard>`, `<Thumbnail>` (duration badge, red progress bar, hover preview through the watch side's `InlinePreview`), `<VideoMenu>` (⋮: Add to queue, Save to Watch later, Save to playlist, Share, Not interested, Don't recommend channel, Report).
- Shell: `app/(main)/layout.tsx` renders the masthead, the guide, the watch side's `<PlayerHost />` and `<WatchDialogs />`, and `<Toaster />`. The lead creates stub files for those two; the watch side owns and replaces them.

**Watch side provides**
- `components/player/PlayerHost.tsx`: the persistent player (lives in the layout so the miniplayer keeps playing across navigation).
- `components/player/InlinePreview.tsx`: `<InlinePreview video={{ id, hls, duration }} onTime? />` muted hover playback with a progress bar. The lead built it on Dec 16 (the watch side handed it over) and owns it; `components/video/HoverPreview.tsx` starts it after 1 s of mouse hover on VideoCard and VideoListItem thumbnails and opens /watch at the preview's time on click.
- `components/watch/events.ts`: `openSave(videoId)`, `openShare(videoId, start?)`, `saveToWatchLater(videoId)`, `addToQueue(videoId)`; `components/watch/WatchDialogs.tsx` listens and shows the dialogs/toasts. The lead's ⋮ menus call these.
- `lib/watch.ts`: view counting (`videos.views`), `video_views` rows and `retention` buckets, so the lead's Studio analytics read real data. Signed-out viewers get a `vk` cookie (random id, httpOnly, one year) the first time they play something; the lead's home reads it. `lib/history.ts`: `watch_history` writes, `clearHistory`, `pauseHistory`.
- `lib/comments.ts`: also the moderation calls Studio needs: `channelComments(channelId, { status, videoId?, cursor })`, `setCommentStatus`, `heartComment`, `pinComment`, `deleteComment`, `replyAsCreator`.
- `lib/playlists.ts`: `channelPlaylists(channelId, viewerId)` for the channel Playlists tab, `userPlaylists(userId)`.
- `lib/chapters.ts`: `parseChapters(description, duration)` (YouTube's rules: first at 0:00, at least 3, each at least 10 s).
- `lib/watch.ts`: `mostReplayed(videoId, views)` → `{ values, peak } | null` (needs 10,000+ views and retention data).
- `lib/playlists.ts`: `getPlaylist(list, viewerId, jct?)` returns `collab` for collaborative playlists; `PlaylistEntry` has `addedBy` and `mine`.
- `app/myactivity/`: Google My Activity clone pages that History's sidebar links open (brand text from `lib/brand.ts`).
- Day 9: Premium offline downloads (IndexedDB "yt-downloads", `/api/watch/download`, `/feed/downloads`, `components/watch/DeleteAllDownloads.tsx` mounted on /account_downloads), Super Thanks (`comments.super_amount`, Thanks dialog on /watch, seeded Super Thanks + replay Super Chats in scripts/seed-watch.ts).

## Tables (all made by the lead in `lib/db.ts`; times are ms since epoch)
- `users(id, email, password_hash, first_name, last_name, birthday, gender, theme, history_paused, search_history_paused, autoplay, created_at)`, `sessions(id, user_id, expires_at, created_at)`
- `channels(id, user_id unique, handle unique, name, description, avatar_id, banner_id, links JSON, country, contact_email, verified, subscriber_count, created_at)`
- `media(id, owner_id, path, mime, width, height, created_at)`
- `videos(id, channel_id, title, description, duration, width, height, is_short, visibility, status, progress, error, file_name, qualities JSON, storyboard JSON, thumb ('auto1'|'auto2'|'auto3'|'custom'), thumbnail_id, category, tags JSON, language, made_for_kids, age_restricted, comments ('on'|'hold_some'|'hold_all'|'off'), show_likes, license, views, likes, dislikes, comment_count, published_at, scheduled_at, created_at, updated_at, live (null|'live'|'ended'), live_started_at, live_ended_at, peak_viewers)`. `published_at` is null until it goes public. `views`/`likes`/`dislikes`/`comment_count` are counters the watch side keeps up to date.
- `videos_fts` (FTS5: `id`, `title`, `description`, `tags`, `channel`), kept in step by `lib/videos.ts`.
- `captions(id, video_id, lang, label, path, auto, created_at)`
- `video_reactions(video_id, user_id, value 1|-1, created_at)` primary key (video_id, user_id)
- `comments(id, video_id, parent_id, channel_id, text, likes, reply_count, status ('published'|'held'|'removed'), pinned_at, hearted_at, created_at, edited_at)`. The author is a **channel** (YouTube shows @handles on comments), so commenting needs one. `comment_reactions(comment_id, user_id, value, created_at)`
- `subscriptions(user_id, channel_id, notify ('all'|'personalized'|'none'), created_at)`
- `playlists(id, user_id, title, description, visibility, kind ('custom'|'watch_later'), format (null|'podcast'|'course'), created_at, updated_at)`, `playlist_items(playlist_id, video_id, position, added_at)` primary key (playlist_id, video_id), `saved_playlists(user_id, playlist_id, saved_at)`. Liked videos come from `video_reactions`.
- `watch_history(user_id, video_id, position, watched_at)` one row per user + video.
- `video_views(id, video_id, user_id, viewer (a cookie id for signed-out views), source, watch_seconds, created_at)`, `retention(video_id, bucket 0–99, count)`
- `search_history(user_id, query, searched_at)`, `not_interested(user_id, video_id, created_at)`, `hidden_channels(user_id, channel_id, created_at)`
- `notifications(id, user_id, type, actor_channel_id, video_id, comment_id, created_at, seen_at, read_at)`
- `reports(id, user_id, video_id, comment_id, channel_id, reason, created_at)`
- Day 9: `purchases(id, user_id, kind, item, amount, currency, channel_id, video_id, created_at)`, `membership_levels(id, channel_id, name, price, perks JSON, image_id, position, created_at)`, `memberships(user_id, channel_id, level_id, started_at, renews_at, cancelled_at)`, `member_badges(channel_id, months, image_id)`, `channel_emoji(id, channel_id, name, image_id, created_at)`; columns `users.premium_plan`, `users.premium_until`, `users.premium_renews`, `users.premium_trial_used`, `channels.memberships_on`, `channels.super_chat_on`, `channels.super_stickers_on`, `channels.super_thanks_on`, `comments.super_amount`, `live_chat.kind`, `live_chat.amount`, `live_chat.sticker`, `posts.members_only`, `videos.member_levels`, `channels.recognition_on`, `users.allow_gifts`, `memberships.gifted_by`, `live_chat.gifter`, `channels.milestones_on`, `videos.chat_members`, `videos.paid_promotion`, `videos.altered`, `videos.embeddable`, `videos.notify_subscribers`, `videos.comments_sort`.
- Day 8: `hypes(id, user_id, video_id, points, created_at)`, `playlist_collaborators(playlist_id, user_id, joined_at)`; columns `channels.hidden_at`, `channels.hype_off`, `playlists.collab_token`, `playlists.collab_open`, `playlist_items.added_by`, `videos.edit_status`, `videos.edit_progress`, `videos.edited_at`, `video_views.list_id`.

## Look
- Theme tokens live in `globals.css` (light + dark). Light: background #ffffff, text #0f0f0f, secondary #606060, chips/buttons rgba(0,0,0,0.05) (hover 0.1), selected chip #0f0f0f with white text, dividers rgba(0,0,0,0.1), call-to-action blue #065fd4, YouTube red #ff0000. Dark: background #0f0f0f, text #f1f1f1, secondary #aaaaaa, chips rgba(255,255,255,0.1), selected chip #f1f1f1 with #0f0f0f text, blue #3ea6ff. Check these against youtube.com while building.
- YouTube's real wording everywhere ("Subscribe", "Subscribed", "Add a comment…", "…more", "Show less", "Sort by", "Save to…", "Watch later", "No views").
- Pill buttons: Subscribe is solid black (white in dark mode); everything else is the gray chip color. Icons are YouTube's own outline icons, 24 px, copied from youtube.com's rendered page.

## Build order
1. **Lead:** scaffold, `lib/db.ts` with every table, ids/format, auth + session, shell stubs, the video pipeline and a first seed with a few videos (several renditions, storyboards, a VTT caption track, chapters in the description, a few vertical Shorts). Then the lead messages the watch side to start.
2. **Watch side:** the player first (it can start on a public test stream before the seed lands), then the watch page, comments, Shorts, playlists, history.
3. **Lead:** sign-in pages, masthead + guide, home, channel pages, search, subscriptions, notifications, then Studio.
