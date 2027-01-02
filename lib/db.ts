import "server-only";
import { createClient, type InStatement, type InValue } from "@libsql/client";
import { io } from "next/cache";

const db = createClient({ url: process.env.DATABASE_URL || "file:local.db", timeout: 5000 });

const TABLES = [
  `create table if not exists users (
    id text primary key, email text not null unique, password_hash text not null,
    first_name text not null, last_name text not null default '', birthday text, gender text,
    theme text not null default 'device', history_paused integer not null default 0,
    search_history_paused integer not null default 0, autoplay integer not null default 1,
    created_at integer not null)`,
  `create table if not exists sessions (
    id text primary key, user_id text not null references users(id) on delete cascade,
    expires_at integer not null, created_at integer not null)`,
  `create index if not exists sessions_user on sessions (user_id)`,
  `create table if not exists recovery_codes (
    id text primary key, user_id text not null references users(id) on delete cascade, code_hash text not null,
    tries integer not null default 0, expires_at integer not null, created_at integer not null)`,
  `create index if not exists recovery_codes_user on recovery_codes (user_id, created_at)`,

  `create table if not exists media (
    id text primary key, owner_id text references users(id) on delete cascade,
    path text not null, mime text not null, width integer not null, height integer not null,
    created_at integer not null)`,
  `create index if not exists media_owner on media (owner_id, created_at)`,

  `create table if not exists channels (
    id text primary key, user_id text not null unique references users(id) on delete cascade,
    handle text not null unique collate nocase, name text not null, description text not null default '',
    avatar_id text references media(id) on delete set null, banner_id text references media(id) on delete set null,
    links text not null default '[]', country text, contact_email text,
    verified integer not null default 0, subscriber_count integer not null default 0,
    created_at integer not null)`,

  `create table if not exists channel_members (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    email text not null, user_id text references users(id) on delete cascade, role text not null,
    created_at integer not null, accepted_at integer, unique (channel_id, email))`,
  `create index if not exists channel_members_user on channel_members (user_id)`,
  `create table if not exists channel_changes (
    channel_id text not null references channels(id) on delete cascade, field text not null,
    old text not null collate nocase, created_at integer not null)`,
  `create index if not exists channel_changes_old on channel_changes (field, old, created_at)`,

  `create table if not exists videos (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    title text not null, description text not null default '',
    duration real not null default 0, width integer not null default 0, height integer not null default 0,
    is_short integer not null default 0,
    visibility text not null default 'private', status text not null default 'uploading',
    progress real not null default 0, error text, file_name text,
    qualities text not null default '[]', storyboard text,
    thumb text not null default 'auto1', thumbnail_id text references media(id) on delete set null,
    category text not null default 'People & Blogs', tags text not null default '[]', language text,
    made_for_kids integer not null default 0, age_restricted integer not null default 0,
    comments text not null default 'on', show_likes integer not null default 1,
    license text not null default 'youtube',
    views integer not null default 0, likes integer not null default 0, dislikes integer not null default 0,
    comment_count integer not null default 0,
    published_at integer, scheduled_at integer, created_at integer not null, updated_at integer not null)`,
  `create index if not exists videos_channel on videos (channel_id, published_at)`,
  `create index if not exists videos_published on videos (published_at)`,
  `create index if not exists videos_status on videos (status, scheduled_at)`,
  `create virtual table if not exists videos_fts using fts5(
    id unindexed, title, description, tags, channel, tokenize = 'porter unicode61 remove_diacritics 2')`,

  `create table if not exists video_collaborators (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    analytics integer not null default 0, created_at integer not null, accepted_at integer,
    unique (video_id, channel_id))`,
  "create index if not exists video_collaborators_channel on video_collaborators (channel_id, accepted_at)",

  `create table if not exists ab_tests (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    kind text not null, options text not null, used integer, created_at integer not null,
    started_at integer, ended_at integer, result text, winner integer)`,
  "create index if not exists ab_tests_video on ab_tests (video_id, created_at)",
  `create table if not exists ab_views (
    test_id text not null references ab_tests(id) on delete cascade, viewer text not null,
    option integer not null, first_at integer not null, primary key (test_id, viewer))`,
  `create table if not exists dynamic_shows (
    test_id text not null references ab_tests(id) on delete cascade, viewer text not null,
    audience text not null, option integer not null, at integer not null)`,
  "create index if not exists dynamic_shows_viewer on dynamic_shows (test_id, viewer, at)",

  `create table if not exists impressions (
    video_id text not null references videos(id) on delete cascade, day integer not null, source text not null,
    count integer not null default 0, first_at integer not null, primary key (video_id, day, source))`,
  `create table if not exists post_impressions (
    post_id text not null references posts(id) on delete cascade, day integer not null,
    count integer not null default 0, primary key (post_id, day))`,

  `create table if not exists subscriber_days (
    channel_id text not null references channels(id) on delete cascade, day integer not null, page text not null default '',
    gained integer not null default 0, lost integer not null default 0, primary key (channel_id, day, page))`,
  `create table if not exists element_stats (
    video_id text not null references videos(id) on delete cascade, element_id text not null, day integer not null,
    shown integer not null default 0, clicked integer not null default 0, primary key (video_id, element_id, day))`,

  `create table if not exists insight_groups (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    name text not null, created_at integer not null)`,
  "create index if not exists insight_groups_channel on insight_groups (channel_id)",
  `create table if not exists insight_group_items (
    group_id text not null references insight_groups(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade, primary key (group_id, video_id))`,
  `create table if not exists insight_reports (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    name text not null, query text not null, created_at integer not null)`,
  "create index if not exists insight_reports_channel on insight_reports (channel_id)",

  `create table if not exists captions (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    lang text not null, label text not null, path text not null, auto integer not null default 0,
    created_at integer not null)`,
  `create index if not exists captions_video on captions (video_id)`,
  `create table if not exists video_languages (
    video_id text not null references videos(id) on delete cascade, lang text not null,
    title text, description text, thumb text, audio text, audio_auto integer not null default 0,
    updated_at integer not null, primary key (video_id, lang))`,
  `create table if not exists caption_drafts (
    video_id text not null references videos(id) on delete cascade, lang text not null, path text not null,
    updated_at integer not null, primary key (video_id, lang))`,
  `create table if not exists playlist_languages (
    playlist_id text not null references playlists(id) on delete cascade, lang text not null,
    title text not null, description text not null default '', updated_at integer not null, primary key (playlist_id, lang))`,
  `create table if not exists channel_languages (
    channel_id text not null references channels(id) on delete cascade, lang text not null,
    name text not null, description text not null default '', updated_at integer not null, primary key (channel_id, lang))`,

  `create table if not exists video_shares (
    video_id text not null references videos(id) on delete cascade, email text not null,
    created_at integer not null, primary key (video_id, email))`,

  `create table if not exists video_reactions (
    video_id text not null references videos(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    value integer not null, created_at integer not null, primary key (video_id, user_id))`,
  `create index if not exists video_reactions_user on video_reactions (user_id, value, created_at)`,

  `create table if not exists comments (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    parent_id text references comments(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    text text not null, likes integer not null default 0, reply_count integer not null default 0,
    status text not null default 'published', pinned_at integer, hearted_at integer,
    created_at integer not null, edited_at integer)`,
  `create index if not exists comments_video on comments (video_id, parent_id, created_at)`,
  `create index if not exists comments_parent on comments (parent_id, created_at)`,
  `create index if not exists comments_channel on comments (channel_id, created_at)`,
  `create table if not exists comment_reactions (
    comment_id text not null references comments(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    value integer not null, created_at integer not null, primary key (comment_id, user_id))`,

  `create table if not exists subscriptions (
    user_id text not null references users(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    notify text not null default 'personalized', created_at integer not null,
    primary key (user_id, channel_id))`,
  `create index if not exists subscriptions_channel on subscriptions (channel_id, created_at)`,

  `create table if not exists playlists (
    id text primary key, user_id text not null references users(id) on delete cascade,
    title text not null, description text not null default '', visibility text not null default 'private',
    kind text not null default 'custom', created_at integer not null, updated_at integer not null)`,
  `create index if not exists playlists_user on playlists (user_id, updated_at)`,
  `create table if not exists playlist_items (
    playlist_id text not null references playlists(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade,
    position real not null, added_at integer not null, primary key (playlist_id, video_id))`,
  `create index if not exists playlist_items_order on playlist_items (playlist_id, position)`,
  `create index if not exists playlist_items_video on playlist_items (video_id)`,
  `create table if not exists saved_playlists (
    user_id text not null references users(id) on delete cascade,
    playlist_id text not null references playlists(id) on delete cascade,
    saved_at integer not null, primary key (user_id, playlist_id))`,

  `create table if not exists watch_history (
    user_id text not null references users(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade,
    position real not null default 0, watched_at integer not null, primary key (user_id, video_id))`,
  `create index if not exists watch_history_time on watch_history (user_id, watched_at)`,

  `create table if not exists video_views (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    user_id text references users(id) on delete set null, viewer text, source text,
    watch_seconds real not null default 0, created_at integer not null)`,
  `create index if not exists video_views_video on video_views (video_id, created_at)`,
  "create index if not exists video_views_viewer on video_views (viewer, created_at)",
  "create index if not exists video_views_user on video_views (user_id, created_at) where user_id is not null",
  `create table if not exists retention (
    video_id text not null references videos(id) on delete cascade,
    bucket integer not null, count integer not null default 0, primary key (video_id, bucket))`,
  `create table if not exists retention_by (
    video_id text not null references videos(id) on delete cascade, segment text not null,
    bucket integer not null, count integer not null default 0, primary key (video_id, segment, bucket)) without rowid`,

  `create table if not exists search_history (
    user_id text not null references users(id) on delete cascade,
    query text not null, searched_at integer not null, primary key (user_id, query))`,
  `create table if not exists not_interested (
    user_id text not null references users(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade,
    created_at integer not null, primary key (user_id, video_id))`,
  `create table if not exists dismissed_posts (
    user_id text not null references users(id) on delete cascade,
    post_id text not null references posts(id) on delete cascade,
    created_at integer not null, primary key (user_id, post_id))`,
  `create table if not exists hidden_channels (
    user_id text not null references users(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    created_at integer not null, primary key (user_id, channel_id))`,

  `create table if not exists notifications (
    id text primary key, user_id text not null references users(id) on delete cascade,
    type text not null, actor_channel_id text references channels(id) on delete cascade,
    video_id text references videos(id) on delete cascade,
    comment_id text references comments(id) on delete cascade,
    created_at integer not null, seen_at integer, read_at integer)`,
  `create index if not exists notifications_user on notifications (user_id, created_at)`,

  `create table if not exists posts (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    text text not null default '', image_id text references media(id) on delete set null,
    video_id text references videos(id) on delete set null, poll text,
    likes integer not null default 0, dislikes integer not null default 0, comment_count integer not null default 0,
    created_at integer not null, edited_at integer)`,
  `create index if not exists posts_channel on posts (channel_id, created_at)`,
  `create table if not exists post_reactions (
    post_id text not null references posts(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    value integer not null, created_at integer not null, primary key (post_id, user_id))`,
  `create table if not exists poll_votes (
    post_id text not null references posts(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    option integer not null, created_at integer not null, primary key (post_id, user_id))`,

  `create table if not exists live_polls (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    question text not null, options text not null, created_at integer not null, ended_at integer)`,
  `create index if not exists live_polls_video on live_polls (video_id, created_at)`,
  `create table if not exists live_poll_votes (
    poll_id text not null references live_polls(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    option integer not null, created_at integer not null, primary key (poll_id, user_id))`,

  `create table if not exists live_qna (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    prompt text not null, created_at integer not null, ended_at integer)`,
  "create index if not exists live_qna_video on live_qna (video_id, created_at)",
  `create table if not exists live_questions (
    id text primary key, qna_id text not null references live_qna(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    text text not null, created_at integer not null, selected_at integer, closed_at integer)`,
  "create index if not exists live_questions_qna on live_questions (qna_id, created_at)",
  `create table if not exists live_goals (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    target integer not null, label text not null, created_at integer not null, ended_at integer)`,
  "create index if not exists live_goals_video on live_goals (video_id, created_at)",

  `create table if not exists live_chat (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    text text not null, created_at integer not null)`,
  `create index if not exists live_chat_video on live_chat (video_id, created_at)`,
  `create table if not exists held_chat (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    text text not null, created_at integer not null)`,
  `create index if not exists held_chat_video on held_chat (video_id, created_at)`,
  `create table if not exists chat_timeouts (
    video_id text not null references videos(id) on delete cascade, channel_id text not null references channels(id) on delete cascade,
    until integer not null, primary key (video_id, channel_id))`,

  `create table if not exists clips (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    title text not null, start_ms integer not null, end_ms integer not null,
    views integer not null default 0, created_at integer not null)`,
  `create index if not exists clips_channel on clips (channel_id, created_at)`,
  `create index if not exists clips_video on clips (video_id)`,

  `create table if not exists blocked_people (
    user_id text not null references users(id) on delete cascade, channel_id text not null references channels(id) on delete cascade,
    created_at integer not null, primary key (user_id, channel_id))`,
  `create table if not exists family_members (
    owner_id text not null references users(id) on delete cascade, user_id text not null references users(id) on delete cascade,
    invited_at integer not null, joined_at integer, primary key (owner_id, user_id))`,
  `create index if not exists family_members_user on family_members (user_id)`,
  `create table if not exists reports (
    id text primary key, user_id text references users(id) on delete set null,
    video_id text references videos(id) on delete cascade,
    comment_id text references comments(id) on delete cascade,
    channel_id text references channels(id) on delete cascade,
    reason text not null, created_at integer not null)`,

  `create table if not exists removal_requests (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    uploader_id text not null references channels(id) on delete cascade,
    video_id text references videos(id) on delete set null, original_id text references videos(id) on delete set null,
    title text not null, work text not null, contact text not null, status text not null default 'scheduled',
    prev_visibility text, prevent integer not null default 0, prevented integer not null default 0, fingerprint text,
    removal_at integer not null, counter text, created_at integer not null)`,
  `create index if not exists removal_requests_channel on removal_requests (channel_id, created_at)`,
  `create index if not exists removal_requests_uploader on removal_requests (uploader_id, status)`,
  `create index if not exists removal_requests_video on removal_requests (video_id, status)`,
  `create table if not exists copyright_matches (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    original_id text not null references videos(id) on delete cascade, match_id text not null references videos(id) on delete cascade,
    request_id text references removal_requests(id) on delete cascade,
    seconds integer not null, original_start integer not null, match_start integer not null,
    status text not null default 'new', created_at integer not null, unique (channel_id, match_id))`,
  `create index if not exists copyright_matches_match on copyright_matches (match_id)`,
  `create table if not exists copyright_messages (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade, text text not null, created_at integer not null)`,
  `create index if not exists copyright_messages_channel on copyright_messages (channel_id, created_at)`,
  `create index if not exists copyright_messages_video on copyright_messages (video_id, created_at)`,
  `create table if not exists content_claims (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    reference_id text not null references videos(id) on delete cascade, channel_id text not null references channels(id) on delete cascade,
    kind text not null, start real not null, seconds real not null, policy text not null, status text not null default 'active',
    dispute text, due integer, created_at integer not null, unique (video_id, reference_id))`,
  `create index if not exists content_claims_channel on content_claims (channel_id, status)`,

  `create table if not exists audio_tracks (
    id text primary key, kind text not null, title text not null, artist text, genre text, mood text, category text,
    duration real not null, attribution text, source text not null, added_at integer not null)`,
  `create table if not exists audio_stars (
    user_id text not null references users(id) on delete cascade,
    track_id text not null references audio_tracks(id) on delete cascade,
    created_at integer not null, primary key (user_id, track_id))`,
  `create table if not exists audio_downloads (
    user_id text not null references users(id) on delete cascade,
    track_id text not null references audio_tracks(id) on delete cascade,
    created_at integer not null, primary key (user_id, track_id))`,

  `create table if not exists products (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    title text not null, description text not null default '', price_cents integer not null,
    currency text not null default 'USD', image_id text references media(id) on delete set null,
    url text, created_at integer not null)`,
  `create index if not exists products_channel on products (channel_id, created_at)`,
  `create table if not exists video_products (
    video_id text not null references videos(id) on delete cascade,
    product_id text not null references products(id) on delete cascade,
    position integer not null default 0, primary key (video_id, product_id))`,
  `create index if not exists video_products_product on video_products (product_id)`,

  `create table if not exists premiere_reminders (
    user_id text not null references users(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade,
    created_at integer not null, primary key (user_id, video_id))`,

  `create table if not exists mixes (
    owner text not null, id text not null, title text not null, videos text not null,
    created_at integer not null, primary key (owner, id))`,

  `create table if not exists channel_people (
    channel_id text not null references channels(id) on delete cascade,
    person_id text not null references channels(id) on delete cascade,
    role text not null, created_at integer not null, primary key (channel_id, person_id, role))`,

  `create table if not exists end_screens (
    video_id text primary key references videos(id) on delete cascade,
    elements text not null, updated_at integer not null)`,

  `create table if not exists info_cards (
    video_id text primary key references videos(id) on delete cascade,
    cards text not null, updated_at integer not null)`,

  `create table if not exists video_quizzes (
    id text primary key, video_id text not null references videos(id) on delete cascade,
    at real not null, question text not null, answers text not null, correct integer not null,
    explanation text not null default '', created_at integer not null)`,
  "create index if not exists video_quizzes_video on video_quizzes (video_id, at)",
  `create table if not exists video_quiz_answers (
    quiz_id text not null references video_quizzes(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    choice integer not null, created_at integer not null, primary key (quiz_id, user_id))`,

  `create table if not exists playable_plays (
    viewer text not null, user_id text references users(id) on delete cascade, game text not null,
    plays integer not null default 0, best integer not null default 0, played_at integer not null, primary key (viewer, game))`,

  `create table if not exists feedback (
    id text primary key, user_id text references users(id) on delete set null,
    text text not null, page text, created_at integer not null)`,

  `create table if not exists playlist_collaborators (
    playlist_id text not null references playlists(id) on delete cascade,
    user_id text not null references users(id) on delete cascade,
    joined_at integer not null, primary key (playlist_id, user_id))`,
  "create index if not exists playlist_collaborators_user on playlist_collaborators (user_id, joined_at)",
  `create table if not exists playlist_votes (
    playlist_id text not null, video_id text not null,
    user_id text not null references users(id) on delete cascade,
    value integer not null, voted_at integer not null,
    primary key (playlist_id, video_id, user_id),
    foreign key (playlist_id, video_id) references playlist_items (playlist_id, video_id) on delete cascade)`,
  "create index if not exists playlist_votes_user on playlist_votes (user_id)",

  `create table if not exists hypes (
    id text primary key, user_id text not null references users(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade,
    points integer not null, created_at integer not null)`,
  "create index if not exists hypes_video on hypes (video_id, created_at)",
  "create index if not exists hypes_user on hypes (user_id, created_at)",
  "create index if not exists hypes_time on hypes (created_at)",

  `create table if not exists video_music (
    video_id text not null references videos(id) on delete cascade,
    track_id text not null references audio_tracks(id) on delete cascade,
    start real not null default 0, created_at integer not null, primary key (video_id, track_id))`,

  `create table if not exists purchases (
    id text primary key, user_id text not null references users(id) on delete cascade,
    kind text not null, item text not null, amount integer not null, currency text not null default 'USD',
    channel_id text references channels(id) on delete set null, video_id text references videos(id) on delete set null,
    created_at integer not null)`,
  "create index if not exists purchases_user on purchases (user_id, created_at)",
  "create index if not exists purchases_channel on purchases (channel_id, created_at)",

  `create table if not exists movies (
    video_id text primary key references videos(id) on delete cascade, year integer not null, rating text not null, genre text not null,
    rent integer, buy integer, trailer_id text references videos(id) on delete set null)`,
  `create table if not exists movie_rights (
    user_id text not null references users(id) on delete cascade, video_id text not null references videos(id) on delete cascade,
    kind text not null, bought_at integer not null, started_at integer, primary key (user_id, video_id))`,

  `create table if not exists membership_levels (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    name text not null, price integer not null, perks text not null default '[]',
    image_id text references media(id) on delete set null, position integer not null default 0, created_at integer not null)`,
  "create index if not exists membership_levels_channel on membership_levels (channel_id, position)",
  `create table if not exists memberships (
    user_id text not null references users(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    level_id text not null references membership_levels(id) on delete cascade,
    started_at integer not null, renews_at integer not null, cancelled_at integer,
    primary key (user_id, channel_id))`,
  "create index if not exists memberships_channel on memberships (channel_id, started_at)",
  `create table if not exists member_events (
    id text primary key, user_id text not null references users(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade, level_id text not null, kind text not null,
    ends_at integer, reason text, video_id text references videos(id) on delete set null, created_at integer not null)`,
  "create index if not exists member_events_channel on member_events (channel_id, created_at)",
  `create table if not exists member_badges (
    channel_id text not null references channels(id) on delete cascade,
    months integer not null, image_id text not null references media(id) on delete cascade,
    primary key (channel_id, months))`,
  `create table if not exists podcast_feeds (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    playlist_id text not null references playlists(id) on delete cascade, url text not null, title text not null,
    image_id text references media(id) on delete set null, checked_at integer, created_at integer not null, unique (channel_id, url))`,
  `create table if not exists podcast_episodes (
    feed_id text not null references podcast_feeds(id) on delete cascade, guid text not null,
    video_id text references videos(id) on delete set null, primary key (feed_id, guid))`,
  `create table if not exists channel_emoji (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    name text not null, image_id text not null references media(id) on delete cascade,
    created_at integer not null, unique (channel_id, name))`,

  `create table if not exists stream_keys (
    id text primary key, channel_id text not null references channels(id) on delete cascade,
    name text not null, key text not null unique, created_at integer not null)`,
  "create index if not exists stream_keys_channel on stream_keys (channel_id, created_at)",
  `create table if not exists live_samples (
    video_id text not null references videos(id) on delete cascade, at integer not null,
    viewers integer not null, messages integer not null default 0, primary key (video_id, at))`,

  `create table if not exists promotions (
    id text primary key, user_id text not null references users(id) on delete cascade,
    channel_id text not null references channels(id) on delete cascade,
    video_id text not null references videos(id) on delete cascade,
    goal text not null, headline text not null, description text not null default '', url text, cta text,
    countries text not null default '[]', ages text not null default '[]', genders text not null default '[]',
    interests text not null default '[]', budget integer not null, spent integer not null default 0,
    status text not null default 'active', starts_at integer not null, ends_at integer not null, created_at integer not null)`,
  "create index if not exists promotions_live on promotions (status, ends_at)",
  "create index if not exists promotions_channel on promotions (channel_id, created_at)",
  `create table if not exists ad_serves (
    id text primary key, promotion_id text not null references promotions(id) on delete cascade, slot text not null,
    host_video_id text references videos(id) on delete set null, host_channel_id text references channels(id) on delete set null,
    user_id text references users(id) on delete set null, viewer text, shown_at integer not null,
    viewed_at integer, clicked_at integer, skipped_at integer, completed_at integer,
    seconds real not null default 0, cost integer not null default 0)`,
  "create index if not exists ad_serves_promotion on ad_serves (promotion_id, shown_at)",
  "create index if not exists ad_serves_host on ad_serves (host_channel_id, shown_at)",
  "create index if not exists ad_serves_user on ad_serves (user_id, shown_at)",
  "create index if not exists ad_serves_viewer on ad_serves (viewer, shown_at)",
  `create table if not exists ad_preferences (
    owner text not null, channel_id text not null references channels(id) on delete cascade,
    value text not null, created_at integer not null, primary key (owner, channel_id))`,
];

const COLUMNS: [table: string, column: string, type: string, fill?: string][] = [
  ["users", "notify_subscriptions", "integer not null default 1"],
  ["users", "notify_recommended", "integer not null default 1"],
  ["users", "notify_channel_activity", "integer not null default 1"],
  ["users", "notify_comment_activity", "integer not null default 1"],
  ["users", "notify_replies", "integer not null default 1"],
  ["users", "notify_mentions", "integer not null default 1"],
  ["users", "languages", "text"],
  ["users", "phone", "text"],
  ["users", "recovery_email", "text"],
  ["users", "password_changed_at", "integer"],
  ["users", "private_subscriptions", "integer not null default 0"],
  ["users", "private_playlists", "integer not null default 1"],
  ["notifications", "post_id", "text references posts(id) on delete cascade"],
  ["notifications", "playlist_id", "text references playlists(id) on delete cascade"],
  ["comments", "playlist_id", "text references playlists(id) on delete cascade"],
  ["playlists", "comment_count", "integer not null default 0"],
  ["notifications", "invite_id", "text references channel_members(id) on delete cascade"],
  ["sessions", "channel_id", "text references channels(id) on delete set null"],
  ["sessions", "user_agent", "text"],
  ["reports", "post_id", "text references posts(id) on delete cascade"],
  ["reports", "chat_id", "text references live_chat(id) on delete cascade"],
  ["videos", "live", "text"],
  ["videos", "live_started_at", "integer"],
  ["videos", "live_ended_at", "integer"],
  ["videos", "peak_viewers", "integer not null default 0"],
  ["playlists", "format", "text"],
  ["channels", "keywords", "text not null default ''"],
  ["channels", "language", "text"],
  ["channels", "currency", "text not null default 'USD'"],
  ["channels", "upload_defaults", "text"],
  ["channels", "partner", "text"],
  ["videos", "fingerprint", "text"],
  ["users", "download_quality", "text not null default 'ask'"],
  ["videos", "premiere_at", "integer"],
  ["videos", "premiere_notified", "integer not null default 0"],
  ["channels", "trailer_id", "text"],
  ["channels", "featured_id", "text"],
  ["channels", "sections", "text"],
  ["channels", "watermark_id", "text"],
  ["channels", "watermark_mode", "text not null default 'end'"],
  ["channels", "watermark_start", "integer not null default 0"],
  ["videos", "live_scheduled_at", "integer"],
  ["channels", "blocked_words", "text"],
  ["channels", "block_links", "integer not null default 0"],
  ["videos", "chat_slow", "integer not null default 0"],
  ["videos", "chat_subscribers", "integer not null default 0"],
  ["videos", "reminder_sent", "integer not null default 0"],
  ["not_interested", "reason", "text"],
  ["channels", "hidden_at", "integer"],
  ["playlists", "collab_token", "text"],
  ["ab_tests", "chances", "text"],
  ["video_views", "detail", "text"],
  ["video_views", "subtitles", "text"],
  ["video_views", "premium", "integer not null default 0"],
  ["video_views", "months", "integer"],
  ["retention", "started", "integer not null default 0"],
  ["playlists", "collab_open", "integer not null default 1"],
  ["playlists", "voting", "text"],
  ["playlists", "sort", "text"],
  ["playlist_items", "added_by", "text references users(id) on delete set null"],
  ["channels", "hype_off", "integer not null default 0"],
  ["videos", "edit_status", "text"],
  ["videos", "edit_progress", "integer not null default 0"],
  ["videos", "edited_at", "integer"],
  ["video_views", "list_id", "text"],
  ["users", "premium_plan", "text"],
  ["users", "premium_until", "integer"],
  ["users", "premium_renews", "integer not null default 0"],
  ["users", "premium_trial_used", "integer not null default 0"],
  ["channels", "memberships_on", "integer not null default 0"],
  ["channels", "super_chat_on", "integer not null default 0"],
  ["channels", "super_stickers_on", "integer not null default 0"],
  ["channels", "super_thanks_on", "integer not null default 0"],
  ["comments", "super_amount", "integer"],
  ["live_chat", "kind", "text not null default 'text'"],
  ["live_chat", "amount", "integer"],
  ["live_chat", "sticker", "text"],
  ["posts", "members_only", "integer not null default 0"],
  ["videos", "member_levels", "text"],
  ["channels", "recognition_on", "integer not null default 1"],
  ["users", "allow_gifts", "integer not null default 0"],
  ["memberships", "gifted_by", "text references users(id) on delete set null"],
  ["memberships", "updated_at", "integer"],
  ["purchases", "refunded_at", "integer"],
  ["live_chat", "gifter", "text"],
  ["channels", "milestones_on", "integer not null default 1"],
  ["videos", "chat_members", "integer not null default 0"],
  ["videos", "paid_promotion", "integer not null default 0"],
  ["videos", "altered", "integer not null default 0"],
  ["videos", "embeddable", "integer not null default 1"],
  ["videos", "notify_subscribers", "integer not null default 1"],
  ["videos", "comments_sort", "text not null default 'top'"],
  ["videos", "ads_on", "integer not null default 1"],
  ["videos", "ad_breaks", "text"],
  ["videos", "ad_rating", "text"],
  ["users", "ads_personalized", "integer not null default 1"],
  ["promotions", "settled", "integer not null default 0"],
  ["videos", "stream", "text"],
  ["videos", "finishing", "integer not null default 0"],
  ["videos", "chat_pinned", "text"],
  ["videos", "chat_reactions", "integer not null default 1"],
  ["channels", "show_collabs", "integer not null default 1"],
  ["posts", "images", "text"],
  ["posts", "playlist_id", "text references playlists(id) on delete set null"],
  ["posts", "scheduled_at", "integer"],
  ["posts", "comments", "text not null default 'on'"],
  ["video_views", "country", "text"],
  ["video_views", "device", "text"],
  ["video_views", "os", "text"],
  ["video_views", "age", "text"],
  ["video_views", "gender", "text"],
  ["video_views", "subscribed", "integer"],
  ["videos", "caption_cert", "text"],
  ["videos", "recorded_on", "text"],
  ["videos", "location", "text"],
  ["videos", "remix", "text not null default 'all'"],
  ["videos", "draft", "integer not null default 0"],
  ["videos", "comments_who", "text not null default 'anyone'"],
  ["videos", "comments_wait", "integer not null default 0"],
  ["posts", "community_id", "text references channels(id) on delete cascade"],
  ["posts", "status", "text not null default 'published'"],
  ["users", "allow_mentions", "integer not null default 1"],
  ["sessions", "verified_at", "integer"],
  ["channels", "community_on", "integer not null default 0"],
  ["channels", "community_hold", "text not null default 'basic'"],
  ["channels", "community_wait", "integer not null default 86400000"],
  ["channels", "chat_hold", "text not null default 'basic'"],
  ["channels", "audience", "text"],
  ["channels", "mask_captions", "integer not null default 1"],
  ["channels", "contextual_ads", "integer not null default 0"],
  ["channels", "clips_off", "integer not null default 0"],
  ["channels", "home_off", "integer not null default 0"],
  ["channels", "pronouns", "text"],
  ["channels", "pronouns_who", "text not null default 'everyone'"],
  ["channels", "copyright_school", "integer"],
  ["users", "brand_of", "text references users(id) on delete cascade"],
  ["watch_history", "finished", "integer not null default 0"],
  ["videos", "blocked_by", "text references removal_requests(id) on delete set null"],
  ["videos", "match_policy", "text"],
  ["memberships", "trial", "integer not null default 0"],
  ["memberships", "next_level_id", "text references membership_levels(id) on delete set null"],
  ["users", "member_trial_used", "integer not null default 0"],
  ["users", "notify_members", "integer not null default 1"],
  ["channels", "member_trials", "integer not null default 1"],
  ["channels", "member_intro", "text references videos(id) on delete set null"],
  ["videos", "public_at", "integer"],
  ["channels", "partner_applied_at", "integer"],
  ["channels", "partner_decided_at", "integer"],
  ["channels", "payee", "text"],
  ["channels", "base_terms_at", "integer"],
  ["channels", "watch_terms_at", "integer"],
  ["channels", "shorts_terms_at", "integer"],
  ["channels", "commerce_terms_at", "integer"],
  ["comments", "spam", "integer"],
  ["channels", "banner_video", "text references videos(id) on delete set null"],
  ["channels", "banner_start", "integer"],
  ["channels", "banner_end", "integer"],
  ["audio_tracks", "bpm", "integer"],
  ["audio_tracks", "vocals", "integer not null default 0"],
  ["playlists", "language", "text"],
  ["playlists", "image_id", "text references media(id) on delete set null"],
  ["podcast_feeds", "visibility", "text not null default 'public'"],
  ["podcast_feeds", "since", "integer not null default 0"],
  ["podcast_feeds", "paid", "integer not null default 0"],
  ["podcast_episodes", "text", "text"],
  ["channels", "phone", "text"],
  ["channels", "phone_at", "integer", "update channels set phone_at = created_at"],
  ["channels", "established", "integer not null default 0", "update channels set established = 1"],
];

async function addMissingColumns() {
  for (const table of new Set(COLUMNS.map((c) => c[0]))) {
    const { rows } = await db.execute(`pragma table_info(${table})`);
    const have = new Set(rows.map((r) => r.name as string));
    for (const [t, column, type, fill] of COLUMNS) {
      if (t !== table || have.has(column)) continue;
      await db.execute(`alter table ${table} add column ${column} ${type}`);
      if (fill) await db.execute(fill);
    }
  }
}

async function commentsOnPosts() {
  const { rows } = await db.execute("pragma table_info(comments)");
  if (rows.some((r) => r.name === "post_id")) return;
  await db.execute("pragma foreign_keys = off");
  await db.batch(
    [
      `create table comments_new (
        id text primary key, video_id text references videos(id) on delete cascade,
        post_id text references posts(id) on delete cascade,
        parent_id text references comments(id) on delete cascade,
        channel_id text not null references channels(id) on delete cascade,
        text text not null, likes integer not null default 0, reply_count integer not null default 0,
        status text not null default 'published', pinned_at integer, hearted_at integer,
        created_at integer not null, edited_at integer)`,
      `insert into comments_new (id, video_id, parent_id, channel_id, text, likes, reply_count, status, pinned_at, hearted_at, created_at, edited_at)
       select id, video_id, parent_id, channel_id, text, likes, reply_count, status, pinned_at, hearted_at, created_at, edited_at from comments`,
      "drop table comments",
      "alter table comments_new rename to comments",
      "create index if not exists comments_video on comments (video_id, parent_id, created_at)",
      "create index if not exists comments_parent on comments (parent_id, created_at)",
      "create index if not exists comments_channel on comments (channel_id, created_at)",
      "create index if not exists comments_post on comments (post_id, parent_id, created_at)",
    ],
    "write",
  );
  await db.execute("pragma foreign_keys = on");
}

let ready: Promise<unknown> | undefined;

function setup() {
  ready ??= (async () => {
    await db.execute("pragma journal_mode = wal");
    await db.execute("pragma foreign_keys = on");
    await db.batch(TABLES, "write");
    await commentsOnPosts();
    await addMissingColumns();
    await db.batch(
      [
        "create index if not exists video_views_list on video_views (list_id) where list_id is not null",
        "create index if not exists comments_playlist on comments (playlist_id, parent_id, created_at) where playlist_id is not null",
        "create index if not exists posts_community on posts (community_id, status, created_at) where community_id is not null",
        `insert into member_events (id, user_id, channel_id, level_id, kind, created_at)
         select lower(hex(randomblob(16))), user_id, channel_id, level_id, 'join', started_at from memberships m
         where not exists (select 1 from member_events e where e.user_id = m.user_id and e.channel_id = m.channel_id)`,
        `update playlists set image_id = f.image_id from podcast_feeds f where f.playlist_id = playlists.id and playlists.image_id is null and f.image_id is not null`,
        `update channels set base_terms_at = coalesce(base_terms_at, t.at), watch_terms_at = coalesce(watch_terms_at, t.at), shorts_terms_at = coalesce(shorts_terms_at, t.at), commerce_terms_at = coalesce(commerce_terms_at, t.at),
           payee = json_object('id', printf('pub-%016d', abs(random()) % 10000000000000000), 'type', 'individual', 'name', t.name, 'country', 'US', 'linkedAt', t.at)
         from (select c.id, trim(u.first_name || ' ' || coalesce(u.last_name, '')) name,
             max(1673395200000, min(c.created_at, coalesce((select min(v.published_at) from videos v where v.channel_id = c.id), c.created_at))) at
           from channels c join users u on u.id = c.user_id where c.partner = 'partner' and c.payee is null) t
         where t.id = channels.id`,
      ],
      "write",
    );
  })();
  return ready;
}

export async function run(sql: string, args: InValue[] = []) {
  // SQLite answers at once, so without this Next keeps whole pages in the browser for 5 minutes.
  await io();
  await setup();
  return db.execute({ sql, args });
}

export async function batch(statements: InStatement[]) {
  await setup();
  return db.batch(statements, "write");
}

export const placeholders = (n: number) => Array.from({ length: n }, () => "?").join(", ");
