export type HelpArticle = { id: string; title: string; intro: string; steps?: string[]; notes?: string[] };

export const HELP: HelpArticle[] = [
  {
    id: "upload",
    title: "Upload videos to YouTube",
    intro: "Upload a video from YouTube Studio. Videos are processed into several qualities after the upload finishes.",
    steps: [
      "Select Create, then Upload video.",
      "Drag a video file into the dialog or select files.",
      "Add a title, description and thumbnail on the Details step.",
      "Add end screens and cards on the Video elements step if you want them.",
      "Choose Private, Unlisted, Members only or Public on the Visibility step, or schedule the video.",
      "Select Publish or Save.",
    ],
    notes: ["Vertical videos up to 3 minutes long become Shorts.", "English captions are generated automatically after processing."],
  },
  {
    id: "channel",
    title: "Create a YouTube channel",
    intro: "You need a channel to upload, comment, create public playlists, go live or join live chat.",
    steps: ["Select your profile picture, then Create a channel.", "Add a picture, a name and a handle.", "Select Create channel."],
  },
  {
    id: "titles",
    title: "Tips for video titles and descriptions",
    intro: "Titles and descriptions tell viewers what your video is about and help it show up in search.",
    notes: [
      "Keep titles short and put the important words first. Titles can be up to 100 characters.",
      "Use words your viewers would search for.",
      "Start the description with a sentence or two about the video. Only the first lines show before viewers select more.",
      "Add timestamps starting at 0:00 to split the video into chapters.",
      "Type @ and a handle to mention another channel.",
    ],
  },
  {
    id: "thumbnails",
    title: "Add video thumbnails",
    intro: "Thumbnails give viewers a quick look at your video. Pick one of three automatic options or upload your own.",
    steps: ["Go to YouTube Studio, then Content.", "Select the video.", "Under Thumbnail, choose an automatic option or select Upload file.", "Select Save."],
    notes: ["Use a JPG, PNG or GIF under 2 MB, ideally 1280 x 720.", "Select A/B Testing to compare up to three thumbnails."],
  },
  {
    id: "playlists",
    title: "Create and manage playlists",
    intro: "A playlist is a collection of videos. Viewers can play it from start to finish or share it.",
    steps: ["Go to YouTube Studio and select Create, then New playlist.", "Add a title and choose a visibility.", "Select Create.", "To add a video, open its details and choose the playlist under Playlists."],
  },
  {
    id: "kids",
    title: "Set your video's audience",
    intro: "You need to tell us whether each video is made for kids so that we can protect children's privacy.",
    notes: [
      "A video is made for kids if children are its main audience, or if it uses characters, games or songs aimed at them.",
      "Videos made for kids don't have comments, live chat, end screens, cards or personalized ads.",
    ],
  },
  {
    id: "age",
    title: "Age-restricted content",
    intro: "Some videos don't break our rules but aren't right for viewers under 18.",
    notes: [
      "Viewers need to be signed in and over 18 to watch an age-restricted video.",
      "These videos can't be watched on most other websites and earn limited or no money from ads.",
      "You can restrict your own video under Audience on its details page.",
    ],
  },
  {
    id: "visibility",
    title: "Change a video's privacy settings",
    intro: "Every video has a visibility setting that controls who can find and watch it.",
    steps: ["Go to YouTube Studio, then Content.", "Select the video's title.", "Under Visibility, choose an option, then select Save."],
    notes: [
      "Public: everyone can find and watch it.",
      "Unlisted: anyone with the link can watch it.",
      "Members only: only your channel members can watch it. Available when memberships are on.",
      "Private: only you and people you choose can watch it. Select Share privately to add up to 50 email addresses.",
    ],
  },
  {
    id: "premium-downloads",
    title: "Download videos with YouTube Premium",
    intro: "Premium members can download videos to watch offline in this browser.",
    steps: ["Open a video and select Download under the player.", "Pick a quality.", "Find your videos on the Downloads page in the guide."],
    notes: ["Premium Lite doesn't include downloads for music videos.", "Choose a default quality in Settings, then Downloads."],
  },
  {
    id: "premium-cancel",
    title: "Cancel your YouTube Premium membership",
    intro: "You keep your benefits until the end of the billing period.",
    steps: [
      "Select your profile picture, then Purchases and memberships.",
      "Next to YouTube Premium, select Manage membership.",
      "Select Deactivate, then Continue to cancel.",
      "Choose a reason, select Next, then Yes, cancel.",
    ],
    notes: ["To keep your membership, open the same page and select Resume membership before it ends."],
  },
  {
    id: "memberships",
    title: "Become a channel member",
    intro: "Channel members pay monthly to get perks like loyalty badges, custom emoji and members-only videos and posts.",
    steps: ["Go to the channel or one of its videos.", "Select Join.", "Pick a level and select Join, then complete the purchase."],
    notes: [
      "Manage or cancel memberships in Purchases and memberships.",
      "Turn on Allow gifts in the Join dialog to receive gift memberships during live streams.",
    ],
  },
  {
    id: "supers",
    title: "Support creators with Super Chat, Super Stickers and Super Thanks",
    intro: "Supers let you buy a highlighted message or animation to show your support.",
    notes: [
      "Super Chat and Super Stickers: during a live stream or Premiere, select the $ button in live chat.",
      "Super Thanks: on a video, select Thanks under the player, pick an amount and add an optional comment.",
      "Higher amounts stay pinned at the top of chat for longer.",
    ],
  },
  {
    id: "restricted",
    title: "Turn Restricted Mode on or off",
    intro: "Restricted Mode hides videos that may contain mature content and hides comments on videos.",
    steps: ["Select your profile picture.", "Select Restricted Mode.", "Turn Activate Restricted Mode on or off."],
  },
  {
    id: "history",
    title: "Manage your watch and search history",
    intro: "Your history helps you find videos again and improves recommendations.",
    steps: ["Select History in the guide.", "Remove single videos with the X, or select Clear all watch history.", "Select Pause watch history to stop saving new videos."],
    notes: ["Search history, comments and live chat messages are in My Activity."],
  },
  {
    id: "captions",
    title: "Use captions",
    intro: "Most videos have captions, including English (auto-generated) captions made by speech recognition.",
    steps: ["Select CC in the player, or press C.", "Choose a language in Settings, then Subtitles/CC."],
    notes: ["Creators can upload captions or edit automatic captions in YouTube Studio, then Subtitles."],
  },
  {
    id: "live",
    title: "Go live on YouTube",
    intro: "Stream from your webcam in YouTube Studio.",
    steps: ["Select Create, then Go live.", "Add a title, description and category.", "Select Go live, or schedule the stream for later."],
    notes: ["Moderate live chat from the control room: slow mode, subscribers-only and members-only chat, timeouts and polls."],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    intro: "Press Shift + ? to see every keyboard shortcut.",
    notes: ["K or Space: play and pause", "J and L: back and forward 10 seconds", "F: full screen", "T: theater mode", "I: miniplayer", "C: captions"],
  },
  {
    id: "report",
    title: "Report inappropriate content",
    intro: "Report videos, comments, posts and channels that break the Community Guidelines.",
    steps: ["Select More (⋮) next to the content.", "Select Report.", "Choose a reason and select Report."],
    notes: ["See what you've reported in Report history."],
  },
  {
    id: "permissions",
    title: "Give people access to your channel",
    intro: "Channel permissions let other people help run your channel from their own account, without sharing your password.",
    steps: ["In YouTube Studio, select Settings, then Permissions.", "Select Invite and enter the person's email address.", "Choose a role, then select Done. They'll get an invitation in their notifications."],
    notes: [
      "Managers and editors can upload, edit and publish. Only managers can invite other people.",
      "Subtitle editors can only work on subtitles, and viewers can look without changing anything.",
      "Limited roles can't see revenue.",
    ],
  },
  {
    id: "quizzes",
    title: "Add quizzes to your videos",
    intro: "Ask viewers a question at a moment you pick. The quiz shows up in the player while the video keeps playing.",
    steps: ["In YouTube Studio, open a video's details.", "Select Quizzes, then Add quiz.", "Write a question and 2 to 4 answers, and mark the right one.", "Drag the marker on the timeline to the moment it should appear, then select Save."],
    notes: ["A video can have up to 10 quizzes.", "You can't edit a quiz after saving it, but you can delete it and add a new one."],
  },
  {
    id: "insights",
    title: "Build your own reports in Insights",
    intro: "Advanced mode breaks your channel's numbers down by content, traffic source, geography, age, device and more.",
    steps: ["In YouTube Studio, select Insights, then Advanced mode.", "Pick a breakdown, a date range and the metrics to show.", "Add filters, or compare two periods or videos."],
    notes: ["Save a report to open it again later, or download it as a CSV file."],
  },
];

export const POPULAR = ["upload", "premium-cancel", "memberships", "visibility", "history", "captions"];
export const WHATS_NEW = ["permissions", "quizzes", "insights"];
