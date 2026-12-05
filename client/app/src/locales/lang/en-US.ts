// File: client/src/locales/lang/en-US.ts
// Project: Cookie Clicker Online
// Description: English (US) translation for Cookie Clicker Online

import type ptbrtranslation from "./pt-BR";

// @lang/en-US
const enUSTranslation = {
  cookie: {
    message: "This website uses cookies to make your experience even sweeter. By continuing, you agree to our <a style='color: var(--text-color-dark);' data-bs-toggle='modal' data-bs-target='#policy_modal'>Privacy Policy</a> and <a style='color: var(--text-color-dark);' data-bs-toggle='modal' data-bs-target='#terms_modal'>Terms of Use</a>.",
    accept: "Accept",
    reject: "Reject"
  },
  general: {
    cookies: "Cookies",
    seconds: "Clicks",
    timeLabel: "Time:",
    start: "GO!",
    message_now: "Now",
  },
  splashScreen: {
    splashClick: "Tap to play!",
    policy: "<a target='_blank' data-bs-toggle='modal' data-bs-target='#terms_modal'>Terms of Use</a> and <a target='_blank' data-bs-toggle='modal' data-bs-target='#policy_modal'>Privacy Policy</a>"
  },
  menu: {
    cookieTitle: "Cookie",
    playButton: "Play",
    statistics: "Statistics",
    shop: "Shop",
    settings: "Settings",
  },
  ranking: {
    rankingTitle: "Ranking",
    roomCode: "Room Code:",
    waiting: "Waiting...",
    messages: "Messages",
    startButton: "Start",
    leaveButton: "Leave",
    restartButton: "Rematch",
  },
  game: {
    nicknameLabel: "Nickname",
    gameOptionLabel: "Choose an option:",
    gamePlayerLimit: "Player Limit",
    randomRoom: "Join a random room",
    publicRoomLabel: "Public room:",
    createRoom: "Create a room",
    joinRoom: "Join a room",
    roomCodeLabel: "Room Code",
    gameTimeLabel: "Game Time",
  },
  room: {
    needProfile: "Create your profile (avatar and nickname) before playing!",
    message: {
      join: "Player <b>{{room_player}}</b> has joined the room.",
      leave: "Player <b>{{room_player}}</b> has left the room.",
      rejoin: "Player <b>{{room_player}}</b> has rejoined the room.",
      newHost: "Player <b>{{room_player}}</b> is now the room host.",
    },
    no_room_player: "It seems you haven't set your nickname!",
    no_room_time: "It seems you haven't set the room time!",
    time_check:
      "Room time must be at least 10 seconds and at most 10 minutes!",
    no_room_code: "It seems you haven't added the room code!",
    room_limit_min: "Minimum of 2 players in a room.",
    room_limit_max: "Maximum of 50 players in a room.",
    no_connected: "It seems you've been disconnected from the Cookie game!",
    codeCopied: "Room code copied!",
  },
  socket: {
    offlineCannotPlay: "Server offline, try again in a moment!",
    disconnectedToServer: "Connection to the server was lost.",
  },
  modal: {
    cancel: "Cancel",
    confirm: "Confirm",
  },
  err_message: {
    ROOM_NOT_FOUND: "The room was not found!",
    ROOM_FULL: "The room is full!",
    ROOM_STATE_ERROR_IN_GAME: "The game has already started",
    ROOM_STATE_ERROR_FINISHED: "The match is over",
    PLAYER_EXISTS: "A player with this name already exists in the room.",
    INVALID_COOKIES: "Invalid cookies data received.",
    NO_PUBLIC_ROOMS_AVAILABLE:
      "There are no public rooms available at the moment.",
    ROOM_CODE_NOT_FOUND: "The room code was not found.",
    JOIN_IN_GAME: "The match already started, you can't join anymore!",
    NICK_IN_ROOM: "There's already a player with that nickname in the room.",
    NICK_REQUIRED: "Set your nickname before joining a room!",
    NICK_INVALID: "Invalid nickname: 3 to 13 letters or numbers.",
    INVALID_ROOM_CODE: "Invalid room code, check it and try again!",
    INVALID_ROOM_TIME: "Invalid time: minimum 10 seconds, maximum 10 minutes!",
    INVALID_PLAYER_LIMIT: "Invalid limit: minimum 2, maximum 50 players!",
    INVALID_MODE: "Invalid game option!",
    NOT_ROOM_HOST: "Only the room host can start!",
    NOT_ENOUGH_PLAYERS: "Need at least 2 players to start!",
  },
  settings: {
    sound: "Sound Effect",
    music: "Music",
    volume: "Volume",
    language: "Language",
    avatar: "Avatar",
    editAvatar: "Profile",
    nickname: "Nickname",
    chooseAvatar: "Choose your avatar",
    saveAvatar: "Save",
    playingAs: "Playing as",
    loadMore: "Load more",
    shuffleMore: "More avatars",
    nicknamePlaceholder: "Your nickname...",
    enterNickname: "Enter your nickname first!",
    invalidNickname: "No accents, letters and numbers only.",
    avatarSaved: "Avatar saved!",
    randomName: "Generate a themed nickname"
  },
  terms: {
    title: "Terms of Use",
    section1Title: "1. Acceptance of Terms",
    section1Content:
      "By accessing and using Cookie Clicker Brasil, you agree to these Terms of Use. If you do not agree with any of the terms, do not use the application.",
    section2Title: "2. Service Description",
    section2Content:
      "Cookie Clicker Brasil is an online multiplayer game for entertainment purposes. Players can create rooms, invite friends, and compete in a score ranking.",
    section3Title: "3. User Conduct",
    section3Content:
      "By using the application, you agree not to use it for unlawful purposes, not to interfere with the game's operation, and to respect other players. The use of cheats or exploitation of bugs may result in a permanent ban.",
    section4Title: "4. Intellectual Property",
    section4Content:
      "All visual, audio, and source code content of Cookie Clicker Brasil is protected by copyright. You may share the game with others, but you are not allowed to redistribute, modify, or resell its content.",
    section5Title: "5. Disclaimer of Liability",
    section5Content:
      "The game is provided \"as is\", without guarantees of continuous availability. The developer is not responsible for interruptions, maintenance, or updates performed without prior notice.",
    section6Title: "6. Changes to these Terms",
    section6Content:
      "The developer reserves the right to change these Terms of Use at any time. Continued use of the application after any changes constitutes acceptance of the new conditions.",
  },
  policy: {
    title: "Privacy Policy",
    section1Title: "1. Information Collected",
    section1Content:
      "Cookie Clicker Brasil only collects information strictly necessary for the game to work, such as nickname, room code, and score. No identifiable personal data is collected or stored on servers.",
    section2Title: "2. Cookies and Local Data",
    section2Content:
      "We use cookies and local storage exclusively to save your preferences (such as sound and music settings) and session data in your browser. You may refuse cookies, although some features may be affected.",
    section3Title: "3. Device Information",
    section3Content:
      "In the Android application, we may access basic device information, such as application version, solely to check for updates. No data is shared with third parties.",
    section4Title: "4. Third-Party Services",
    section4Content:
      "We use Google AdSense to display advertisements. Google may use cookies to personalize the ads shown. See the <a href='https://policies.google.com/privacy' target='_blank' class='underline font-bold'>Google Privacy Policy</a> for more information.",
    section5Title: "5. Data Security",
    section5Content:
      "Your data is transmitted encrypted. However, no method of transmission over the internet is completely secure, and we cannot guarantee absolute security.",
    section6Title: "6. Your Rights",
    section6Content:
      "You can erase your data at any time by clearing your browser cache or uninstalling the application. We do not keep persistent records on servers.",
    section7Title: "7. Contact",
    section7Content:
      "If you have any questions regarding this Privacy Policy, please contact us via email: <a href='mailto:sebastianjnuwu@gmail.com' class='underline font-bold'>sebastianjnuwu@gmail.com</a>",
  },
  update: {
    title: "New version available!",
    download: "Download"
  },
} satisfies typeof ptbrtranslation;

export default enUSTranslation;
