import type { CfopPhase, F2lPairPhase, SolveMode } from "../types";

export const INPUT_DEBOUNCE_MS = 200;
export const HOLD_TO_START_MS = 500;
export const POINTER_START_PENDING_MS = 90;
export const POINTER_SCROLL_CANCEL_PX = 10;
export const LAST_SOLVE_NOTICE_MS = 8000;
// Trial switch for the Figma-inspired progressive UI. Set to false to fall back quickly.
export const FIGMA_UI_TRIAL_ENABLED = true;
export const TUTORIAL_STORAGE_KEY = "cubeSplitTimer.tutorialSeen.v1";
export const CURRENT_SCRAMBLE_STORAGE_KEY = "cubeSplitTimer.currentScramble.v1";
export const PROFILE_PUBLIC_ID_PATTERN = /^[a-z0-9_]{3,20}$/;
export const PROFILE_PUBLIC_ID_LOCK_MS = 3 * 24 * 60 * 60 * 1000;
export const OPTIMIZED_BRAND_IMAGE_DIR = "/brand/optimized";
export const getOptimizedBrandImageSource = (name: string): string =>
  `${OPTIMIZED_BRAND_IMAGE_DIR}/${name}-160.webp`;
export const getOptimizedProfileAvatarSource = (id: string): string =>
  getOptimizedBrandImageSource(`avatar-${id}`);
export const DEFAULT_BRAND_LOGO_SOURCE = getOptimizedBrandImageSource("cube-split-timer-logo-round");
export const FRIEND_ICON_SOURCE = "/friends/friend-icon-160.webp";
export const CHAT_ICON_SOURCE = "/chat/chat-icon-160.webp";
export const NOTIFICATION_ICON_SOURCE = "/inform/notification-icon-160.webp";
export const DEFAULT_NETLIFY_MIGRATION_URL = "https://shintimer1123.netlify.app/";
export const NETLIFY_MIGRATION_BOOKMARKLET =
  'javascript:(async()=>{const k="cubeSplitTimer.solves.v1";const raw=localStorage.getItem(k)||"[]";let solves=[];try{solves=JSON.parse(raw)}catch{}const data=JSON.stringify({app:"cube-split-timer",version:1,exportedAt:new Date().toISOString(),solves});try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(data);alert("Cube Split Timerの履歴をコピーしました。Vercel版に貼り付けて読み込んでください。");return}}catch(e){}const ta=document.createElement("textarea");ta.value=data;ta.style.cssText="position:fixed;inset:16px;z-index:2147483647;width:calc(100% - 32px);height:45vh;font-size:16px";document.body.appendChild(ta);ta.focus();ta.select();alert("履歴データを表示しました。全選択されている内容をコピーしてください。");})();';
export const BRAND_LOGO_CANDIDATE_SOURCES = [
  DEFAULT_BRAND_LOGO_SOURCE,
  getOptimizedBrandImageSource("cube-split-timer-logo"),
  getOptimizedBrandImageSource("cube-split-timer-logo-peace"),
  getOptimizedBrandImageSource("cube-split-timer-logo-jump"),
  getOptimizedBrandImageSource("cube-split-timer-logo-think"),
  getOptimizedBrandImageSource("cube-split-timer-logo-wave"),
] as const;
export const DEFAULT_PROFILE_AVATAR_ID = "timer-dash";
export const PROFILE_AVATAR_OPTIONS = [
  { id: "timer-dash", label: "タイマー", source: getOptimizedProfileAvatarSource("timer-dash") },
  { id: "cube-simple", label: "キューブ", source: getOptimizedProfileAvatarSource("cube-simple") },
  { id: "lightning-bolt", label: "いなずま", source: getOptimizedProfileAvatarSource("lightning-bolt") },
  { id: "robot-blue", label: "ロボ", source: getOptimizedProfileAvatarSource("robot-blue") },
  { id: "gamepad", label: "ゲーム", source: getOptimizedProfileAvatarSource("gamepad") },
  { id: "star-smile", label: "スター", source: getOptimizedProfileAvatarSource("star-smile") },
  { id: "cube-cat", label: "キューブ猫", source: getOptimizedProfileAvatarSource("cube-cat") },
  { id: "cat-soft", label: "ねこ", source: getOptimizedProfileAvatarSource("cat-soft") },
  { id: "panda", label: "パンダ", source: getOptimizedProfileAvatarSource("panda") },
  { id: "fox", label: "きつね", source: getOptimizedProfileAvatarSource("fox") },
  { id: "owl", label: "ふくろう", source: getOptimizedProfileAvatarSource("owl") },
  { id: "shark", label: "サメ", source: getOptimizedProfileAvatarSource("shark") },
  { id: "mountain-sun", label: "やま", source: getOptimizedProfileAvatarSource("mountain-sun") },
  { id: "rocket-moon", label: "ロケット", source: getOptimizedProfileAvatarSource("rocket-moon") },
  { id: "coffee", label: "コーヒー", source: getOptimizedProfileAvatarSource("coffee") },
  { id: "basketball", label: "バスケ", source: getOptimizedProfileAvatarSource("basketball") },
  { id: "ninja", label: "にんじゃ", source: getOptimizedProfileAvatarSource("ninja") },
  { id: "crystal", label: "クリスタル", source: getOptimizedProfileAvatarSource("crystal") },
  { id: "crown", label: "おうかん", source: getOptimizedProfileAvatarSource("crown") },
  { id: "donut", label: "ドーナツ", source: getOptimizedProfileAvatarSource("donut") },
  { id: "music-note", label: "おんぷ", source: getOptimizedProfileAvatarSource("music-note") },
  { id: "ramen", label: "ラーメン", source: getOptimizedProfileAvatarSource("ramen") },
  { id: "space-bunny", label: "うさぎ", source: getOptimizedProfileAvatarSource("space-bunny") },
  { id: "pixel-ghost", label: "おばけ", source: getOptimizedProfileAvatarSource("pixel-ghost") },
  { id: "firebird", label: "ほのお", source: getOptimizedProfileAvatarSource("firebird") },
  { id: "magic-slime", label: "スライム", source: getOptimizedProfileAvatarSource("magic-slime") },
  { id: "daruma", label: "だるま", source: getOptimizedProfileAvatarSource("daruma") },
  { id: "ice-wolf", label: "こおり狼", source: getOptimizedProfileAvatarSource("ice-wolf") },
  { id: "dj-penguin", label: "ペンギン", source: getOptimizedProfileAvatarSource("dj-penguin") },
  { id: "samurai-cat", label: "さむらい", source: getOptimizedProfileAvatarSource("samurai-cat") },
  { id: "nebula-jellyfish", label: "くらげ", source: getOptimizedProfileAvatarSource("nebula-jellyfish") },
  { id: "treasure-chest", label: "たからばこ", source: getOptimizedProfileAvatarSource("treasure-chest") },
  { id: "strawberry-dragon", label: "いちご竜", source: getOptimizedProfileAvatarSource("strawberry-dragon") },
  { id: "gamer-frog", label: "かえる", source: getOptimizedProfileAvatarSource("gamer-frog") },
  { id: "bubble-tea", label: "タピオカ", source: getOptimizedProfileAvatarSource("bubble-tea") },
  { id: "steampunk-octopus", label: "タコ", source: getOptimizedProfileAvatarSource("steampunk-octopus") },
  { id: "thunder-wolf", label: "かみなり狼", source: getOptimizedProfileAvatarSource("thunder-wolf") },
  { id: "sleepy-sheep", label: "ひつじ", source: getOptimizedProfileAvatarSource("sleepy-sheep") },
] as const;
export type ProfileAvatarId = (typeof PROFILE_AVATAR_OPTIONS)[number]["id"];

export const CFOP_PHASES: Array<{ phase: CfopPhase; label: string }> = [
  { phase: "cross", label: "Cross" },
  { phase: "f2l", label: "F2L" },
  { phase: "oll", label: "OLL" },
  { phase: "pll", label: "PLL" },
];

export const F2L_PAIR_PHASES: Array<{ phase: F2lPairPhase; label: string }> = [
  { phase: "pair1", label: "ペア1" },
  { phase: "pair2", label: "ペア2" },
  { phase: "pair3", label: "ペア3" },
  { phase: "pair4", label: "ペア4" },
];

export const TIMER_MODES: Array<{ mode: SolveMode; label: string }> = [
  { mode: "normal", label: "通常" },
  { mode: "cfop_split", label: "CFOP Split" },
  { mode: "cross_practice", label: "Cross" },
  { mode: "f2l_practice", label: "F2L" },
  { mode: "f2l_pair_split", label: "F2L ペア" },
];
