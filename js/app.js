import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  collectionGroup,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  writeBatch,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ⬇️ 관리자 이메일 입력란: 백업 생성/수정/삭제 권한을 가진 계정의 이메일입니다.
// 나중에 이메일이 바뀌면 이 값만 바꾸면 되는데, Firestore 콘솔의 규칙(firestore.rules)에
// 있는 같은 이름의 "관리자 이메일 입력란" 값도 반드시 똑같이 바꿔야 합니다 — 이 값은
// 화면에 버튼을 보여줄지만 결정하고, 실제 쓰기 권한 통제는 규칙 쪽이 하기 때문입니다.
const ADMIN_EMAIL = "ae0niandreams@gmail.com"; // 관리자 이메일 입력란

// ⬇️ 필터용 태그 입력란: 여기 적은 이름들이 태그 버튼으로 나타납니다.
// 순서를 바꾸거나 문자열을 추가/삭제하면 그대로 반영돼요 (배포만 다시 하면 됩니다).
const TAG_OPTIONS = ["퍼블트", "츄야윤", "츄앤명"];
const PUBLT_TAG = "퍼블트"; // 이 태그가 붙은 카드에만 우측 상단에 "P" 뱃지를 표시합니다.

const NO_TAG_FILTER_VALUE = "__no_tag__"; // 필터에서 "태그 없음"을 고르면 쓰이는 값

// ---------- 엘리먼트 참조 ----------
const loadingView = document.getElementById("loading-view");
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const themeToggleBtns = document.querySelectorAll(".theme-toggle-btn");
const notifBellBtns = document.querySelectorAll(".notif-bell-btn");
const notifBellDots = document.querySelectorAll(".notif-bell-dot");
const notifBackdrop = document.getElementById("notif-backdrop");
const notifPanel = document.getElementById("notif-panel");
const notifPanelList = document.getElementById("notif-panel-list");
const notifPanelEmpty = document.getElementById("notif-panel-empty");

// X 백업 / 카카오톡 백업 / SumOne 전환용 우측 사이드바. 평소엔 숨겨져
// 있다가 헤더의 메뉴(☰) 버튼을 누르면 열립니다(아래 "사이드바 열기/닫기" 참고).
const appSidebar = document.getElementById("app-sidebar");
const sidebarCloseBtn = document.getElementById("sidebar-close-btn");
const sidebarXBtn = document.getElementById("sidebar-x-btn");
const sidebarKakaoBtn = document.getElementById("sidebar-kakao-btn");
const sidebarSumoneBtn = document.getElementById("sidebar-sumone-btn");
const sidebarHelpBtn = document.getElementById("sidebar-help-btn");
const appSidebarAdminBadge = document.getElementById("app-sidebar-admin-badge");
const sidebarDdayText = document.getElementById("sidebar-dday-text");
const sidebarLatestRecord = document.getElementById("sidebar-latest-record");
const sidebarLatestRecordDate = document.getElementById("sidebar-latest-record-date");
const sidebarLatestComment = document.getElementById("sidebar-latest-comment");
const sidebarLatestCommentDate = document.getElementById("sidebar-latest-comment-date");
const sidebarMenuBtns = document.querySelectorAll(".sidebar-menu-btn");
const kakaoAppView = document.getElementById("kakao-app-view");
const sumoneAppView = document.getElementById("sumone-app-view");

const sortToggleBtn = document.getElementById("sort-toggle-btn");
const tagFilterDropdown = document.getElementById("tag-filter-dropdown");
const tagFilterDropdownBtn = document.getElementById("tag-filter-dropdown-btn");
const tagFilterDropdownLabel = document.getElementById("tag-filter-dropdown-label");
const tagFilterDropdownMenu = document.getElementById("tag-filter-dropdown-menu");
const cardGrid = document.getElementById("card-grid");
const emptyState = document.getElementById("empty-state");

const detailModal = document.getElementById("detail-modal");
const detailThread = document.getElementById("detail-thread");
const detailCloseBtn = document.getElementById("detail-close-btn");
const detailDeleteBtn = document.getElementById("detail-delete-btn");
const detailAppendBtn = document.getElementById("detail-append-btn");
const detailEditBtn = document.getElementById("detail-edit-btn");

const tweetCommentPanel = document.getElementById("tweet-comment-panel");
const tweetCommentPanelBackBtn = document.getElementById("tweet-comment-panel-back-btn");
const tweetCommentPanelExcerptBtn = document.getElementById("tweet-comment-panel-excerpt-btn");
const tweetCommentPanelActionBtn = document.getElementById("tweet-comment-panel-action-btn");
const tweetCommentPanelDeleteBtn = document.getElementById("tweet-comment-panel-delete-btn");
const tweetCommentPanelBody = document.getElementById("tweet-comment-panel-body");

const newCardBtn = document.getElementById("new-card-btn");
const newCardModal = document.getElementById("new-card-modal");
const newCardCloseBtn = document.getElementById("new-card-close-btn");
const newCardSaveBtn = document.getElementById("new-card-save-btn");
const appendModeLabel = document.getElementById("append-mode-label");
const tagOptionsContainer = document.getElementById("tag-options");
const importTextarea = document.getElementById("import-textarea");
const importParseBtn = document.getElementById("import-parse-btn");
const importError = document.getElementById("import-error");
const addEmptyMessageBtn = document.getElementById("add-empty-message-btn");
const editableRows = document.getElementById("editable-rows");

let currentDetailCardId = null;
let currentDetailData = null;
// 대화창이 열려 있을 때 휴대폰의 뒤로가기를 누르면 사이트를 나가는 대신 대화창만
// 닫히도록, 열 때 히스토리 항목을 하나 쌓아둡니다 (아래 openDetail/leaveDetailModal 참고).
let detailHistoryPushed = false;
// 창을 닫기 버튼/바깥 클릭으로 닫을 때는, 열 때 쌓아둔 히스토리 항목을 정리하려고 코드가 직접
// history.back()을 부릅니다. 그 결과로 뜨는 popstate는 사용자가 뒤로가기를 누른 게 아니라서
// popstate 핸들러가 무시해야 하는데, 안 그러면 "이미지 뷰어를 X로 닫았더니 그 밑에 열려 있던
// 대화창까지 꺼지는" 문제가 생깁니다(뷰어는 이미 닫혔으니 핸들러가 다음 레이어인 대화창을
// 닫아버림). 직접 부른 history.back() 횟수를 세어뒀다가 그만큼의 popstate를 건너뜁니다.
let pendingProgrammaticBacks = 0;
function programmaticHistoryBack() {
  pendingProgrammaticBacks += 1;
  history.back();
}
// 카카오톡/SumOne 카드 상세도 X 대화창(detailHistoryPushed)과 같은 방식: 열 때 히스토리를
// 하나 쌓아서, 폰의 뒤로가기 한 번에 사이트를 나가는 대신 카드 상세만 닫히게 합니다.
let kakaoDetailHistoryPushed = false;
let sumoneDetailHistoryPushed = false;
let editingMessages = []; // 새 대화 추가 모달에서 편집 중인 메시지 배열
// index -> { avatarInput, preview }. 프로필 사진을 바꾸면 같은 닉네임을 쓰는
// 아래쪽 메시지들에도 바로 반영해야 하는데, renderEditableRows() 전체를 다시
// 그리면 지금 입력 중인 칸이 포커스를 잃어버려서, 다른 행의 엘리먼트를 직접
// 찾아갈 수 있도록 렌더링할 때마다 참조를 담아둡니다.
let editRowAvatarEls = [];
let editingTags = []; // 새 대화 추가 모달에서 편집 중인 카드 태그 배열
let appendTargetCardId = null; // 설정되어 있으면 "새 카드 생성"이 아니라 이 카드에 이어붙임
let editTargetCardId = null; // 설정되어 있으면 이 카드의 메시지 전체를 편집 내용으로 교체
let loadedCards = []; // 홈 화면에 로드된 카드 목록 (정렬/필터 전환 시 재요청 없이 재사용)
let sortDirection = "desc"; // "desc" = 최신순, "asc" = 오래된순
let filterTag = ""; // 빈 문자열이면 전체 태그
let isAdmin = false;

// ---------- 알림 상태 ----------
let currentUid = null;
let cardSeenMap = new Map(); // "section:cardId" -> 언제까지 확인했는지(ms)
let targetSeenMap = new Map(); // "section:cardId:targetKey:type" -> 언제까지 확인했는지(ms)
let notifEntriesCache = []; // { section, cardId, targetKey, role, type, createdAt }[]
let currentTweetComments = new Map(); // messageKey -> { user?: [{id,type,text}], admin?: [{id,type,text}] } (상세보기 열 때마다 다시 불러옴)
// 코멘트 패널(우측 보기/좌측 작성)의 현재 상태.
// mode: "view"(보기) | "edit"(기존 코멘트 수정) | "compose"(새 코멘트 작성)
let tweetCommentPanelState = null;
// 코멘트 작성/수정 중인 블록 목록. [{type:"text", text} | {type:"image", url}]
// 순서대로 나열되며, 저장 시 이 배열이 그대로 entry.content가 됩니다.
let commentComposeBlocks = [];

// "메시지 키(트윗은 commentKey, 카카오는 msgIndex 문자열)" -> 그 메시지의 원본
// 텍스트. 코멘트 작성/보기 중 왼쪽 스레드에서 드래그로 고른 문구를 강조 표시할 때,
// 이미 강조 표시가 적용된 뒤에도(=텍스트가 여러 span으로 쪼개진 뒤에도) 원본
// 문자열을 기준으로 다시 계산할 수 있도록 따로 들고 있습니다.
let tweetOriginalTextByKey = new Map();
let kakaoOriginalTextByKey = new Map();

// ---------- 야간 모드 ----------
// Lucide(lucide.dev, MIT 라이선스) 아이콘의 SVG를 그대로 가져다 씁니다.
// stroke="currentColor"라 버튼의 글자색(테마에 따라 자동으로 바뀜)을 그대로 따라갑니다.
const SUN_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
const MOON_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
const PIN_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
const PENCIL_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.986L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>`;
// 버튼 배경 자체가 반투명하게 채워져 있어(css의 --comment-btn-bg) 아이콘은 단순한
// currentColor 아웃라인 하나로 충분합니다 (색은 .image-comment-btn의 color: var(--bg)를 따릅니다).
const MESSAGE_SQUARE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
const PLUS_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`;
// 코멘트 이미지 블록의 여러 장 넘겨보기용 화살표.
const CHEVRON_LEFT_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
const CHEVRON_RIGHT_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;
// 코멘트 편집 중 블록 순서를 드래그로 바꿀 때 잡는 손잡이 아이콘.
const GRIP_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>`;

// ---------- 트윗 코멘트 아이콘 (lucide.dev, MIT 라이선스 아이콘을 참고해 그렸습니다) ----------
// 말풍선 모양 배경(우측 "보기" 버튼의 바탕)으로 씁니다. fill로 채워 넣는 용도라 stroke는 없습니다.
const MESSAGE_CIRCLE_BUBBLE_FILL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" fill="currentColor"/></svg>`;
// 코멘트 종류 3가지 중 하나: message-circle (관리자용 선택지)
const MESSAGE_CIRCLE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>`;
// 코멘트 종류 3가지 중 하나: wine (관리자가 아닌 사용자의 코멘트는 항상 이 아이콘으로 저장됩니다)
const WINE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22h8"/><path d="M7 10h10"/><path d="M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z"/></svg>`;
// 코멘트 종류 3가지 중 하나: coffee (관리자용 선택지)
const COFFEE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>`;
// SumOne 전용 네 번째 종류: message-circle-heart. 코멘트가 아니라 "해당 기록의 부가
// 내용"을 담는 용도라서, 다른 종류처럼 말풍선 모양 버튼 + 아이콘이 아니라 코멘트 작성
// 버튼과 같은 크기의 선(라인) 아이콘 버튼(빨간색)으로 가장 왼쪽에 놓입니다.
// 관리자만 작성할 수 있고(코멘트 작성 창에서만 선택지에 나옴), 열람은 누구나 합니다.
const NOTE_COMMENT_TYPE = "message-circle-heart";
const MESSAGE_CIRCLE_HEART_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M12 15.2 8.7 12a2 2 0 0 1 2.9-2.8l.4.4.4-.4a2 2 0 0 1 2.9 2.8Z"/></svg>`;
// 좌측 "코멘트 작성" 버튼 아이콘. 다른 message-circle류 아이콘과 달리 말풍선 꼬리가
// 반대쪽(오른쪽)을 향하도록 전체를 좌우 반전했습니다 (십자가는 대칭이라 모양이 그대로 유지됨).
const MESSAGE_CIRCLE_PLUS_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: scaleX(-1);"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>`;
// 프사 좌측 하단 "좋아요" 하트. 기본은 선(테두리)만 있고, 눌러서 찜하면
// CSS(.message-like-btn.liked)가 fill을 채워 꽉 찬 하트로 바꿉니다.
const HEART_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;

// 앱 설명란 토글(접기/펼치기) 블록의 "펼침" 아이콘. "접힘" 쪽은 위에 이미 있는
// CHEVRON_RIGHT_ICON_SVG를 그대로 씁니다.
const CHEVRON_DOWN_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;

// ---------- 앱 설명란에 글 중간중간 넣을 수 있는 아이콘들 ----------
// 헤더의 알림/로그아웃 아이콘은 HTML에 바로 박혀 있어서 여기서 따로
// 상수로 둡니다(앱 다른 곳 아이콘과 똑같은 모양을 재사용).
const BELL_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>`;
const LOG_OUT_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`;
const INFO_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`;
const HELP_CIRCLE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`;
const STAR_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>`;
const CHECK_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
const X_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const ALERT_TRIANGLE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;
const SMILE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/></svg>`;
const THUMBS_UP_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>`;
// 아래는 이 사이트 다른 곳에서 이미 쓰이고 있지만 아이콘 삽입 목록엔
// 없었던 아이콘들을 위해 새로 상수로 뺀 것들입니다(원래 자리엔 그대로
// 있는 인라인 SVG와 모양이 같습니다).
const MENU_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/></svg>`;
const BACK_ARROW_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`;
const IMAGE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`;
const X_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;
const KAKAO_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.477 3 2 6.463 2 10.74c0 2.72 1.822 5.11 4.573 6.478-.201.75-.727 2.72-.833 3.142-.13.522.19.516.402.375.166-.11 2.638-1.79 3.708-2.52.696.103 1.417.157 2.15.157 5.523 0 10-3.463 10-7.632C22 6.463 17.523 3 12 3Z"/></svg>`;
const SUMONE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c6.23-.05 7.87-5.57 7.5-10-.36-4.34-3.95-9.96-7.5-10-3.55.04-7.14 5.66-7.5 10-.37 4.43 1.27 9.95 7.5 10z"/></svg>`;

// 아이콘 삽입 팝업에 나열할 목록. 아이콘의 "의미"를 글로 설명하고 싶을 때
// 쓰라고 만든 기능이라, 이 사이트에서 실제로 쓰이는 아이콘을 전부 넣고
// (코멘트 종류, 헤더/사이드바 아이콘, 섹션 로고 등), 일반적인 문서
// 작성용 아이콘 몇 개를 더했습니다.
const APP_INFO_ICON_CHOICES = [
  { id: "message-circle", label: "말풍선", svg: MESSAGE_CIRCLE_ICON_SVG },
  { id: "coffee", label: "커피", svg: COFFEE_ICON_SVG },
  { id: "wine", label: "와인", svg: WINE_ICON_SVG },
  { id: "heart", label: "하트", svg: HEART_ICON_SVG },
  { id: "bell", label: "알림종", svg: BELL_ICON_SVG },
  { id: "log-out", label: "로그아웃", svg: LOG_OUT_ICON_SVG },
  { id: "message-circle-plus", label: "코멘트 작성", svg: MESSAGE_CIRCLE_PLUS_ICON_SVG },
  { id: "message-circle-heart", label: "부가 기록", svg: MESSAGE_CIRCLE_HEART_ICON_SVG },
  { id: "menu", label: "메뉴", svg: MENU_ICON_SVG },
  { id: "plus", label: "추가", svg: PLUS_ICON_SVG },
  { id: "pencil", label: "연필(수정)", svg: PENCIL_ICON_SVG },
  { id: "pin", label: "고정", svg: PIN_ICON_SVG },
  { id: "image", label: "이미지", svg: IMAGE_ICON_SVG },
  { id: "sun", label: "해(라이트 모드)", svg: SUN_ICON_SVG },
  { id: "moon", label: "달(다크 모드)", svg: MOON_ICON_SVG },
  { id: "x-logo", label: "X(트위터)", svg: X_LOGO_SVG },
  { id: "kakao-logo", label: "카카오톡", svg: KAKAO_LOGO_SVG },
  { id: "sumone-logo", label: "SumOne", svg: SUMONE_LOGO_SVG },
  { id: "back-arrow", label: "뒤로가기", svg: BACK_ARROW_ICON_SVG },
  { id: "chevron-left", label: "화살표(왼쪽)", svg: CHEVRON_LEFT_ICON_SVG },
  { id: "chevron-right", label: "화살표(접힘)", svg: CHEVRON_RIGHT_ICON_SVG },
  { id: "chevron-down", label: "화살표(펼침)", svg: CHEVRON_DOWN_ICON_SVG },
  { id: "info", label: "정보", svg: INFO_ICON_SVG },
  { id: "help-circle", label: "물음표", svg: HELP_CIRCLE_ICON_SVG },
  { id: "star", label: "별", svg: STAR_ICON_SVG },
  { id: "check", label: "체크", svg: CHECK_ICON_SVG },
  { id: "x", label: "엑스", svg: X_ICON_SVG },
  { id: "alert-triangle", label: "주의", svg: ALERT_TRIANGLE_ICON_SVG },
  { id: "smile", label: "웃음", svg: SMILE_ICON_SVG },
  { id: "thumbs-up", label: "좋아요", svg: THUMBS_UP_ICON_SVG },
];

// 코멘트에 저장된 type 문자열로 어떤 아이콘을 보여줄지 결정합니다.
const COMMENT_TYPE_ICONS = {
  "message-circle": MESSAGE_CIRCLE_ICON_SVG,
  wine: WINE_ICON_SVG,
  coffee: COFFEE_ICON_SVG,
  [NOTE_COMMENT_TYPE]: MESSAGE_CIRCLE_HEART_ICON_SVG,
};

function getEffectiveTheme() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeIcon() {
  // 어두운 상태일 땐 "누르면 밝아짐"을 뜻하는 해 아이콘을, 밝은 상태일 땐 달 아이콘을 보여줍니다.
  const svg = getEffectiveTheme() === "dark" ? SUN_ICON_SVG : MOON_ICON_SVG;
  themeToggleBtns.forEach((btn) => { btn.innerHTML = svg; });
}

let themeFadeTimer = null;
themeToggleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const next = getEffectiveTheme() === "dark" ? "light" : "dark";
    const root = document.documentElement;
    const applyTheme = () => {
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("memories-theme", next);
      } catch (e) {
        // 저장 실패해도(사생활 보호 모드 등) 이번 방문 동안은 계속 적용됩니다.
      }
      applyThemeIcon();
    };
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      applyTheme();
    } else if (document.startViewTransition) {
      // 화면 전체(상단바와 아래 본문 모두)를 "이전 화면 → 새 화면" 한 장으로 겹쳐서 같은 속도로 서서히
      // 바꿉니다(css/style.css의 ::view-transition 규칙이 속도를 정함). 요소마다 따로 색을 바꾸지 않아서
      // 상단바와 본문이 어긋나 보이지 않습니다.
      document.startViewTransition(applyTheme);
    } else {
      // 이 기능이 없는 브라우저: 전환하는 순간에만 theme-fading 클래스를 붙여서 색을 서서히 바꿉니다.
      root.classList.add("theme-fading");
      clearTimeout(themeFadeTimer);
      themeFadeTimer = setTimeout(() => root.classList.remove("theme-fading"), 350);
      applyTheme();
    }
  });
});

applyThemeIcon();

// ---------- 유틸 ----------
function safeImgSrc(url) {
  if (typeof url === "string" && /^https?:\/\//.test(url.trim())) {
    return url.trim();
  }
  return "";
}

// 트윗의 images 필드를 항상 {url, comment} 형태로 맞춰줍니다.
// 북마클릿이 캡처한 값이나 예전에 저장된 카드는 문자열 배열(["url", ...])이라
// 그런 경우엔 comment를 빈 문자열로 채워서 통일합니다.
function normalizeImages(images) {
  if (!Array.isArray(images)) return [];
  return images
    .map((img) => {
      if (typeof img === "string") return { url: img, comment: "" };
      if (img && typeof img === "object") return { url: img.url || "", comment: img.comment || "" };
      return { url: "", comment: "" };
    })
    .filter((img) => img.url);
}

// 트윗 코멘트는 messages 배열과 분리된 하위 컬렉션(tweetComments)에 저장되는데,
// 그 문서 ID로 쓸 "이 트윗을 가리키는 안정적인 값"이 필요합니다. 북마클릿으로
// 가져온 트윗은 고유 id가 있어 그대로 씁니다. id가 없는(직접 입력한) 트윗은
// 아이디/날짜/본문/순서로 만든 해시를 대신 씁니다 — 나중에 그 트윗의 본문을
// 고치면 해시가 바뀌어 코멘트 연결이 끊길 수 있다는 점은 감안해주세요.
function simpleHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

function getMessageCommentKey(msg, index) {
  if (msg.id) return msg.id;
  return "gen_" + simpleHash(`${msg.handle}|${msg.dateDisplay}|${msg.text}|${index}`);
}

// 트윗 코멘트는 한 트윗에 여러 개가 쌓일 수 있어서, 각 코멘트마다 구분용 id가 필요합니다.
function genCommentId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// "이어서 추가" 시 이미 있는 트윗과 겹치는지 판단합니다.
// id가 둘 다 있으면 id로 비교(북마클릿이 넣어준 트윗 고유 ID라 가장 정확함),
// 하나라도 id가 없으면(수동 추가 등) 아이디/날짜/본문이 같은지로 대신 판단합니다.
function isDuplicateMessage(a, b) {
  if (a.id && b.id) return a.id === b.id;
  return a.handle === b.handle && a.dateDisplay === b.dateDisplay && a.text === b.text;
}

function toDateSort(display) {
  // 끝의 온점(0000.00.00.)은 있어도 없어도 인식합니다.
  const m = String(display || "").trim().match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})\.?$/);
  if (!m) return "";
  return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
}

function escapeForAttr(str) {
  return String(str || "").replace(/"/g, "&quot;");
}

// X(트위터) 프로필 사진 주소는 타임라인에서 줄인 작은 버전(..._normal.jpg는 48x48px,
// _bigger는 73x73px 등)인 경우가 많은데, 북마클릿이 그 주소를 그대로 저장해서 화면에서
// 흐려 보였습니다. 같은 사진의 400x400 버전 주소(..._400x400.jpg)로 바꿔서 보여줍니다.
// 저장된 주소 자체는 건드리지 않고 보여줄 때만 바꾸기 때문에 예전 카드에도 그대로
// 적용됩니다. 트위터 프로필 사진 주소가 아니거나 이미 크기 표시가 없는 주소는 그대로 둡니다.
function upgradeTwitterAvatarUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname !== "pbs.twimg.com") return url;
    const m = u.pathname.match(/^(\/profile_images\/.+)_(?:normal|bigger|mini|reasonably_small)(\.[A-Za-z0-9]+)$/);
    if (!m) return url;
    u.pathname = m[1] + "_400x400" + m[2];
    return u.toString();
  } catch (e) {
    return url;
  }
}

function avatarImg(src, alt, className) {
  const img = document.createElement("img");
  img.className = className || "avatar";
  img.alt = alt || "";
  img.referrerPolicy = "no-referrer";
  const original = safeImgSrc(src);
  const upgraded = original ? upgradeTwitterAvatarUrl(original) : "";
  img.src = upgraded || fallbackAvatarDataUri();
  // 큰 버전을 못 불러오면(주소가 없는 경우 등) 저장된 원래 주소로, 그것도 안 되면 기본 이미지로.
  let triedOriginal = !upgraded || upgraded === original;
  img.onerror = () => {
    if (!triedOriginal) {
      triedOriginal = true;
      img.src = original;
      return;
    }
    img.onerror = null;
    img.src = fallbackAvatarDataUri();
  };
  return img;
}

function fallbackAvatarDataUri() {
  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" rx="24" fill="%23cbd2d9"/></svg>'
        .replaceAll("%23", "#")
    )
  );
}

// ---------- 인증 ----------
// 로그인 여부 확인이 너무 빨리 끝나면 로딩 화면(이미지 애니메이션 등)이
// 한 프레임 반짝이고 사라지는 것처럼 보일 수 있어서, 페이지가 열린 뒤
// 최소 1초는 로딩 화면이 보이도록 보장합니다. 기준 시각(window.__pageLoadStart)은
// index.html의 아무것도 기다리지 않는 스크립트에서 미리 재둔 값입니다.
const MIN_LOADING_MS = 1000;
onAuthStateChanged(auth, (user) => {
  const elapsed = Date.now() - (window.__pageLoadStart || Date.now());
  const remaining = Math.max(0, MIN_LOADING_MS - elapsed);
  setTimeout(() => {
    // 로그인 여부 확인이 끝났으니(로딩 화면이 뜬 목적이 끝남) 로딩 화면을 숨기고,
    // 아래에서 로그인 폼 또는 앱 화면 중 맞는 쪽을 보여줍니다.
    loadingView.hidden = true;
    if (user) {
      loginView.hidden = true;
      appSidebar.hidden = false;
      appSidebar.classList.remove("open"); // 로그인 직후엔 항상 닫힌 채로 시작
      switchSection("x");
      isAdmin = user.email === ADMIN_EMAIL;
      applyAdminUI();
      currentUid = user.uid;
      if (!isAdmin) recordVisit(user);
      loadCards();
      loadSeenMaps().then(loadNotifEntries).then(() => {
        // 카드 목록이 이미 그려졌을 수 있어서(위 loadCards가 비동기라 순서가
        // 겹칠 수 있음), 알림 데이터가 준비된 뒤 한 번 더 그려서 새 코멘트
        // 점이 처음부터 제대로 보이게 합니다.
        renderCardGrid();
        if (sumoneCardsLoaded) renderSumoneCardGrid();
        if (kakaoCardsLoaded) renderKakaoCardGrid();
      });
    } else {
      loginView.hidden = false;
      appView.hidden = true;
      kakaoAppView.hidden = true;
      sumoneAppView.hidden = true;
      appSidebar.hidden = true;
      appSidebar.classList.remove("open");
      isAdmin = false;
      currentUid = null;
      cardSeenMap = new Map();
      targetSeenMap = new Map();
      stopNotifListeners();
      notifEntriesCache = [];
      updateNotifBellDots();
      closeNotifPanel();
    }
  }, remaining);
});

// 관리자만 백업 생성/수정/삭제 가능. 화면에서 버튼을 숨기는 건 UX일 뿐이고,
// 실제 권한 통제는 Firestore 보안 규칙(firestore.rules)이 해요.
function applyAdminUI() {
  appSidebarAdminBadge.hidden = !isAdmin;
  newCardBtn.hidden = !isAdmin;
  detailDeleteBtn.hidden = !isAdmin;
  detailAppendBtn.hidden = !isAdmin;
  detailEditBtn.hidden = !isAdmin;
  kakaoNewCardBtn.hidden = !isAdmin;
  kakaoDetailEditBtn.hidden = !isAdmin;
  kakaoDetailDeleteBtn.hidden = !isAdmin;
  sumoneNewCardBtn.hidden = !isAdmin;
  sumoneOcrAllBtn.hidden = !isAdmin;
  sumoneDetailEditBtn.hidden = !isAdmin;
  sumoneDetailDeleteBtn.hidden = !isAdmin;
  galleryManageBtn.hidden = !isAdmin;
  document.getElementById("sidebar-visit-log").hidden = !isAdmin;
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.hidden = true;
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    loginForm.reset();
  } catch (err) {
    loginError.textContent = "이메일 또는 비밀번호가 올바르지 않아요.";
    loginError.hidden = false;
  }
});

// 로그아웃 버튼은 사이드바 맨 윗줄(오른쪽)에 하나만 있습니다.
document.getElementById("sidebar-logout-btn").addEventListener("click", () => signOut(auth));

// ---------- 홈: 카드 목록 ----------
async function loadCards() {
  const q = query(collection(db, "cards"), orderBy("firstDateSort", "desc"));
  const snapshot = await getDocs(q);
  loadedCards = snapshot.docs.map((docSnap) => ({ id: docSnap.id, data: docSnap.data() }));
  renderCardGrid();
  renderSidebarLatestRecord();
}

// 사이드바 "가장 최근 기록"(관리자 전용): loadedCards의 모든 메시지를
// 통틀어 날짜(dateSort)가 가장 늦은 메시지 하나를 찾아 그 dateDisplay를
// 보여줍니다. 카드의 마지막 메시지가 항상 가장 최근이라고 가정하지 않고
// (수동 추가 등으로 순서가 어긋날 수 있어서) 메시지 전체를 비교합니다.
function renderSidebarLatestRecord() {
  if (!isAdmin) {
    sidebarLatestRecord.hidden = true;
    return;
  }
  let bestSort = "";
  let bestDisplay = "";
  loadedCards.forEach(({ data }) => {
    (data.messages || []).forEach((m) => {
      const sort = m.dateSort || toDateSort(m.dateDisplay);
      if (sort && sort > bestSort) {
        bestSort = sort;
        bestDisplay = m.dateDisplay || "";
      }
    });
  });
  if (!bestDisplay) {
    sidebarLatestRecord.hidden = true;
    return;
  }
  sidebarLatestRecordDate.textContent = bestDisplay;
  sidebarLatestRecord.hidden = false;
}

// createdAt(ms 타임스탬프)을 "0000.00.00." 형식으로 바꿉니다.
function formatDotDate(ms) {
  const d = new Date(ms);
  const pad2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}.`;
}

// 사이드바 "최근 코멘트 작성"(관리자 전용): notifEntriesCache(X/카카오/SumOne
// 코멘트를 전부 모아둔 캐시, loadNotifEntries에서 채워짐) 중 wine을 뺀
// message-circle/coffee(관리자가 쓰는 종류) 코멘트에서 가장 최근
// createdAt을 찾습니다. notifEntriesCache가 다시 불러와질 때마다(로그인
// 시, 알림창을 열 때) 같이 다시 계산되도록 loadNotifEntries 끝에서 부릅니다.
function renderSidebarLatestComment() {
  if (!isAdmin) {
    sidebarLatestComment.hidden = true;
    return;
  }
  let bestCreatedAt = 0;
  notifEntriesCache.forEach((entry) => {
    // 코멘트(message-circle/coffee)만 셉니다. wine(상대 코멘트)과 SumOne의
    // 부가 기록(message-circle-heart, 코멘트가 아님)은 뺍니다.
    if (entry.type !== "message-circle" && entry.type !== "coffee") return;
    if (entry.createdAt > bestCreatedAt) bestCreatedAt = entry.createdAt;
  });
  if (!bestCreatedAt) {
    sidebarLatestComment.hidden = true;
    return;
  }
  sidebarLatestCommentDate.textContent = formatDotDate(bestCreatedAt);
  sidebarLatestComment.hidden = false;
}

// 태그 필터: lookbook(aeoniandreams/lookbook)의 커스텀 정렬 드롭다운과 같은
// 방식(버튼 + 절대배치 목록, 클릭으로 열고 닫음)을 이 사이트 색상에 맞춰
// 옮겨왔습니다. TAG_OPTIONS 고정 목록을 그대로 보여줍니다.
function renderTagFilterOptions() {
  tagFilterDropdownMenu.innerHTML = "";
  const options = [
    { value: "", label: "전체 태그" },
    ...TAG_OPTIONS.map((t) => ({ value: t, label: t })),
    { value: NO_TAG_FILTER_VALUE, label: "태그 없음" },
  ];
  options.forEach((opt) => {
    const li = document.createElement("li");
    li.className = "tag-filter-dropdown-option";
    li.textContent = opt.label;
    li.dataset.value = opt.value;
    li.setAttribute("role", "option");
    const isActive = opt.value === filterTag;
    li.classList.toggle("active", isActive);
    li.setAttribute("aria-selected", String(isActive));
    li.addEventListener("click", () => {
      filterTag = opt.value;
      tagFilterDropdownLabel.textContent = opt.label;
      tagFilterDropdownMenu.querySelectorAll(".tag-filter-dropdown-option").forEach((o) => {
        o.classList.toggle("active", o === li);
        o.setAttribute("aria-selected", String(o === li));
      });
      closeTagFilterDropdown();
      renderCardGrid();
    });
    tagFilterDropdownMenu.appendChild(li);
  });
  const current = options.find((o) => o.value === filterTag);
  tagFilterDropdownLabel.textContent = current ? current.label : "전체 태그";
}
renderTagFilterOptions();

function closeTagFilterDropdown() {
  tagFilterDropdownMenu.classList.add("hidden");
  tagFilterDropdown.classList.remove("open");
  tagFilterDropdownBtn.setAttribute("aria-expanded", "false");
}
tagFilterDropdownBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const willOpen = tagFilterDropdownMenu.classList.contains("hidden");
  tagFilterDropdownMenu.classList.toggle("hidden", !willOpen);
  tagFilterDropdown.classList.toggle("open", willOpen);
  tagFilterDropdownBtn.setAttribute("aria-expanded", String(willOpen));
});
// 캡처 단계 + stopPropagation: 사이드바 바깥 클릭과 같은 이유로, 열려있는
// 채로 바깥(카드 등)을 클릭하면 그 클릭이 카드까지 도달해 카드가 함께
// 열리는 걸 막습니다.
document.addEventListener(
  "click",
  (e) => {
    if (tagFilterDropdownMenu.classList.contains("hidden")) return;
    if (tagFilterDropdown.contains(e.target)) return;
    e.stopPropagation();
    closeTagFilterDropdown();
  },
  true
);

// ---------- 상단바 검색 ----------
// X/카카오톡/SumOne 세 화면의 상단바에 각각 검색창이 하나씩 있고(.header-search-input), 검색어도
// 화면마다 따로입니다(한 화면에서 입력한 검색어가 다른 화면에는 적용되지 않음). 검색어가 들어 있는
// 대화의 카드만 목록에 남기며, 카드 안 어디에 들어 있는지는 따로 표시하지 않습니다. 대소문자는
// 구분하지 않고 검색어 전체(띄어쓰기 포함)가 그대로 들어 있는 경우만 맞는 것으로 칩니다.
// 검색 대상: X/카카오톡은 대화 내용(각 메시지의 글)만, SumOne은 제목과 내용, 이미지 속 글(imageText, OCR로 읽어 저장한 것)입니다. 이름/아이디/태그,
// 이미지 설명, 나중에 달린 코멘트는 검색하지 않습니다.
const SEARCH_EMPTY_TEXT = "검색 결과가 없어요.";
const searchNeedles = { x: "", kakao: "", sumone: "" }; // 공백 정리·소문자 처리된 검색어, 빈 문자열이면 검색 중이 아님
const SEARCH_SECTION_BY_VIEW_ID = { "app-view": "x", "kakao-app-view": "kakao", "sumone-app-view": "sumone" };
function normalizeSearchText(value) {
  return String(value == null ? "" : value).normalize("NFC").toLowerCase();
}
function searchPartsMatch(section, parts) {
  const needle = searchNeedles[section];
  return parts.some((p) => typeof p === "string" && p && normalizeSearchText(p).includes(needle));
}
function xCardMatchesSearch(data) {
  if (!searchNeedles.x) return true;
  return searchPartsMatch("x", (data.messages || []).map((m) => m.text));
}
function kakaoCardMatchesSearch(data) {
  if (!searchNeedles.kakao) return true;
  return searchPartsMatch("kakao", (data.messages || []).map((m) => m.text));
}
function sumoneCardMatchesSearch(data) {
  if (!searchNeedles.sumone) return true;
  return searchPartsMatch("sumone", [data.title, data.content, data.imageText]);
}
function renderSectionGrid(section) {
  if (section === "x") renderCardGrid();
  else if (section === "kakao") {
    if (kakaoCardsLoaded) renderKakaoCardGrid();
  } else if (sumoneCardsLoaded) renderSumoneCardGrid();
}
// ---------- 검색어 형광펜 / 첫 검색어로 자동 스크롤 ----------
// 검색 중인 목록에서 카드를 열면(openDetail/openKakaoDetail/openSumoneDetail의 searchNeedle 인자),
// 그 카드 안의 검색어를 전부 파란 형광펜(.search-hit-mark)으로 칠하고, 화면을 가장 첫 검색어가 있는
// 곳으로 자동으로 옮겨줍니다. 그다음 검색어는 직접 스크롤해서 찾습니다.
// 글자 위치를 그대로 쓰려고 NFC로 정규화한 글에서 찾고(화면에서는 똑같이 보임), 소문자로 바꿨을 때
// 글자 수가 달라지는 드문 글자가 섞여 있으면 그 글은 형광펜을 생략합니다.
function setTextWithSearchMarks(el, text, needle) {
  const nfc = String(text == null ? "" : text).normalize("NFC");
  const lower = nfc.toLowerCase();
  if (!needle || lower.length !== nfc.length || !lower.includes(needle)) {
    el.textContent = text == null ? "" : text;
    return null;
  }
  el.textContent = "";
  let first = null;
  let cursor = 0;
  let idx = lower.indexOf(needle);
  while (idx !== -1) {
    if (idx > cursor) el.appendChild(document.createTextNode(nfc.slice(cursor, idx)));
    const mark = document.createElement("mark");
    mark.className = "search-hit-mark";
    mark.textContent = nfc.slice(idx, idx + needle.length);
    el.appendChild(mark);
    if (!first) first = mark;
    cursor = idx + needle.length;
    idx = lower.indexOf(needle, cursor);
  }
  if (cursor < nfc.length) el.appendChild(document.createTextNode(nfc.slice(cursor)));
  return first;
}
// threadEl 안의 textSelector 글들(대화 순서대로)에 형광펜을 칠하고, 가장 첫 형광펜을 돌려줍니다.
function markSearchInThread(threadEl, textSelector, needle) {
  if (needle) threadEl.dataset.searchNeedle = needle;
  else delete threadEl.dataset.searchNeedle;
  if (!needle) return null;
  let first = null;
  threadEl.querySelectorAll(textSelector).forEach((el) => {
    const mark = setTextWithSearchMarks(el, el.textContent, needle);
    if (mark && !first) first = mark;
  });
  return first;
}
// mark를 화면 가운데로 스크롤합니다. 이미지가 뒤늦게 자리를 잡으며 높이가 바뀌면 위치가 밀리므로,
// 사용자가 직접 스크롤/클릭하기 전까지(최대 2.5초)는 크기가 바뀔 때마다 다시 맞춥니다.
function scrollToSearchMark(mark, sizeWatchEl) {
  if (!mark) return;
  const go = () => mark.scrollIntoView({ block: "center" });
  go();
  let observer = null;
  let timer = null;
  const events = ["wheel", "touchstart", "pointerdown", "keydown"];
  const stop = () => {
    if (observer) observer.disconnect();
    clearTimeout(timer);
    events.forEach((t) => window.removeEventListener(t, stop, true));
  };
  if (typeof ResizeObserver === "function" && sizeWatchEl) {
    observer = new ResizeObserver(go);
    observer.observe(sizeWatchEl);
  }
  events.forEach((t) => window.addEventListener(t, stop, true));
  timer = setTimeout(stop, 2500);
}

// 검색어가 두 군데 이상이면 대화창 아래쪽 가운데에 "‹ 1/5 ›" 이동 버튼을 띄웁니다. 누르면 이전/다음
// 검색어로 부드럽게 스크롤하고, 지금 위치의 검색어만 진한 형광펜으로 표시합니다(.is-current-hit).
// 창(.modal-panel)이 스크롤되는 곳이라 맨 끝에 높이 0짜리 sticky 줄을 두고 그 안에 버튼을 띄웁니다.
// 상단바의 위/아래 화살표(코멘트 이동용)와는 별개입니다.
function attachSearchHitNav(modalEl, scopeEl, needle) {
  const panel = modalEl.querySelector(".modal-panel");
  if (!panel) return;
  const old = panel.querySelector(":scope > .search-hit-nav-wrap");
  if (old) old.remove();
  if (!needle) return;
  const getMarks = () => Array.from(scopeEl.querySelectorAll("mark.search-hit-mark"));
  // 이전에 붙여둔 "본문 다시 그림" 감시가 있으면 먼저 걷어냅니다(카드를 다시 열 때마다 새로 붙임).
  if (scopeEl._searchNavAbort) scopeEl._searchNavAbort.abort();
  scopeEl._searchNavAbort = null;
  const firstMarks = getMarks();
  if (firstMarks.length === 0) return;
  firstMarks[0].classList.add("is-current-hit");
  if (firstMarks.length < 2) return;

  const wrap = document.createElement("div");
  wrap.className = "search-hit-nav-wrap";
  const nav = document.createElement("div");
  nav.className = "search-hit-nav";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.setAttribute("aria-label", "이전 검색어");
  prevBtn.innerHTML = CHEVRON_LEFT_ICON_SVG;
  const count = document.createElement("span");
  count.className = "search-hit-nav-count";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.setAttribute("aria-label", "다음 검색어");
  nextBtn.innerHTML = CHEVRON_RIGHT_ICON_SVG;
  nav.append(prevBtn, count, nextBtn);
  wrap.appendChild(nav);
  panel.appendChild(wrap);

  let current = 0;
  const show = (scroll) => {
    const marks = getMarks();
    if (marks.length === 0) return;
    current = ((current % marks.length) + marks.length) % marks.length;
    marks.forEach((m, i) => m.classList.toggle("is-current-hit", i === current));
    count.textContent = current + 1 + "/" + marks.length;
    if (scroll) marks[current].scrollIntoView({ block: "center", behavior: "smooth" });
  };
  prevBtn.addEventListener("click", () => {
    current -= 1;
    show(true);
  });
  nextBtn.addEventListener("click", () => {
    current += 1;
    show(true);
  });
  show(false);
  // 코멘트 창을 열고 닫는 등으로 본문이 다시 그려져 지금 위치 표시가 풀리면 같은 번호로 다시 칠합니다.
  const abort = new AbortController();
  scopeEl._searchNavAbort = abort;
  scopeEl.addEventListener("search-marks-rebuilt", () => show(false), { signal: abort.signal });
}

// 빈 화면 문구: 카드는 있는데 검색 때문에 하나도 안 남았으면 검색 결과 없음 문구를, 아니면 원래
// 문구(HTML에 적어둔 것)를 보여줍니다.
function setEmptyStateText(el, searchMiss) {
  if (!el.dataset.defaultText) el.dataset.defaultText = el.textContent;
  el.textContent = searchMiss ? SEARCH_EMPTY_TEXT : el.dataset.defaultText;
}

// 검색창 하나(입력칸/지우기 버튼/돋보기 버튼)는 자기가 속한 화면(.view)의 검색어만 다룹니다.
let searchDebounceTimers = {};
function applySearchNow(section, view, raw) {
  searchNeedles[section] = normalizeSearchText(String(raw).trim());
  const toggle = view.querySelector(".header-search-toggle");
  if (toggle) toggle.classList.toggle("has-query", !!searchNeedles[section]);
  renderSectionGrid(section);
}
document.querySelectorAll(".header-search-input").forEach((input) => {
  const view = input.closest(".view");
  const section = SEARCH_SECTION_BY_VIEW_ID[view.id];
  const clearBtn = view.querySelector(".header-search-clear");
  const clearAll = () => {
    input.value = "";
    clearBtn.hidden = true;
    clearTimeout(searchDebounceTimers[section]);
    applySearchNow(section, view, "");
  };
  input.addEventListener("input", () => {
    clearBtn.hidden = input.value === "";
    clearTimeout(searchDebounceTimers[section]);
    searchDebounceTimers[section] = setTimeout(() => applySearchNow(section, view, input.value), 150);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || input.value === "") return;
    e.preventDefault();
    clearAll();
  });
  clearBtn.addEventListener("click", () => {
    clearAll();
    input.focus();
  });
  // 폭이 좁은 화면(600px 이하)에서는 돋보기 버튼으로 이 화면의 검색 줄을 펼치고 접습니다.
  const toggleBtn = view.querySelector(".header-search-toggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const open = view.querySelector(".app-header").classList.toggle("search-open");
      if (open) input.focus();
    });
  }
});

function renderCardGrid() {
  cardGrid.innerHTML = "";

  const filtered = loadedCards.filter(({ data }) => {
    if (!xCardMatchesSearch(data)) return false;
    const tags = Array.isArray(data.tags) ? data.tags : [];
    if (filterTag === "") return true;
    if (filterTag === NO_TAG_FILTER_VALUE) return tags.length === 0;
    return tags.includes(filterTag);
  });

  if (filtered.length === 0) {
    emptyState.textContent =
      searchNeedles.x && loadedCards.length > 0
        ? SEARCH_EMPTY_TEXT
        : filterTag
          ? "이 태그가 붙은 대화가 없어요."
          : '아직 백업된 대화가 없어요. "새 대화 추가"로 첫 대화를 백업해보세요.';
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  const sorted = [...filtered].sort((a, b) => {
    const aSort = (a.data.firstDateSort || "");
    const bSort = (b.data.firstDateSort || "");
    const byDate = sortDirection === "asc" ? aSort.localeCompare(bSort) : bSort.localeCompare(aSort);
    if (byDate !== 0) return byDate;
    // 날짜가 같으면 카드를 추가한 시각(createdAt)으로: 최신순에선 나중에 추가한 카드가
    // 앞에, 오래된순에선 먼저 추가한 카드가 앞에 옵니다(createdAt이 없는 예전 카드는 가장 오래된 것으로 칩니다).
    const aAdded = a.data.createdAt && a.data.createdAt.toMillis ? a.data.createdAt.toMillis() : 0;
    const bAdded = b.data.createdAt && b.data.createdAt.toMillis ? b.data.createdAt.toMillis() : 0;
    return sortDirection === "asc" ? aAdded - bAdded : bAdded - aAdded;
  });

  sorted.forEach(({ id, data }) => {
    const first = (data.messages && data.messages[0]) || {};
    const card = document.createElement("button");
    card.className = "card";
    card.type = "button";

    const head = document.createElement("div");
    head.className = "card-head";
    head.appendChild(avatarImg(first.avatar, first.nickname));

    const headText = document.createElement("div");
    headText.className = "card-head-text";
    const nickEl = document.createElement("span");
    nickEl.className = "card-nickname";
    nickEl.textContent = first.nickname || "(이름 없음)";
    const last = (data.messages && data.messages[data.messages.length - 1]) || {};
    // 마지막 트윗 날짜가 첫 트윗과 다를 때만 "시작 - 끝" 범위로 보여주고,
    // 메시지가 하나뿐이거나 같은 날짜에 몰려있으면 날짜 하나만 보여줍니다.
    const dateLabel =
      last.dateDisplay && last.dateDisplay !== first.dateDisplay
        ? `${first.dateDisplay} - ${last.dateDisplay}`
        : first.dateDisplay;
    const metaEl = document.createElement("span");
    metaEl.className = "card-meta";
    // 아이디/날짜를 각각 별도 span으로 나눠서, 모바일에서만 그 사이에 줄바꿈이
    // 되도록 CSS로 조절할 수 있게 합니다(데스크탑은 " · "로 이어진 한 줄 그대로).
    if (first.handle) {
      const handleEl = document.createElement("span");
      handleEl.className = "card-meta-handle";
      handleEl.textContent = first.handle;
      metaEl.appendChild(handleEl);
    }
    if (first.handle && dateLabel) {
      const sepEl = document.createElement("span");
      sepEl.className = "card-meta-sep";
      sepEl.textContent = " · ";
      metaEl.appendChild(sepEl);
    }
    if (dateLabel) {
      const dateEl = document.createElement("span");
      dateEl.className = "card-meta-date";
      dateEl.textContent = dateLabel;
      metaEl.appendChild(dateEl);
    }
    headText.append(nickEl, metaEl);
    head.appendChild(headText);

    const textEl = document.createElement("p");
    textEl.className = "card-text";
    textEl.textContent = first.text || "";

    card.append(head, textEl);

    const thumbImages = normalizeImages(first.images)
      .filter((img) => safeImgSrc(img.url))
      .slice(0, 2);
    if (thumbImages.length > 0) {
      const thumbRow = document.createElement("div");
      thumbRow.className = "card-thumbs";
      thumbImages.forEach((thumbImage, thumbIndex) => {
        const thumbWrap = document.createElement("div");
        thumbWrap.className = "card-thumb-wrap";
        const thumb = document.createElement("img");
        thumb.className = "card-thumb";
        thumb.src = thumbImage.url;
        thumb.loading = "lazy";
        thumb.referrerPolicy = "no-referrer";
        thumb.alt = "";
        thumbWrap.appendChild(thumb);

        if (thumbImage.comment) {
          const thumbKey = id + "|" + thumbIndex;
          const commentBtn = document.createElement("button");
          commentBtn.type = "button";
          commentBtn.className = "image-comment-btn";
          commentBtn.innerHTML = MESSAGE_SQUARE_ICON_SVG;
          commentBtn.setAttribute("aria-label", "이미지 코멘트 보기");
          commentBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            // 코멘트 보기 버튼처럼, 이미 이 이미지의 코멘트 창이 열려 있으면
            // 다시 눌렀을 때 바로 닫히게 합니다.
            const alreadyOpen = !thumbCommentModal.hidden && thumbCommentModalKey === thumbKey;
            if (alreadyOpen) closeThumbCommentModal();
            else openThumbCommentModal(thumbImage.comment, thumbKey);
          });
          thumbWrap.appendChild(commentBtn);
        }

        thumbRow.appendChild(thumbWrap);
      });
      card.appendChild(thumbRow);
    }

    if (Array.isArray(data.tags) && data.tags.includes(PUBLT_TAG)) {
      const badge = document.createElement("span");
      badge.className = "card-tag-badge";
      badge.textContent = "P";
      badge.title = PUBLT_TAG;
      card.appendChild(badge);
    }

    markCardHasNewComment(card, "x", id);

    card.addEventListener("click", () => openDetail(id, data, searchNeedles.x));

    // 카드는 자기 분량대로만 높이를 갖고(같은 줄의 긴 카드에 맞춰 자동으로 늘어나지 않음),
    // 같은 줄 카드끼리의 높이 맞추기는 아래 layoutCardHeights가 정합니다.
    const cell = document.createElement("div");
    cell.className = "card-cell";
    cell.appendChild(card);
    cardGrid.appendChild(cell);
  });
  layoutCardHeights();
}

// X 카드 목록에서 같은 줄 카드끼리의 높이를 맞춥니다.
//
// 카드는 원래 자기 분량대로만 높이를 갖습니다. 같은 줄에서 옆으로 이어진(연속된) 카드를
// 둘씩 짝지어서 서로 높이를 맞춥니다 — 짝이 된 두 카드 중 더 짧은 카드의 글 쪽 공간을
// 긴 카드 높이만큼 늘립니다(이미지가 있으면 이미지는 카드 맨 아래에 붙은 채).
//  - 짝은 이웃한 카드끼리만 되고, 높이 차이가 작은 짝부터 정합니다(차이가 같으면 더 큰
//    카드가 들어 있는 짝 우선, 그것도 같으면 왼쪽 우선). 한 카드는 한 짝에만 속하고,
//    짝이 안 된 카드는 그대로 둡니다.
//  - 이미지가 있는 카드와 없는 카드는 이어진 카드로 치지 않아서 짝이 되지 않습니다.
//  - 늘려야 하는 높이가 글 4줄 분량 이상이면 짝이 되지 않습니다.
//
// 그렇게 맞춘 뒤에도 카드 아래 빈 공간이 아주 작게(36px 이하) 남는 카드는, 높이가 살짝
// 어긋나 보이지 않도록 줄 높이까지 늘려서 없앱니다(이미지 유무와 상관없이). 그보다 큰 빈
// 공간은 그냥 비워둡니다.
//
// 한 줄에 카드가 하나뿐인 모바일 같은 곳은 맞출 카드가 없어 아무것도 안 합니다. 화면 폭이
// 바뀌면 줄 구성과 글 줄바꿈이 달라지므로 다시 계산합니다.
const CARD_MATCH_MAX_LINES = 4; // 이 줄 수 분량 이상 늘려야 하는 카드는 맞추지 않습니다.
const CARD_SMALL_GAP_MAX_HEIGHT = 36; // 이 높이 이하의 남는 빈 공간은 카드를 늘려서 없앱니다.
function layoutCardHeights() {
  const cells = Array.from(cardGrid.querySelectorAll(".card-cell"));
  // 이전 계산 결과를 먼저 지워야 늘리지 않은 원래 높이 기준으로 잴 수 있습니다.
  cells.forEach((cell) => {
    cell.classList.remove("is-matched");
    cell.firstElementChild.style.minHeight = "";
  });
  if (cells.length === 0) return;

  const textEl = cardGrid.querySelector(".card-text");
  const lineHeight = (textEl && parseFloat(getComputedStyle(textEl).lineHeight)) || 21.75;
  const maxGrowth = lineHeight * CARD_MATCH_MAX_LINES;

  const cellsByRow = new Map();
  cells.forEach((cell) => {
    const list = cellsByRow.get(cell.offsetTop) || [];
    list.push(cell);
    cellsByRow.set(cell.offsetTop, list);
  });

  const hasImage = (cell) => !!cell.querySelector(".card-thumbs");
  const cardOf = (cell) => cell.firstElementChild;

  cellsByRow.forEach((list) => {
    // 이웃한 카드끼리 짝 후보를 만듭니다(이미지 유무가 같고, 늘려야 하는 높이가 4줄 분량 미만).
    const heights = list.map((cell) => cardOf(cell).getBoundingClientRect().height);
    const pairs = [];
    for (let i = 0; i < list.length - 1; i++) {
      if (hasImage(list[i]) !== hasImage(list[i + 1])) continue;
      const diff = Math.abs(heights[i] - heights[i + 1]);
      if (diff < maxGrowth - 0.5) pairs.push({ i, diff, tallest: Math.max(heights[i], heights[i + 1]) });
    }
    // 높이 차이가 작은 짝부터 정합니다. 차이가 같으면(0.5px 이내) 더 큰 카드가 들어 있는 짝을
    // 먼저, 그것도 같으면 왼쪽 짝을 먼저 정합니다. 한 카드는 한 짝에만 속합니다.
    pairs.sort((a, b) => (Math.abs(a.diff - b.diff) > 0.5 ? a.diff - b.diff : b.tallest - a.tallest || a.i - b.i));
    const used = new Set();
    pairs.forEach(({ i, diff }) => {
      if (used.has(i) || used.has(i + 1)) return;
      used.add(i);
      used.add(i + 1);
      // 1px 미만 차이는 이미 같은 높이로 봅니다.
      if (diff <= 1) return;
      const shorter = heights[i] < heights[i + 1] ? i : i + 1;
      const target = Math.max(heights[i], heights[i + 1]);
      cardOf(list[shorter]).style.minHeight = `${target}px`;
      list[shorter].classList.add("is-matched");
    });

    // 맞춘 뒤에도 아주 작게 남은 빈 공간(줄 높이 - 카드 높이)은 카드를 늘려서 없앱니다.
    list.forEach((cell) => {
      const card = cardOf(cell);
      const gap = cell.offsetHeight - card.offsetHeight;
      if (gap > 1 && gap <= CARD_SMALL_GAP_MAX_HEIGHT) {
        card.style.minHeight = `${card.offsetHeight + gap}px`;
        cell.classList.add("is-matched");
      }
    });
  });
}
let cardHeightResizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(cardHeightResizeFrame);
  cardHeightResizeFrame = requestAnimationFrame(layoutCardHeights);
}).observe(cardGrid);
// 웹폰트가 늦게 적용되면 글 줄 바꿈이 달라져 카드 높이가 바뀔 수 있어 한 번 더 맞춥니다.
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutCardHeights);

sortToggleBtn.addEventListener("click", () => {
  sortDirection = sortDirection === "desc" ? "asc" : "desc";
  sortToggleBtn.textContent = sortDirection === "desc" ? "최신순 ▾" : "오래된순 ▾";
  renderCardGrid();
});

// 예전 버전엔 역할(user/admin)당 코멘트를 하나만 {type, text} 객체로 저장했습니다.
// 지금은 여러 개를 배열([{id,type,text}, ...])로 저장하는데, 이미 저장되어 있던
// 예전 형식 문서를 만나면 배열로 바꿔줘야 합니다 (안 그러면 .forEach가 배열이 아닌
// 객체에서 호출되어 에러가 나고, 그 트윗부터 이후 메시지 전체가 안 그려집니다).
function normalizeCommentField(field) {
  if (Array.isArray(field)) return field;
  if (field && typeof field === "object" && field.text) {
    return [{ id: genCommentId(), type: field.type || "message-circle", text: field.text }];
  }
  return [];
}

function normalizeCommentDoc(data) {
  return {
    user: normalizeCommentField(data && data.user),
    admin: normalizeCommentField(data && data.admin),
  };
}

// ---------- 상세보기 모달 ----------
// searchNeedle: 검색 중인 목록에서 연 거면 그 검색어(형광펜 + 첫 검색어로 자동 스크롤), ""이면 일반으로 열기,
// 생략하면(같은 카드를 다시 그릴 때) 지금 칠해둔 형광펜을 그대로 유지합니다.
async function openDetail(id, data, searchNeedle) {
  const sameCardReopen = currentDetailCardId === id;
  currentDetailCardId = id;
  currentDetailData = data;
  markCardSeen("x", id);
  detailThread.innerHTML = "";
  // 이미지 크기 계산 시 실제 너비를 읽어야 해서, 먼저 화면에 보이게 한 뒤 내용을 채웁니다.
  detailModal.hidden = false;
  // 이미 열려 있는 상태에서 다시 불리면(이미지 설명 저장 후 새로 그리기 등) 히스토리를 또
  // 쌓지 않습니다. 중복으로 쌓으면 닫을 때 하나만 정리돼서 남은 항목 때문에 뒤로가기가
  // 한 번 "아무 일도 안 일어나는" 것처럼 먹힙니다.
  if (!detailHistoryPushed) {
    history.pushState({ memoriesDetailOpen: true }, "");
    detailHistoryPushed = true;
  }

  currentTweetComments = new Map();
  try {
    const snap = await getDocs(collection(db, "cards", id, "tweetComments"));
    snap.forEach((d) => currentTweetComments.set(d.id, normalizeCommentDoc(d.data())));
  } catch (e) {
    console.error("트윗 코멘트를 불러오지 못했습니다.", e);
  }

  tweetOriginalTextByKey = new Map();
  (data.messages || []).forEach((msg, index) => {
    const key = getMessageCommentKey(msg, index);
    tweetOriginalTextByKey.set(key, msg.text || "");
    detailThread.appendChild(renderMessageRow(msg, index, key, currentTweetComments.get(key)));
  });

  const needle = searchNeedle !== undefined ? searchNeedle : sameCardReopen ? detailThread.dataset.searchNeedle || "" : "";
  const firstMark = markSearchInThread(detailThread, ".tweet-text", needle);
  if (searchNeedle) scrollToSearchMark(firstMark, detailThread);
  attachSearchHitNav(detailModal, detailThread, needle);
}

function applyTweetThreadHighlights(highlights, editing = false) {
  applyThreadHighlights(detailThread, ".message-row", ".tweet-text", tweetOriginalTextByKey, highlights, editing);
}

// 이미지 코멘트는 카드 본문(messages[].images[].comment)에 저장되어 있어서, 관리자만
// (firestore.rules상 카드 본문은 관리자 전용 쓰기) 여기서 바로 고쳐 저장할 수 있습니다.
async function saveImageComment(msgIndex, url, newText) {
  const rawImages = Array.isArray(currentDetailData.messages[msgIndex].images)
    ? currentDetailData.messages[msgIndex].images
    : [];
  const updatedRawImages = rawImages.map((img) => {
    const imgUrl = typeof img === "string" ? img : (img && img.url) || "";
    return imgUrl === url ? { url: imgUrl, comment: newText } : img;
  });
  const updatedMessages = currentDetailData.messages.map((m, i) =>
    i === msgIndex ? { ...m, images: updatedRawImages } : m
  );
  await updateDoc(doc(db, "cards", currentDetailCardId), { messages: updatedMessages });
  currentDetailData = { ...currentDetailData, messages: updatedMessages };
  closeCommentModal();
  openDetail(currentDetailCardId, currentDetailData);
}

// 프사 좌측 하단 하트(좋아요)를 켜고 끕니다. 카드 본문(messages)은 관리자만
// 쓸 수 있어서(firestore.rules), 이 토글도 관리자만 누를 수 있습니다 — 유저는
// 관리자가 찜해둔 하트(꽉 찬 상태)만 보고, 직접 누르진 못합니다.
async function toggleMessageLike(msgIndex) {
  if (!isAdmin) return;
  const updatedMessages = currentDetailData.messages.map((m, i) =>
    i === msgIndex ? { ...m, liked: !m.liked } : m
  );
  await updateDoc(doc(db, "cards", currentDetailCardId), { messages: updatedMessages });
  // 카드 목록(loadedCards)이 들고 있는 것과 같은 객체를 그대로 고쳐서(참조 유지),
  // 상세보기를 닫았다가 다시 열어도(즉 카드 목록의 이 카드를 다시 클릭해도) 방금
  // 누른 하트가 되돌아가지 않고 그대로 남아있게 합니다.
  currentDetailData.messages = updatedMessages;
  // 여기서 openDetail을 다시 불러 전체를 새로 그리면 스레드가 스크롤 맨 위로
  // 돌아가버리므로(보던 위치를 잃음), 이 하트 버튼 하나만 직접 토글합니다.
  const row = detailThread.children[msgIndex];
  const likeBtn = row && row.querySelector(".message-like-btn");
  if (likeBtn) likeBtn.classList.toggle("liked", !!updatedMessages[msgIndex].liked);
}

// 카카오톡 말풍선의 하트(좋아요)를 켜고 끕니다. 트위터 하트(toggleMessageLike)와 같은 방식으로
// 카드 본문(messages)의 liked 값을 바꿔 저장하고, 카드 본문은 관리자만 쓸 수 있어서
// (firestore.rules) 관리자만 누를 수 있습니다. 유저는 관리자가 찜해둔 하트만 봅니다.
async function toggleKakaoMessageLike(msgIndex, likeBtn) {
  if (!isAdmin || !currentKakaoDetailId || !currentKakaoDetailData) return;
  const updatedMessages = currentKakaoDetailData.messages.map((m, i) =>
    i === msgIndex ? { ...m, liked: !m.liked } : m
  );
  try {
    await updateDoc(doc(db, "kakaoCards", currentKakaoDetailId), { messages: updatedMessages });
  } catch (e) {
    console.error("카카오톡 좋아요 저장에 실패했습니다.", e);
    alert("좋아요 저장에 실패했습니다: " + (e && e.message ? e.message : e));
    return;
  }
  // 카드 목록이 들고 있는 것과 같은 객체를 고쳐서(참조 유지) 상세보기를 닫았다가 다시 열어도
  // 방금 누른 하트가 그대로 남게 하고, 스레드를 새로 그리지 않고(스크롤 유지) 이 하트만 토글합니다.
  currentKakaoDetailData.messages = updatedMessages;
  likeBtn.classList.toggle("liked", !!updatedMessages[msgIndex].liked);
}

// 코멘트 저장/삭제 버튼을 누르면 그때까지 코멘트를 쓰던 입력창의 포커스가
// 빠지면서(특히 모바일에서) 화면 키보드가 접히는데, 그 접히는 애니메이션이
// 끝날 때까지 뷰포트 크기가 여러 번 바뀌면서 대화창 스크롤이 다시 흐트러지는
// 경우가 있습니다. 그래서 버튼을 누른 시점의 스크롤 위치를 기억해뒀다가,
// 그 애니메이션이 끝날 만한 짧은 시간 동안 같은 위치를 반복해서 다시
// 붙잡아 둡니다(스레드를 다시 그려서 생기는 스크롤 튐과는 별개의 원인이라
// 위의 refreshTweetMessageRow 같은 최소 다시 그리기만으로는 못 막습니다).
function pinScrollPosition(el, target) {
  if (!el) return;
  const reapply = () => {
    if (el.scrollTop !== target) el.scrollTop = target;
  };
  reapply();
  [0, 50, 120, 220, 350, 500].forEach((ms) => setTimeout(reapply, ms));
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const onResize = () => reapply();
    vv.addEventListener("resize", onResize);
    setTimeout(() => vv.removeEventListener("resize", onResize), 600);
  }
}

// ---------- 이전/다음 코멘트로 이동 (대화창 상단바의 위/아래 화살표) ----------
// 코멘트 보기 버튼 묶음(stackSelector)이 달린 메시지들을 위에서부터 모아, 지금 스크롤 위치 기준으로
// 바로 앞/뒤 코멘트 버튼이 헤더 바로 아래(위쪽 끝)에 오도록 부드럽게 스크롤합니다. 트위터와 카카오톡의
// 대화창이 같이 씁니다(둘 다 .modal-panel이 스크롤하고, 헤더는 맨 위에 붙어 있습니다).
const COMMENT_NAV_TOP_GAP = 12; // 헤더와 코멘트 버튼 사이에 두는 여백(px)
function createCommentNavigator({ modal, thread, stackSelector, prevBtn, nextBtn }) {
  const scroller = modal.querySelector(".modal-panel");
  let last = null; // { index, at } 마지막으로 이동시킨 곳 (연타/끝쪽 보정용)

  function getTargets() {
    const header = scroller.querySelector(".modal-header");
    const headerH = header ? header.offsetHeight : 0;
    const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const scrollerTop = scroller.getBoundingClientRect().top;
    const tops = [];
    thread.querySelectorAll(stackSelector).forEach((stack) => {
      const y = stack.getBoundingClientRect().top - scrollerTop + scroller.scrollTop;
      const t = Math.round(y - headerH - COMMENT_NAV_TOP_GAP);
      tops.push(Math.min(maxTop, Math.max(0, t)));
    });
    return tops;
  }

  function getIndexes() {
    const tops = getTargets();
    // 방금 이동시킨 곳에서 크게 벗어나지 않았으면(끝쪽에서 여러 줄이 같은 위치로 눌리는 경우까지) 그 번호 기준
    let cur = -1;
    if (last && last.index < tops.length && (Date.now() - last.at < 800 || Math.abs(scroller.scrollTop - tops[last.index]) < 4)) {
      cur = last.index;
    }
    let prev = -1;
    let next = -1;
    if (cur >= 0) {
      prev = cur > 0 ? cur - 1 : -1;
      next = cur < tops.length - 1 ? cur + 1 : -1;
    } else {
      const st = scroller.scrollTop;
      for (let i = 0; i < tops.length; i++) {
        if (tops[i] < st - 4) prev = i;
        if (next === -1 && tops[i] > st + 4) next = i;
      }
    }
    // 맨 끝쪽처럼 스크롤 한계 때문에 여러 줄이 같은 위치로 눌린 경우, 눌러도 안 움직이는 줄은
    // 건너뛰고 실제로 움직이는 줄까지 갑니다(없으면 비활성).
    const st = scroller.scrollTop;
    while (prev >= 0 && Math.abs(tops[prev] - st) < 4) prev--;
    while (next >= 0 && Math.abs(tops[next] - st) < 4) next = next + 1 < tops.length ? next + 1 : -1;
    return { tops, prev, next };
  }

  function update() {
    if (modal.hidden) return;
    const { prev, next } = getIndexes();
    prevBtn.disabled = prev < 0;
    nextBtn.disabled = next < 0;
  }

  function go(direction) {
    const { tops, prev, next } = getIndexes();
    const index = direction < 0 ? prev : next;
    if (index < 0) return;
    last = { index, at: Date.now() };
    scroller.scrollTo({ top: tops[index], behavior: "smooth" });
    update();
  }

  prevBtn.addEventListener("click", () => go(-1));
  nextBtn.addEventListener("click", () => go(1));

  let queued = false;
  function queueUpdate() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }
  scroller.addEventListener("scroll", queueUpdate, { passive: true });
  // 코멘트가 새로 달리거나 지워져 줄이 다시 그려질 때, 또는 카드가 열릴 때도 맞춰 갱신
  new MutationObserver(() => {
    last = null;
    queueUpdate();
  }).observe(thread, { childList: true, subtree: true });
}

// 트위터 대화창 상단바의 위/아래 화살표
createCommentNavigator({
  modal: detailModal,
  thread: detailThread,
  stackSelector: ".tweet-comment-view-stack",
  prevBtn: document.getElementById("detail-comment-nav-prev-btn"),
  nextBtn: document.getElementById("detail-comment-nav-next-btn"),
});

// 코멘트를 쓰거나 지운 뒤 "보기" 버튼에 반영할 때 씁니다. openDetail을 다시 불러
// 스레드 전체를 새로 그리면(위 toggleMessageLike와 같은 이유로) 스크롤이 맨 위로
// 돌아가버리므로, 코멘트가 바뀐 트윗 한 줄만 새로 그려서 갈아 끼웁니다.
function refreshTweetMessageRow(commentKey) {
  const rows = Array.from(detailThread.children);
  const msgIndex = rows.findIndex((row) => row.dataset.commentKey === commentKey);
  if (msgIndex === -1) return;
  const msg = currentDetailData.messages[msgIndex];
  const newRow = renderMessageRow(msg, msgIndex, commentKey, currentTweetComments.get(commentKey));
  rows[msgIndex].replaceWith(newRow);
}

// 지금 끌고 있는 코멘트 버튼 정보 { commentKey, role, entryId } (끌고 있지 않으면 null)
let draggingTweetComment = null;

// 코멘트 하나를 다른 트윗(toKey)으로 옮깁니다. 원래 트윗 문서에서 빼고 새 트윗 문서에 더하는 두
// 쓰기를 한 번에(전부 되거나 전부 안 되게) 보냅니다. 코멘트 안의 내용/작성 시각/발췌 정보는 그대로
// 따라갑니다. 쓰기 권한은 규칙상 내가 쓴 쪽(role) 배열만 바꿀 수 있어서 남의 코멘트는 옮길 수 없습니다.
async function moveTweetComment(fromKey, role, entryId, toKey) {
  if (!currentDetailCardId || fromKey === toKey) return;
  const fromDoc = currentTweetComments.get(fromKey) || {};
  const fromArr = (Array.isArray(fromDoc[role]) ? fromDoc[role] : []).slice();
  const idx = fromArr.findIndex((e) => e.id === entryId);
  if (idx === -1) return;
  const [entry] = fromArr.splice(idx, 1);
  const toDoc = currentTweetComments.get(toKey) || {};
  const toArr = (Array.isArray(toDoc[role]) ? toDoc[role] : []).slice();
  toArr.push(entry);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "cards", currentDetailCardId, "tweetComments", fromKey), { [role]: fromArr, updatedAt: serverTimestamp() }, { merge: true });
    batch.set(doc(db, "cards", currentDetailCardId, "tweetComments", toKey), { [role]: toArr, updatedAt: serverTimestamp() }, { merge: true });
    await batch.commit();
  } catch (e) {
    alert("코멘트 이동에 실패했습니다: " + e.message);
    return;
  }

  currentTweetComments.set(fromKey, { ...fromDoc, [role]: fromArr });
  currentTweetComments.set(toKey, { ...toDoc, [role]: toArr });
  // 옮긴 코멘트를 보고 있던 코멘트 창은 닫습니다(옛 자리를 가리키고 있어서).
  if (tweetCommentPanelState && tweetCommentPanelState.entryId === entryId) closeTweetCommentPanel();
  refreshTweetMessageRow(fromKey);
  refreshTweetMessageRow(toKey);
}

function renderMessageRow(msg, msgIndex, commentKey, comments) {
  const row = document.createElement("div");
  row.className = "message-row";
  row.dataset.commentKey = commentKey;

  // 다른 트윗의 코멘트 버튼을 끌어와 이 트윗 위에 놓으면 그 코멘트가 이 트윗으로 옮겨집니다.
  row.addEventListener("dragover", (e) => {
    if (!draggingTweetComment || draggingTweetComment.commentKey === commentKey) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    row.classList.add("comment-drop-target");
  });
  row.addEventListener("dragleave", (e) => {
    if (!row.contains(e.relatedTarget)) row.classList.remove("comment-drop-target");
  });
  row.addEventListener("drop", (e) => {
    if (!draggingTweetComment || draggingTweetComment.commentKey === commentKey) return;
    e.preventDefault();
    row.classList.remove("comment-drop-target");
    const dragged = draggingTweetComment;
    draggingTweetComment = null;
    moveTweetComment(dragged.commentKey, dragged.role, dragged.entryId, commentKey);
  });

  const addCommentBtn = document.createElement("button");
  addCommentBtn.type = "button";
  addCommentBtn.className = "tweet-comment-add-btn";
  addCommentBtn.innerHTML = MESSAGE_CIRCLE_PLUS_ICON_SVG;
  addCommentBtn.setAttribute("aria-label", "코멘트 작성");
  // 항상 "새" 코멘트 작성 창을 엽니다 (기존 코멘트가 있어도 그대로 두고 하나 더 추가).
  addCommentBtn.addEventListener("click", () => openTweetCommentCompose(commentKey));
  row.appendChild(addCommentBtn);

  // 프사 좌측 하단 하트: 관리자만 누를 수 있고, 유저는 관리자가 찜해둔
  // 꽉 찬 하트만 봅니다(안 찜했으면 유저에게는 아무것도 안 보임).
  if (isAdmin) {
    const likeBtn = document.createElement("button");
    likeBtn.type = "button";
    likeBtn.className = "message-like-btn" + (msg.liked ? " liked" : "");
    likeBtn.innerHTML = HEART_ICON_SVG;
    likeBtn.setAttribute("aria-label", "좋아요");
    likeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMessageLike(msgIndex);
    });
    row.appendChild(likeBtn);
  } else if (msg.liked) {
    const likeIndicator = document.createElement("span");
    likeIndicator.className = "message-like-btn liked";
    likeIndicator.innerHTML = HEART_ICON_SVG;
    row.appendChild(likeIndicator);
  }

  const avatarCol = document.createElement("div");
  avatarCol.className = "avatar-col";
  avatarCol.appendChild(avatarImg(msg.avatar, msg.nickname));

  const contentCol = document.createElement("div");
  contentCol.className = "content-col";

  const header = document.createElement("div");
  header.className = "content-header";
  const nick = document.createElement("span");
  nick.className = "nickname";
  nick.textContent = msg.nickname || "(이름 없음)";
  const handle = document.createElement("span");
  handle.className = "handle";
  handle.textContent = msg.handle || "";
  const date = document.createElement("span");
  date.className = "date";
  date.textContent = msg.dateDisplay || "";
  header.append(nick, handle, date);

  const text = document.createElement("p");
  text.className = "tweet-text";
  text.textContent = msg.text || "";

  contentCol.append(header, text);

  if (Array.isArray(msg.images) && msg.images.length > 0) {
    const grid = document.createElement("div");
    grid.className = "tweet-images";
    contentCol.appendChild(grid);
    // 이미지 원본 크기를 읽어야 배치를 계산할 수 있어서 비동기로 채웁니다.
    renderImageGridInto(grid, msg.images, msgIndex);
  }

  row.append(avatarCol, contentCol);

  // 코멘트는 여러 개 있을 수 있어서(유저 여러 개 + 관리자 여러 개), 작성 시각
  // (createdAt) 순으로 정렬해 위에서부터 아래로 쌓습니다 — 역할(user/admin)과
  // 무관하게 나중에 쓰인 코멘트일수록 아래에 오도록. createdAt이 없는(이전
  // 버전에서 저장된) 코멘트는 가장 오래된 것으로 취급합니다.
  const viewEntries = [];
  (comments && comments.user ? comments.user : []).forEach((entry) => viewEntries.push({ role: "user", entry }));
  (comments && comments.admin ? comments.admin : []).forEach((entry) => viewEntries.push({ role: "admin", entry }));
  viewEntries.sort((a, b) => (a.entry.createdAt || 0) - (b.entry.createdAt || 0));

  if (viewEntries.length > 0) {
    const viewStack = document.createElement("div");
    viewStack.className = "tweet-comment-view-stack";
    viewEntries.forEach(({ role, entry }) =>
      viewStack.appendChild(makeTweetCommentViewBtn(commentKey, role, entry))
    );
    row.appendChild(viewStack);

    // .tweet-comment-view-stack은 position:absolute라서, 트윗 내용(텍스트/이미지)이
    // 짧으면 버튼이 여러 개일 때 .message-row 아래로 넘쳐서 다음 트윗 위에 겹쳐
    // 그려지고(클릭도 다음 트윗 쪽이 가로채 버림), 그 결과 코멘트가 4개 이상일 때부터
    // 아래쪽 버튼을 못 누르는 문제가 있었습니다. 버튼 스택 높이만큼 min-height를
    // 줘서 트윗 한 칸이 절대 그보다 작아지지 않게 막습니다 (CSS 값과 맞춰야 함:
    // 버튼 30px, 버튼 사이 간격 4px, 스택 top 20px, 아래 여백 20px).
    const STACK_BTN = 30;
    const STACK_GAP = 4;
    const STACK_TOP = 20;
    const STACK_BOTTOM = 20;
    const stackHeight = viewEntries.length * STACK_BTN + (viewEntries.length - 1) * STACK_GAP;
    row.style.minHeight = STACK_TOP + stackHeight + STACK_BOTTOM + "px";
  }

  return row;
}

// 코멘트 종류(아이콘)별로 말풍선 모양 배경 위에 해당 아이콘을 겹쳐 그린 "보기" 버튼입니다.
function makeTweetCommentViewBtn(commentKey, role, commentEntry) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tweet-comment-view-btn";
  btn.setAttribute("aria-label", "코멘트 보기");

  const bubble = document.createElement("span");
  bubble.className = "bubble-shape";
  bubble.innerHTML = MESSAGE_CIRCLE_BUBBLE_FILL_SVG;

  const icon = document.createElement("span");
  icon.className = "bubble-icon";
  icon.innerHTML = COMMENT_TYPE_ICONS[commentEntry.type] || MESSAGE_CIRCLE_ICON_SVG;

  btn.append(bubble, icon);
  applyNotifViewBtnColor(bubble, "x", currentDetailCardId, commentKey, commentEntry.type, commentEntry.createdAt || 0);

  // 내가 쓴 코멘트(관리자는 admin, 일반 사용자는 user 쪽)만, 마우스를 쓰는 기기에서, 같은 카드 안의
  // 다른 트윗 위로 끌어다 놓아서 옮길 수 있습니다. 다른 사람이 쓴 코멘트는 규칙상 고칠 수 없어서
  // 옮기지 못하고, 터치 기기(폰)는 아직 지원하지 않습니다.
  const ownRole = isAdmin ? "admin" : "user";
  if (role === ownRole && !matchMedia("(hover: none) and (pointer: coarse)").matches) {
    btn.draggable = true;
    btn.addEventListener("dragstart", (e) => {
      draggingTweetComment = { commentKey, role, entryId: commentEntry.id };
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "comment:" + commentEntry.id);
      btn.classList.add("is-dragging");
    });
    btn.addEventListener("dragend", () => {
      draggingTweetComment = null;
      btn.classList.remove("is-dragging");
      detailThread.querySelectorAll(".comment-drop-target").forEach((r) => r.classList.remove("comment-drop-target"));
    });
  }
  btn.addEventListener("click", () => {
    // 이미 이 코멘트를 보여주고 있는 패널이 열려 있으면, 뒤로가기 없이 바로 닫습니다.
    const state = tweetCommentPanelState;
    const alreadyOpen =
      !tweetCommentPanel.hidden &&
      state &&
      state.commentKey === commentKey &&
      state.role === role &&
      state.entryId === commentEntry.id;
    if (alreadyOpen) {
      closeTweetCommentPanel();
    } else {
      openTweetCommentView(commentKey, role, commentEntry.id);
      setActiveTweetCommentViewBtn(btn);
      acknowledgeNotifTarget(bubble, "x", currentDetailCardId, commentKey, commentEntry.type);
    }
  });
  return btn;
}

// 코멘트 창을 연 "보기" 버튼 하나를 강조 표시(is-open)합니다. 창이 열려있는
// 동안엔 해당 버튼만 테마 색으로 바뀌고, 창을 닫거나 다른 코멘트로 옮겨가면
// 이전 버튼의 강조는 지워집니다.
let activeTweetCommentViewBtn = null;
function setActiveTweetCommentViewBtn(btn) {
  if (activeTweetCommentViewBtn) activeTweetCommentViewBtn.classList.remove("is-open");
  activeTweetCommentViewBtn = btn || null;
  if (activeTweetCommentViewBtn) activeTweetCommentViewBtn.classList.add("is-open");
}

// 이미지 URL마다 원본 가로/세로 크기를 한 번만 읽어와 재사용합니다.
const imageDimCache = new Map();
function getImageDimensions(url) {
  if (imageDimCache.has(url)) return Promise.resolve(imageDimCache.get(url));
  return new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => {
      const dim = { w: probe.naturalWidth || 1, h: probe.naturalHeight || 1 };
      imageDimCache.set(url, dim);
      resolve(dim);
    };
    probe.onerror = () => {
      const dim = { w: 1, h: 1 };
      imageDimCache.set(url, dim);
      resolve(dim);
    };
    probe.src = url;
  });
}

// 코멘트가 있는 이미지에만 우측 하단에 동그란 버튼을 붙입니다. 클릭하면 코멘트 창이 열려요.
function makeImageLink(image, msgIndex) {
  const link = document.createElement("button");
  link.type = "button";
  link.className = "image-link";
  link.addEventListener("click", () => openImageViewer(image.url));
  const img = document.createElement("img");
  img.src = image.url;
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.style.borderRadius = "10px";
  img.style.display = "block";
  link.appendChild(img);

  if (image.comment) {
    const commentKey = msgIndex + "|" + image.url;
    const commentBtn = document.createElement("button");
    commentBtn.type = "button";
    commentBtn.className = "image-comment-btn";
    commentBtn.innerHTML = MESSAGE_SQUARE_ICON_SVG;
    commentBtn.setAttribute("aria-label", "이미지 코멘트 보기");
    commentBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      // 코멘트 보기 버튼처럼, 이미 이 이미지의 코멘트 창이 열려 있으면
      // 다시 눌렀을 때 바로 닫히게 합니다.
      const alreadyOpen = !commentModal.hidden && commentModalState && commentModalState.key === commentKey;
      if (alreadyOpen) {
        closeCommentModal();
      } else {
        openCommentModal(image.comment, {
          key: commentKey,
          canEdit: isAdmin,
          onSave: isAdmin ? (newText) => saveImageComment(msgIndex, image.url, newText) : null,
        });
      }
    });
    link.appendChild(commentBtn);
  }

  return { link, img };
}

function styleGridCellImg(img) {
  img.style.width = "100%";
  img.style.height = "100%";
  img.style.objectFit = "cover";
}

// X 트윗의 사진 배치를 재현합니다: 1장은 긴 변이 글 영역 폭의 80%(폰에선 100%),
// 2장은 각자 비율을 지킨 채 같은 높이로 나란히 폭을 꽉 채움,
// 3장은 왼쪽 큰 사진 + 오른쪽 위아래 2장, 4장은 2x2. (크롭이 필요하면 object-fit: cover로 처리)
async function renderImageGridInto(container, images, msgIndex) {
  const normalized = normalizeImages(images);
  if (normalized.length === 0) return;

  const dims = await Promise.all(normalized.map((im) => getImageDimensions(im.url)));
  const containerWidth = container.clientWidth || container.getBoundingClientRect().width || 300;
  const GAP = 5;

  if (normalized.length === 1) {
    const ratio = dims[0].w / dims[0].h;
    const { link, img } = makeImageLink(normalized[0], msgIndex);
    // 긴 변의 길이: 데스크탑은 글 영역 폭의 80%, 폰(폭 480px 이하 터치 기기)은 100%. 원본 비율은
    // 그대로라서 가로가 긴 사진은 폭이, 세로가 긴 사진은 높이가 이 길이가 됩니다.
    const longSide = containerWidth * (isMobileViewport() ? 1 : 0.8);
    if (ratio >= 1) {
      img.style.width = longSide + "px";
      img.style.height = "auto";
    } else {
      img.style.height = longSide + "px";
      img.style.width = "auto";
    }
    container.style.display = "block";
    container.appendChild(link);
    return;
  }

  if (normalized.length === 2) {
    const r0 = dims[0].w / dims[0].h;
    const r1 = dims[1].w / dims[1].h;
    const rowHeight = (containerWidth - GAP) / (r0 + r1);
    container.style.display = "flex";
    container.style.gap = GAP + "px";
    normalized.forEach((image, i) => {
      const ratio = dims[i].w / dims[i].h;
      const { link, img } = makeImageLink(image, msgIndex);
      img.style.height = rowHeight + "px";
      img.style.width = rowHeight * ratio + "px";
      container.appendChild(link);
    });
    return;
  }

  if (normalized.length === 3) {
    container.style.display = "grid";
    container.style.gridTemplateColumns = "1fr 1fr";
    container.style.gridTemplateRows = "1fr 1fr";
    container.style.gap = GAP + "px";
    container.style.aspectRatio = "1.7 / 1";

    const { link: leftLink, img: leftImg } = makeImageLink(normalized[0], msgIndex);
    leftLink.style.gridColumn = "1 / 2";
    leftLink.style.gridRow = "1 / 3";
    styleGridCellImg(leftImg);
    container.appendChild(leftLink);

    [1, 2].forEach((i) => {
      const { link, img } = makeImageLink(normalized[i], msgIndex);
      link.style.gridColumn = "2 / 3";
      link.style.gridRow = i === 1 ? "1 / 2" : "2 / 3";
      styleGridCellImg(img);
      container.appendChild(link);
    });
    return;
  }

  // 4장(그 이상이면 앞 4장을 2x2로, 나머지는 그 아래 한 줄씩 자연스럽게 이어붙입니다)
  container.style.display = "grid";
  container.style.gridTemplateColumns = "1fr 1fr";
  container.style.gap = GAP + "px";
  if (normalized.length === 4) container.style.aspectRatio = "1 / 1";

  normalized.slice(0, 4).forEach((image) => {
    const { link, img } = makeImageLink(image, msgIndex);
    styleGridCellImg(img);
    container.appendChild(link);
  });
  normalized.slice(4).forEach((image) => {
    const { link, img } = makeImageLink(image, msgIndex);
    link.style.gridColumn = "1 / 3";
    img.style.width = "100%";
    img.style.height = "auto";
    container.appendChild(link);
  });
}

// 버튼(닫기/삭제/이어서 추가/수정)으로 대화창을 나갈 때는 여기를 거칩니다.
// openDetail에서 쌓아둔 히스토리 항목을 함께 정리해서, 나중에 뒤로가기를 눌렀을 때
// 이미 닫힌 대화창 때문에 한 번 더 눌러야 하는 일이 없게 합니다.
function leaveDetailModal() {
  detailModal.hidden = true;
  // 대화창 옆/아래에 따로 떠 있는 코멘트 관련 패널들도 같이 닫습니다. 특히
  // #comment-modal(이미지 코멘트)은 대화창 바깥의 형제 엘리먼트라 대화창을
  // 닫아도 저절로 사라지지 않고, #tweet-comment-panel(트윗 코멘트)은 대화창
  // 안쪽에 있어 화면에선 같이 사라지지만 hidden 상태가 남아있어서 다음에
  // 대화창을 다시 열면 그대로 열린 채로 다시 나타나는 문제가 있었습니다.
  closeCommentModal();
  closeTweetCommentPanel();
  if (detailHistoryPushed) {
    detailHistoryPushed = false;
    programmaticHistoryBack();
  }
}

function closeDetail() {
  leaveDetailModal();
  currentDetailCardId = null;
  renderCardGrid();
}

// 휴대폰의 뒤로가기(브라우저 popstate)를 누르면, 이미지 뷰어/대화창/설명창이
// 열려 있는 동안엔 사이트를 나가는 대신 그 창만 닫습니다(홈 화면+사이드바
// 상태로 돌아옴). 이미지 뷰어는 항상 다른 창(대화창/갤러리 등) 위에 뜨는
// 맨 위 레이어라 제일 먼저 확인합니다. 전부 닫혀 있는(홈 화면) 상태에서
// 뒤로가기를 누르면 여기서 할 일이 없어서 브라우저 기본 동작(사이트
// 나가기)이 그대로 진행됩니다.
window.addEventListener("popstate", () => {
  // 코드가 직접 부른 history.back()(창을 버튼으로 닫으며 히스토리 정리)의 결과면 사용자가
  // 뒤로가기를 누른 게 아니므로 아무것도 닫지 않고 넘어갑니다.
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    return;
  }
  if (!imageViewerModal.hidden) {
    imageViewerHistoryPushed = false;
    imageViewerModal.hidden = true;
    imageViewerImg.src = "";
    if (imageViewerSourceItem) {
      imageViewerSourceItem.classList.remove("revealed");
      imageViewerSourceItem = null;
    }
    return;
  }
  if (!visitLogModal.hidden) {
    visitLogHistoryPushed = false;
    visitLogModal.hidden = true;
    return;
  }
  if (!appInfoModal.hidden) {
    if (hasUnsavedAppInfoChanges() && !confirm("저장하지 않은 내용이 있습니다. 뒤로 가시겠어요?")) {
      history.pushState({ memoriesAppInfoOpen: true }, "");
      return;
    }
    appInfoHistoryPushed = false;
    appInfoModal.hidden = true;
    return;
  }
  // 카카오톡/SumOne 카드 상세: 뒤로가기 한 번에 카드만 닫습니다(트위터 대화창과 같은 방식).
  // 수정 창이나 코멘트를 쓰는 중이면 확인을 먼저 묻고, 취소하면 방금 소비된 히스토리를 다시
  // 쌓아서 뒤로가기가 없었던 것처럼 되돌립니다.
  if (!kakaoDetailModal.hidden) {
    const warning = !kakaoEditModal.hidden
      ? "정말 뒤로 가시겠어요? 수정 중인 내용은 저장되지 않아요."
      : isEditingCommentPanel(kakaoCommentPanel, kakaoCommentPanelState)
        ? "정말 뒤로 가시겠어요? 작성 중인 코멘트는 되돌릴 수 없습니다."
        : null;
    if (warning && !confirm(warning)) {
      history.pushState({ memoriesKakaoDetailOpen: true }, "");
      return;
    }
    kakaoDetailHistoryPushed = false;
    closeKakaoDetailView();
    return;
  }
  if (!sumoneDetailModal.hidden) {
    const warning = !sumoneFormModal.hidden
      ? "정말 뒤로 가시겠어요? 작성 중인 내용은 저장되지 않아요."
      : isEditingCommentPanel(sumoneCommentPanel, sumoneCommentPanelState)
        ? "정말 뒤로 가시겠어요? 작성 중인 코멘트는 되돌릴 수 없습니다."
        : null;
    if (warning && !confirm(warning)) {
      history.pushState({ memoriesSumoneDetailOpen: true }, "");
      return;
    }
    sumoneDetailHistoryPushed = false;
    closeSumoneForm();
    closeSumoneDetailView();
    return;
  }
  if (detailModal.hidden) return;
  // 코멘트를 쓰거나 고치는 중에 폰 뒤로가기를 누르면, 확인 없이 바로
  // 나가는 대신 먼저 물어봅니다. 취소하면 방금 소비된 히스토리 항목을
  // 다시 쌓아서(pushState) 뒤로가기가 없었던 것처럼 되돌립니다.
  if (isEditingTweetComment() && !confirm("정말 뒤로 가시겠어요? 작성 중인 코멘트는 되돌릴 수 없습니다.")) {
    history.pushState({ memoriesDetailOpen: true }, "");
    return;
  }
  detailHistoryPushed = false;
  detailModal.hidden = true;
  closeCommentModal();
  closeTweetCommentPanel();
  currentDetailCardId = null;
  renderCardGrid();
});

detailCloseBtn.addEventListener("click", closeDetail);

// 모달 바깥(어두운 배경) 클릭 시 닫기. 패널 안쪽 클릭은 여기까지 이벤트가
// 버블링되어 오지만, target이 오버레이 자신일 때만 닫아서 안쪽 클릭은 무시합니다.
detailModal.addEventListener("click", (e) => {
  if (e.target !== detailModal) return;
  // 데스크탑에서는 코멘트 패널(.tweet-comment-panel)이 카드 크기만큼만
  // 차지하고 그 바깥은 대화창 자신의 배경(detailModal)이라, "바깥 클릭"이
  // 여기로 잡힙니다. 편집 중이면 다른 이탈 경로와 똑같이 먼저 확인합니다.
  if (isEditingTweetComment() && !confirm("정말 뒤로 가시겠어요? 작성 중인 코멘트는 되돌릴 수 없습니다.")) {
    return;
  }
  closeDetail();
});

// ---------- 이미지 코멘트 보기/수정 (대화 상세 화면 안, 트윗 이미지용) ----------
// 코멘트 패널과 같은 레이아웃(데스크탑: 대화창 옆, 모바일: 바텀시트)을 씁니다.
const commentModal = document.getElementById("comment-modal");
const commentModalBody = document.getElementById("comment-modal-body");
const commentModalCloseBtn = document.getElementById("comment-modal-close-btn");
const commentModalActionBtn = document.getElementById("comment-modal-action-btn");

// options.canEdit가 true면(관리자 + 저장 가능한 컨텍스트일 때) "수정" 버튼이 보이고,
// 누르면 편집 모드로 전환됩니다. 저장은 options.onSave(newText)가 처리합니다.
let commentModalState = null;

function openCommentModal(comment, options = {}) {
  // 트윗 코멘트 작성/보기 창과 겹쳐서 뜨지 않도록, 열려 있으면 먼저 닫습니다.
  closeTweetCommentPanel();
  commentModalState = { text: comment || "", canEdit: !!options.canEdit, onSave: options.onSave || null, mode: "view", key: options.key || null };
  renderCommentModalBody();
  commentModal.hidden = false;
}

function renderCommentModalBody() {
  const state = commentModalState;
  commentModalBody.innerHTML = "";

  if (state.mode === "view") {
    const p = document.createElement("p");
    p.className = "comment-modal-text";
    p.textContent = state.text;
    commentModalBody.appendChild(p);
    commentModalActionBtn.hidden = !state.canEdit;
    commentModalActionBtn.textContent = "수정";
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.id = "comment-modal-textarea";
  textarea.className = "tweet-comment-editor-textarea";
  textarea.rows = 5;
  textarea.value = state.text;
  commentModalBody.appendChild(textarea);
  commentModalActionBtn.hidden = false;
  commentModalActionBtn.textContent = "저장";
}

function closeCommentModal() {
  commentModal.hidden = true;
  commentModalState = null;
}

commentModalCloseBtn.addEventListener("click", closeCommentModal);
commentModal.addEventListener("click", (e) => {
  if (e.target === commentModal) closeCommentModal();
});

commentModalActionBtn.addEventListener("click", async () => {
  const state = commentModalState;
  if (!state) return;
  if (state.mode === "view") {
    state.mode = "edit";
    renderCommentModalBody();
    return;
  }
  const textarea = document.getElementById("comment-modal-textarea");
  const newText = textarea.value.trim();
  if (state.onSave) {
    try {
      await state.onSave(newText);
    } catch (e) {
      alert("이미지 코멘트 저장에 실패했습니다: " + e.message);
    }
  }
});

// ---------- 이미지 코멘트 보기 (홈 화면 카드 썸네일용) ----------
// 옆에 뜰 대화창이 없는 상황이라, 원래 방식(배경을 어둡게 덮고 가운데 뜨는 모달)을 씁니다.
const thumbCommentModal = document.getElementById("thumb-comment-modal");
const thumbCommentModalText = document.getElementById("thumb-comment-modal-text");
const thumbCommentModalCloseBtn = document.getElementById("thumb-comment-modal-close-btn");

let thumbCommentModalKey = null;

function openThumbCommentModal(comment, key) {
  thumbCommentModalText.textContent = comment;
  thumbCommentModalKey = key || null;
  thumbCommentModal.hidden = false;
}

function closeThumbCommentModal() {
  thumbCommentModal.hidden = true;
  thumbCommentModalKey = null;
}

thumbCommentModalCloseBtn.addEventListener("click", closeThumbCommentModal);
thumbCommentModal.addEventListener("click", (e) => {
  if (e.target === thumbCommentModal) closeThumbCommentModal();
});

// ---------- 이미지 원본 크게 보기 (대화 이미지 / 코멘트 이미지 공통) ----------
// 예전엔 이미지를 누르면 새 탭이 열려서 원본 그대로였는데, 화면이 큰 원본을
// 그대로 띄우다 보니 오히려 화질이 낮아 보인다는 문제가 있었습니다. 이제는
// 새 탭 대신 앱 안에서 화면 정중앙에 원래 비율 그대로(뷰포트의 90%까지만
// 줄여서) 보여줍니다.
const imageViewerModal = document.getElementById("image-viewer-modal");
const imageViewerImg = document.getElementById("image-viewer-img");
const imageViewerCloseBtn = document.getElementById("image-viewer-close-btn");

// X(트위터) 이미지 CDN(pbs.twimg.com)은 타임라인에 보여줄 때 보통 축소된
// 미리보기 크기(name=small 등)로 주소를 내려주는데, 북마클릿이 그 <img src>를
// 그대로 캡처하다 보니 저장되는 주소 자체가 이미 축소본입니다(앱이 따로
// 이미지를 리사이즈/압축하는 게 아닙니다). 같은 주소의 name 파라미터를
// orig로 바꾸면 트위터 CDN에서 원본 해상도를 그대로 받아올 수 있어서, 원본
// 크기로 보여줘야 할 때(이미지 뷰어, 코멘트 패널의 큰 이미지)는 이 함수를
// 거쳐서 주소를 바꿔줍니다. 트위터 CDN 주소가 아니면 그대로 둡니다. 이미
// 저장되어 있는 예전 카드들도 그대로 적용되고(저장된 주소 자체를 바꾸는 게
// 아니라 보여줄 때만 바꾸는 방식), 목록의 작은 썸네일은 로딩 속도를 위해
// 그대로 둡니다.
function toOriginalQualityImageUrl(url) {
  try {
    const u = new URL(url, location.href);
    if (u.hostname === "pbs.twimg.com" && u.pathname.startsWith("/media/")) {
      u.searchParams.set("name", "orig");
      return u.toString();
    }
  } catch (e) {}
  return url;
}

// sourceItem: 갤러리에서 열었을 때만 그 항목(.reference-item) 엘리먼트를 넘겨줍니다.
// 닫을 때 그 항목 하나만 revealed를 풀기 위해 기억해두는 용도라, 갤러리가
// 아닌 곳(트윗/카톡/SumOne 이미지 등)에서 열 때는 생략하면 됩니다.
let imageViewerSourceItem = null;
// 대화창(detailHistoryPushed)과 같은 방식: 이미지 뷰어를 열 때도 히스토리를
// 하나 쌓아둬서, 폰 뒤로가기를 눌렀을 때 사이트를 나가는 대신 이 뷰어만
// 닫히게 합니다(전에는 히스토리를 안 쌓아서 뒤로가기를 누르면 사이트
// 자체가 꺼져버렸습니다).
let imageViewerHistoryPushed = false;
function openImageViewer(url, sourceItem) {
  imageViewerImg.src = toOriginalQualityImageUrl(url);
  imageViewerModal.hidden = false;
  imageViewerSourceItem = sourceItem || null;
  // 뷰어가 이미 열린 채로 또 불려도(같은 이미지를 빠르게 또 누르는 등) 히스토리는 한 번만
  // 쌓습니다. 두 번 쌓으면 닫을 때 하나가 남아서 뒤로가기가 한 번 헛돌고, 한 번 더 누르면
  // 사이트를 나가버립니다.
  if (!imageViewerHistoryPushed) {
    history.pushState({ memoriesImageViewerOpen: true }, "");
    imageViewerHistoryPushed = true;
  }
}

function closeImageViewer() {
  imageViewerModal.hidden = true;
  imageViewerImg.src = "";
  // 모바일에서 두 번째 탭으로 원본을 열었던 갤러리 항목은, 닫으면 코멘트가
  // 가려진 처음 모습으로 되돌려놓습니다(aeoniandreams/lookbook의 라이트박스와 같은 동작).
  // 원본을 연 그 항목만 되돌리고, 다른 항목이 우연히 펼쳐져 있어도 건드리지 않습니다.
  if (imageViewerSourceItem) {
    imageViewerSourceItem.classList.remove("revealed");
    imageViewerSourceItem = null;
  }
  if (imageViewerHistoryPushed) {
    imageViewerHistoryPushed = false;
    programmaticHistoryBack();
  }
}

imageViewerCloseBtn.addEventListener("click", closeImageViewer);
imageViewerModal.addEventListener("click", (e) => {
  if (e.target === imageViewerModal) closeImageViewer();
});

// ---------- 코멘트-문구 강조(트윗/카카오 공용) ----------
// 코멘트를 작성/수정/보기할 때, 왼쪽 스레드에서 관련 있는 문구를 드래그로 여러 개
// 골라둘 수 있습니다(서로 다른 메시지에 걸쳐도 됩니다). 그 코멘트 창이 열려 있는
// 동안엔, 골라둔 문구가 있는 메시지에서 골라둔 부분은 그대로 두고 나머지만 아주
// 옅게 표시해서 "이 코멘트가 뭘 가리키는지" 한눈에 알아볼 수 있게 합니다. 위치
// (몇 번째 글자)가 아니라 "고른 문자열 자체"를 저장해두고, 표시할 때마다 원본
// 텍스트 안에서 다시 찾습니다 — 나중에 메시지 내용이 살짝 바뀌어도 덜 깨집니다.
function computeHighlightSegments(text, phrases) {
  const ranges = [];
  phrases.forEach((phrase) => {
    if (!phrase) return;
    const idx = text.indexOf(phrase);
    if (idx === -1) return; // 원문에서 못 찾으면(내용이 바뀌었거나) 그냥 무시합니다.
    ranges.push([idx, idx + phrase.length]);
  });
  if (ranges.length === 0) return null;
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  ranges.forEach(([s, e]) => {
    const last = merged[merged.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else merged.push([s, e]);
  });
  const segments = [];
  let cursor = 0;
  merged.forEach(([s, e]) => {
    if (s > cursor) segments.push({ text: text.slice(cursor, s), dim: true });
    segments.push({ text: text.slice(s, e), dim: false });
    cursor = e;
  });
  if (cursor < text.length) segments.push({ text: text.slice(cursor), dim: true });
  return segments;
}

// editing이 true(코멘트를 쓰거나 고치는 중)면 고른 부분을 포인트색 연한 형광펜으로
// 표시하고 나머지는 살짝만(40%) 흐리게 해서, 추가로 고를 곳을 찾기 쉽게 합니다. 코멘트를
// 읽을 때(editing이 false)는 고른 부분은 그대로, 나머지는 거의 안 보일 만큼 흐리게 합니다.
function renderTextWithHighlight(textEl, originalText, phrases, editing = false) {
  const segments = phrases.length ? computeHighlightSegments(originalText, phrases) : null;
  if (!segments) {
    textEl.textContent = originalText;
    return;
  }
  textEl.innerHTML = "";
  segments.forEach((seg) => {
    if (seg.dim) {
      const span = document.createElement("span");
      span.className = "comment-highlight-dim" + (editing ? " comment-highlight-dim-soft" : "");
      span.textContent = seg.text;
      textEl.appendChild(span);
    } else if (editing) {
      const mark = document.createElement("mark");
      mark.className = "comment-highlight-mark";
      mark.textContent = seg.text;
      textEl.appendChild(mark);
    } else {
      textEl.appendChild(document.createTextNode(seg.text));
    }
  });
}

// threadEl 밑의 rowSelector 요소들을 훑어서, dataset.commentKey가 highlights의
// targetKey와 일치하는 메시지엔 부분 강조(고른 부분만 원래 색, 나머지는 흐리게)를
// 적용합니다. 그 코멘트와 무관한(=드래그로 안 고른) 메시지는 대화창에 보이는
// 전체를 흐리게 처리해서, 고른 부분이 한눈에 도드라져 보이게 합니다.
function applyThreadHighlights(threadEl, rowSelector, textSelector, originalTextByKey, highlights, editing = false) {
  const byTarget = new Map();
  (highlights || []).forEach((h) => {
    if (!h || !h.targetKey || !h.text) return;
    if (!byTarget.has(h.targetKey)) byTarget.set(h.targetKey, []);
    byTarget.get(h.targetKey).push(h.text);
  });

  const rows = Array.from(threadEl.querySelectorAll(rowSelector));
  // 코멘트를 쓰거나 고치는 중에는 드래그 선택 색도 연한 형광펜 색으로 보이게 표시를 붙입니다.
  threadEl.classList.toggle("excerpt-editing", editing);

  rows.forEach((row) => {
    const key = row.dataset.commentKey;
    const textEl = row.querySelector(textSelector);
    if (!textEl || key === undefined) return;
    const original = originalTextByKey.get(key);
    if (original === undefined) return;

    if (byTarget.size === 0) {
      setTextWithSearchMarks(textEl, original, threadEl.dataset.searchNeedle || "");
    } else if (byTarget.has(key)) {
      renderTextWithHighlight(textEl, original, byTarget.get(key), editing);
    } else {
      textEl.innerHTML = "";
      const span = document.createElement("span");
      span.className = "comment-highlight-dim" + (editing ? " comment-highlight-dim-soft" : "");
      span.textContent = original;
      textEl.appendChild(span);
    }
  });
  // 본문을 다시 그렸으니, 검색어 이동 버튼(attachSearchHitNav)이 "지금 위치" 표시를 다시 칠하도록 알립니다.
  threadEl.dispatchEvent(new Event("search-marks-rebuilt"));
}

// 스레드 안에서 드래그로 문구를 고르면 onCaptured(targetKey, text)를 불러줍니다.
// 코멘트 작성/수정 중일 때만 동작하도록 isEditingFn으로 켜고 끕니다(보기 중이거나
// 코멘트 창이 아예 안 열려 있으면 아무 일도 하지 않음). 드래그가 두 메시지에 걸쳐
// 있으면(예: 한 트윗 끝~다음 트윗 시작) 어느 쪽 것인지 애매하므로 무시합니다.
function captureThreadSelection(threadEl, rowSelector, isEditingFn, onCaptured) {
  threadEl.addEventListener("mouseup", () => {
    if (!isEditingFn()) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString().trim();
    const anchorEl = sel.anchorNode && (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode);
    const focusEl = sel.focusNode && (sel.focusNode.nodeType === 3 ? sel.focusNode.parentElement : sel.focusNode);
    const anchorRow = anchorEl && anchorEl.closest(rowSelector);
    const focusRow = focusEl && focusEl.closest(rowSelector);
    sel.removeAllRanges();
    if (!text || !anchorRow || anchorRow !== focusRow) return;
    const targetKey = anchorRow.dataset.commentKey;
    if (targetKey === undefined) return;
    onCaptured(targetKey, text);
  });
}

// 발췌(드래그로 문구 선택) 기능은 모바일 터치 환경에서 제대로 동작하지
// 않아서, 모바일에서는 안내 문구를 다른 걸로 보여줍니다. CSS의 모바일
// 기준(480px 이하 + 터치 전용 기기)과 똑같은 조건을 씁니다.
function isMobileViewport() {
  return window.matchMedia("(max-width: 480px) and (hover: none) and (pointer: coarse)").matches;
}

// 코멘트 창이 대화창 옆 패널이 아니라 화면을 덮는 바텀시트로 뜨는 화면인지.
// CSS의 @media (min-width: 1100px)(그 이상이면 옆 패널) 기준과 똑같이 맞춥니다.
// 폰뿐 아니라 태블릿, 가로로 돌린 폰, 좁은 데스크탑 창도 바텀시트로 뜨기 때문에,
// "발췌 본문 보기" 버튼도 이 기준으로 보여줍니다(터치 여부/관리자 여부와 무관).
function isCommentSheetLayout() {
  return !window.matchMedia("(min-width: 1100px)").matches;
}

// "발췌 본문 보기": 코멘트 창이 바텀시트로 뜨는 화면에선 시트가 화면을 많이
// 덮고 뒤에 딤까지 깔려서, 대화창에서 발췌된 문구를 보기 어렵습니다. 이
// 버튼을 누르면 코멘트 창을 잠깐 내리고(.excerpt-peek로 숨김) 첫 발췌가 있는
// 메시지로 스크롤해서, 발췌된 문구만 진하게 보이는 대화창을 그대로 보여줍니다.
// 그동안 화면 아래의 "코멘트 다시 보기" 바를 누르면 코멘트 창이 돌아옵니다.
// 코멘트 창 자체의 상태(열려 있음/보던 코멘트)는 건드리지 않고 가리기만 합니다.
const excerptPeekBar = document.getElementById("excerpt-peek-bar");
let excerptPeekPanel = null;

function hasExcerpts(highlights) {
  return Array.isArray(highlights) && highlights.some((h) => h && h.text && h.targetKey !== undefined && h.targetKey !== null);
}

function enterExcerptPeek(panelEl, threadEl, rowSelector, highlights) {
  panelEl.classList.add("excerpt-peek");
  excerptPeekPanel = panelEl;
  excerptPeekBar.hidden = false;
  const keys = new Set((highlights || []).filter((h) => h && h.text).map((h) => String(h.targetKey)));
  const firstRow = Array.from(threadEl.querySelectorAll(rowSelector)).find((row) => keys.has(row.dataset.commentKey));
  if (firstRow) firstRow.scrollIntoView({ block: "center", behavior: "smooth" });
}

function exitExcerptPeek() {
  if (excerptPeekPanel) excerptPeekPanel.classList.remove("excerpt-peek");
  excerptPeekPanel = null;
  excerptPeekBar.hidden = true;
}
excerptPeekBar.addEventListener("click", exitExcerptPeek);

// 코멘트 작성/수정 패널 안에, 지금까지 고른 문구들을 칩(chip) 목록으로 보여줍니다.
// x를 누르면 목록에서 빼고 다시 그립니다(패널+스레드 강조 둘 다 rerender가 갱신).
function renderHighlightPicker(container, highlights, rerender) {
  const wrap = document.createElement("div");
  wrap.className = "comment-highlight-picker";
  const hint = document.createElement("p");
  hint.className = "comment-highlight-hint";
  hint.textContent = isMobileViewport()
    ? "모바일 환경에서는 발췌 기능을 지원하지 않습니다."
    : "왼쪽 대화에서 관련 문구를 드래그하면 이 코멘트에 연결됩니다 (여러 개 가능).";
  wrap.appendChild(hint);
  if (highlights.length > 0) {
    const chipRow = document.createElement("div");
    chipRow.className = "comment-highlight-chip-row";
    highlights.forEach((h, i) => {
      const chip = document.createElement("span");
      chip.className = "comment-highlight-chip";
      const label = document.createElement("span");
      label.className = "comment-highlight-chip-text";
      label.textContent = h.text;
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "comment-highlight-chip-remove";
      removeBtn.textContent = "✕";
      removeBtn.setAttribute("aria-label", "선택한 문구 삭제");
      removeBtn.addEventListener("click", () => {
        highlights.splice(i, 1);
        rerender();
      });
      chip.append(label, removeBtn);
      chipRow.appendChild(chip);
    });
    wrap.appendChild(chipRow);
  }
  container.appendChild(wrap);
}

// 코멘트 창(바텀시트/옆 패널)의 스크롤을 맨 위로 되돌립니다. 긴 코멘트를 읽고 닫았다가 같은 창을
// 다시 열면 읽던 위치 그대로 아래로 내려간 채 떠서 처음부터 안 보였습니다. 열 때와 닫을 때마다
// 맨 위로 돌려놓습니다(쓰는 중에 보기/수정 모드가 바뀌어 다시 그려질 땐 건드리지 않습니다).
function resetCommentPanelScroll(panelEl) {
  const card = panelEl.querySelector(".tweet-comment-panel-card");
  if (card) card.scrollTop = 0;
}

// ---------- 트윗 코멘트 보기/작성/수정 ----------
// 관리자가 아닌 사용자는 항상 "wine" 아이콘으로 저장되고, 관리자는 message-circle/coffee
// 중 하나를 골라 저장합니다. (본인 역할의 코멘트만 쓸 수 있게 firestore.rules에서 막아둡니다.)
// 한 트윗에 코멘트가 여러 개 쌓일 수 있어서, 역할(user/admin)별 배열로 저장합니다.
function findCommentEntry(commentKey, role, entryId) {
  const commentDoc = currentTweetComments.get(commentKey);
  if (!commentDoc || !role || !entryId) return null;
  const arr = commentDoc[role] || [];
  return arr.find((e) => e.id === entryId) || null;
}

// ---------- 코멘트 글 서식(취소선 / 회색 글씨 / 포인트색 글씨) ----------
// 코멘트 글 블록은 { type: "text", text: "글자만(서식 없는 원문)", html?: "서식 있는 본문" }으로
// 저장합니다. html에는 <s>(취소선)와 <span class="cm-gray|cm-accent|cm-plain">(글씨 색)만
// 들어가고, 줄바꿈은 글자 그대로의 "\n"입니다(보기 화면의 white-space: pre-wrap이 처리).
// 서식이 없는 코멘트(예전 코멘트 포함)는 html 없이 text만 있고, text는 서식이 있어도 항상
// 같이 저장돼서 알림 같은 "글이 있는지" 판단은 그대로 text로 합니다. 색은 클래스(cm-*)로만
// 저장해서 밝은/야간 모드에 따라 자동으로 맞는 색으로 보입니다.
const COMMENT_FORMAT_CLASSES = ["cm-gray", "cm-accent", "cm-plain"];
// 작성칸에서 색을 입힐 땐 브라우저(execCommand)가 만들어 주는 <font color="..."> 태그를
// 쓰는데, 색 값 자리에 아래 표식 색을 넣고 저장할 때 클래스로 바꿔 저장합니다
// (화면에 보이는 색은 CSS의 font[color="..."] 규칙이 테마 색으로 바꿔 보여줌).
const COMMENT_COLOR_SENTINELS = { "cm-accent": "#010203", "cm-gray": "#010204", "cm-plain": "#010205" };
const COMMENT_COLOR_VARS = { "cm-accent": "--accent", "cm-gray": "--muted-pale" };

function commentColorClassOf(el) {
  const tag = el.tagName.toLowerCase();
  if (tag === "span") {
    const cls = Array.from(el.classList).find((c) => COMMENT_FORMAT_CLASSES.includes(c));
    if (cls) return cls;
  }
  const raw = tag === "font" ? el.getAttribute("color") : el.style && el.style.color;
  if (!raw) return null;
  const rgb = toRgbColorString(raw);
  return Object.keys(COMMENT_COLOR_SENTINELS).find((cls) => toRgbColorString(COMMENT_COLOR_SENTINELS[cls]) === rgb) || null;
}

// 작성칸(contenteditable)의 내용을 { text, html }로 바꿉니다. 허용하는 서식 외의 태그는
// 벗겨내고 글자만 남기며, <div>/<p>/<br>로 만들어진 줄바꿈은 "\n"으로 통일합니다.
function serializeCommentEditor(root) {
  let text = "";
  let html = "";
  const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const endsWithNewline = () => text === "" || text.endsWith("\n");
  const push = (t) => {
    text += t;
    html += esc(t);
  };
  const walk = (node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        push(child.textContent);
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const tag = child.tagName.toLowerCase();
      if (tag === "br") {
        // 줄 안에 다른 내용이 있는 블록의 맨 끝 <br>은 줄 끝 표시일 뿐이라 건너뜁니다.
        const parent = child.parentElement;
        const isBlockTail =
          parent && parent !== root && /^(div|p)$/.test(parent.tagName.toLowerCase()) && !child.nextSibling && parent.childNodes.length > 1;
        if (!isBlockTail) push("\n");
        return;
      }
      if (tag === "div" || tag === "p") {
        if (!endsWithNewline()) push("\n");
        walk(child);
        return;
      }
      if (tag === "s" || tag === "strike" || tag === "del") {
        html += "<s>";
        walk(child);
        html += "</s>";
        return;
      }
      const cls = commentColorClassOf(child);
      if (cls) {
        html += `<span class="${cls}">`;
        walk(child);
        html += "</span>";
        return;
      }
      walk(child);
    });
  };
  walk(root);
  return { text, html };
}

// 저장된 html을 화면에 그릴 안전한 노드로 바꿉니다. 다른 사람이 쓴 코멘트도 보게 되므로
// (일반 사용자가 Firestore에 직접 쓴 값일 수도 있어서) 허용 목록(<s>, 지정한 색 클래스의
// <span>, 줄바꿈)만 살리고 나머지는 전부 글자로만 풀어서 만듭니다.
function buildSafeCommentFragment(html) {
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const out = document.createDocumentFragment();
  const walk = (node, parent) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        parent.appendChild(document.createTextNode(child.textContent));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        if (tag === "script" || tag === "style" || tag === "template") return;
        if (tag === "br") {
          parent.appendChild(document.createTextNode("\n"));
        } else if (tag === "s" || tag === "strike" || tag === "del") {
          const el = document.createElement("s");
          walk(child, el);
          parent.appendChild(el);
        } else if (tag === "span") {
          const cls = Array.from(child.classList).find((c) => COMMENT_FORMAT_CLASSES.includes(c));
          if (cls) {
            const el = document.createElement("span");
            el.className = cls;
            walk(child, el);
            parent.appendChild(el);
          } else {
            walk(child, parent);
          }
        } else {
          walk(child, parent);
        }
      }
    });
  };
  walk(parsed.body, out);
  return out;
}

// 보기 화면의 글 요소(el)에 코멘트 글 블록 내용을 채웁니다(서식이 있으면 서식대로).
function setCommentText(el, block) {
  if (block.html) el.replaceChildren(buildSafeCommentFragment(block.html));
  else el.textContent = block.text || "";
  colorCommentLeadingBracket(el);
}

// 글 맨 앞의 말머리("[2026] 내용"의 "[2026]")를 포인트색(파란색)으로 보여줍니다. 보기 화면에서
// 그릴 때만 입히고 저장된 글은 건드리지 않아서, 예전 코멘트에도 똑같이 적용됩니다. 글이 "["로
// 바로 시작하고 같은 글 조각 안에서 "]"로 닫히는 경우만 해당하며, 이미 직접 색(회색/파란색)을
// 입힌 글이면 그 색을 그대로 둡니다.
function colorCommentLeadingBracket(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const first = walker.nextNode();
  if (!first) return;
  const m = first.nodeValue.match(/^\[[^\[\]\n]+\]/);
  if (!m) return;
  if (first.parentElement && first.parentElement.closest(".cm-gray, .cm-accent, .cm-plain")) return;
  first.splitText(m[0].length);
  const span = document.createElement("span");
  span.className = "comment-leading-tag";
  span.textContent = m[0];
  first.replaceWith(span);
}

// 저장할 글 블록을 만듭니다. 서식(<s>, <span>)이 실제로 하나도 없으면 html은 저장하지 않습니다.
function finalizeCommentTextBlock(b, extra = {}) {
  // 맨 앞/맨 뒤의 줄바꿈(엔터)도 입력한 그대로 저장합니다(예전엔 trim()으로 잘려서 저장하면 없던 일이
  // 됐습니다). 다만 글자가 하나도 없고 줄바꿈/공백뿐인 블록은 빈 블록으로 보고 비워서 저장하지 않게 합니다.
  const raw = b.text || "";
  const text = raw.trim() === "" ? "" : raw;
  const out = { type: "text", text, ...extra };
  const html = b.html || "";
  if (text && html && /<(s|span)[ >]/.test(html)) out.html = html;
  return out;
}

// 작성/수정 중 글 블록 하나의 서식 입력칸(contenteditable)과 서식 버튼 줄을 만듭니다.
// 입력할 때마다 block.text / block.html을 갱신합니다.
let commentEditorRange = null; // 마지막으로 글 입력칸 안에 있던 선택 범위(버튼을 눌러도 잃지 않게)
let commentEditorEl = null;
document.addEventListener("selectionchange", () => {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.anchorNode) return;
  const node = sel.anchorNode.nodeType === Node.ELEMENT_NODE ? sel.anchorNode : sel.anchorNode.parentElement;
  const editor = node && node.closest(".comment-rich-editor");
  if (editor) {
    commentEditorEl = editor;
    commentEditorRange = sel.getRangeAt(0).cloneRange();
  }
});
function createCommentRichEditor(block) {
  const wrap = document.createElement("div");
  wrap.className = "comment-rich-wrap";

  const editor = document.createElement("div");
  editor.className = "comment-rich-editor";
  editor.contentEditable = "true";
  editor.setAttribute("role", "textbox");
  editor.setAttribute("aria-multiline", "true");
  editor.dataset.placeholder = "이 내용에 대한 코멘트를 입력하세요";
  if (block.html) editor.appendChild(buildSafeCommentFragment(block.html));
  else editor.textContent = block.text || "";

  const sync = () => {
    // 다 지우고 나면 브라우저가 <br> 같은 찌꺼기를 남겨서 안내 문구(:empty)가 안 뜨니 비워줍니다.
    if (editor.textContent === "") editor.replaceChildren();
    const { text, html } = serializeCommentEditor(editor);
    block.text = text;
    block.html = html;
  };
  editor.addEventListener("input", sync);
  // 다른 곳의 서식(배경색 등)이 같이 들어오지 않도록 붙여넣기는 글자만 받습니다.
  editor.addEventListener("paste", (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, pasted);
  });

  const bar = document.createElement("div");
  bar.className = "comment-format-bar";
  const restoreSelection = () => {
    editor.focus();
    if (commentEditorEl === editor && commentEditorRange) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(commentEditorRange);
    }
  };
  const bindButton = (btn, run) => {
    // 버튼을 눌러도 입력칸의 선택 범위가 풀리지 않게 마우스 누름 동작을 막습니다.
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => {
      restoreSelection();
      run();
      sync();
    });
  };

  const strikeBtn = document.createElement("button");
  strikeBtn.type = "button";
  strikeBtn.className = "app-info-format-btn";
  strikeBtn.setAttribute("aria-label", "취소선");
  strikeBtn.innerHTML = "<s>S</s>";
  bindButton(strikeBtn, () => document.execCommand("strikeThrough", false, null));
  bar.appendChild(strikeBtn);

  // 색 버튼: 이미 그 색이 적용된 부분에서 같은 버튼을 한 번 더 누르면 기본 글씨색으로 되돌립니다.
  [
    ["cm-gray", "app-info-color-gray", "회색 글씨"],
    ["cm-accent", "app-info-color-accent", "포인트색 글씨"],
  ].forEach(([cls, btnClass, label]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "app-info-color-btn " + btnClass;
    btn.setAttribute("aria-label", label);
    bindButton(btn, () => {
      const sel = window.getSelection();
      if (sel.rangeCount === 0 || sel.getRangeAt(0).collapsed) return;
      const target = getComputedStyle(document.documentElement).getPropertyValue(COMMENT_COLOR_VARS[cls]).trim();
      const current = document.queryCommandValue("foreColor");
      const already = current && toRgbColorString(current) === toRgbColorString(target);
      document.execCommand("foreColor", false, already ? COMMENT_COLOR_SENTINELS["cm-plain"] : COMMENT_COLOR_SENTINELS[cls]);
    });
    bar.appendChild(btn);
  });

  wrap.append(bar, editor);
  return wrap;
}

// 코멘트 하나를 텍스트/이미지 블록 배열로 정규화합니다. 예전 형식(문자열 text만
// 있고 content가 없는 코멘트)도 텍스트 블록 하나짜리로 자연스럽게 변환됩니다.
function getCommentBlocks(entry) {
  if (entry && Array.isArray(entry.content)) return entry.content;
  return [{ type: "text", text: (entry && entry.text) || "" }];
}

// textarea 높이를 내용물 분량에 맞게 늘립니다(한 줄 고정 대신 자동으로
// 커지는 입력칸을 만들 때 공통으로 씁니다).
function autoResizeTextarea(el) {
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
}

// 이미지 블록의 URL 목록을 꺼냅니다. urls(배열, 여러 장)가 없으면 예전
// 한 장짜리 형식(url 문자열 하나)도 자연스럽게 배열로 바꿔줍니다.
function getBlockImageUrls(block) {
  if (Array.isArray(block.urls)) return block.urls.filter(Boolean);
  return block.url ? [block.url] : [];
}

// 이미지 블록 하나를 보여주는 엘리먼트를 만듭니다. 이미지가 2장이면 트위터 대화창처럼 같은 높이로
// 나란히 놓고(각자 원본 비율을 지킨 채 폭을 꽉 채움), 3장부터는 화살표 두 개로 넘겨보는 캐러셀이
// 되고 우측 하단에 "n / 전체" 배지가 뜹니다.
function createCommentBlockImageView(urls) {
  const wrap = document.createElement("div");
  wrap.className = "comment-block-image-wrap";

  if (urls.length === 2) {
    wrap.classList.add("comment-block-image-pair");
    const imgs = urls.map((url) => {
      const img = document.createElement("img");
      img.className = "tweet-comment-block-image";
      img.alt = "";
      img.src = toOriginalQualityImageUrl(url);
      img.style.flex = "1 1 0"; // 비율을 읽어오기 전엔 반반
      img.addEventListener("click", () => openImageViewer(url));
      wrap.appendChild(img);
      return img;
    });
    // 폭을 가로/세로 비율(w/h)에 비례해서 나눠 가지면 두 사진의 높이가 같아집니다.
    Promise.all(urls.map((url) => getImageDimensions(url))).then((dims) => {
      dims.forEach((dim, i) => {
        imgs[i].style.flex = `${dim.w / dim.h} 1 0`;
      });
    });
    return wrap;
  }

  const img = document.createElement("img");
  img.className = "tweet-comment-block-image";
  img.alt = "";
  img.addEventListener("click", () => openImageViewer(urls[current]));
  wrap.appendChild(img);

  let current = 0;
  const counter = document.createElement("span");
  counter.className = "comment-block-image-counter";

  function update() {
    img.src = toOriginalQualityImageUrl(urls[current]);
    counter.textContent = `${current + 1} / ${urls.length}`;
  }

  if (urls.length > 1) {
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "comment-block-carousel-arrow comment-block-carousel-prev";
    prevBtn.innerHTML = CHEVRON_LEFT_ICON_SVG;
    prevBtn.setAttribute("aria-label", "이전 이미지");
    prevBtn.addEventListener("click", () => {
      current = (current - 1 + urls.length) % urls.length;
      update();
    });

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "comment-block-carousel-arrow comment-block-carousel-next";
    nextBtn.innerHTML = CHEVRON_RIGHT_ICON_SVG;
    nextBtn.setAttribute("aria-label", "다음 이미지");
    nextBtn.addEventListener("click", () => {
      current = (current + 1) % urls.length;
      update();
    });

    wrap.append(prevBtn, nextBtn, counter);
  }

  update();
  return wrap;
}

function openTweetCommentView(commentKey, role, entryId) {
  // 이미지 설명 창과 겹쳐서 뜨지 않도록, 열려 있으면 먼저 닫습니다.
  closeCommentModal();
  const entry = findCommentEntry(commentKey, role, entryId);
  tweetCommentPanelState = { commentKey, role, entryId, mode: "view", highlights: (entry && entry.highlights) || [] };
  // hidden을 먼저 풀어야 합니다. renderTweetCommentPanel() 안에서 블록
  // textarea 높이를 scrollHeight로 재는데, 패널이 아직 hidden(=display:none)인
  // 상태면 레이아웃 자체가 없어서 scrollHeight가 0으로 나와 칸이 한 줄도
  // 안 되게 찌그러져 보였습니다(글자를 입력하는 순간 다시 계산되어 정상으로
  // 돌아왔던 것도 이 때문).
  tweetCommentPanel.hidden = false;
  resetCommentPanelScroll(tweetCommentPanel); // 읽던 위치가 남지 않게 맨 위부터 보여줍니다.
  renderTweetCommentPanel();
}

function openTweetCommentCompose(commentKey) {
  closeCommentModal();
  tweetCommentPanelState = {
    commentKey,
    role: null,
    entryId: null,
    mode: "compose",
    adminType: "message-circle",
    highlights: [],
  };
  tweetCommentPanel.hidden = false;
  resetCommentPanelScroll(tweetCommentPanel); // 읽던 위치가 남지 않게 맨 위부터 보여줍니다.
  renderTweetCommentPanel();
  // 코멘트 작성 창은 특정 "보기" 버튼과 무관하니, 다른 코멘트를 보다가 넘어온
  // 거라면 그 버튼의 강조 표시를 지웁니다.
  setActiveTweetCommentViewBtn(null);
}

function closeTweetCommentPanel() {
  exitExcerptPeek();
  resetCommentPanelScroll(tweetCommentPanel);
  tweetCommentPanel.hidden = true;
  tweetCommentPanelState = null;
  setActiveTweetCommentViewBtn(null);
  applyTweetThreadHighlights([]); // 코멘트 창을 닫으면 왼쪽 스레드 강조도 해제합니다.
}

captureThreadSelection(
  detailThread,
  ".message-row",
  () => !!tweetCommentPanelState && (tweetCommentPanelState.mode === "compose" || tweetCommentPanelState.mode === "edit"),
  (targetKey, text) => {
    tweetCommentPanelState.highlights.push({ targetKey, text });
    renderTweetCommentPanel();
  }
);

// 코멘트를 새로 쓰거나 고치는 중(저장 전)인지 확인합니다. 그냥 보기만 하는
// 중이면 잃을 내용이 없으니 확인 없이 바로 나가도 됩니다.
function isEditingTweetComment() {
  return (
    !tweetCommentPanel.hidden &&
    !!tweetCommentPanelState &&
    (tweetCommentPanelState.mode === "edit" || tweetCommentPanelState.mode === "compose")
  );
}

// 카카오톡/SumOne 코멘트 창이 열려 있고, 새로 쓰거나 고치는 중인지(보기만 하는 중이면 false).
function isEditingCommentPanel(panelEl, state) {
  return !panelEl.hidden && !!state && (state.mode === "edit" || state.mode === "compose");
}

// 코멘트 작성/수정 창을 "나가려는" 시도(뒤로가기 버튼, 바깥 클릭, 폰 뒤로가기)를
// 여기서 공통으로 처리합니다. 편집 중이면 확인창을 띄우고, 취소하면 아무 일도
// 안 일어나게(false 반환) 해서 작성하던 내용이 실수로 사라지지 않게 합니다.
function tryLeaveTweetCommentPanel() {
  if (isEditingTweetComment() && !confirm("정말 뒤로 가시겠어요? 작성 중인 코멘트는 되돌릴 수 없습니다.")) {
    return false;
  }
  closeTweetCommentPanel();
  return true;
}

// 코멘트 블록(텍스트/이미지) 목록을 "보기" 모드로 그려서 container에 붙입니다.
// 트윗 코멘트/카톡 코멘트 둘 다 씁니다.
function renderCommentBlocksView(container, blocks) {
  // 글 블록이 연달아 나올 때만(사이에 이미지 블록이 없을 때만) 그 사이에 구분선을 자동으로 놓습니다.
  let prevWasText = false;
  blocks.forEach((block) => {
    if (block.type === "image") {
      const urls = getBlockImageUrls(block);
      if (!urls.length) return;
      container.appendChild(createCommentBlockImageView(urls));
      prevWasText = false;
    } else {
      if (!block.text) return;
      if (prevWasText) {
        const divider = document.createElement("div");
        divider.className = "comment-block-divider";
        container.appendChild(divider);
      }
      prevWasText = true;
      const p = document.createElement("p");
      p.className = "comment-modal-text";
      setCommentText(p, block);
      container.appendChild(p);
    }
  });
}

// 저장된 코멘트를 "보기" 화면에 그립니다(트윗/카톡/SumOne 코멘트 창 공용).
// 커피/와인 코멘트는 캐릭터 이미지를 아이콘처럼 붙이고, 글은 그 이미지 오른쪽부터
// 시작합니다. 작성/수정 창에는 붙이지 않습니다.
// 와인=모자 쓴 캐릭터, 커피=긴 머리 캐릭터. 다른 종류(말풍선 등)는 그대로입니다.
// 이미지는 "가장 위의 글 박스" 하나에만 붙습니다(글 박스가 여러 개여도, 이미지 박스가
// 먼저 나와도 마찬가지). 글 박스가 하나도 없는 코멘트(이미지뿐)는 이미지 박스 맨 위에 붙입니다.
const COMMENT_TYPE_AVATARS = {
  wine: "images/comment/wine.webp",
  coffee: "images/comment/coffee.webp",
};
// SumOne 부가 기록(message-circle-heart)은 좌/우 두 사람의 채팅처럼 보여줍니다. 말풍선
// 모양 없이 글만 좌/우 정렬하고, 글 위에 이름, 프사 자리(좌/우)에는 캐릭터 이미지를
// 넣습니다. 좌측(中)은 모자 캐릭터(와인 이미지), 우측(珠)은 긴 머리 캐릭터(커피 이미지).
// 이름: 좌측 中也, 우측 윤을 히라가나로 쓴 ゆん.
const NOTE_CHAT_SIDES = {
  left: { name: "中也", avatar: "images/comment/wine.webp" },
  right: { name: "ゆん", avatar: "images/comment/coffee.webp" },
};
function renderNoteChatView(container, blocks) {
  // 같은 쪽 글이 연달아 나오면 한 묶음으로 쳐서 이름/프사는 첫 글에만 보여줍니다(카카오톡
  // 보기와 같은 방식). 이미지 블록이 끼면 묶음이 끊깁니다.
  let prevSide = null;
  blocks.forEach((block) => {
    if (block.type === "image") {
      renderCommentBlocksView(container, [block]);
      prevSide = null;
      return;
    }
    if (!block.text) return;
    const side = block.side === "right" ? "right" : "left";
    const info = NOTE_CHAT_SIDES[side];
    const isFirstOfRun = prevSide !== side;
    prevSide = side;
    // 화면에 놓이는 쪽(displaySide)은 보는 사람에 따라 달라집니다. 관리자 모드에선 저장된 쪽
    // 그대로(中=좌, 珠=우)이고, 일반 모드에선 좌우를 맞바꿔서 中(모자 캐릭터)과 그 글이
    // 오른쪽, 珠(긴 머리 캐릭터)와 그 글이 왼쪽에 옵니다. 이름/프사는 저장된 쪽(info)을
    // 따라가므로 캐릭터와 그 캐릭터의 글은 항상 같이 움직입니다.
    const displaySide = isAdmin ? side : side === "left" ? "right" : "left";

    const row = document.createElement("div");
    row.className = "note-chat-row note-chat-" + displaySide + (isFirstOfRun ? "" : " note-chat-continued");

    const avatarCol = document.createElement("div");
    avatarCol.className = "note-chat-avatar-col";
    if (isFirstOfRun) {
      const avatar = document.createElement("img");
      avatar.className = "note-chat-avatar";
      avatar.src = info.avatar;
      avatar.alt = "";
      avatarCol.appendChild(avatar);
    }

    const body = document.createElement("div");
    body.className = "note-chat-body";
    if (isFirstOfRun) {
      const name = document.createElement("div");
      name.className = "note-chat-name";
      name.textContent = info.name;
      body.appendChild(name);
    }
    const text = document.createElement("p");
    text.className = "note-chat-text";
    setCommentText(text, block);
    body.appendChild(text);

    row.append(avatarCol, body);
    container.appendChild(row);
  });
}

function renderCommentViewBody(container, entry) {
  const blocks = getCommentBlocks(entry);
  if (entry && entry.type === NOTE_COMMENT_TYPE) {
    renderNoteChatView(container, blocks);
    return;
  }
  const avatarSrc = entry && COMMENT_TYPE_AVATARS[entry.type];
  if (!avatarSrc) {
    renderCommentBlocksView(container, blocks);
    return;
  }
  // 먼저 평소처럼 블록들을 그린 뒤, 맨 위 글 박스를 찾아 이미지와 한 묶음(group)으로
  // 감쌉니다. 이미지를 왼쪽에 띄우고(float) 그 글 박스가 뒤따르게 해서, 글은 이미지
  // 오른쪽에서 시작하고 이미지 높이(글씨 두 줄)를 넘는 셋째 줄부터는 이미지 아래로
  // 돌아 들어가 왼쪽 끝부터 이어집니다. 묶음 안에서만 float을 가두기 때문에(flow-root)
  // 뒤에 오는 다른 글 박스/이미지 박스는 이미지 옆으로 끌려 들어오지 않습니다.
  const fragment = document.createDocumentFragment();
  renderCommentBlocksView(fragment, blocks);
  const target = fragment.querySelector(".comment-modal-text") || fragment.firstElementChild;
  if (target) {
    const group = document.createElement("div");
    group.className = "comment-view-avatar-group";
    const avatar = document.createElement("img");
    avatar.className = "comment-view-avatar";
    avatar.src = avatarSrc;
    avatar.alt = "";
    target.replaceWith(group);
    group.append(avatar, target);
  }
  container.appendChild(fragment);
}

// 관리자용 코멘트 종류(message-circle/coffee) 선택 UI. state.adminType을 직접
// 바꾸고 rerender()를 호출해 다시 그리게 합니다(트윗/카톡 코멘트 편집 화면 공용).
// options.includeNote: SumOne 코멘트 "작성" 창에서만 true. message-circle-heart
// (부가 기록)를 세 번째 선택지로 더합니다.
function renderCommentTypeSelector(container, state, rerender, options = {}) {
  const typeBox = document.createElement("div");
  typeBox.className = "tweet-comment-type-options";
  const types = [
    ["message-circle", MESSAGE_CIRCLE_ICON_SVG],
    ["coffee", COFFEE_ICON_SVG],
  ];
  if (options.includeNote) types.push([NOTE_COMMENT_TYPE, MESSAGE_CIRCLE_HEART_ICON_SVG]);
  types.forEach(([type, svg]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "tweet-comment-type-btn" +
      (type === NOTE_COMMENT_TYPE ? " note" : "") +
      (type === state.adminType ? " selected" : "");
    btn.innerHTML = svg;
    btn.setAttribute("aria-label", type);
    btn.addEventListener("click", () => {
      state.adminType = type;
      rerender();
    });
    typeBox.appendChild(btn);
  });
  container.appendChild(typeBox);
}

// 코멘트 텍스트/이미지 블록 목록을 작성/수정 UI로 그려서 container에 붙입니다.
// blocks 배열을 직접 바꾸고, 바뀔 때마다 rerender()를 호출해 다시 그리게 합니다
// (트윗/카톡 코멘트 편집 화면 공용).
// options.note: SumOne 부가 기록(message-circle-heart)을 쓰는 중일 때 true. 이땐 텍스트
// 버튼이 "텍스트 (中)"(좌측 채팅)/"텍스트 (珠)"(우측 채팅) 둘로 나뉘고, 글 블록마다 어느
// 쪽 채팅인지(side: "left"/"right") 표시/전환하는 버튼이 붙습니다.
function renderCommentBlockEditor(container, blocks, rerender, options = {}) {
  const isNote = !!options.note;
  const toolbar = document.createElement("div");
  toolbar.className = "comment-block-toolbar";
  const makeAddTextBtn = (label, side) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-secondary";
    btn.innerHTML = PLUS_ICON_SVG + " " + label;
    btn.addEventListener("click", () => {
      blocks.push(side ? { type: "text", text: "", side } : { type: "text", text: "" });
      rerender();
    });
    return btn;
  };
  const addImageBtn = document.createElement("button");
  addImageBtn.type = "button";
  addImageBtn.className = "btn-secondary";
  addImageBtn.innerHTML = PLUS_ICON_SVG + " 이미지";
  addImageBtn.addEventListener("click", () => {
    blocks.push({ type: "image", urls: [] });
    rerender();
  });
  if (isNote) {
    toolbar.append(makeAddTextBtn("텍스트 (中)", "left"), makeAddTextBtn("텍스트 (珠)", "right"), addImageBtn);
  } else {
    toolbar.append(makeAddTextBtn("텍스트", null), addImageBtn);
  }
  container.appendChild(toolbar);

  const blockList = document.createElement("div");
  blockList.className = "comment-block-list";
  const pendingAutoResizeInputs = [];
  blocks.forEach((block, blockIndex) => {
    const row = document.createElement("div");
    row.className = "comment-block-row";

    // 손잡이(grip)를 드래그해서 블록 순서를 바꿉니다. draggable은 손잡이에만
    // 걸어서(입력칸을 드래그로 오해하지 않게) 시작하고, 드래그 중 보이는
    // 유령 이미지는 setDragImage로 손잡이가 아니라 블록 전체(row)가 되도록
    // 합니다. 작성창 위가 아니라 왼쪽 옆에 오도록, row를 가로 방향으로 두고
    // 손잡이와 내용(입력칸+삭제 버튼)을 나란히 놓습니다.
    row.dataset.blockIndex = blockIndex;

    const handle = document.createElement("span");
    handle.className = "comment-block-drag-handle";
    handle.innerHTML = GRIP_ICON_SVG;
    handle.draggable = true;
    handle.setAttribute("aria-label", "드래그해서 순서 바꾸기");
    handle.addEventListener("dragstart", (e) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(blockIndex));
      e.dataTransfer.setDragImage(row, 16, 16);
      row.classList.add("dragging");
    });
    handle.addEventListener("dragend", () => {
      row.classList.remove("dragging");
    });

    // 모바일 터치는 HTML5 드래그 앤 드롭 이벤트가 안 뜨기 때문에, 손잡이를
    // 손가락으로 누르고 움직이는 동안 그 아래에 있는 블록을 직접 찾아서
    // (elementFromPoint) 같은 방식으로 순서를 바꿉니다.
    let touchFromIndex = null;
    let touchOverRow = null;
    handle.addEventListener("touchstart", () => {
      touchFromIndex = blockIndex;
      touchOverRow = null;
      row.classList.add("dragging");
    }, { passive: true });
    handle.addEventListener("touchmove", (e) => {
      if (touchFromIndex === null) return;
      e.preventDefault(); // 손잡이를 움직이는 동안은 페이지 스크롤 대신 순서 바꾸기로 씁니다.
      const touch = e.touches[0];
      const target = document.elementFromPoint(touch.clientX, touch.clientY);
      const targetRow = target && target.closest(".comment-block-row");
      if (touchOverRow && touchOverRow !== targetRow) touchOverRow.classList.remove("drag-over");
      if (targetRow && targetRow !== row) {
        targetRow.classList.add("drag-over");
        touchOverRow = targetRow;
      } else {
        touchOverRow = null;
      }
    }, { passive: false });
    handle.addEventListener("touchend", () => {
      const fromIndex = touchFromIndex;
      const overRow = touchOverRow;
      touchFromIndex = null;
      touchOverRow = null;
      row.classList.remove("dragging");
      if (overRow) overRow.classList.remove("drag-over");
      if (fromIndex === null || !overRow) return;
      const toIndex = Number(overRow.dataset.blockIndex);
      if (Number.isNaN(toIndex) || toIndex === fromIndex) return;
      const [moved] = blocks.splice(fromIndex, 1);
      blocks.splice(toIndex, 0, moved);
      rerender();
    });

    row.appendChild(handle);

    row.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over");
    });
    row.addEventListener("drop", (e) => {
      e.preventDefault();
      row.classList.remove("drag-over");
      const fromIndex = Number(e.dataTransfer.getData("text/plain"));
      if (Number.isNaN(fromIndex) || fromIndex === blockIndex) return;
      const [moved] = blocks.splice(fromIndex, 1);
      blocks.splice(blockIndex, 0, moved);
      rerender();
    });

    const content = document.createElement("div");
    content.className = "comment-block-content";

    if (block.type === "image") {
      // 한 줄짜리 input 대신 textarea를 써서, URL을 여러 개(쉼표 구분) 넣어
      // 줄바꿈이 되거나 길어지면 내용물 분량만큼 칸이 늘어나게 합니다.
      const urlInput = document.createElement("textarea");
      urlInput.className = "comment-block-image-input";
      urlInput.rows = 1;
      urlInput.placeholder = "이미지 URL (여러 장은 쉼표로 구분)";
      urlInput.value = (block.urls || []).join(", ");
      urlInput.addEventListener("input", () => {
        block.urls = urlInput.value.split(",").map((u) => u.trim()).filter(Boolean);
        autoResizeTextarea(urlInput);
      });
      content.appendChild(urlInput);
      // scrollHeight는 실제 화면에 붙어야 정확히 계산되니, blockList 전체가
      // 문서에 붙은 다음 한 번 맞춰줍니다(아래 container.appendChild 이후).
      pendingAutoResizeInputs.push(urlInput);
    } else {
      if (isNote) {
        // 이 글이 어느 쪽 채팅인지 보여주고, 눌러서 좌(中)/우(珠)를 바꿉니다.
        // side가 없는 글(다른 종류로 쓰다가 부가 기록으로 바꾼 경우 등)은 좌측으로 칩니다.
        const sideBtn = document.createElement("button");
        sideBtn.type = "button";
        sideBtn.className = "comment-block-side-btn" + (block.side === "right" ? " right" : "");
        sideBtn.textContent = block.side === "right" ? "珠 · 우측 채팅 (눌러서 바꾸기)" : "中 · 좌측 채팅 (눌러서 바꾸기)";
        sideBtn.addEventListener("click", () => {
          block.side = block.side === "right" ? "left" : "right";
          rerender();
        });
        content.appendChild(sideBtn);
      }
      // 취소선/회색/포인트색 서식을 쓸 수 있는 입력칸(contenteditable). 입력할 때마다
      // block.text(글자만)와 block.html(서식 포함)을 갱신합니다.
      content.appendChild(createCommentRichEditor(block));
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "edit-row-remove";
    removeBtn.textContent = "이 블록 삭제";
    removeBtn.addEventListener("click", () => {
      blocks.splice(blockIndex, 1);
      rerender();
    });
    content.appendChild(removeBtn);

    row.appendChild(content);
    blockList.appendChild(row);
  });
  container.appendChild(blockList);
  // scrollHeight는 문서에 실제로 붙어 레이아웃이 계산된 뒤에야 정확하니,
  // 위에서 blockList를 붙인 다음 이미지 URL 입력칸들의 높이를 맞춥니다.
  pendingAutoResizeInputs.forEach(autoResizeTextarea);
}

function renderTweetCommentPanel() {
  const state = tweetCommentPanelState;
  exitExcerptPeek(); // 다른 코멘트를 열었을 때 이전 "발췌 본문 보기" 상태가 남지 않게 합니다.
  applyTweetThreadHighlights(state.highlights || [], state.mode !== "view");
  tweetCommentPanelBody.innerHTML = "";
  tweetCommentPanelExcerptBtn.hidden = !(state.mode === "view" && isCommentSheetLayout() && hasExcerpts(state.highlights));

  if (state.mode === "view") {
    const entry = findCommentEntry(state.commentKey, state.role, state.entryId);
    renderCommentViewBody(tweetCommentPanelBody, entry);

    const canEdit = !!entry && ((isAdmin && state.role === "admin") || (!isAdmin && state.role === "user"));
    tweetCommentPanelActionBtn.hidden = !canEdit;
    tweetCommentPanelActionBtn.textContent = "수정";
    tweetCommentPanelDeleteBtn.hidden = !canEdit;
    return;
  }

  // edit(기존 코멘트 수정) / compose(새 코멘트 작성)
  const entry = state.mode === "edit" ? findCommentEntry(state.commentKey, state.role, state.entryId) : null;
  if (!state.blocksInitialized) {
    // 블록 배열은 여기서 한 번만 초기화합니다. 관리자 타입 선택 등 다른 조작으로
    // 같은 편집 세션 안에서 다시 렌더링될 때 입력하던 내용이 지워지면 안 되니까요.
    // 이미지 블록은 예전 한 장짜리(url) 형식이어도 여러 장(urls 배열) 형식으로
    // 통일해서 들고 있습니다 — 편집 중엔 항상 urls 배열만 다루면 되도록.
    commentComposeBlocks = getCommentBlocks(entry).map((b) =>
      b.type === "image" ? { type: "image", urls: getBlockImageUrls(b) } : { ...b }
    );
    state.blocksInitialized = true;
  }

  renderHighlightPicker(tweetCommentPanelBody, state.highlights, renderTweetCommentPanel);

  if (isAdmin) {
    if (!state.adminType) state.adminType = (entry && entry.type) || "message-circle";
    renderCommentTypeSelector(tweetCommentPanelBody, state, renderTweetCommentPanel);
  }

  renderCommentBlockEditor(tweetCommentPanelBody, commentComposeBlocks, renderTweetCommentPanel);

  tweetCommentPanelActionBtn.hidden = false;
  tweetCommentPanelActionBtn.textContent = "저장";
  tweetCommentPanelDeleteBtn.hidden = true; // 수정/작성 중에는 삭제 버튼을 숨깁니다.
}

tweetCommentPanelExcerptBtn.addEventListener("click", () => {
  const state = tweetCommentPanelState;
  if (!state) return;
  enterExcerptPeek(tweetCommentPanel, detailThread, ".message-row", state.highlights);
});
tweetCommentPanelBackBtn.addEventListener("click", tryLeaveTweetCommentPanel);
tweetCommentPanel.addEventListener("click", (e) => {
  if (e.target === tweetCommentPanel) tryLeaveTweetCommentPanel();
});

tweetCommentPanelActionBtn.addEventListener("click", async () => {
  const state = tweetCommentPanelState;
  if (!state || !currentDetailCardId) return;

  if (state.mode === "view") {
    state.mode = "edit";
    renderTweetCommentPanel();
    return;
  }

  // 저장 버튼을 누르는 시점(키보드가 닫히기 전)의 스크롤 위치를 미리 기억해둡니다.
  const scrollPanel = detailModal.querySelector(".modal-panel");
  const scrollTarget = scrollPanel ? scrollPanel.scrollTop : 0;

  // 빈 텍스트 블록/URL 없는 이미지 블록은 저장하지 않고 걸러냅니다.
  const content = commentComposeBlocks
    .map((b) =>
      b.type === "image"
        ? { type: "image", urls: (b.urls || []).map((u) => u.trim()).filter(Boolean) }
        : finalizeCommentTextBlock(b)
    )
    .filter((b) => (b.type === "image" ? b.urls.length > 0 : !!b.text));

  const role = state.mode === "edit" ? state.role : isAdmin ? "admin" : "user";
  const type = isAdmin ? state.adminType : "wine";

  const commentDoc = currentTweetComments.get(state.commentKey) || {};
  const arr = Array.isArray(commentDoc[role]) ? commentDoc[role].slice() : [];

  if (state.mode === "edit") {
    const idx = arr.findIndex((e) => e.id === state.entryId);
    if (idx !== -1) {
      if (content.length) {
        // 예전 형식의 text 필드가 남아있으면 Firestore가 undefined 값을 거부하니
        // 새 객체를 만들 때 아예 제외합니다(구조 분해로 빼고 나머지만 사용).
        const { text, ...rest } = arr[idx];
        arr[idx] = { ...rest, type, content, highlights: state.highlights || [] };
      } else {
        arr.splice(idx, 1); // 내용을 비우고 저장하면 코멘트를 삭제합니다.
      }
    }
  } else {
    if (!content.length) return; // 새 코멘트는 빈 채로 저장하지 않습니다.
    arr.push({ id: genCommentId(), type, content, createdAt: Date.now(), highlights: state.highlights || [] });
  }

  await persistCommentRoleArray(
    doc(db, "cards", currentDetailCardId, "tweetComments", state.commentKey),
    role,
    arr,
    "코멘트 저장에 실패했습니다: ",
    () => {
      // 방금 내가 쓴 코멘트가 알림/뱃지에 "새 코멘트"로 뜨지 않도록 바로 확인 처리합니다.
      markTargetSeen("x", currentDetailCardId, state.commentKey, type);
      currentTweetComments.set(state.commentKey, {
        ...(currentTweetComments.get(state.commentKey) || {}),
        [role]: arr,
      });
      closeTweetCommentPanel();
      // 우측 "보기" 버튼에 바로 반영되도록 트윗 한 줄만 다시 그립니다.
      refreshTweetMessageRow(state.commentKey);
      pinScrollPosition(scrollPanel, scrollTarget);
    }
  );
});

tweetCommentPanelDeleteBtn.addEventListener("click", async () => {
  const state = tweetCommentPanelState;
  if (!state || state.mode !== "view" || !currentDetailCardId) return;
  if (!confirm("이 코멘트를 삭제할까요? 되돌릴 수 없어요.")) return;

  const scrollPanel = detailModal.querySelector(".modal-panel");
  const scrollTarget = scrollPanel ? scrollPanel.scrollTop : 0;

  const commentDoc = currentTweetComments.get(state.commentKey) || {};
  const arr = (Array.isArray(commentDoc[state.role]) ? commentDoc[state.role] : []).filter(
    (e) => e.id !== state.entryId
  );

  await persistCommentRoleArray(
    doc(db, "cards", currentDetailCardId, "tweetComments", state.commentKey),
    state.role,
    arr,
    "코멘트 삭제에 실패했습니다: ",
    () => {
      currentTweetComments.set(state.commentKey, {
        ...(currentTweetComments.get(state.commentKey) || {}),
        [state.role]: arr,
      });
      closeTweetCommentPanel();
      refreshTweetMessageRow(state.commentKey);
      pinScrollPosition(scrollPanel, scrollTarget);
    }
  );
});

// 코멘트 배열을 저장하고, 성공하면 onSaved()를 불러 화면에 반영합니다. 트윗
// 코멘트(cards/.../tweetComments)와 카카오 코멘트(kakaoCards/.../kakaoComments)가
// 저장 위치만 다르고 나머지 로직은 완전히 같아서 문서 참조를 받아 공용으로 씁니다.
async function persistCommentRoleArray(commentDocRef, role, arr, errorPrefix, onSaved) {
  try {
    await setDoc(commentDocRef, { [role]: arr, updatedAt: serverTimestamp() }, { merge: true });
    onSaved();
  } catch (e) {
    alert(errorPrefix + e.message);
  }
}

detailDeleteBtn.addEventListener("click", async () => {
  if (!currentDetailCardId) return;
  if (!confirm("이 대화 백업을 삭제할까요? 되돌릴 수 없어요.")) return;
  await deleteDoc(doc(db, "cards", currentDetailCardId));
  leaveDetailModal();
  currentDetailCardId = null;
  loadCards();
});

// "이어서 추가"와 "수정"은 대화창을 닫고 추가/수정 창을 엽니다. 아무것도 하지 않고 취소하면 그
// 대화창으로 돌아가야 해서, 떠나기 전의 스크롤 위치를 기억해둡니다(취소 버튼 쪽에서 씁니다).
let appendReturnScrollTop = 0;
detailAppendBtn.addEventListener("click", () => {
  if (!currentDetailCardId) return;
  const detailPanel = detailModal.querySelector(".modal-panel");
  appendReturnScrollTop = detailPanel ? detailPanel.scrollTop : 0;
  appendTargetCardId = currentDetailCardId;
  editTargetCardId = null;
  editingMessages = [];
  editingTags = [...(currentDetailData.tags || [])];
  importTextarea.value = "";
  importError.hidden = true;
  appendModeLabel.hidden = false;
  appendModeLabel.innerHTML = PIN_ICON_SVG + " 기존 대화 아래로 이어서 추가하는 중이에요.";
  renderEditableRows();
  renderTagOptions();
  leaveDetailModal();
  newCardModal.hidden = false;
});

detailEditBtn.addEventListener("click", () => {
  if (!currentDetailCardId) return;
  const detailPanel = detailModal.querySelector(".modal-panel");
  appendReturnScrollTop = detailPanel ? detailPanel.scrollTop : 0;
  editTargetCardId = currentDetailCardId;
  appendTargetCardId = null;
  editingMessages = (currentDetailData.messages || []).map((m) => ({ ...m, images: normalizeImages(m.images) }));
  editingTags = [...(currentDetailData.tags || [])];
  importTextarea.value = "";
  importError.hidden = true;
  appendModeLabel.hidden = false;
  appendModeLabel.innerHTML = PENCIL_ICON_SVG + " 기존 대화를 수정하는 중이에요. 메시지를 고치거나 지울 수 있고, 필요하면 붙여넣기로 더 추가할 수도 있어요.";
  renderEditableRows();
  renderTagOptions();
  leaveDetailModal();
  newCardModal.hidden = false;
});

// ---------- 새 대화 추가 모달 ----------
newCardBtn.addEventListener("click", () => {
  appendTargetCardId = null;
  editTargetCardId = null;
  editingMessages = [];
  editingTags = [];
  importTextarea.value = "";
  importError.hidden = true;
  appendModeLabel.hidden = true;
  renderEditableRows();
  renderTagOptions();
  newCardModal.hidden = false;
});

newCardCloseBtn.addEventListener("click", () => {
  // "이어서 추가"나 "수정"을 누르고 들어온 거라면(아무것도 하지 않고 취소) 그 대화창으로 돌아갑니다.
  const returnCardId = appendTargetCardId || editTargetCardId;
  newCardModal.hidden = true;
  appendTargetCardId = null;
  editTargetCardId = null;
  appendModeLabel.hidden = true;
  if (returnCardId && currentDetailData && currentDetailCardId === returnCardId) {
    const scrollTop = appendReturnScrollTop;
    openDetail(returnCardId, currentDetailData).then(() => {
      pinScrollPosition(detailModal.querySelector(".modal-panel"), scrollTop);
    });
  }
});

// ---------- 태그 편집 (미리 정해둔 TAG_OPTIONS 중에서 골라서 켜고 끔) ----------
function renderTagOptions() {
  tagOptionsContainer.innerHTML = "";
  TAG_OPTIONS.forEach((tag) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tag-option" + (editingTags.includes(tag) ? " selected" : "");
    btn.textContent = tag;
    btn.addEventListener("click", () => {
      const i = editingTags.indexOf(tag);
      if (i === -1) editingTags.push(tag);
      else editingTags.splice(i, 1);
      renderTagOptions();
    });
    tagOptionsContainer.appendChild(btn);
  });
}

importParseBtn.addEventListener("click", () => {
  importError.hidden = true;
  let parsed;
  try {
    parsed = JSON.parse(importTextarea.value);
  } catch (err) {
    importError.textContent = "JSON 형식을 읽을 수 없어요. 북마클릿으로 복사한 내용 그대로 붙여넣었는지 확인해주세요.";
    importError.hidden = false;
    return;
  }
  if (!Array.isArray(parsed)) {
    importError.textContent = "목록(배열) 형태의 데이터가 아니에요.";
    importError.hidden = false;
    return;
  }
  // 기존 편집 중인 메시지(이어서 추가/수정 모드에서 이미 불러온 것) 뒤에 이어붙입니다.
  editingMessages = editingMessages.concat(
    parsed.map((m) => ({
      id: m.id || "", // 북마클릿이 넣어준 트윗 고유 ID (있으면 "이어서 추가" 시 중복 판단에 씀)
      avatar: m.avatar || "",
      nickname: m.nickname || "",
      handle: m.handle || "",
      dateDisplay: m.dateDisplay || "",
      text: m.text || "",
      images: normalizeImages(m.images),
    }))
  );
  importTextarea.value = "";
  renderEditableRows();
});

addEmptyMessageBtn.addEventListener("click", () => {
  editingMessages.push({ id: "", avatar: "", nickname: "", handle: "", dateDisplay: "", text: "", images: [] });
  renderEditableRows();
});

function renderEditableRows() {
  editableRows.innerHTML = "";
  editRowAvatarEls = [];
  editingMessages.forEach((msg, index) => {
    editableRows.appendChild(renderEditRow(msg, index));
  });
}

function renderEditRow(msg, index) {
  const row = document.createElement("div");
  row.className = "edit-row";

  const top = document.createElement("div");
  top.className = "edit-row-top";
  const preview = avatarImg(msg.avatar, msg.nickname, "avatar");
  top.appendChild(preview);

  const fields = document.createElement("div");
  fields.className = "edit-row-fields";

  const avatarInput = makeInput("프로필 사진 URL", msg.avatar, "avatar-url");
  editRowAvatarEls[index] = { avatarInput, preview };
  avatarInput.addEventListener("input", () => {
    editingMessages[index].avatar = avatarInput.value;
    preview.src = safeImgSrc(avatarInput.value) || fallbackAvatarDataUri();

    // 같은 닉네임을 쓰는 아래쪽 메시지들의 프로필 사진도 같이 바꿔줍니다
    // (예: 도중에 프로필 사진이 바뀐 사람의 예전 사진들을 한 번에 맞출 때).
    // renderEditableRows() 전체를 다시 그리면 지금 입력 중인 칸이 포커스를
    // 잃어버리니, 해당 행의 입력값/미리보기만 직접 갱신합니다.
    const nickname = editingMessages[index].nickname;
    for (let i = index + 1; i < editingMessages.length; i++) {
      if (editingMessages[i].nickname !== nickname) continue;
      editingMessages[i].avatar = avatarInput.value;
      const els = editRowAvatarEls[i];
      if (els) {
        els.avatarInput.value = avatarInput.value;
        els.preview.src = safeImgSrc(avatarInput.value) || fallbackAvatarDataUri();
      }
    }
  });

  const nicknameInput = makeInput("닉네임", msg.nickname);
  nicknameInput.addEventListener("input", () => { editingMessages[index].nickname = nicknameInput.value; });

  const handleInput = makeInput("@아이디", msg.handle);
  handleInput.addEventListener("input", () => { editingMessages[index].handle = handleInput.value; });

  const dateInput = makeInput("0000.00.00.", msg.dateDisplay);
  dateInput.addEventListener("input", () => { editingMessages[index].dateDisplay = dateInput.value; });

  fields.append(avatarInput, nicknameInput, handleInput, dateInput);
  top.appendChild(fields);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "edit-row-remove";
  removeBtn.textContent = "이 메시지 삭제";
  removeBtn.addEventListener("click", () => {
    editingMessages.splice(index, 1);
    renderEditableRows();
  });

  const textArea = document.createElement("textarea");
  textArea.placeholder = "대화 내용";
  textArea.value = msg.text;
  textArea.addEventListener("input", () => { editingMessages[index].text = textArea.value; });

  const imagesEditor = renderImagesEditor(index);

  row.append(top, textArea, imagesEditor, removeBtn);
  return row;
}

// 메시지 하나(index번째)의 첨부 이미지들을 URL + 코멘트 쌍으로 편집하는 영역을 만듭니다.
function renderImagesEditor(index) {
  const wrap = document.createElement("div");
  wrap.className = "images-editor";

  function rerender() {
    wrap.innerHTML = "";
    const images = editingMessages[index].images || [];

    images.forEach((image, imgIndex) => {
      const imgRow = document.createElement("div");
      imgRow.className = "image-edit-row";

      const urlInput = document.createElement("input");
      urlInput.type = "text";
      urlInput.placeholder = "이미지 URL";
      urlInput.value = image.url || "";
      urlInput.addEventListener("input", () => {
        editingMessages[index].images[imgIndex].url = urlInput.value;
      });

      const commentInput = document.createElement("textarea");
      commentInput.className = "image-comment-textarea";
      commentInput.placeholder = "이 이미지에 대한 코멘트 (선택, 붙여넣기 가능)";
      commentInput.rows = 2;
      commentInput.value = image.comment || "";
      commentInput.addEventListener("input", () => {
        editingMessages[index].images[imgIndex].comment = commentInput.value;
      });

      const removeImgBtn = document.createElement("button");
      removeImgBtn.type = "button";
      removeImgBtn.className = "edit-row-remove";
      removeImgBtn.textContent = "이 이미지 삭제";
      removeImgBtn.addEventListener("click", () => {
        editingMessages[index].images.splice(imgIndex, 1);
        rerender();
      });

      imgRow.append(urlInput, commentInput, removeImgBtn);
      wrap.appendChild(imgRow);
    });

    const addImageBtn = document.createElement("button");
    addImageBtn.type = "button";
    addImageBtn.className = "btn-secondary";
    addImageBtn.innerHTML = PLUS_ICON_SVG + " 이미지 추가";
    addImageBtn.addEventListener("click", () => {
      if (!editingMessages[index].images) editingMessages[index].images = [];
      editingMessages[index].images.push({ url: "", comment: "" });
      rerender();
    });
    wrap.appendChild(addImageBtn);
  }

  rerender();
  return wrap;
}

function makeInput(placeholder, value, extraClass) {
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = placeholder;
  input.value = value || "";
  if (extraClass) input.className = extraClass;
  return input;
}

newCardSaveBtn.addEventListener("click", async () => {
  if (editingMessages.length === 0) {
    importError.textContent = "저장할 메시지가 없어요. 먼저 불러오기를 하거나 메시지를 추가해주세요.";
    importError.hidden = false;
    return;
  }
  const messages = editingMessages.map((m) => ({
    id: m.id || "",
    avatar: m.avatar || "",
    nickname: m.nickname || "",
    handle: m.handle || "",
    dateDisplay: m.dateDisplay || "",
    dateSort: toDateSort(m.dateDisplay),
    text: m.text || "",
    images: (Array.isArray(m.images) ? m.images : [])
      .filter((img) => img && img.url && img.url.trim())
      .map((img) => ({ url: img.url.trim(), comment: (img.comment || "").trim() })),
  }));

  newCardSaveBtn.disabled = true;
  newCardSaveBtn.textContent = "저장 중...";
  try {
    if (editTargetCardId) {
      const targetRef = doc(db, "cards", editTargetCardId);
      await updateDoc(targetRef, {
        messages,
        firstDateSort: messages[0].dateSort || "",
        tags: editingTags,
      });
    } else if (appendTargetCardId) {
      const targetRef = doc(db, "cards", appendTargetCardId);
      const targetSnap = await getDoc(targetRef);
      const existingMessages = (targetSnap.data() && targetSnap.data().messages) || [];
      const newOnes = messages.filter(
        (m) => !existingMessages.some((e) => isDuplicateMessage(m, e))
      );
      const skipped = messages.length - newOnes.length;
      await updateDoc(targetRef, {
        messages: [...existingMessages, ...newOnes],
        tags: editingTags,
      });
      if (skipped > 0) {
        alert(skipped + "개는 이미 저장되어 있는 트윗이라 제외하고 추가했어요.");
      }
    } else {
      await addDoc(collection(db, "cards"), {
        messages,
        firstDateSort: messages[0].dateSort || "",
        tags: editingTags,
        createdAt: serverTimestamp(),
      });
    }
    newCardModal.hidden = true;
    appendTargetCardId = null;
    editTargetCardId = null;
    appendModeLabel.hidden = true;
    loadCards();
  } catch (err) {
    console.error("[memories] 저장 실패", err);
    const who = auth.currentUser
      ? "로그인 상태: " + (auth.currentUser.email || auth.currentUser.uid)
      : "로그인 상태: 로그인 안 되어 있음";
    importError.textContent =
      "저장에 실패했어요 (" + (err.code || err.message) + "). [" + who + "]";
    importError.hidden = false;
  } finally {
    newCardSaveBtn.disabled = false;
    newCardSaveBtn.textContent = "저장";
  }
});

// ===================================================================
// ---------- 카카오톡 백업 ----------
// X 백업(cards)과 완전히 분리된 kakaoCards 컬렉션을 씁니다. 카카오톡 앱
// 자체의 "채팅방 설정 > 대화 내용 내보내기"로 만든 텍스트를 붙여넣어
// 파싱합니다(사진은 실제 이미지가 아니라 "사진"이라는 텍스트로만 남아요).
// ===================================================================

const kakaoNewCardBtn = document.getElementById("kakao-new-card-btn");
const kakaoCardGrid = document.getElementById("kakao-card-grid");
const kakaoEmptyState = document.getElementById("kakao-empty-state");

const kakaoNewCardModal = document.getElementById("kakao-new-card-modal");
const kakaoNewCardCloseBtn = document.getElementById("kakao-new-card-close-btn");
const kakaoNewCardSaveBtn = document.getElementById("kakao-new-card-save-btn");
const kakaoImportTextarea = document.getElementById("kakao-import-textarea");
const kakaoImportParseBtn = document.getElementById("kakao-import-parse-btn");
const kakaoImportError = document.getElementById("kakao-import-error");
const kakaoFileInput = document.getElementById("kakao-file-input");
const kakaoPreviewSection = document.getElementById("kakao-preview-section");
const kakaoSenderOptions = document.getElementById("kakao-sender-options");
const kakaoPreviewThread = document.getElementById("kakao-preview-thread");

const kakaoDetailModal = document.getElementById("kakao-detail-modal");
const kakaoDetailCloseBtn = document.getElementById("kakao-detail-close-btn");
const kakaoDetailEditBtn = document.getElementById("kakao-detail-edit-btn");
const kakaoDetailDeleteBtn = document.getElementById("kakao-detail-delete-btn");
const kakaoDetailThread = document.getElementById("kakao-detail-thread");

const kakaoEditModal = document.getElementById("kakao-edit-modal");
const kakaoEditCloseBtn = document.getElementById("kakao-edit-close-btn");
const kakaoEditSaveBtn = document.getElementById("kakao-edit-save-btn");
const kakaoEditRows = document.getElementById("kakao-edit-rows");

const sumoneNewCardBtn = document.getElementById("sumone-new-card-btn");
const sumoneSortToggleBtn = document.getElementById("sumone-sort-toggle-btn");
const sumoneCardGrid = document.getElementById("sumone-card-grid");
const sumoneEmptyState = document.getElementById("sumone-empty-state");
let sumoneSortDirection = "desc"; // "desc" = 최신순, "asc" = 오래된순
sumoneSortToggleBtn.addEventListener("click", () => {
  sumoneSortDirection = sumoneSortDirection === "desc" ? "asc" : "desc";
  sumoneSortToggleBtn.textContent = sumoneSortDirection === "desc" ? "최신순 ▾" : "오래된순 ▾";
  renderSumoneCardGrid();
});

const sumoneFormModal = document.getElementById("sumone-form-modal");
const sumoneFormCloseBtn = document.getElementById("sumone-form-close-btn");
const sumoneFormSaveBtn = document.getElementById("sumone-form-save-btn");
const sumoneTitleInput = document.getElementById("sumone-title-input");
const sumoneDateInput = document.getElementById("sumone-date-input");
const sumoneImageInput = document.getElementById("sumone-image-input");
const sumoneContentInput = document.getElementById("sumone-content-input");
const sumoneImageTextInput = document.getElementById("sumone-imagetext-input");
const sumoneImageTextStatus = document.getElementById("sumone-imagetext-status");
const sumoneImageTextRereadBtn = document.getElementById("sumone-imagetext-reread-btn");
const sumoneOcrAllBtn = document.getElementById("sumone-ocr-all-btn");

const sumoneDetailModal = document.getElementById("sumone-detail-modal");
const sumoneDetailCloseBtn = document.getElementById("sumone-detail-close-btn");
const sumoneDetailEditBtn = document.getElementById("sumone-detail-edit-btn");
const sumoneDetailDeleteBtn = document.getElementById("sumone-detail-delete-btn");
const sumoneDetailImage = document.getElementById("sumone-detail-image");
const sumoneDetailContent = document.getElementById("sumone-detail-content");
const sumoneCommentArea = document.getElementById("sumone-comment-area");

let currentSection = "x"; // "x" | "kakao" | "sumone"
let kakaoCardsLoaded = false;
let loadedKakaoCards = []; // [{id, data}]
let kakaoParsedRoomName = "";
let kakaoParsedMessages = []; // [{sender, dateDisplay, dateSort, timeDisplay, timeSort, text}]
let kakaoSelectedMeSender = "";
let currentKakaoDetailId = null;
let currentKakaoDetailData = null; // openKakaoDetail에서 채워둠(코멘트 저장 시 필요)
let currentKakaoComments = new Map(); // "메시지 인덱스(문자열)" -> { user?: [...], admin?: [...] } (상세보기 열 때마다 다시 불러옴)

let sumoneCardsLoaded = false;
let loadedSumoneCards = []; // [{id, data}]
let sumoneEditTargetId = null; // null = 새로 만드는 중, 아니면 그 id의 카드를 수정하는 중
let currentSumoneDetailId = null;
let currentSumoneDetailData = null;
let currentSumoneSearchNeedle = ""; // 이 카드를 연 목록의 검색어(형광펜용), 검색 중이 아니면 ""
let currentSumoneComments = { user: [], admin: [] }; // 카드 하나당 코멘트 대상이 하나뿐이라 Map이 필요 없음

function switchSection(section, gallerySub) {
  currentSection = section;
  appView.hidden = section !== "x";
  kakaoAppView.hidden = section !== "kakao";
  sumoneAppView.hidden = section !== "sumone";
  galleryAppView.hidden = section !== "gallery";
  sidebarXBtn.classList.toggle("selected", section === "x");
  sidebarKakaoBtn.classList.toggle("selected", section === "kakao");
  sidebarSumoneBtn.classList.toggle("selected", section === "sumone");
  // 갤러리 밑 항목(中ゆん/明)의 선택 표시는 갤러리를 보는 동안에만 남깁니다. 다른 섹션으로
  // 옮겨 갈 때 지우지 않으면 갤러리 항목과 새로 고른 항목이 둘 다 선택된 것처럼 보였습니다.
  // (갤러리로 들어올 땐 아래 setActiveGallerySubcategory가 현재 항목만 표시합니다.)
  if (section !== "gallery") gallerySubBtns.forEach((btn) => btn.classList.remove("selected"));
  if (section === "kakao" && !kakaoCardsLoaded) {
    kakaoCardsLoaded = true;
    loadKakaoCards();
  }
  if (section === "sumone" && !sumoneCardsLoaded) {
    sumoneCardsLoaded = true;
    loadSumoneCards();
  }
  if (section === "gallery") {
    setActiveGallerySubcategory(gallerySub || currentGallerySub);
    if (!galleryImagesLoaded) {
      galleryImagesLoaded = true;
      loadGalleryImages();
    }
  }
}
sidebarXBtn.addEventListener("click", () => {
  switchSection("x");
  closeSidebar();
});
sidebarKakaoBtn.addEventListener("click", () => {
  switchSection("kakao");
  closeSidebar();
});
sidebarSumoneBtn.addEventListener("click", () => {
  switchSection("sumone");
  closeSidebar();
});
sidebarCloseBtn.addEventListener("click", closeSidebar);

// ---------- 사이드바 열기/닫기 ----------
// 평소엔 숨겨져 있다가 헤더의 메뉴(☰) 버튼을 누르면 열립니다. 다시 그
// 버튼을 누르거나, 사이드바 바깥 아무 곳이나 클릭하면 닫힙니다.
// 사이드바의 디데이: 2024년 4월 24일을 1일로 센 "D+숫자" 형식입니다(1일은 D+1, 1000일은
// D+1000처럼 자릿수 제한 없이 그대로). 오늘 날짜 기준이라 사이드바를 열 때마다 다시 계산합니다.
const DDAY_START_DATE = new Date(2024, 3, 24); // 월은 0부터 세므로 3 = 4월
function updateSidebarDday() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Math.round((today - DDAY_START_DATE) / (24 * 60 * 60 * 1000)) + 1;
  sidebarDdayText.textContent = "D+" + Math.max(day, 0);
}
updateSidebarDday();

function openSidebar() {
  updateSidebarDday();
  appSidebar.classList.add("open");
}
function closeSidebar() {
  appSidebar.classList.remove("open");
}
sidebarMenuBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    updateSidebarDday();
    appSidebar.classList.toggle("open");
  });
});
// 캡처 단계(capture: true)에서 가로채서 stopPropagation을 걸어야, 그 클릭이
// 카드 같은 아래쪽 요소까지 도달하기 전에 막을 수 있습니다(버블 단계에서
// 막으면 이미 늦어서 카드가 열리는 것까지 같이 일어났었습니다). 사이드바
// 안쪽 클릭은 그대로 통과시킵니다.
document.addEventListener(
  "click",
  (e) => {
    if (!appSidebar.classList.contains("open")) return;
    if (appSidebar.contains(e.target)) return;
    e.stopPropagation();
    closeSidebar();
  },
  true
);

// ---------- Gallery (사이드바 Gallery 카테고리: 中ゆん / 明) ----------
// 그림을 전시하기만 하는 화면입니다. 마소너리 배치와 호버(모바일은 탭)
// 오버레이 동작은 aeoniandreams/lookbook의 홈 화면을 그대로 참고했고,
// "이동할 링크" 입력란만 뺐습니다(대신 클릭하면 항상 원본 이미지를 봅니다).
const GALLERY_SUBCATEGORIES = [
  { id: "jungyun", name: "中ゆん" },
  { id: "myeong", name: "明" },
];

const sidebarGalleryHead = document.getElementById("sidebar-gallery-head");
const sidebarGallerySublist = document.getElementById("sidebar-gallery-sublist");
const gallerySubBtns = document.querySelectorAll(".app-sidebar-sub-btn");
const galleryAppView = document.getElementById("gallery-app-view");
const gallerySubcategoryTitle = document.getElementById("gallery-subcategory-title");
const galleryMasonry = document.getElementById("gallery-masonry");
const galleryEmptyState = document.getElementById("gallery-empty-state");
const galleryManageBtn = document.getElementById("gallery-manage-btn");
const galleryManageModal = document.getElementById("gallery-manage-modal");
const galleryManageCloseBtn = document.getElementById("gallery-manage-close-btn");
const galleryManageSaveBtn = document.getElementById("gallery-manage-save-btn");
const galleryManageAddBtn = document.getElementById("gallery-manage-add-btn");
const galleryManageList = document.getElementById("gallery-manage-list");


let currentGallerySub = GALLERY_SUBCATEGORIES[0].id;
let galleryImagesLoaded = false; // Gallery 섹션에 처음 들어갈 때 전체를 한 번만 불러옵니다
const galleryImagesBySub = new Map(); // subcategoryId -> [{id, url, title, order}] (order로 정렬됨)

sidebarGalleryHead.addEventListener("click", () => {
  const willOpen = sidebarGallerySublist.hidden;
  sidebarGallerySublist.hidden = !willOpen;
  sidebarGalleryHead.setAttribute("aria-expanded", String(willOpen));
});

gallerySubBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    switchSection("gallery", btn.dataset.sub);
    closeSidebar();
  });
});

function setActiveGallerySubcategory(subId) {
  currentGallerySub = subId;
  gallerySubBtns.forEach((btn) => {
    btn.classList.toggle("selected", btn.dataset.sub === subId);
  });
  const sub = GALLERY_SUBCATEGORIES.find((s) => s.id === subId);
  gallerySubcategoryTitle.innerHTML = sub
    ? `Gallery <span class="gallery-subcategory-title-chevron">${CHEVRON_RIGHT_ICON_SVG}</span> ${sub.name}`
    : "";
  renderGalleryMasonry();
}

// 컬럼 수/탭-펼침 기준(760px)은 lookbook 레이아웃을 그대로 따온 것이라, 이
// 앱의 다른 기능들이 쓰는 반응형 기준(예: 480px)과는 별개입니다.
function galleryMasonryIsMobile() {
  return window.matchMedia("(max-width: 760px)").matches;
}
function galleryMasonryColumnCount() {
  return galleryMasonryIsMobile() ? 2 : 3;
}

function galleryItemHTML(item) {
  const hasTitle = !!(item.title && item.title.trim());
  return `<div class="reference-item" data-id="${escapeForAttr(item.id)}">
    <img src="${escapeForAttr(safeImgSrc(item.url))}" alt="" loading="lazy">
    ${hasTitle ? `<div class="reference-comment"><div class="reference-comment-text">${item.title}</div></div>` : ""}
  </div>`;
}

let galleryMasonryLastColumnCount = null;
function layoutGalleryMasonry() {
  const items = Array.from(galleryMasonry.querySelectorAll(".reference-item"));
  const columnCount = galleryMasonryColumnCount();
  galleryMasonryLastColumnCount = columnCount;
  if (!items.length) {
    galleryMasonry.innerHTML = "";
    return;
  }
  const cols = Array.from({ length: columnCount }, () => {
    const col = document.createElement("div");
    col.className = "reference-masonry-col";
    return col;
  });
  items.forEach((item, i) => cols[i % columnCount].appendChild(item));
  galleryMasonry.innerHTML = "";
  cols.forEach((col) => galleryMasonry.appendChild(col));
}

function renderGalleryMasonry() {
  const images = (galleryImagesBySub.get(currentGallerySub) || []).filter((img) => safeImgSrc(img.url));
  galleryEmptyState.hidden = images.length > 0;
  galleryMasonry.innerHTML = images.map(galleryItemHTML).join("");
  layoutGalleryMasonry();
}

let galleryMasonryResizeTimer = null;
// 모바일에서 스크롤하면 주소창이 접히거나 펼쳐지면서 뷰포트 "높이"만
// 바뀌어도 window의 resize 이벤트가 뜨는데, 예전엔 그때마다 무조건 다시
// 배치해서(컬럼 안 DOM을 다 옮기는 재배치라 화면이 크게 다시 그려짐)
// 스크롤할 때마다 이미지들이 이리저리 흔들리는 것처럼 보였습니다. 실제로
// 컬럼 개수(너비 기준, galleryMasonryColumnCount)가 바뀔 때만 다시
// 배치하도록 걸러냅니다.
window.addEventListener("resize", () => {
  clearTimeout(galleryMasonryResizeTimer);
  galleryMasonryResizeTimer = setTimeout(() => {
    if (galleryAppView.hidden) return;
    if (galleryMasonryColumnCount() === galleryMasonryLastColumnCount) return;
    layoutGalleryMasonry();
  }, 150);
});

galleryMasonry.addEventListener("click", (e) => {
  const item = e.target.closest(".reference-item");
  if (!item) return;
  // 모바일에서는 제목 유무와 상관없이 첫 탭엔 호버 오버레이(어두워짐 +
  // 제목이 있으면 제목까지)만 보여주고, 이미 펼쳐진 상태에서 한 번 더
  // 탭해야 원본이 뜹니다. 데스크탑은 호버로 이미 보이는 상태라 한 번
  // 클릭으로 바로 엽니다.
  const isMobile = galleryMasonryIsMobile();
  if (isMobile && !item.classList.contains("revealed")) {
    item.classList.add("revealed");
    return;
  }
  const img = item.querySelector("img");
  if (img) openImageViewer(img.src, item);
});

async function loadGalleryImages() {
  try {
    const snapshot = await getDocs(collection(db, "galleryImages"));
    const bySub = new Map();
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const subId = data.subcategoryId;
      if (!bySub.has(subId)) bySub.set(subId, []);
      bySub.get(subId).push({
        id: docSnap.id,
        url: data.url || "",
        title: data.title || "",
        order: typeof data.order === "number" ? data.order : 0,
      });
    });
    bySub.forEach((list, subId) => {
      list.sort((a, b) => a.order - b.order);
      galleryImagesBySub.set(subId, list);
    });
  } catch (e) {
    console.error("갤러리 이미지를 불러오지 못했습니다.", e);
  }
  renderGalleryMasonry();
}

// 관리 모달의 제목 입력칸은 굵게/줄바꿈만 허용합니다(다른 서식은 저장하지
// 않습니다). contenteditable에서 엔터를 치면 브라우저에 따라 <br> 대신
// <div>로 줄을 감쌀 수 있어서, 그런 경우도 줄바꿈으로 봐서 처리합니다.
function stripToBoldOnly(html) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  function walk(node) {
    const fragment = document.createDocumentFragment();
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        fragment.appendChild(document.createTextNode(child.textContent));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();
        if (tag === "br") {
          fragment.appendChild(document.createElement("br"));
        } else if (tag === "b" || tag === "strong") {
          const b = document.createElement("b");
          b.appendChild(walk(child));
          fragment.appendChild(b);
        } else if (tag === "div" || tag === "p") {
          if (fragment.childNodes.length > 0) fragment.appendChild(document.createElement("br"));
          fragment.appendChild(walk(child));
        } else {
          fragment.appendChild(walk(child));
        }
      }
    });
    return fragment;
  }
  const out = document.createElement("div");
  out.appendChild(walk(wrapper));
  return out.innerHTML;
}

let workingGalleryImages = [];
let galleryManageOriginalIds = [];
let galleryManageSnapshot = null;

function openGalleryManageModal() {
  const existing = galleryImagesBySub.get(currentGallerySub) || [];
  workingGalleryImages = existing.map((img) => ({ ...img }));
  galleryManageOriginalIds = existing.map((img) => img.id);
  renderGalleryManageList();
  galleryManageModal.hidden = false;
  galleryManageSnapshot = JSON.stringify(workingGalleryImages);
}
function isGalleryManageDirty() {
  return galleryManageSnapshot !== JSON.stringify(workingGalleryImages);
}
function closeGalleryManageModal() {
  galleryManageModal.hidden = true;
  workingGalleryImages = [];
}
function tryCloseGalleryManageModal() {
  if (isGalleryManageDirty() && !confirm("저장하지 않은 내용이 있습니다. 닫으시겠습니까?")) return;
  closeGalleryManageModal();
}
galleryManageBtn.addEventListener("click", openGalleryManageModal);
galleryManageCloseBtn.addEventListener("click", tryCloseGalleryManageModal);
galleryManageModal.addEventListener("click", (e) => {
  if (e.target === galleryManageModal) tryCloseGalleryManageModal();
});

// 드래그로 순서 바꾸기(lookbook의 홈 이미지 관리 목록과 같은 방식)
let dragGalleryImageId = null;

function reorderGalleryImage(fromId, toId, after) {
  const fromIndex = workingGalleryImages.findIndex((i) => i.id === fromId);
  if (fromIndex === -1) return;
  const [moved] = workingGalleryImages.splice(fromIndex, 1);
  let toIndex = workingGalleryImages.findIndex((i) => i.id === toId);
  if (toIndex === -1) {
    workingGalleryImages.push(moved);
    return;
  }
  if (after) toIndex += 1;
  workingGalleryImages.splice(toIndex, 0, moved);
}

function buildGalleryManageRow(item) {
  const row = document.createElement("div");
  row.className = "gallery-manage-row";
  row.innerHTML = `
    <span class="gallery-drag-handle" draggable="true" title="드래그해서 순서 바꾸기">${GRIP_ICON_SVG}</span>
    <img class="gallery-manage-thumb" src="${escapeForAttr(item.url || "")}" alt="" onerror="this.classList.add('broken')">
    <div class="gallery-manage-fields">
      <input type="url" class="gallery-url-input" placeholder="이미지 주소(URL)" value="${escapeForAttr(item.url || "")}">
      <div class="gallery-title-row">
        <button type="button" class="gallery-title-bold-btn" title="굵게"><b>B</b></button>
        <div class="gallery-title-editable" contenteditable="true" data-placeholder="제목 (호버/탭 시 표시, 엔터로 줄바꿈 가능)"></div>
      </div>
    </div>
    <button type="button" class="gallery-remove-btn" title="삭제">${X_ICON_SVG}</button>
  `;
  const thumb = row.querySelector(".gallery-manage-thumb");
  row.querySelector(".gallery-url-input").addEventListener("input", (e) => {
    item.url = e.target.value;
    thumb.classList.remove("broken");
    thumb.src = item.url;
  });

  const titleEditable = row.querySelector(".gallery-title-editable");
  titleEditable.innerHTML = item.title || "";
  titleEditable.addEventListener("input", () => {
    item.title = titleEditable.innerHTML;
  });
  titleEditable.addEventListener("paste", (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, text);
  });
  const boldBtn = row.querySelector(".gallery-title-bold-btn");
  boldBtn.addEventListener("mousedown", (e) => e.preventDefault());
  boldBtn.addEventListener("click", () => {
    titleEditable.focus();
    document.execCommand("bold", false, null);
    titleEditable.dispatchEvent(new Event("input"));
  });

  row.querySelector(".gallery-remove-btn").addEventListener("click", () => {
    workingGalleryImages = workingGalleryImages.filter((i) => i.id !== item.id);
    renderGalleryManageList();
  });

  const handle = row.querySelector(".gallery-drag-handle");
  handle.addEventListener("dragstart", (e) => {
    dragGalleryImageId = item.id;
    row.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", item.id);
  });
  handle.addEventListener("dragend", () => {
    dragGalleryImageId = null;
    galleryManageList.querySelectorAll(".gallery-manage-row").forEach((r) => {
      r.classList.remove("dragging", "drag-over-top", "drag-over-bottom");
    });
  });
  row.addEventListener("dragover", (e) => {
    if (dragGalleryImageId === null) return;
    e.preventDefault();
    const isAfter = e.clientY - row.getBoundingClientRect().top > row.offsetHeight / 2;
    row.classList.toggle("drag-over-top", !isAfter);
    row.classList.toggle("drag-over-bottom", isAfter);
  });
  row.addEventListener("dragleave", () => {
    row.classList.remove("drag-over-top", "drag-over-bottom");
  });
  row.addEventListener("drop", (e) => {
    e.preventDefault();
    row.classList.remove("drag-over-top", "drag-over-bottom");
    if (dragGalleryImageId === null || dragGalleryImageId === item.id) return;
    const isAfter = e.clientY - row.getBoundingClientRect().top > row.offsetHeight / 2;
    reorderGalleryImage(dragGalleryImageId, item.id, isAfter);
    dragGalleryImageId = null;
    renderGalleryManageList();
  });

  return row;
}

function renderGalleryManageList() {
  galleryManageList.innerHTML = "";
  if (!workingGalleryImages.length) {
    galleryManageList.innerHTML = `<p class="gallery-manage-empty-hint">아직 추가된 이미지가 없어요.</p>`;
  } else {
    workingGalleryImages.forEach((item) => galleryManageList.appendChild(buildGalleryManageRow(item)));
  }
}

galleryManageAddBtn.addEventListener("click", () => {
  // 새 이미지 카드 박스는 목록 맨 위에 만듭니다(저장하면 갤러리에서도 맨 앞에 옵니다).
  workingGalleryImages.unshift({ id: "new_" + genCommentId(), url: "", title: "" });
  renderGalleryManageList();
  // 목록 아래쪽을 보고 있었어도 새 박스가 보이도록, 새 박스의 주소 입력칸으로 바로 이동합니다.
  const firstUrlInput = galleryManageList.querySelector(".gallery-url-input");
  if (firstUrlInput) firstUrlInput.focus();
});

galleryManageSaveBtn.addEventListener("click", async () => {
  galleryManageSaveBtn.disabled = true;
  try {
    const items = workingGalleryImages
      .filter((it) => it.url && it.url.trim())
      .map((it, index) => ({
        id: it.id,
        url: it.url.trim(),
        title: stripToBoldOnly(it.title || ""),
        order: index,
      }));
    const finalExistingIds = new Set(items.filter((it) => !it.id.startsWith("new_")).map((it) => it.id));
    const removedIds = galleryManageOriginalIds.filter((id) => !finalExistingIds.has(id));
    for (const id of removedIds) {
      await deleteDoc(doc(db, "galleryImages", id));
    }
    for (const item of items) {
      const payload = {
        subcategoryId: currentGallerySub,
        url: item.url,
        title: item.title,
        order: item.order,
      };
      if (item.id.startsWith("new_")) {
        await addDoc(collection(db, "galleryImages"), payload);
      } else {
        await setDoc(doc(db, "galleryImages", item.id), payload);
      }
    }
    await loadGalleryImages();
    closeGalleryManageModal();
  } catch (e) {
    console.error("갤러리 이미지를 저장하지 못했습니다.", e);
    alert("저장에 실패했습니다. 네트워크를 확인해주세요.");
  } finally {
    galleryManageSaveBtn.disabled = false;
  }
});

// ---------- 접속 기록 (관리자 전용) ----------
// 일반 모드 계정이 사이트를 열 때마다(로그인 직후, 또는 로그인된 채로 페이지를 열 때) visitLogs에
// 문서 하나를 쌓습니다. 저장하는 건 계정(uid/이메일)과 연 시각(서버 시각)뿐이고, 기기/화면/위치 같은
// 정보는 일부러 저장하지 않습니다. 읽기는 관리자만 되고(firestore.rules), 관리자 본인의 접속은
// 기록하지 않습니다.
const sidebarVisitLog = document.getElementById("sidebar-visit-log");
const visitLogModal = document.getElementById("visit-log-modal");
const visitLogCloseBtn = document.getElementById("visit-log-close-btn");
const visitLogList = document.getElementById("visit-log-list");
let visitLogHistoryPushed = false;

function recordVisit(user) {
  addDoc(collection(db, "visitLogs"), { uid: user.uid, email: user.email, at: serverTimestamp() }).catch((e) => {
    console.warn("접속 기록을 남기지 못했습니다.", e);
  });
}

// ms 타임스탬프를 "0000.00.00. 오후 3:12" 형식으로 바꿉니다.
function formatDotDateTime(ms) {
  const d = new Date(ms);
  const h = d.getHours();
  const period = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${formatDotDate(ms)} ${period} ${h12}:${String(d.getMinutes()).padStart(2, "0")}`;
}

async function openVisitLog() {
  if (!isAdmin) return; // 일반 모드에서는 버튼이 없고, 혹시 열려 해도 열리지 않게 한 번 더 막습니다.
  visitLogModal.hidden = false;
  if (!visitLogHistoryPushed) {
    history.pushState({ memoriesVisitLogOpen: true }, "");
    visitLogHistoryPushed = true;
  }
  visitLogList.textContent = "불러오는 중...";
  try {
    const snap = await getDocs(query(collection(db, "visitLogs"), orderBy("at", "desc"), limit(300)));
    visitLogList.replaceChildren();
    if (snap.empty) {
      const empty = document.createElement("div");
      empty.className = "visit-log-empty";
      empty.textContent = "아직 접속 기록이 없습니다.";
      visitLogList.appendChild(empty);
      return;
    }
    snap.docs.forEach((d) => {
      const { at, email } = d.data();
      if (!at) return;
      const row = document.createElement("div");
      row.className = "visit-log-row";
      const time = document.createElement("span");
      time.className = "visit-log-time";
      time.textContent = formatDotDateTime(at.toMillis());
      const who = document.createElement("span");
      who.className = "visit-log-who";
      who.textContent = email || "";
      row.append(time, who);
      visitLogList.appendChild(row);
    });
  } catch (e) {
    console.error("접속 기록을 불러오지 못했습니다.", e);
    visitLogList.textContent = "접속 기록을 불러오지 못했습니다.";
  }
}
function closeVisitLog() {
  visitLogModal.hidden = true;
  if (visitLogHistoryPushed) {
    visitLogHistoryPushed = false;
    programmaticHistoryBack();
  }
}
sidebarVisitLog.addEventListener("click", () => {
  openVisitLog();
  closeSidebar();
});
visitLogCloseBtn.addEventListener("click", closeVisitLog);
visitLogModal.addEventListener("click", (e) => {
  if (e.target === visitLogModal) closeVisitLog();
});

// ---------- 앱 설명 (사이드바 하단 물음표 아이콘) ----------
// 로그인한 사람은 누구나 볼 수 있고, 관리자만 고칠 수 있습니다. 문서
// 하나(appInfo/main)만 씁니다.
const appInfoModal = document.getElementById("app-info-modal");
const appInfoCloseBtn = document.getElementById("app-info-close-btn");
const appInfoEditBtn = document.getElementById("app-info-edit-btn");
const appInfoSaveBtn = document.getElementById("app-info-save-btn");
const appInfoText = document.getElementById("app-info-text");
const appInfoToolbar = document.getElementById("app-info-toolbar");
const appInfoEditor = document.getElementById("app-info-editor");

// 관리자가 쓴 내용만 여기 들어올 수 있어서(firestore.rules로 강제) innerHTML로
// 그대로 그려도 안전합니다 — 굵게/기울임/취소선/글씨색 서식이 HTML 그대로
// 저장되기 때문입니다.
let appInfoLoadedContent = "";
// 대화 상세보기(detailHistoryPushed)와 같은 방식: 설명창을 열 때 히스토리를
// 하나 쌓아둬서, 모바일에서 뒤로가기를 눌러도 사이트 자체를 나가는 대신
// 설명창만 닫히고 홈 화면(+사이드바 상태)으로 돌아오게 합니다.
let appInfoHistoryPushed = false;

// 다른 곳(웹페이지, 문서 등)에서 복사한 내용을 붙여넣으면 브라우저가 배경색
// 같은 서식까지 같이 가져오는데, 이 앱은 글자색 3종 외의 서식은 지원하지
// 않아서 배경색이 지워지지 않고 계속 남는 문제가 있었습니다. 저장된 내용을
// 불러올 때마다 남아있는 background(-color) 인라인 스타일을 지워서, 예전에
// 이미 붙여넣기로 생긴 배경도 다음에 열 때 사라지게 합니다.
function stripAppInfoBackgroundStyles(html) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  wrapper.querySelectorAll("[style]").forEach((el) => {
    el.style.removeProperty("background");
    el.style.removeProperty("background-color");
    if (!el.getAttribute("style")) el.removeAttribute("style");
  });
  return wrapper.innerHTML;
}

async function openAppInfo() {
  appInfoModal.hidden = false;
  if (!appInfoHistoryPushed) {
    history.pushState({ memoriesAppInfoOpen: true }, "");
    appInfoHistoryPushed = true;
  }
  appInfoEditBtn.hidden = !isAdmin;
  appInfoSaveBtn.hidden = true;
  appInfoToolbar.hidden = true;
  appInfoEditor.hidden = true;
  appInfoText.hidden = false;
  appInfoText.textContent = "불러오는 중...";
  try {
    const snap = await getDoc(doc(db, "appInfo", "main"));
    const rawContent = snap.exists() ? snap.data().content || "" : "";
    appInfoLoadedContent = stripAppInfoBackgroundStyles(rawContent);
    appInfoText.innerHTML = appInfoLoadedContent;
    // 저장된 상태(열림/닫힘)와 상관없이, 보기 화면을 열 때마다 토글은 항상
    // 닫힌 채로 시작합니다. 저장된 원본(appInfoLoadedContent)은 그대로 두기
    // 때문에 수정 모드로 들어가면 저장했던 상태 그대로 보입니다.
    appInfoText.querySelectorAll(".app-info-toggle").forEach((block) => {
      block.dataset.open = "false";
      const btn = block.querySelector(".app-info-toggle-btn");
      if (btn) btn.innerHTML = CHEVRON_RIGHT_ICON_SVG;
    });
  } catch (e) {
    appInfoText.textContent = "설명을 불러오지 못했습니다.";
    console.error("앱 설명을 불러오지 못했습니다.", e);
  }
}
function closeAppInfo() {
  appInfoModal.hidden = true;
  if (appInfoHistoryPushed) {
    appInfoHistoryPushed = false;
    programmaticHistoryBack();
  }
}
// 수정 중(편집칸이 보이는 상태)에 저장하지 않은 내용이 있는 채로 뒤로가기
// 버튼이나 바깥 공간을 눌러서 닫으려 하면 확인창을 띄워서 실수로 잃어버리지
// 않게 합니다. 아무것도 안 고쳤으면(불러온 내용과 그대로 같으면) 그냥 닫습니다.
function hasUnsavedAppInfoChanges() {
  return !appInfoEditor.hidden && appInfoEditor.innerHTML.trim() !== appInfoLoadedContent;
}
function tryCloseAppInfo() {
  if (hasUnsavedAppInfoChanges() && !confirm("저장하지 않은 내용이 있습니다. 닫으시겠습니까?")) return;
  closeAppInfo();
}
sidebarHelpBtn.addEventListener("click", () => {
  openAppInfo();
  closeSidebar();
});
appInfoCloseBtn.addEventListener("click", tryCloseAppInfo);
appInfoModal.addEventListener("click", (e) => {
  if (e.target === appInfoModal) tryCloseAppInfo();
});

// 툴바를 대화창 헤더(.modal-header) 바로 밑에 sticky로 붙이려면, 헤더의
// 실제 렌더링 높이만큼 top 값을 줘야 스크롤해도 자리가 안 바뀝니다.
function updateAppInfoToolbarStickyOffset() {
  const header = appInfoModal.querySelector(".modal-header");
  if (header) appInfoToolbar.style.top = header.offsetHeight + "px";
}

appInfoEditBtn.addEventListener("click", () => {
  appInfoEditor.innerHTML = appInfoLoadedContent;
  appInfoText.hidden = true;
  appInfoToolbar.hidden = false;
  appInfoEditor.hidden = false;
  appInfoEditBtn.hidden = true;
  appInfoSaveBtn.hidden = false;
  updateAppInfoToolbarStickyOffset();
});

// 굵게/기울임/취소선/색: 선택한 부분에 execCommand로 바로 적용합니다.
// 버튼(<button>)을 누르면 브라우저가 mouseup 시점에 포커스를 그 버튼으로
// 옮기는데(mousedown이 아니라 mouseup에서 일어남), 그 순간 편집칸이
// 포커스를 잃으면서 execCommand가 안 먹히는 문제가 있었습니다. mousedown
// 시점(아직 포커스가 편집칸에 있을 때)에 선택 범위를 미리 복사해두고,
// mousedown/mouseup 모두 기본 동작(포커스 이동)을 막은 뒤, click 시점에
// 편집칸에 다시 포커스를 주고 그 범위를 복원하고 나서 명령을 실행합니다.
let savedAppInfoRange = null;
function captureAppInfoSelection() {
  const sel = window.getSelection();
  if (sel.rangeCount > 0 && appInfoEditor.contains(sel.anchorNode)) {
    savedAppInfoRange = sel.getRangeAt(0).cloneRange();
  }
}
function preventAppInfoFocusSteal(e) {
  e.preventDefault();
}
function restoreAppInfoSelection() {
  appInfoEditor.focus();
  if (savedAppInfoRange) {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(savedAppInfoRange);
  }
}
// 다른 곳에서 복사한 서식(특히 배경색)이 같이 딸려 들어오지 않도록, 붙여넣기는
// 항상 텍스트만 가져오게 합니다. 글자색/굵게 등은 이 창의 서식 버튼으로만
// 적용합니다.
appInfoEditor.addEventListener("paste", (e) => {
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData("text/plain");
  document.execCommand("insertText", false, text);
});
document.querySelectorAll(".app-info-format-btn, .app-info-color-btn").forEach((btn) => {
  btn.addEventListener("mousedown", (e) => {
    captureAppInfoSelection();
    preventAppInfoFocusSteal(e);
  });
  btn.addEventListener("mouseup", preventAppInfoFocusSteal);
});
document.querySelectorAll(".app-info-format-btn").forEach((btn) => {
  if (!btn.dataset.cmd) return;
  btn.addEventListener("click", () => {
    restoreAppInfoSelection();
    document.execCommand(btn.dataset.cmd, false, null);
  });
});
// 글씨 색: 회색(--muted)과 테마 색 2종(--accent 파란색, --danger 빨간색)만
// 고를 수 있습니다. 지금 테마에서 실제 적용되는 색상 값을 읽어서 적용합니다.
// 이미 그 색이 적용된 상태에서 같은 버튼을 한 번 더 누르면 기본 글씨색(--text)으로
// 되돌립니다(토글). 색 값 형식이 서로 달라도(#hex vs rgb(...)) 비교할 수 있게
// 임시 엘리먼트에 색을 입혀서 항상 브라우저가 계산한 rgb(...) 형태로 바꿔 비교합니다.
function toRgbColorString(colorValue) {
  const el = document.createElement("span");
  el.style.color = colorValue;
  document.body.appendChild(el);
  const rgb = getComputedStyle(el).color;
  document.body.removeChild(el);
  return rgb;
}
// 삽입된 아이콘(.app-info-inline-icon, contenteditable="false")은 텍스트가
// 없는 노드라 execCommand("foreColor")가 손을 못 대서, 선택 범위 안에 있는
// 아이콘은 style.color를 직접 넣고 빼는 식으로 따로 처리합니다.
function getIconsInAppInfoRange(range) {
  if (!range) return [];
  return Array.from(appInfoEditor.querySelectorAll(".app-info-inline-icon")).filter((icon) => range.intersectsNode(icon));
}
document.querySelectorAll(".app-info-color-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    restoreAppInfoSelection();
    const color = getComputedStyle(document.documentElement).getPropertyValue(btn.dataset.colorVar).trim();
    const sel = window.getSelection();
    const range = sel.rangeCount > 0 ? sel.getRangeAt(0) : null;

    // execCommand가 실행되는 동안 범위 안 아이콘의 style 속성을 건드려(지워)
    // 버리는 경우가 있어서, 목표 색은 미리 계산해두고 execCommand가 끝난
    // 뒤에 마지막으로 다시 적용합니다.
    const iconTargets = getIconsInAppInfoRange(range).map((icon) => {
      const isSameIconColor = icon.style.color && toRgbColorString(icon.style.color) === toRgbColorString(color);
      return { icon, value: isSameIconColor ? "" : color };
    });

    // 선택 범위 안에 실제 글자가 있을 때만 execCommand를 실행합니다
    // (아이콘만 선택돼 있으면 텍스트가 없어서 실행해도 아무 효과가 없음).
    if (range && range.toString().length > 0) {
      const currentColor = document.queryCommandValue("foreColor");
      const isSameColor = currentColor && toRgbColorString(currentColor) === toRgbColorString(color);
      if (isSameColor) {
        const defaultColor = getComputedStyle(document.documentElement).getPropertyValue("--text").trim();
        document.execCommand("foreColor", false, defaultColor);
      } else {
        document.execCommand("foreColor", false, color);
      }
    }

    iconTargets.forEach(({ icon, value }) => {
      icon.style.color = value;
    });
  });
});

// 토글(접기/펼치기) 블록 삽입. 제목 줄(라벨)과 내용칸 모두 편집칸 안이라
// 그대로 타이핑해서 고칠 수 있고, 저장되는 HTML에 열림/닫힘 상태(data-open)가
// 그대로 남아서 다음에 볼 때도 마지막으로 남겨둔 모양 그대로 보입니다.
function buildAppInfoToggleHtml() {
  return (
    `<div class="app-info-toggle" data-open="true">` +
    `<div class="app-info-toggle-head"><button type="button" class="app-info-toggle-btn" contenteditable="false" aria-label="펼치기/접기">${CHEVRON_DOWN_ICON_SVG}</button>` +
    `<span class="app-info-toggle-label">토글 항목</span></div>` +
    `<div class="app-info-toggle-body">내용을 입력하세요.</div></div>`
  );
}
// execCommand("insertHTML")는 중첩된 div/버튼처럼 서식 태그가 아닌 구조를
// 넣으면 브라우저가 자기 나름대로 "정리"하면서 구조를 흐트러뜨리는 경우가
// 있어서(Chrome에서 확인됨), 토글 블록/아이콘처럼 직접 만든 노드는 모두
// Range API로 직접 넣습니다. 커서가 편집칸 밖에 있거나 아직 없으면(예:
// 편집칸을 열자마자 바로 버튼을 누른 경우) 편집칸 맨 끝에 넣습니다.
function insertNodeAtAppInfoCursor(node) {
  appInfoEditor.focus();
  const sel = window.getSelection();
  if (savedAppInfoRange && appInfoEditor.contains(savedAppInfoRange.startContainer)) {
    sel.removeAllRanges();
    sel.addRange(savedAppInfoRange);
  }
  if (sel.rangeCount === 0 || !appInfoEditor.contains(sel.getRangeAt(0).startContainer)) {
    const fallback = document.createRange();
    fallback.selectNodeContents(appInfoEditor);
    fallback.collapse(false);
    sel.removeAllRanges();
    sel.addRange(fallback);
  }
  const range = sel.getRangeAt(0);
  range.deleteContents();
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}
document.querySelector(".app-info-toggle-insert-btn").addEventListener("click", () => {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = buildAppInfoToggleHtml();
  insertNodeAtAppInfoCursor(wrapper.firstElementChild);
});

// 이미지 삽입: URL만 입력받아 <img>로 넣습니다. 토글 블록 안에서 커서를 두고
// 눌러도 그 자리에 들어갑니다.
document.querySelector(".app-info-image-insert-btn").addEventListener("click", () => {
  const url = window.prompt("이미지 URL을 입력하세요.");
  if (!url) return;
  restoreAppInfoSelection();
  document.execCommand("insertImage", false, url);
});

// 아이콘 삽입: 글 중간에 lucide류 아이콘을 넣고 바로 옆에 설명을 적을 수
// 있게 합니다. 버튼을 누르면 아이콘 목록 팝업이 뜨고, 하나를 고르면 그
// 자리에 들어갑니다.
const appInfoIconInsertBtn = document.querySelector(".app-info-icon-insert-btn");
const appInfoIconPicker = document.getElementById("app-info-icon-picker");
APP_INFO_ICON_CHOICES.forEach((choice, i) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "app-info-icon-picker-btn";
  btn.innerHTML = choice.svg;
  btn.setAttribute("aria-label", choice.label);
  btn.title = choice.label;
  // 이 버튼을 눌러도 편집칸의 커서 위치(선택 범위)가 안 풀리도록, 위의
  // 서식 버튼들과 같은 방식으로 mousedown 기본 동작을 막습니다.
  btn.addEventListener("mousedown", (e) => e.preventDefault());
  btn.addEventListener("click", () => {
    const wrapper = document.createElement("span");
    wrapper.innerHTML = `<span class="app-info-inline-icon" contenteditable="false">${choice.svg}</span>`;
    insertNodeAtAppInfoCursor(wrapper.firstElementChild);
    appInfoIconPicker.hidden = true;
  });
  appInfoIconPicker.appendChild(btn);
});
appInfoIconInsertBtn.addEventListener("click", () => {
  if (!appInfoIconPicker.hidden) {
    appInfoIconPicker.hidden = true;
    return;
  }
  appInfoIconPicker.style.left = appInfoIconInsertBtn.offsetLeft + "px";
  appInfoIconPicker.style.top = appInfoIconInsertBtn.offsetHeight + 6 + "px";
  appInfoIconPicker.hidden = false;
});
document.addEventListener("click", (e) => {
  if (appInfoIconPicker.hidden) return;
  if (appInfoIconPicker.contains(e.target) || appInfoIconInsertBtn.contains(e.target)) return;
  appInfoIconPicker.hidden = true;
});

// 구분선 삽입: 글 내용을 단락별로 나눠 보이게 하는 가로줄(<hr>)을 커서
// 위치에 넣습니다.
document.querySelector(".app-info-divider-insert-btn").addEventListener("click", () => {
  insertNodeAtAppInfoCursor(document.createElement("hr"));
});

// 토글 블록을 열고 닫습니다.
function toggleAppInfoBlock(block) {
  const btn = block.querySelector(".app-info-toggle-btn");
  const wasOpen = block.dataset.open !== "false";
  block.dataset.open = wasOpen ? "false" : "true";
  btn.innerHTML = wasOpen ? CHEVRON_RIGHT_ICON_SVG : CHEVRON_DOWN_ICON_SVG;
}
// 보기 화면(app-info-text)에서는 화살표뿐 아니라 제목을 눌러도 펼쳐지도록
// .app-info-toggle-head(화살표+제목을 함께 감싸는 영역) 전체를 클릭 대상으로
// 잡습니다. 편집 화면(app-info-editor)에서는 제목이 그대로 타이핑해서 고칠
// 수 있는 텍스트라, 제목을 눌렀을 때는 커서만 놓이게 두고 화살표를 눌렀을
// 때만 토글되게 합니다(안 그러면 제목을 고치려고 클릭할 때마다 접혔다
// 펼쳐졌다 해서 불편함).
appInfoText.addEventListener("click", (e) => {
  const head = e.target.closest(".app-info-toggle-head");
  if (!head) return;
  const block = head.closest(".app-info-toggle");
  if (!block) return;
  toggleAppInfoBlock(block);
});
appInfoEditor.addEventListener("click", (e) => {
  const btn = e.target.closest(".app-info-toggle-btn");
  if (!btn) return;
  const block = btn.closest(".app-info-toggle");
  if (!block) return;
  toggleAppInfoBlock(block);
});
// 삽입된 아이콘(contenteditable="false")은 그냥 클릭하면 커서가 옆으로 옮겨질
// 뿐 "선택"되지 않아서(드래그로 감싸듯 골라야만 선택됨), 색 버튼을 눌러도
// 아무 효과가 없었습니다. 아이콘을 클릭하면 그 아이콘 자체를 선택 범위로
// 잡아줘서, 드래그 없이 클릭만으로도 색을 바꿀 수 있게 합니다.
appInfoEditor.addEventListener("click", (e) => {
  const icon = e.target.closest(".app-info-inline-icon");
  if (!icon) return;
  const range = document.createRange();
  range.selectNode(icon);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
});

appInfoSaveBtn.addEventListener("click", async () => {
  const content = stripAppInfoBackgroundStyles(appInfoEditor.innerHTML.trim());
  try {
    await setDoc(doc(db, "appInfo", "main"), { content, updatedAt: serverTimestamp() }, { merge: true });
    appInfoLoadedContent = content;
    appInfoText.innerHTML = content;
    appInfoText.hidden = false;
    appInfoToolbar.hidden = true;
    appInfoEditor.hidden = true;
    appInfoSaveBtn.hidden = true;
    appInfoEditBtn.hidden = !isAdmin;
  } catch (e) {
    alert("저장에 실패했습니다: " + e.message);
  }
});

// ---------- .eml(이메일) 파일에서 본문 텍스트 꺼내기 ----------
// 카카오톡 "대화 내용 내보내기"를 이메일로 보내면 .eml 파일이 됩니다. .eml은
// 헤더 + 본문으로 된 이메일 원문 형식(RFC 822/MIME)이라, 그 안에서 실제
// 대화 내용이 담긴 본문 텍스트만 뽑아냅니다. 첨부파일 라이브러리 없이
// 직접 파싱하다 보니 아주 특이한 메일 형식까지 완벽히 대응하진 못하지만,
// 일반적인 단순 텍스트 메일과 멀티파트(본문 여러 개로 나뉜) 메일 모두
// 처리합니다.
function decodeQuotedPrintable(str) {
  const joined = str.replace(/=\r?\n/g, ""); // 소프트 라인브레이크(줄 끝 =) 제거
  const bytes = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(joined.charCodeAt(i));
    }
  }
  return new TextDecoder("utf-8").decode(Uint8Array.from(bytes));
}

function decodeEmlPart(partBody, partHeaders) {
  const encodingMatch = partHeaders.match(/^Content-Transfer-Encoding:\s*([^\n]+)/im);
  const encoding = encodingMatch ? encodingMatch[1].trim().toLowerCase() : "7bit";
  if (encoding === "base64") {
    try {
      const binary = atob(partBody.replace(/\s+/g, ""));
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder("utf-8").decode(bytes);
    } catch (e) {
      return partBody;
    }
  }
  if (encoding === "quoted-printable") return decodeQuotedPrintable(partBody);
  return partBody;
}

function stripHtmlToText(html) {
  const div = document.createElement("div");
  div.innerHTML = html;
  return div.textContent || "";
}

function extractTextFromEml(rawText) {
  const normalized = rawText.replace(/\r\n/g, "\n");
  const headerEnd = normalized.indexOf("\n\n");
  if (headerEnd === -1) return normalized;
  const headerBlock = normalized.slice(0, headerEnd);
  const body = normalized.slice(headerEnd + 2);

  // 여러 줄로 접힌(맨 앞에 공백/탭이 있는 줄은 이어지는 값) Content-Type 헤더를 한 줄로 폅니다.
  const contentTypeMatch = headerBlock.match(/^Content-Type:\s*([^\n]+(?:\n[ \t][^\n]*)*)/im);
  const contentType = contentTypeMatch ? contentTypeMatch[1].replace(/\n[ \t]/g, " ") : "";

  if (/multipart\//i.test(contentType)) {
    const boundaryMatch = contentType.match(/boundary="?([^";\n]+)"?/i);
    if (boundaryMatch) {
      const boundary = boundaryMatch[1];
      const parts = body.split("--" + boundary).slice(1, -1);
      let plainPart = null;
      let htmlPart = null;
      parts.forEach((part) => {
        const partHeaderEnd = part.indexOf("\n\n");
        if (partHeaderEnd === -1) return;
        const partHeaders = part.slice(0, partHeaderEnd);
        const partBody = part.slice(partHeaderEnd + 2);
        const partType = (partHeaders.match(/^Content-Type:\s*([^\n;]+)/im) || [])[1] || "";
        const decoded = decodeEmlPart(partBody, partHeaders);
        if (/text\/plain/i.test(partType) && !plainPart) plainPart = decoded;
        else if (/text\/html/i.test(partType) && !htmlPart) htmlPart = decoded;
      });
      if (plainPart) return plainPart;
      if (htmlPart) return stripHtmlToText(htmlPart);
    }
  }

  // 멀티파트가 아니면(단순 텍스트 메일) 본문 전체를 그대로 디코딩합니다.
  return decodeEmlPart(body, headerBlock);
}

kakaoFileInput.addEventListener("change", async () => {
  const file = kakaoFileInput.files[0];
  kakaoFileInput.value = ""; // 같은 파일을 다시 선택해도 change 이벤트가 뜨도록 초기화
  if (!file) return;
  try {
    const rawText = await file.text();
    const isEml =
      /\.eml$/i.test(file.name) || /^(From|Subject|Content-Type|MIME-Version):/im.test(rawText.slice(0, 1000));
    kakaoImportTextarea.value = isEml ? extractTextFromEml(rawText) : rawText;
    kakaoImportError.hidden = true;
  } catch (err) {
    console.error("[memories] 파일을 읽지 못했어요.", err);
    kakaoImportError.textContent = "파일을 읽는 데 실패했어요.";
    kakaoImportError.hidden = false;
  }
});

// ---------- 카카오톡 내보내기 텍스트 파서 ----------
// 각 메시지 줄: "2026년 9월 6일 오후 8:49, 이름 : 내용" 형태입니다. 그 외
// 줄(날짜만 있는 구분선, "OO님이 들어왔습니다" 같은 시스템 알림, 첫 두 줄의
// 방 제목/저장 날짜 안내)은 걸러내고, 위 형태와 안 맞는 줄은 바로 앞
// 메시지가 여러 줄로 이어지는 것으로 보고 그 메시지에 줄바꿈으로 붙입니다
// (내보내기 텍스트는 메시지 앱 알림 등도 섞여 있어서 100% 완벽하진 않지만,
// 실제 대화 내용은 이 규칙으로 안정적으로 뽑힙니다).
const KAKAO_HEADER_RE = /^(.+?)\s*님과의?\s*카카오톡\s*대화/;
const KAKAO_MESSAGE_RE = /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*(오전|오후)\s*(\d{1,2}):(\d{2}),\s*(.+?)\s*:\s*([\s\S]*)$/;
const KAKAO_BARE_DATE_RE = /^\d{4}년\s*\d{1,2}월\s*\d{1,2}일\s*(오전|오후)\s*\d{1,2}:\d{2}$/;
const KAKAO_JOIN_LEAVE_RE = /^\d{4}년\s*\d{1,2}월\s*\d{1,2}일\s*(오전|오후)\s*\d{1,2}:\d{2},\s*.+님이\s*(들어왔습니다|나갔습니다)\.$/;

function parseKakaoExport(rawText) {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim());
  let roomName = "";
  const firstNonEmpty = lines.find((l) => l);
  if (firstNonEmpty) {
    const hm = firstNonEmpty.match(KAKAO_HEADER_RE);
    if (hm) roomName = hm[1].trim();
  }

  const messages = [];
  lines.forEach((line) => {
    if (!line) return;
    if (KAKAO_HEADER_RE.test(line)) return;
    if (/^저장한 날짜\s*:/.test(line)) return;
    if (KAKAO_BARE_DATE_RE.test(line)) return;
    if (KAKAO_JOIN_LEAVE_RE.test(line)) return;

    const m = line.match(KAKAO_MESSAGE_RE);
    if (m) {
      const [, y, mo, d, ampm, h, min, sender, text] = m;
      let hour = parseInt(h, 10) % 12;
      if (ampm === "오후") hour += 12;
      const pad2 = (n) => String(n).padStart(2, "0");
      messages.push({
        sender: sender.trim(),
        dateDisplay: `${y}.${pad2(mo)}.${pad2(d)}.`,
        dateSort: `${y}-${pad2(mo)}-${pad2(d)}`,
        timeSort: `${pad2(hour)}:${min}`,
        timeDisplay: `${ampm} ${h}:${min}`,
        text: text.trim(),
      });
    } else if (messages.length > 0) {
      // 날짜 접두어 없는 줄 -> 바로 앞 메시지의 줄바꿈이 이어지는 내용으로 취급합니다.
      messages[messages.length - 1].text += "\n" + line;
    }
  });

  return { roomName, messages };
}

// ---------- 채팅 말풍선 렌더링 (미리보기/상세보기 공통) ----------
// 연속된 같은 발신자의 메시지는 하나의 묶음으로 보여주고(이름은 묶음당 한 번만),
// 날짜가 바뀌면 그 사이에 구분선을 넣습니다. options.editable이 true면(저장
// 전 미리보기 화면) 말풍선 사이사이에 "+ 이미지 추가" 버튼을 넣어서, 원하는
// 위치에 이미지를 수동으로 끼워 넣을 수 있게 합니다 — 카카오톡 내보내기
// 텍스트에는 사진이 "사진"이라는 글자로만 남기 때문입니다.
// options.cardId가 있으면(=저장된 카드의 상세보기) 메시지마다 코멘트
// 추가/보기 버튼을 같이 그립니다. 미리보기(저장 전)에는 카드 id가 아직
// 없어서 이 버튼들이 뜨지 않습니다.
function renderKakaoThread(container, messages, meSender, options = {}) {
  const editable = !!options.editable;
  const cardId = options.cardId || null;
  container.innerHTML = "";
  kakaoOriginalTextByKey = new Map();
  let lastDate = null;
  let currentGroup = null;
  let currentGroupCol = null;
  let currentGroupSender = null;

  function makeInsertImageBtn(insertIndex) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kakao-insert-image-btn";
    btn.textContent = "+ 이미지 추가";
    btn.addEventListener("click", () => {
      const url = window.prompt("이미지 URL을 입력하세요:");
      if (!url || !url.trim()) return;
      const neighbor = kakaoParsedMessages[insertIndex] || kakaoParsedMessages[insertIndex - 1];
      kakaoParsedMessages.splice(insertIndex, 0, {
        type: "image",
        sender: neighbor ? neighbor.sender : kakaoSelectedMeSender || "",
        dateDisplay: neighbor ? neighbor.dateDisplay : "",
        dateSort: neighbor ? neighbor.dateSort : "",
        timeDisplay: "",
        timeSort: "",
        url: url.trim(),
      });
      renderKakaoSenderOptions();
      renderKakaoThread(kakaoPreviewThread, kakaoParsedMessages, kakaoSelectedMeSender, { editable: true });
    });
    return btn;
  }

  // 코멘트 작성 버튼: 말풍선의 "상대를 향한" 세로변(=화면 가운데 쪽 변,
  // 시간 표시와 같은 쪽) 옆에 붙습니다. 아이콘의 말풍선 꼬리는 항상 자기
  // 말풍선 쪽을 향하게 상대/나에 따라 좌우로 뒤집습니다. 트위터 코멘트와
  // 마찬가지로 로그인한 사람 누구나 새 코멘트를 추가할 수 있습니다(관리자
  // 여부는 저장되는 코멘트 종류만 다르게 만듭니다 — 관리자는 message-circle/
  // coffee 중 고르고, 비관리자는 항상 wine 아이콘으로 저장됨).
  function makeKakaoCommentAddBtn(msgIndex, isMe) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kakao-comment-add-btn";
    btn.innerHTML = MESSAGE_CIRCLE_PLUS_ICON_SVG;
    const svg = btn.querySelector("svg");
    if (svg) svg.style.transform = isMe ? "scaleX(-1)" : "none";
    btn.setAttribute("aria-label", "코멘트 작성");
    btn.addEventListener("click", () => openKakaoCommentCompose(msgIndex));
    return btn;
  }

  // 코멘트 보기 버튼: 트윗 코멘트 보기 버튼과 완전히 같은 모양(말풍선 배경 +
  // 종류별 아이콘)이고 동작도 같습니다 — 열려 있는 버튼을 다시 누르면 패널이
  // 닫히고, 지금 보고 있는 버튼만 강조 표시됩니다. 코멘트 작성 버튼과 마찬가지로
  // 말풍선(bubble-shape)의 꼬리가 항상 자기 말풍선 쪽을 향하도록 나(isMe)일
  // 때만 좌우로 뒤집습니다. message-circle 아이콘은 배경과 똑같은 꼬리 달린
  // 말풍선 모양이라, 배경만 뒤집고 아이콘은 안 뒤집으면 두 꼬리 방향이
  // 어긋나 보여서 아이콘도 같이 뒤집습니다(wine/coffee처럼 꼬리가 없는
  // 아이콘은 뒤집어도 모양이 똑같아서 문제 없습니다).
  function makeKakaoCommentViewBtn(msgIndex, role, commentEntry, isMe) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tweet-comment-view-btn";
    btn.setAttribute("aria-label", "코멘트 보기");
    const bubbleShape = document.createElement("span");
    bubbleShape.className = "bubble-shape";
    bubbleShape.innerHTML = MESSAGE_CIRCLE_BUBBLE_FILL_SVG;
    const icon = document.createElement("span");
    icon.className = "bubble-icon";
    icon.innerHTML = COMMENT_TYPE_ICONS[commentEntry.type] || MESSAGE_CIRCLE_ICON_SVG;
    if (isMe) {
      const bubbleSvg = bubbleShape.querySelector("svg");
      if (bubbleSvg) bubbleSvg.style.transform = "scaleX(-1)";
      const iconSvg = icon.querySelector("svg");
      if (iconSvg) iconSvg.style.transform = "scaleX(-1)";
    }
    btn.append(bubbleShape, icon);
    // 카카오톡 보기 버튼은 코멘트를 확인한 뒤에도 종류별 색(와인/커피/말풍선)을
    // 그대로 유지합니다(색은 CSS의 data-comment-type 규칙). 새 코멘트 표시는 카드
    // 외곽선(has-new-comment)만 맡고, 확인하면 그쪽만 원래대로 돌아옵니다.
    btn.dataset.commentType = commentEntry.type;
    // 아웃라인은 "이 사람에게 새 코멘트로 알려지는 종류"(관리자는 와인, 일반 모드는
    // 커피/말풍선) 중 아직 확인하지 않은 버튼에만 둡니다(확인하면 사라짐).
    if (
      isNotifEntryVisible({ type: commentEntry.type, hasText: true }) &&
      isTargetTypeUnseen("kakao", currentKakaoDetailId, String(msgIndex), commentEntry.type, commentEntry.createdAt || 0)
    ) {
      btn.classList.add("is-unseen");
    }
    btn.addEventListener("click", () => {
      const state = kakaoCommentPanelState;
      const alreadyOpen =
        !kakaoCommentPanel.hidden &&
        state &&
        state.msgIndex === msgIndex &&
        state.role === role &&
        state.entryId === commentEntry.id;
      if (alreadyOpen) {
        closeKakaoCommentPanel();
      } else {
        openKakaoCommentView(msgIndex, role, commentEntry.id);
        setActiveKakaoCommentViewBtn(btn);
        acknowledgeNotifTarget(bubbleShape, "kakao", currentKakaoDetailId, String(msgIndex), commentEntry.type);
        btn.classList.remove("is-unseen");
      }
    });
    return btn;
  }

  if (editable) container.appendChild(makeInsertImageBtn(0));

  messages.forEach((msg, index) => {
    if (msg.dateDisplay && msg.dateDisplay !== lastDate) {
      const divider = document.createElement("div");
      divider.className = "kakao-date-divider";
      divider.textContent = msg.dateDisplay;
      container.appendChild(divider);
      lastDate = msg.dateDisplay;
      currentGroup = null; // 날짜가 바뀌면 새 묶음부터 시작합니다.
    }

    const isMe = !!meSender && msg.sender === meSender;
    if (!currentGroup || currentGroupSender !== msg.sender) {
      currentGroup = document.createElement("div");
      currentGroup.className = "kakao-message-group " + (isMe ? "me" : "other");
      if (!isMe) {
        const avatar = document.createElement("div");
        avatar.className = "kakao-avatar";
        currentGroup.appendChild(avatar);
      }
      currentGroupCol = document.createElement("div");
      currentGroupCol.className = "kakao-message-col";
      if (!isMe) {
        const nameEl = document.createElement("div");
        nameEl.className = "kakao-sender-name";
        nameEl.textContent = msg.sender;
        currentGroupCol.appendChild(nameEl);
      }
      currentGroup.appendChild(currentGroupCol);
      container.appendChild(currentGroup);
      currentGroupSender = msg.sender;
    }

    const row = document.createElement("div");
    row.className = "kakao-bubble-row";
    row.dataset.commentKey = String(index);
    let timeEl = null; // 코멘트 보기 버튼을 이 시간 표시 "위"에 쌓아야 해서 참조를 들고 있습니다.

    if (msg.type === "image") {
      const img = document.createElement("img");
      img.className = "kakao-bubble-image";
      img.src = msg.url;
      img.alt = "";
      row.appendChild(img);
      if (editable) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "kakao-bubble-remove";
        removeBtn.textContent = "삭제";
        removeBtn.addEventListener("click", () => {
          kakaoParsedMessages.splice(index, 1);
          renderKakaoSenderOptions();
          renderKakaoThread(kakaoPreviewThread, kakaoParsedMessages, kakaoSelectedMeSender, { editable: true });
        });
        row.appendChild(removeBtn);
      }
    } else {
      const bubble = document.createElement("div");
      bubble.className = "kakao-bubble";
      bubble.textContent = msg.text;
      kakaoOriginalTextByKey.set(String(index), msg.text || "");
      const time = document.createElement("span");
      time.className = "kakao-time";
      time.textContent = msg.timeDisplay;
      row.append(bubble, time);
      timeEl = time;
    }

    if (cardId) {
      // 코멘트는 여러 개 있을 수 있어서(유저 여러 개 + 관리자 여러 개), 작성
      // 시각(createdAt) 순으로 정렬해 위에서부터 쌓습니다. 정확한 위치는 시간
      // 표시 "바로 위"라, 시간(kakao-time) 자리를 [보기 버튼들 위, 시간 아래]
      // 세로 묶음(kakao-time-col)으로 바꿔치기합니다. 이미지 메시지처럼 시간
      // 표시가 없는 경우엔 예전처럼 그냥 옆(addBtn 앞)에 붙입니다.
      const commentDoc = currentKakaoComments.get(String(index));
      const viewEntries = [];
      (commentDoc && commentDoc.user ? commentDoc.user : []).forEach((entry) => viewEntries.push({ role: "user", entry }));
      (commentDoc && commentDoc.admin ? commentDoc.admin : []).forEach((entry) => viewEntries.push({ role: "admin", entry }));
      viewEntries.sort((a, b) => (a.entry.createdAt || 0) - (b.entry.createdAt || 0));

      if (viewEntries.length > 0) {
        const viewStack = document.createElement("div");
        viewStack.className = "kakao-comment-view-stack";
        viewEntries.forEach(({ role, entry }) => viewStack.appendChild(makeKakaoCommentViewBtn(index, role, entry, isMe)));

        if (timeEl) {
          const timeCol = document.createElement("div");
          timeCol.className = "kakao-time-col";
          timeEl.replaceWith(timeCol);
          timeCol.append(viewStack, timeEl);
        } else {
          row.appendChild(viewStack);
        }
      }

      row.appendChild(makeKakaoCommentAddBtn(index, isMe));

      // 말풍선 안쪽(화면 가운데 쪽) 위 모서리의 하트: 흰 말풍선(상대)은 오른쪽 위, 검은 말풍선(나)은
      // 왼쪽 위에 걸칩니다. 관리자만 누를 수 있고(눌러서 켜고 끔), 유저는 관리자가 찜해둔 꽉 찬
      // 하트만 봅니다(안 찜했으면 유저에게는 아무것도 안 보임). 하트가 줄(row) 전체가 아니라
      // 말풍선 모서리에 붙도록 말풍선(또는 이미지)을 위치 기준 상자(.kakao-bubble-wrap)로 감쌉니다.
      let likeEl = null;
      if (isAdmin) {
        likeEl = document.createElement("button");
        likeEl.type = "button";
        likeEl.className = "kakao-like-btn" + (msg.liked ? " liked" : "");
        likeEl.innerHTML = HEART_ICON_SVG;
        likeEl.setAttribute("aria-label", "좋아요");
        likeEl.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleKakaoMessageLike(index, likeEl);
        });
      } else if (msg.liked) {
        likeEl = document.createElement("span");
        likeEl.className = "kakao-like-btn liked";
        likeEl.innerHTML = HEART_ICON_SVG;
      }
      if (likeEl) {
        const bubbleEl = row.querySelector(".kakao-bubble, .kakao-bubble-image");
        if (bubbleEl) {
          const wrap = document.createElement("div");
          wrap.className = "kakao-bubble-wrap";
          bubbleEl.replaceWith(wrap);
          wrap.append(bubbleEl, likeEl);
        }
      }
    }
    currentGroupCol.appendChild(row);

    if (editable) container.appendChild(makeInsertImageBtn(index + 1));
  });
  if (cardId) layoutKakaoCommentStacks();
}

// 코멘트 보기 버튼 묶음(.kakao-comment-view-stack)의 방향을 말풍선 높이에 맞춥니다.
//  - 한 줄짜리(세로가 짧은) 말풍선: 버튼을 가로로 나란히(먼저 달린 게 왼쪽).
//  - 여러 줄(세로가 긴) 말풍선이나 이미지: 버튼을 세로로 쌓고, 말풍선 높이(시간 표시 자리를 뺀)
//    를 넘어가게 되면 다음 줄(오른쪽 열)로 넘깁니다. 열이 늘어나도 먼저 달린 게 왼쪽/위입니다.
// 말풍선 높이는 화면 폭에 따라 줄바꿈이 달라지면 바뀌므로, 폭이 바뀔 때마다 다시 맞춥니다.
const KAKAO_SINGLE_LINE_MAX_HEIGHT = 50; // 한 줄 말풍선은 약 38~40px, 두 줄은 약 59px
function layoutKakaoCommentStacks() {
  const items = Array.from(kakaoDetailThread.querySelectorAll(".kakao-comment-view-stack")).map((stack) => {
    const row = stack.closest(".kakao-bubble-row");
    const bubble = row && row.querySelector(".kakao-bubble, .kakao-bubble-image");
    const time = row && row.querySelector(".kakao-time");
    return { stack, bubble, reserved: time ? time.offsetHeight + 4 : 0, vertical: false };
  }).filter((item) => item.bubble);

  // 가로로 놓으면 버튼들이 옆자리를 더 차지해서 말풍선이 좁아져 줄 수가 늘어나고, 그러면 높이 기준이
  // 흔들립니다. 그래서 먼저 모두 폭을 가장 적게 쓰는 세로(제한 없음) 상태로 두고 말풍선 높이를 재서
  // 한 줄인지 판단합니다.
  items.forEach((item) => {
    item.stack.classList.add("is-vertical");
    item.stack.style.maxHeight = "";
  });
  items.forEach((item) => {
    item.vertical = item.bubble.offsetHeight >= KAKAO_SINGLE_LINE_MAX_HEIGHT;
  });
  items.forEach((item) => {
    if (!item.vertical) item.stack.classList.remove("is-vertical");
  });

  // 세로인 묶음은 말풍선 높이(시간 표시 자리를 뺀)를 넘으면 다음 열로 넘깁니다. 열이 늘면 폭을
  // 더 차지해 말풍선이 좁아지고(= 더 높아지고) 허용 높이도 달라지니, 값이 안 바뀔 때까지 몇 번 맞춥니다.
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    items.forEach((item) => {
      if (!item.vertical) return;
      const maxHeight = Math.max(30, item.bubble.offsetHeight - item.reserved) + "px";
      if (item.stack.style.maxHeight !== maxHeight) {
        item.stack.style.maxHeight = maxHeight;
        changed = true;
      }
    });
    if (!changed) break;
  }
}
let kakaoStackLayoutFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(kakaoStackLayoutFrame);
  kakaoStackLayoutFrame = requestAnimationFrame(layoutKakaoCommentStacks);
}).observe(kakaoDetailThread);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutKakaoCommentStacks);

function applyKakaoThreadHighlights(highlights, editing = false) {
  applyThreadHighlights(kakaoDetailThread, ".kakao-bubble-row", ".kakao-bubble", kakaoOriginalTextByKey, highlights, editing);
}

// ---------- 새 카카오톡 대화 추가 ----------
function resetKakaoImportModal() {
  kakaoImportTextarea.value = "";
  kakaoImportError.hidden = true;
  kakaoPreviewSection.hidden = true;
  kakaoNewCardSaveBtn.hidden = true;
  kakaoParsedRoomName = "";
  kakaoParsedMessages = [];
  kakaoSelectedMeSender = "";
}

kakaoNewCardBtn.addEventListener("click", () => {
  resetKakaoImportModal();
  kakaoNewCardModal.hidden = false;
});
kakaoNewCardCloseBtn.addEventListener("click", () => {
  kakaoNewCardModal.hidden = true;
});
kakaoNewCardModal.addEventListener("click", (e) => {
  if (e.target === kakaoNewCardModal) kakaoNewCardModal.hidden = true;
});

function renderKakaoSenderOptions() {
  kakaoSenderOptions.innerHTML = "";
  const senders = Array.from(new Set(kakaoParsedMessages.map((m) => m.sender)));
  senders.forEach((sender) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kakao-sender-option" + (sender === kakaoSelectedMeSender ? " selected" : "");
    btn.textContent = sender;
    btn.addEventListener("click", () => {
      kakaoSelectedMeSender = sender;
      renderKakaoSenderOptions();
      renderKakaoThread(kakaoPreviewThread, kakaoParsedMessages, kakaoSelectedMeSender, { editable: true });
    });
    kakaoSenderOptions.appendChild(btn);
  });
}

kakaoImportParseBtn.addEventListener("click", () => {
  kakaoImportError.hidden = true;
  const text = kakaoImportTextarea.value.trim();
  if (!text) {
    kakaoImportError.textContent = "붙여넣은 내용이 없어요.";
    kakaoImportError.hidden = false;
    return;
  }

  const { roomName, messages } = parseKakaoExport(text);
  if (messages.length === 0) {
    kakaoImportError.textContent =
      "메시지를 하나도 찾지 못했어요. 카카오톡 채팅방에서 \"대화 내용 내보내기\"로 만든 텍스트를 그대로 붙여넣었는지 확인해주세요.";
    kakaoImportError.hidden = false;
    return;
  }

  kakaoParsedRoomName = roomName;
  kakaoParsedMessages = messages;
  // 방 제목("OO 님과 카카오톡 대화")에 나온 상대방이 아닌 첫 발신자를
  // "나"로 기본 선택합니다(1:1 대화에서는 이게 거의 항상 맞습니다).
  const senders = Array.from(new Set(messages.map((m) => m.sender)));
  kakaoSelectedMeSender = senders.find((s) => s !== roomName) || senders[0] || "";

  renderKakaoSenderOptions();
  renderKakaoThread(kakaoPreviewThread, kakaoParsedMessages, kakaoSelectedMeSender, { editable: true });
  kakaoPreviewSection.hidden = false;
  kakaoNewCardSaveBtn.hidden = false;
});

kakaoNewCardSaveBtn.addEventListener("click", async () => {
  if (kakaoParsedMessages.length === 0) return;
  kakaoNewCardSaveBtn.disabled = true;
  kakaoNewCardSaveBtn.textContent = "저장 중...";
  try {
    const messages = kakaoParsedMessages.map((m) => ({
      ...m,
      isMe: m.sender === kakaoSelectedMeSender,
    }));
    await addDoc(collection(db, "kakaoCards"), {
      roomName: kakaoParsedRoomName || messages.find((m) => !m.isMe)?.sender || "이름 없음",
      messages,
      firstDateSort: messages[0].dateSort || "",
      createdAt: serverTimestamp(),
    });
    kakaoNewCardModal.hidden = true;
    loadKakaoCards();
  } catch (err) {
    console.error("[memories] 카카오톡 백업 저장 실패", err);
    kakaoImportError.textContent = "저장에 실패했어요 (" + (err.code || err.message) + ").";
    kakaoImportError.hidden = false;
  } finally {
    kakaoNewCardSaveBtn.disabled = false;
    kakaoNewCardSaveBtn.textContent = "저장";
  }
});

// ---------- 카카오톡 카드 목록(홈 화면) ----------
async function loadKakaoCards() {
  try {
    const q = query(collection(db, "kakaoCards"), orderBy("firstDateSort", "desc"));
    const snap = await getDocs(q);
    loadedKakaoCards = [];
    snap.forEach((d) => loadedKakaoCards.push({ id: d.id, data: d.data() }));
    renderKakaoCardGrid();
  } catch (err) {
    console.error("[memories] 카카오톡 백업 목록을 불러오지 못했어요.", err);
  }
}

function renderKakaoCardGrid() {
  kakaoCardGrid.innerHTML = "";
  const visibleKakaoCards = loadedKakaoCards.filter(({ data }) => kakaoCardMatchesSearch(data));
  if (visibleKakaoCards.length === 0) {
    setEmptyStateText(kakaoEmptyState, loadedKakaoCards.length > 0);
    kakaoEmptyState.hidden = false;
    return;
  }
  kakaoEmptyState.hidden = true;

  visibleKakaoCards.forEach(({ id, data }) => {
    const messages = data.messages || [];
    const first = messages[0] || {};
    const last = messages[messages.length - 1] || {};
    const dateLabel =
      last.dateDisplay && last.dateDisplay !== first.dateDisplay
        ? `${first.dateDisplay} - ${last.dateDisplay}`
        : first.dateDisplay || "";

    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.addEventListener("click", () => openKakaoDetail(id, data, searchNeedles.kakao));

    const dateEl = document.createElement("p");
    dateEl.className = "kakao-card-date";
    dateEl.textContent = dateLabel;
    card.appendChild(dateEl);
    markCardHasNewComment(card, "kakao", id);
    kakaoCardGrid.appendChild(card);
  });
}

// searchNeedle는 openDetail과 같은 뜻입니다(검색 중인 목록에서 열었을 때 형광펜 + 자동 스크롤).
async function openKakaoDetail(id, data, searchNeedle) {
  const sameCardReopen = currentKakaoDetailId === id;
  currentKakaoDetailId = id;
  currentKakaoDetailData = data;
  markCardSeen("kakao", id);
  kakaoDetailThread.innerHTML = "";
  kakaoDetailModal.hidden = false;
  // 이미 열려 있는 상태에서 다시 불려도(수정 저장 후 다시 그리기 등) 한 번만 쌓습니다.
  if (!kakaoDetailHistoryPushed) {
    history.pushState({ memoriesKakaoDetailOpen: true }, "");
    kakaoDetailHistoryPushed = true;
  }

  currentKakaoComments = new Map();
  try {
    const snap = await getDocs(collection(db, "kakaoCards", id, "kakaoComments"));
    snap.forEach((d) => currentKakaoComments.set(d.id, normalizeCommentDoc(d.data())));
  } catch (e) {
    console.error("카카오 코멘트를 불러오지 못했습니다.", e);
  }

  // 상세보기에서는 "나"를 매번 물어보지 않고 저장 당시 고른 값을 그대로 씁니다.
  const meSet = new Set((data.messages || []).filter((m) => m.isMe).map((m) => m.sender));
  const meSender = meSet.size ? Array.from(meSet)[0] : null;
  renderKakaoThread(kakaoDetailThread, data.messages || [], meSender, { cardId: id });

  const needle =
    searchNeedle !== undefined ? searchNeedle : sameCardReopen ? kakaoDetailThread.dataset.searchNeedle || "" : "";
  const firstMark = markSearchInThread(kakaoDetailThread, ".kakao-bubble", needle);
  if (searchNeedle) scrollToSearchMark(firstMark, kakaoDetailThread);
  attachSearchHitNav(kakaoDetailModal, kakaoDetailThread, needle);
}

// 화면만 닫습니다(히스토리는 건드리지 않음). 폰 뒤로가기(popstate)가 이미 히스토리를
// 소비한 경우엔 이것만 부르고, 버튼/바깥 클릭으로 닫을 땐 아래 closeKakaoDetail을 씁니다.
function closeKakaoDetailView() {
  kakaoDetailModal.hidden = true;
  currentKakaoDetailId = null;
  currentKakaoDetailData = null;
  closeKakaoCommentPanel();
  closeKakaoEdit();
  renderKakaoCardGrid();
}

function closeKakaoDetail() {
  closeKakaoDetailView();
  if (kakaoDetailHistoryPushed) {
    kakaoDetailHistoryPushed = false;
    programmaticHistoryBack();
  }
}

// 상단바의 위/아래 화살표로 이전/다음 코멘트 보기 버튼이 있는 메시지로 이동합니다(공용 함수는 위쪽의
// createCommentNavigator 참고).
createCommentNavigator({
  modal: kakaoDetailModal,
  thread: kakaoDetailThread,
  stackSelector: ".kakao-comment-view-stack",
  prevBtn: document.getElementById("kakao-comment-nav-prev-btn"),
  nextBtn: document.getElementById("kakao-comment-nav-next-btn"),
});

kakaoDetailCloseBtn.addEventListener("click", closeKakaoDetail);
kakaoDetailModal.addEventListener("click", (e) => {
  if (e.target === kakaoDetailModal) closeKakaoDetail();
});

// 카카오 메시지별 코멘트 보기/작성 패널. 트위터 코멘트와 완전히 같은 구조
// (역할별 여러 개 배열, message-circle/coffee/wine 타입, 텍스트+이미지 블록
// 에디터)를 쓰고, 저장 위치만 kakaoCards/{cardId}/kakaoComments/{메시지 인덱스}로
// 다릅니다.
const kakaoCommentPanel = document.getElementById("kakao-comment-panel");
const kakaoCommentPanelBackBtn = document.getElementById("kakao-comment-panel-back-btn");
const kakaoCommentPanelExcerptBtn = document.getElementById("kakao-comment-panel-excerpt-btn");
const kakaoCommentPanelActionBtn = document.getElementById("kakao-comment-panel-action-btn");
const kakaoCommentPanelDeleteBtn = document.getElementById("kakao-comment-panel-delete-btn");
const kakaoCommentPanelBody = document.getElementById("kakao-comment-panel-body");

let kakaoCommentPanelState = null; // { msgIndex, role, entryId, mode: "view"|"edit"|"compose", adminType?, blocksInitialized? }
let kakaoCommentComposeBlocks = []; // 작성/수정 중인 텍스트/이미지 블록들 (트윗 코멘트의 commentComposeBlocks와 같은 역할)

function findKakaoCommentEntry(msgIndex, role, entryId) {
  const commentDoc = currentKakaoComments.get(String(msgIndex));
  if (!commentDoc || !role || !entryId) return null;
  const arr = commentDoc[role] || [];
  return arr.find((e) => e.id === entryId) || null;
}

function openKakaoCommentView(msgIndex, role, entryId) {
  const entry = findKakaoCommentEntry(msgIndex, role, entryId);
  kakaoCommentPanelState = { msgIndex, role, entryId, mode: "view", highlights: (entry && entry.highlights) || [] };
  kakaoCommentPanel.hidden = false;
  resetCommentPanelScroll(kakaoCommentPanel); // 읽던 위치가 남지 않게 맨 위부터 보여줍니다.
  renderKakaoCommentPanel();
}

function openKakaoCommentCompose(msgIndex) {
  // 항상 "새" 코멘트 작성 창을 엽니다 (기존 코멘트가 있어도 그대로 두고 하나 더 추가).
  kakaoCommentPanelState = {
    msgIndex,
    role: null,
    entryId: null,
    mode: "compose",
    adminType: "message-circle",
    highlights: [],
  };
  kakaoCommentPanel.hidden = false;
  resetCommentPanelScroll(kakaoCommentPanel); // 읽던 위치가 남지 않게 맨 위부터 보여줍니다.
  renderKakaoCommentPanel();
  setActiveKakaoCommentViewBtn(null);
}

function closeKakaoCommentPanel() {
  exitExcerptPeek();
  resetCommentPanelScroll(kakaoCommentPanel);
  kakaoCommentPanel.hidden = true;
  kakaoCommentPanelState = null;
  setActiveKakaoCommentViewBtn(null);
  applyKakaoThreadHighlights([]); // 코멘트 창을 닫으면 왼쪽 스레드 강조도 해제합니다.
}

captureThreadSelection(
  kakaoDetailThread,
  ".kakao-bubble-row",
  () => !!kakaoCommentPanelState && (kakaoCommentPanelState.mode === "compose" || kakaoCommentPanelState.mode === "edit"),
  (targetKey, text) => {
    kakaoCommentPanelState.highlights.push({ targetKey, text });
    renderKakaoCommentPanel();
  }
);

// 코멘트 창을 연 "보기" 버튼 하나를 강조 표시(is-open)합니다. 트윗 코멘트와
// 마찬가지로, 창이 열려 있는 동안엔 해당 버튼만 강조되고 창을 닫거나 다른
// 코멘트로 옮겨가면 이전 버튼의 강조는 지워집니다.
let activeKakaoCommentViewBtn = null;
function setActiveKakaoCommentViewBtn(btn) {
  if (activeKakaoCommentViewBtn) activeKakaoCommentViewBtn.classList.remove("is-open");
  activeKakaoCommentViewBtn = btn || null;
  if (activeKakaoCommentViewBtn) activeKakaoCommentViewBtn.classList.add("is-open");
}

function renderKakaoCommentPanel() {
  const state = kakaoCommentPanelState;
  if (!state) return;
  exitExcerptPeek();
  applyKakaoThreadHighlights(state.highlights || [], state.mode !== "view");
  kakaoCommentPanelBody.innerHTML = "";
  kakaoCommentPanelExcerptBtn.hidden = !(state.mode === "view" && isCommentSheetLayout() && hasExcerpts(state.highlights));

  if (state.mode === "view") {
    const entry = findKakaoCommentEntry(state.msgIndex, state.role, state.entryId);
    renderCommentViewBody(kakaoCommentPanelBody, entry);

    const canEdit = !!entry && ((isAdmin && state.role === "admin") || (!isAdmin && state.role === "user"));
    kakaoCommentPanelActionBtn.hidden = !canEdit;
    kakaoCommentPanelActionBtn.textContent = "수정";
    kakaoCommentPanelDeleteBtn.hidden = !canEdit;
    return;
  }

  // edit(기존 코멘트 수정) / compose(새 코멘트 작성)
  const entry = state.mode === "edit" ? findKakaoCommentEntry(state.msgIndex, state.role, state.entryId) : null;
  if (!state.blocksInitialized) {
    kakaoCommentComposeBlocks = getCommentBlocks(entry).map((b) =>
      b.type === "image" ? { type: "image", urls: getBlockImageUrls(b) } : { ...b }
    );
    state.blocksInitialized = true;
  }

  renderHighlightPicker(kakaoCommentPanelBody, state.highlights, renderKakaoCommentPanel);

  if (isAdmin) {
    if (!state.adminType) state.adminType = (entry && entry.type) || "message-circle";
    renderCommentTypeSelector(kakaoCommentPanelBody, state, renderKakaoCommentPanel);
  }

  renderCommentBlockEditor(kakaoCommentPanelBody, kakaoCommentComposeBlocks, renderKakaoCommentPanel);

  kakaoCommentPanelActionBtn.hidden = false;
  kakaoCommentPanelActionBtn.textContent = "저장";
  kakaoCommentPanelDeleteBtn.hidden = true; // 수정/작성 중에는 삭제 버튼을 숨깁니다.
}

kakaoCommentPanelExcerptBtn.addEventListener("click", () => {
  const state = kakaoCommentPanelState;
  if (!state) return;
  enterExcerptPeek(kakaoCommentPanel, kakaoDetailThread, ".kakao-bubble-row", state.highlights);
});
kakaoCommentPanelBackBtn.addEventListener("click", closeKakaoCommentPanel);
kakaoCommentPanel.addEventListener("click", (e) => {
  if (e.target === kakaoCommentPanel) closeKakaoCommentPanel();
});

kakaoCommentPanelActionBtn.addEventListener("click", async () => {
  const state = kakaoCommentPanelState;
  if (!state || !currentKakaoDetailId) return;

  if (state.mode === "view") {
    state.mode = "edit";
    renderKakaoCommentPanel();
    return;
  }

  // 저장 버튼을 누르는 시점(키보드가 닫히기 전)의 스크롤 위치를 미리 기억해둡니다.
  const scrollPanel = kakaoDetailModal.querySelector(".modal-panel");
  const scrollTarget = scrollPanel ? scrollPanel.scrollTop : 0;

  // 빈 텍스트 블록/URL 없는 이미지 블록은 저장하지 않고 걸러냅니다.
  const content = kakaoCommentComposeBlocks
    .map((b) =>
      b.type === "image"
        ? { type: "image", urls: (b.urls || []).map((u) => u.trim()).filter(Boolean) }
        : finalizeCommentTextBlock(b)
    )
    .filter((b) => (b.type === "image" ? b.urls.length > 0 : !!b.text));

  const role = state.mode === "edit" ? state.role : isAdmin ? "admin" : "user";
  const type = isAdmin ? state.adminType : "wine";

  const commentDoc = currentKakaoComments.get(String(state.msgIndex)) || {};
  const arr = Array.isArray(commentDoc[role]) ? commentDoc[role].slice() : [];

  if (state.mode === "edit") {
    const idx = arr.findIndex((e) => e.id === state.entryId);
    if (idx !== -1) {
      if (content.length) {
        const { text, ...rest } = arr[idx];
        arr[idx] = { ...rest, type, content, highlights: state.highlights || [] };
      } else {
        arr.splice(idx, 1); // 내용을 비우고 저장하면 코멘트를 삭제합니다.
      }
    }
  } else {
    if (!content.length) return; // 새 코멘트는 빈 채로 저장하지 않습니다.
    arr.push({ id: genCommentId(), type, content, createdAt: Date.now(), highlights: state.highlights || [] });
  }

  await persistCommentRoleArray(
    doc(db, "kakaoCards", currentKakaoDetailId, "kakaoComments", String(state.msgIndex)),
    role,
    arr,
    "코멘트 저장에 실패했습니다: ",
    () => {
      // 방금 내가 쓴 코멘트가 알림/뱃지에 "새 코멘트"로 뜨지 않도록 바로 확인 처리합니다.
      markTargetSeen("kakao", currentKakaoDetailId, String(state.msgIndex), type);
      closeKakaoCommentPanel();
      // "보기" 버튼에 바로 반영되도록 상세 화면을 다시 불러오되, 상세 화면을 통째로
      // 새로 그리면 스크롤이 맨 위로 돌아가버리므로 스크롤 위치를 기억했다가 되돌립니다.
      openKakaoDetail(currentKakaoDetailId, currentKakaoDetailData).then(() => {
        pinScrollPosition(scrollPanel, scrollTarget);
      });
    }
  );
});

kakaoCommentPanelDeleteBtn.addEventListener("click", async () => {
  const state = kakaoCommentPanelState;
  if (!state || state.mode !== "view" || !currentKakaoDetailId) return;
  if (!confirm("이 코멘트를 삭제할까요? 되돌릴 수 없어요.")) return;

  const scrollPanel = kakaoDetailModal.querySelector(".modal-panel");
  const scrollTarget = scrollPanel ? scrollPanel.scrollTop : 0;

  const commentDoc = currentKakaoComments.get(String(state.msgIndex)) || {};
  const arr = (Array.isArray(commentDoc[state.role]) ? commentDoc[state.role] : []).filter(
    (e) => e.id !== state.entryId
  );

  await persistCommentRoleArray(
    doc(db, "kakaoCards", currentKakaoDetailId, "kakaoComments", String(state.msgIndex)),
    state.role,
    arr,
    "코멘트 삭제에 실패했습니다: ",
    () => {
      closeKakaoCommentPanel();
      openKakaoDetail(currentKakaoDetailId, currentKakaoDetailData).then(() => {
        pinScrollPosition(scrollPanel, scrollTarget);
      });
    }
  );
});

kakaoDetailDeleteBtn.addEventListener("click", async () => {
  if (!currentKakaoDetailId) return;
  if (!confirm("이 카카오톡 백업을 삭제할까요? 되돌릴 수 없어요.")) return;
  await deleteDoc(doc(db, "kakaoCards", currentKakaoDetailId));
  closeKakaoDetail();
  loadKakaoCards();
});

// ---------- 카카오톡 대화 내용 수정 ----------
// 보낸 사람/시간/순서는 그대로 두고 메시지 내용(텍스트 또는 이미지 URL)만
// 고칩니다. 메시지를 추가/삭제하거나 순서를 바꾸는 기능은 일부러 넣지
// 않았습니다 — 코멘트(kakaoComments)가 메시지 배열의 인덱스로 연결되어
// 있어서, 순서가 하나라도 바뀌면 기존 코멘트가 엉뚱한 메시지에 달린 것처럼
// 보이게 됩니다.
let kakaoEditingMessages = [];

// 텍스트 메시지/이미지 메시지를 따로 구분한 입력칸을 두지 않고, 칸 하나에
// 뭘 넣었는지로 종류를 판단합니다: 전체 내용이 그냥 http(s) URL 하나뿐이면
// 이미지로, 아니면 텍스트로 저장합니다(다른 곳의 이미지 URL 판단 방식과
// 동일). 그래서 이미지 메시지를 텍스트로, 텍스트 메시지를 이미지로 바꿔
// 저장하는 것도 자연스럽게 가능합니다.
function looksLikeBareImageUrl(value) {
  return /^https?:\/\/\S+$/.test(value.trim());
}

function renderKakaoEditRows() {
  kakaoEditRows.innerHTML = "";
  kakaoEditingMessages.forEach((msg) => {
    const row = document.createElement("div");
    row.className = "kakao-edit-row";

    const meta = document.createElement("div");
    meta.className = "kakao-edit-row-meta";
    meta.textContent = [msg.sender, msg.dateDisplay, msg.timeDisplay].filter(Boolean).join(" · ");
    row.appendChild(meta);

    const textarea = document.createElement("textarea");
    textarea.className = "kakao-edit-row-textarea";
    textarea.rows = 2;
    textarea.value = msg.type === "image" ? msg.url || "" : msg.text || "";
    textarea.addEventListener("input", () => autoResizeTextarea(textarea));
    row.appendChild(textarea);

    kakaoEditRows.appendChild(row);
  });
  // scrollHeight는 실제 화면에 붙어야 정확히 계산되니, 다 붙인 다음 높이를 맞춥니다.
  kakaoEditRows.querySelectorAll(".kakao-edit-row-textarea").forEach(autoResizeTextarea);
}

function openKakaoEdit() {
  if (!currentKakaoDetailData) return;
  kakaoEditingMessages = (currentKakaoDetailData.messages || []).map((m) => ({ ...m }));
  // hidden을 먼저 풀어야 합니다. renderKakaoEditRows() 안에서 textarea 높이를
  // scrollHeight로 재는데, 모달이 아직 hidden(=display:none)인 상태면 레이아웃
  // 자체가 없어서 scrollHeight가 0으로 나와 칸이 내용에 안 맞고 한 줄도 안 되게
  // 찌그러져 보였습니다(트윗 코멘트 패널에서 겪었던 것과 같은 문제).
  kakaoEditModal.hidden = false;
  renderKakaoEditRows();
}

function closeKakaoEdit() {
  kakaoEditModal.hidden = true;
}

kakaoDetailEditBtn.addEventListener("click", openKakaoEdit);
kakaoEditCloseBtn.addEventListener("click", closeKakaoEdit);
kakaoEditModal.addEventListener("click", (e) => {
  if (e.target === kakaoEditModal) closeKakaoEdit();
});

kakaoEditSaveBtn.addEventListener("click", async () => {
  if (!currentKakaoDetailId) return;
  const textareas = kakaoEditRows.querySelectorAll(".kakao-edit-row-textarea");
  const messages = kakaoEditingMessages.map((m, i) => {
    const value = (textareas[i].value || "").trim();
    const { type, url, text, ...rest } = m; // 이전 종류(text/url) 필드는 새로 판단해서 다시 채우니 제외
    return looksLikeBareImageUrl(value) ? { ...rest, type: "image", url: value } : { ...rest, text: value };
  });
  await updateDoc(doc(db, "kakaoCards", currentKakaoDetailId), { messages });
  currentKakaoDetailData.messages = messages;
  closeKakaoEdit();
  openKakaoDetail(currentKakaoDetailId, currentKakaoDetailData);
});

// ---------- SumOne ----------
// 카드 하나가 제목(홈 화면 카드에 썸네일 대신 표시) + 이미지 한 장 + 내용
// 한 덩어리 + 코멘트로 구성됩니다(X/카카오톡처럼 메시지가 여러 개 쌓이는
// 구조가 아니라, 카드 하나당 콘텐츠가 하나뿐입니다).
async function loadSumoneCards() {
  // 입력한 날짜(dateSort) 기준 최신순. 날짜를 안 넣은 카드는 dateSort가
  // 빈 문자열이라 맨 뒤로 갑니다.
  const q = query(collection(db, "sumoneCards"), orderBy("dateSort", "desc"));
  const snapshot = await getDocs(q);
  loadedSumoneCards = snapshot.docs.map((docSnap) => ({ id: docSnap.id, data: docSnap.data() }));
  renderSumoneCardGrid();
}

function renderSumoneCardGrid() {
  sumoneCardGrid.innerHTML = "";
  const visibleSumoneCards = loadedSumoneCards.filter(({ data }) => sumoneCardMatchesSearch(data));
  if (visibleSumoneCards.length === 0) {
    setEmptyStateText(sumoneEmptyState, loadedSumoneCards.length > 0);
    sumoneEmptyState.hidden = false;
    return;
  }
  sumoneEmptyState.hidden = true;

  const sorted = [...visibleSumoneCards].sort((a, b) => {
    const aSort = a.data.dateSort || "";
    const bSort = b.data.dateSort || "";
    return sumoneSortDirection === "asc" ? aSort.localeCompare(bSort) : bSort.localeCompare(aSort);
  });

  sorted.forEach(({ id, data }) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.addEventListener("click", () => openSumoneDetail(id, data, searchNeedles.sumone));

    const titleEl = document.createElement("p");
    titleEl.className = "sumone-card-title";
    titleEl.textContent = data.title || "(제목 없음)";
    card.appendChild(titleEl);
    markCardHasNewComment(card, "sumone", id);

    sumoneCardGrid.appendChild(card);
  });
}

// ---------- SumOne 이미지 속 글 읽기(OCR, 검색용) ----------
// 이미지 안의 글자를 검색할 수 있도록, 관리자의 브라우저에서 Tesseract.js(한국어+영어+일본어)로 이미지를
// 읽어 카드의 imageText 필드에 글로 저장해 둡니다. 일반 모드는 이 프로그램/인식 데이터를 받지 않고, 저장된
// 글만 받아서 검색합니다. 프로그램과 인식 데이터는 이 기능을 쓸 때(카드 폼에서 이미지 URL을 넣거나, 일괄
// 읽기를 누를 때)만 처음 한 번 내려받습니다(브라우저에 저장되어 다음부턴 다시 받지 않음).
// - 인식 정확도를 높이려고 이미지를 2배까지 키우고 흑백 대비를 높인 뒤 읽습니다.
// - 이미지 서버가 다른 사이트의 읽기를 막아 두면(CORS) 읽을 수 없고, 그땐 직접 입력하면 됩니다.
const TESSERACT_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const TESSERACT_SRI = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";
const TESSDATA_PATH = "https://tessdata.projectnaptha.com/4.0.0_fast"; // 가벼운 인식 데이터(한/영/일 합쳐 약 4.5MB)
let tesseractLoadPromise = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLoadPromise) {
    tesseractLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TESSERACT_SRC;
      script.integrity = TESSERACT_SRI;
      script.crossOrigin = "anonymous";
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => {
        tesseractLoadPromise = null;
        reject(new Error("글자 인식 프로그램을 불러오지 못했어요. 인터넷 연결을 확인해 주세요."));
      };
      document.head.appendChild(script);
    });
  }
  return tesseractLoadPromise;
}
async function createOcrWorker() {
  const Tesseract = await loadTesseract();
  return Tesseract.createWorker("kor+eng+jpn", 1, { langPath: TESSDATA_PATH });
}
async function imageUrlToOcrBlob(url) {
  let blob;
  try {
    const res = await fetch(url, { mode: "cors", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error("bad status");
    blob = await res.blob();
  } catch (e) {
    throw new Error("이미지 서버가 다른 사이트에서 이미지를 읽는 걸 허용하지 않아 글을 읽지 못했어요. 직접 입력해 주세요.");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch (e) {
    throw new Error("이미지를 열지 못해 글을 읽지 못했어요.");
  }
  const scale = Math.min(2, Math.max(1, 2160 / bitmap.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = imageData.data;
  for (let i = 0; i < px.length; i += 4) {
    const gray = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = gray > 150 ? 255 : gray < 110 ? 0 : ((gray - 110) * 255) / 40;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(imageData, 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
async function ocrImageUrl(worker, url) {
  const blob = await imageUrlToOcrBlob(url);
  const result = await worker.recognize(blob);
  return String(result.data.text || "")
    .split("\n")
    .map((line) => line.trim().replace(/\s{2,}/g, " "))
    .filter(Boolean)
    .join("\n");
}

// ---------- SumOne 카드 새로 만들기/수정 ----------
let sumoneOcrJob = null; // 폼에서 진행 중이거나 끝난 읽기 작업 { url, done, ok, promise }
let sumoneImageTextAuto = ""; // 마지막으로 자동으로 채운 글(그 뒤 직접 고쳤는지 알아보려고 보관)
function setSumoneImageTextStatus(text) {
  sumoneImageTextStatus.textContent = text;
}
function openSumoneForm(id, data) {
  sumoneEditTargetId = id || null;
  sumoneTitleInput.value = data ? data.title || "" : "";
  sumoneDateInput.value = data ? data.dateDisplay || "" : "";
  sumoneImageInput.value = data ? data.imageUrl || "" : "";
  sumoneContentInput.value = data ? data.content || "" : "";
  sumoneImageTextInput.value = data && typeof data.imageText === "string" ? data.imageText : "";
  sumoneImageTextAuto = sumoneImageTextInput.value;
  sumoneOcrJob = null;
  setSumoneImageTextStatus("");
  sumoneFormModal.hidden = false;
}
function closeSumoneForm() {
  sumoneFormModal.hidden = true;
  sumoneEditTargetId = null;
  sumoneOcrJob = null; // 진행 중이던 읽기 결과는 버립니다
}

// 폼의 이미지 URL에서 글을 읽어 "이미지 속 글" 칸에 채웁니다. 칸에 직접 쓴 글이 있으면 덮어쓰지 않습니다
// (force일 때만 덮어씀).
function readSumoneFormImageText(force = false) {
  const url = sumoneImageInput.value.trim();
  if (!url || !safeImgSrc(url)) {
    setSumoneImageTextStatus(force ? "먼저 이미지 URL을 입력해 주세요." : "");
    return Promise.resolve();
  }
  const current = sumoneImageTextInput.value;
  if (!force && current.trim() && current !== sumoneImageTextAuto) return Promise.resolve();
  if (current === sumoneImageTextAuto) {
    sumoneImageTextInput.value = ""; // 이전 이미지에서 자동으로 읽은 글이면 지우고 새로 읽습니다
    sumoneImageTextAuto = "";
  }
  const job = { url, done: false, ok: false, promise: null };
  sumoneOcrJob = job;
  setSumoneImageTextStatus("이미지에서 글을 읽는 중… (처음엔 인식 데이터를 내려받느라 조금 걸려요)");
  job.promise = (async () => {
    let worker = null;
    try {
      worker = await createOcrWorker();
      const text = await ocrImageUrl(worker, url);
      if (sumoneOcrJob !== job) return;
      sumoneImageTextInput.value = text;
      sumoneImageTextAuto = text;
      job.ok = true;
      setSumoneImageTextStatus(text ? "읽었어요. 틀린 글자는 직접 고쳐도 돼요." : "이미지에서 읽은 글이 없어요.");
    } catch (e) {
      if (sumoneOcrJob === job) setSumoneImageTextStatus(e.message || "글을 읽지 못했어요. 직접 입력해 주세요.");
    } finally {
      job.done = true;
      if (worker) worker.terminate();
    }
  })();
  return job.promise;
}
sumoneImageInput.addEventListener("change", () => readSumoneFormImageText(false));
sumoneImageTextRereadBtn.addEventListener("click", () => {
  const current = sumoneImageTextInput.value;
  if (current.trim() && current !== sumoneImageTextAuto && !confirm("지금 칸에 적힌 글을 지우고 이미지에서 다시 읽을까요?")) return;
  readSumoneFormImageText(true);
});

sumoneNewCardBtn.addEventListener("click", () => openSumoneForm(null, null));
sumoneFormCloseBtn.addEventListener("click", closeSumoneForm);
sumoneFormModal.addEventListener("click", (e) => {
  if (e.target === sumoneFormModal) closeSumoneForm();
});

sumoneFormSaveBtn.addEventListener("click", async () => {
  const title = sumoneTitleInput.value.trim();
  if (!title) {
    alert("제목을 입력해주세요.");
    return;
  }
  const imageUrl = sumoneImageInput.value.trim();

  // 이미지가 있는데 아직 글을 안 읽었으면(URL을 입력만 하고 바로 저장 등) 저장 전에 읽고, 읽는 중이면 끝나길 기다립니다.
  const saveBtnLabel = sumoneFormSaveBtn.textContent;
  sumoneFormSaveBtn.disabled = true;
  try {
    if (imageUrl && safeImgSrc(imageUrl)) {
      if (!sumoneImageTextInput.value.trim() && !(sumoneOcrJob && sumoneOcrJob.url === imageUrl)) {
        sumoneFormSaveBtn.textContent = "읽는 중…";
        await readSumoneFormImageText(false);
      } else if (sumoneOcrJob && sumoneOcrJob.url === imageUrl && !sumoneOcrJob.done) {
        sumoneFormSaveBtn.textContent = "읽는 중…";
        await sumoneOcrJob.promise;
      }
    }

    const dateDisplay = sumoneDateInput.value.trim();
    const payload = {
      title,
      dateDisplay,
      dateSort: toDateSort(dateDisplay), // Firestore가 이 필드로 정렬하니 항상 채워둡니다(없으면 목록 정렬에서 아예 빠짐).
      imageUrl,
      content: sumoneContentInput.value.trim(),
    };
    // 이미지 속 글: 글이 있거나, 이미지가 없거나, 읽기에 성공했을 때만 저장합니다(읽기에 실패했는데 칸도 비어 있으면
    // 필드를 건드리지 않아서, 나중에 일괄 읽기로 다시 시도할 수 있게 둡니다).
    const imageText = sumoneImageTextInput.value.trim();
    if (imageText || !imageUrl || (sumoneOcrJob && sumoneOcrJob.url === imageUrl && sumoneOcrJob.ok)) {
      payload.imageText = imageText;
    }

    if (sumoneEditTargetId) {
      await updateDoc(doc(db, "sumoneCards", sumoneEditTargetId), payload);
      if (currentSumoneDetailId === sumoneEditTargetId) {
        currentSumoneDetailData = { ...currentSumoneDetailData, ...payload };
        renderSumoneDetail();
      }
    } else {
      await addDoc(collection(db, "sumoneCards"), { ...payload, createdAt: serverTimestamp() });
    }
    closeSumoneForm();
    loadSumoneCards();
  } finally {
    sumoneFormSaveBtn.disabled = false;
    sumoneFormSaveBtn.textContent = saveBtnLabel;
  }
});

// 이미지 글을 아직 안 읽은 SumOne 카드(이미지가 있고 imageText 필드가 없는 카드)를 모두 읽어 저장합니다.
// 나중에 추가한 카드도 이때 같이 읽고, 이미 읽은 카드(직접 고친 글 포함)는 건너뜁니다.
sumoneOcrAllBtn.addEventListener("click", async () => {
  if (!isAdmin) return;
  const targets = loadedSumoneCards.filter(({ data }) => safeImgSrc(data.imageUrl) && typeof data.imageText !== "string");
  if (targets.length === 0) {
    alert("새로 읽을 카드가 없어요. 이미 읽은 카드는 건너뛰어요.");
    return;
  }
  if (
    !confirm(
      "이미지 글을 아직 안 읽은 카드 " +
        targets.length +
        "장을 읽어요. 한 장에 몇 초씩 걸리고, 처음엔 인식 데이터(약 5MB)를 내려받아요. 진행할까요?"
    )
  )
    return;

  const label = sumoneOcrAllBtn.textContent;
  sumoneOcrAllBtn.disabled = true;
  let worker = null;
  let okCount = 0;
  const failed = [];
  try {
    sumoneOcrAllBtn.textContent = "준비 중…";
    worker = await createOcrWorker();
    for (let i = 0; i < targets.length; i += 1) {
      const { id, data } = targets[i];
      sumoneOcrAllBtn.textContent = "읽는 중 " + (i + 1) + "/" + targets.length;
      try {
        const text = await ocrImageUrl(worker, data.imageUrl);
        await updateDoc(doc(db, "sumoneCards", id), { imageText: text });
        data.imageText = text;
        okCount += 1;
      } catch (e) {
        console.error("SumOne 이미지 글 읽기 실패", id, e);
        failed.push(data.title || id);
      }
    }
  } catch (e) {
    alert(e.message || "글자 인식을 시작하지 못했어요.");
  } finally {
    if (worker) worker.terminate();
    sumoneOcrAllBtn.disabled = false;
    sumoneOcrAllBtn.textContent = label;
    renderSumoneCardGrid();
  }
  if (okCount || failed.length) {
    alert(
      okCount +
        "장을 읽어서 저장했어요." +
        (failed.length ? "\n읽지 못한 카드 " + failed.length + "장(이미지 서버가 막았거나 이미지가 열리지 않음): " + failed.join(", ") : "")
    );
  }
});

// ---------- SumOne 카드 상세 보기 ----------
// searchNeedle는 openDetail과 같은 뜻입니다(내용 글의 검색어에 형광펜 + 첫 검색어로 자동 스크롤).
async function openSumoneDetail(id, data, searchNeedle) {
  const sameCardReopen = currentSumoneDetailId === id;
  currentSumoneSearchNeedle =
    searchNeedle !== undefined ? searchNeedle : sameCardReopen ? currentSumoneSearchNeedle : "";
  currentSumoneDetailId = id;
  currentSumoneDetailData = data;
  markCardSeen("sumone", id);
  sumoneDetailModal.hidden = false;
  // 이미 열려 있는 상태에서 다시 불려도 히스토리는 한 번만 쌓습니다.
  if (!sumoneDetailHistoryPushed) {
    history.pushState({ memoriesSumoneDetailOpen: true }, "");
    sumoneDetailHistoryPushed = true;
  }
  // 이전에 열었던 카드를 스크롤을 내린 채로 닫았으면, 닫혀 있던 동안에도 창의
  // 스크롤 위치가 그대로 남아서 다시 열 때 그 위치에서 시작했습니다. 항상
  // 맨 위에서 시작하도록 되돌립니다(아래 renderSumoneDetail 뒤에서도 한 번 더).
  const sumoneDetailPanel = sumoneDetailModal.querySelector(".modal-panel");
  sumoneDetailPanel.scrollTop = 0;

  currentSumoneComments = { user: [], admin: [] };
  try {
    const snap = await getDoc(doc(db, "sumoneCards", id, "sumoneComments", "main"));
    if (snap.exists()) currentSumoneComments = normalizeCommentDoc(snap.data());
  } catch (e) {
    console.error("SumOne 코멘트를 불러오지 못했습니다.", e);
  }

  renderSumoneDetail();
  sumoneDetailPanel.scrollTop = 0;
  if (searchNeedle) scrollToSearchMark(sumoneDetailContent.querySelector("mark.search-hit-mark"), sumoneDetailContent);
  attachSearchHitNav(sumoneDetailModal, sumoneDetailContent, currentSumoneSearchNeedle);
}

function renderSumoneDetail() {
  const data = currentSumoneDetailData;
  const imgSrc = safeImgSrc(data.imageUrl);
  sumoneDetailImage.src = imgSrc || "";
  sumoneDetailImage.hidden = !imgSrc;
  // 트위터 백업과 같은 이미지 원본 보기 창으로 엽니다.
  sumoneDetailImage.onclick = imgSrc ? () => openImageViewer(imgSrc) : null;
  setTextWithSearchMarks(sumoneDetailContent, data.content || "", currentSumoneSearchNeedle);
  renderSumoneCommentStack();
}

// 화면만 닫습니다(히스토리는 건드리지 않음). 폰 뒤로가기(popstate)가 이미 히스토리를
// 소비한 경우엔 이것만 부르고, 버튼/바깥 클릭으로 닫을 땐 아래 closeSumoneDetail을 씁니다.
function closeSumoneDetailView() {
  sumoneDetailModal.hidden = true;
  currentSumoneDetailId = null;
  currentSumoneDetailData = null;
  currentSumoneSearchNeedle = "";
  closeSumoneCommentPanel();
  renderSumoneCardGrid();
}

function closeSumoneDetail() {
  closeSumoneDetailView();
  if (sumoneDetailHistoryPushed) {
    sumoneDetailHistoryPushed = false;
    programmaticHistoryBack();
  }
}

sumoneDetailCloseBtn.addEventListener("click", closeSumoneDetail);
sumoneDetailModal.addEventListener("click", (e) => {
  if (e.target === sumoneDetailModal) closeSumoneDetail();
});
sumoneDetailEditBtn.addEventListener("click", () => openSumoneForm(currentSumoneDetailId, currentSumoneDetailData));
sumoneDetailDeleteBtn.addEventListener("click", async () => {
  if (!currentSumoneDetailId) return;
  if (!confirm("이 SumOne 카드를 삭제할까요? 되돌릴 수 없어요.")) return;
  await deleteDoc(doc(db, "sumoneCards", currentSumoneDetailId));
  closeSumoneDetail();
  loadSumoneCards();
});

// ---------- SumOne 코멘트 보기/작성 ----------
// 트위터 코멘트와 완전히 같은 구조(관리자/비관리자 역할 구분, 역할당 여러
// 개 저장, message-circle/coffee/wine 타입, 텍스트+이미지 블록 에디터)를
// 쓰지만, 카드 하나당 코멘트 대상이 하나뿐이라 메시지 인덱스 같은 키가
// 필요 없습니다.
const sumoneCommentPanel = document.getElementById("sumone-comment-panel");
const sumoneCommentPanelBackBtn = document.getElementById("sumone-comment-panel-back-btn");
const sumoneCommentPanelActionBtn = document.getElementById("sumone-comment-panel-action-btn");
const sumoneCommentPanelDeleteBtn = document.getElementById("sumone-comment-panel-delete-btn");
const sumoneCommentPanelBody = document.getElementById("sumone-comment-panel-body");

let sumoneCommentPanelState = null; // { role, entryId, mode: "view"|"edit"|"compose", adminType?, blocksInitialized? }
let sumoneCommentComposeBlocks = [];
let activeSumoneCommentViewBtn = null;

function setActiveSumoneCommentViewBtn(btn) {
  if (activeSumoneCommentViewBtn) activeSumoneCommentViewBtn.classList.remove("is-open");
  activeSumoneCommentViewBtn = btn || null;
  if (activeSumoneCommentViewBtn) activeSumoneCommentViewBtn.classList.add("is-open");
}

function findSumoneCommentEntry(role, entryId) {
  if (!currentSumoneComments || !role || !entryId) return null;
  const arr = currentSumoneComments[role] || [];
  return arr.find((e) => e.id === entryId) || null;
}

// 부가 기록(message-circle-heart) 보기 버튼, 코멘트 작성 버튼, 그리고(있으면)
// 코멘트 보기 버튼들을 이 순서로 한 줄에 나란히 그립니다(이미지 아래, 내용 위).
// 부가 기록은 개인 코멘트가 아니라 이 기록 자체의 추가 내용이라 가장 왼쪽에
// 둡니다. sumoneCommentArea 자체가 flex row라 별도 묶음 없이 바로 자식으로 넣습니다.
function renderSumoneCommentStack() {
  sumoneCommentArea.innerHTML = "";

  const allEntries = [];
  (currentSumoneComments.user || []).forEach((entry) => allEntries.push({ role: "user", entry }));
  (currentSumoneComments.admin || []).forEach((entry) => allEntries.push({ role: "admin", entry }));
  allEntries.sort((a, b) => (a.entry.createdAt || 0) - (b.entry.createdAt || 0));
  const noteEntries = allEntries.filter(({ entry }) => entry.type === NOTE_COMMENT_TYPE);
  const viewEntries = allEntries.filter(({ entry }) => entry.type !== NOTE_COMMENT_TYPE);

  noteEntries.forEach(({ role, entry }) => sumoneCommentArea.appendChild(makeSumoneNoteViewBtn(role, entry)));

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "sumone-comment-add-btn";
  addBtn.innerHTML = MESSAGE_CIRCLE_PLUS_ICON_SVG;
  // 이 아이콘은 기본적으로(다른 곳에서 왼쪽에 놓일 걸 기준으로) 좌우
  // 반전되어 있는데, 여기서는 그 반대 방향이 자연스러워서 원래대로
  // 되돌립니다.
  const addBtnSvg = addBtn.querySelector("svg");
  if (addBtnSvg) addBtnSvg.style.transform = "none";
  addBtn.setAttribute("aria-label", "코멘트 작성");
  addBtn.addEventListener("click", () => openSumoneCommentCompose());
  sumoneCommentArea.appendChild(addBtn);

  viewEntries.forEach(({ role, entry }) => sumoneCommentArea.appendChild(makeSumoneCommentViewBtn(role, entry)));
}

// 부가 기록 보기 버튼: 코멘트 작성 버튼(.sumone-comment-add-btn)과 같은 크기의 선
// 아이콘 버튼이고 선 색만 빨간색입니다. 열려 있는 버튼을 다시 누르면 닫힙니다.
function makeSumoneNoteViewBtn(role, entry) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sumone-note-view-btn";
  btn.innerHTML = MESSAGE_CIRCLE_HEART_ICON_SVG;
  btn.setAttribute("aria-label", "부가 기록 보기");
  btn.addEventListener("click", () => {
    const state = sumoneCommentPanelState;
    const alreadyOpen = !sumoneCommentPanel.hidden && state && state.role === role && state.entryId === entry.id;
    if (alreadyOpen) {
      closeSumoneCommentPanel();
    } else {
      openSumoneCommentView(role, entry.id);
      setActiveSumoneCommentViewBtn(btn);
    }
  });
  return btn;
}

function makeSumoneCommentViewBtn(role, commentEntry) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tweet-comment-view-btn";
  btn.setAttribute("aria-label", "코멘트 보기");
  const bubbleShape = document.createElement("span");
  bubbleShape.className = "bubble-shape";
  bubbleShape.innerHTML = MESSAGE_CIRCLE_BUBBLE_FILL_SVG;
  const icon = document.createElement("span");
  icon.className = "bubble-icon";
  icon.innerHTML = COMMENT_TYPE_ICONS[commentEntry.type] || MESSAGE_CIRCLE_ICON_SVG;
  btn.append(bubbleShape, icon);
  applyNotifViewBtnColor(
    bubbleShape,
    "sumone",
    currentSumoneDetailId,
    "main",
    commentEntry.type,
    commentEntry.createdAt || 0
  );
  btn.addEventListener("click", () => {
    const state = sumoneCommentPanelState;
    const alreadyOpen =
      !sumoneCommentPanel.hidden && state && state.role === role && state.entryId === commentEntry.id;
    if (alreadyOpen) {
      closeSumoneCommentPanel();
    } else {
      openSumoneCommentView(role, commentEntry.id);
      setActiveSumoneCommentViewBtn(btn);
      acknowledgeNotifTarget(bubbleShape, "sumone", currentSumoneDetailId, "main", commentEntry.type);
    }
  });
  return btn;
}

function openSumoneCommentView(role, entryId) {
  sumoneCommentPanelState = { role, entryId, mode: "view" };
  sumoneCommentPanel.hidden = false;
  resetCommentPanelScroll(sumoneCommentPanel); // 읽던 위치가 남지 않게 맨 위부터 보여줍니다.
  renderSumoneCommentPanel();
}
function openSumoneCommentCompose() {
  sumoneCommentPanelState = { role: null, entryId: null, mode: "compose", adminType: "message-circle" };
  sumoneCommentPanel.hidden = false;
  resetCommentPanelScroll(sumoneCommentPanel); // 읽던 위치가 남지 않게 맨 위부터 보여줍니다.
  renderSumoneCommentPanel();
  setActiveSumoneCommentViewBtn(null);
}
function closeSumoneCommentPanel() {
  resetCommentPanelScroll(sumoneCommentPanel);
  sumoneCommentPanel.hidden = true;
  sumoneCommentPanelState = null;
  setActiveSumoneCommentViewBtn(null);
}

function renderSumoneCommentPanel() {
  const state = sumoneCommentPanelState;
  if (!state) return;
  sumoneCommentPanelBody.innerHTML = "";

  if (state.mode === "view") {
    const entry = findSumoneCommentEntry(state.role, state.entryId);
    renderCommentViewBody(sumoneCommentPanelBody, entry);
    const canEdit = !!entry && ((isAdmin && state.role === "admin") || (!isAdmin && state.role === "user"));
    sumoneCommentPanelActionBtn.hidden = !canEdit;
    sumoneCommentPanelActionBtn.textContent = "수정";
    sumoneCommentPanelDeleteBtn.hidden = !canEdit;
    return;
  }

  const entry = state.mode === "edit" ? findSumoneCommentEntry(state.role, state.entryId) : null;
  if (!state.blocksInitialized) {
    sumoneCommentComposeBlocks = getCommentBlocks(entry).map((b) =>
      b.type === "image" ? { type: "image", urls: getBlockImageUrls(b) } : { ...b }
    );
    state.blocksInitialized = true;
  }

  if (isAdmin) {
    if (!state.adminType) state.adminType = (entry && entry.type) || "message-circle";
    // 부가 기록(message-circle-heart)은 "작성" 창에서만 고를 수 있고, 이미 부가
    // 기록인 항목을 수정할 땐 종류를 바꿀 수 없어서 선택지 자체를 숨깁니다.
    const editingNote = state.mode === "edit" && state.adminType === NOTE_COMMENT_TYPE;
    if (!editingNote) {
      renderCommentTypeSelector(sumoneCommentPanelBody, state, renderSumoneCommentPanel, {
        includeNote: state.mode === "compose",
      });
    }
  }

  renderCommentBlockEditor(sumoneCommentPanelBody, sumoneCommentComposeBlocks, renderSumoneCommentPanel, {
    note: isAdmin && state.adminType === NOTE_COMMENT_TYPE,
  });

  sumoneCommentPanelActionBtn.hidden = false;
  sumoneCommentPanelActionBtn.textContent = "저장";
  sumoneCommentPanelDeleteBtn.hidden = true;
}

sumoneCommentPanelBackBtn.addEventListener("click", closeSumoneCommentPanel);
sumoneCommentPanel.addEventListener("click", (e) => {
  if (e.target === sumoneCommentPanel) closeSumoneCommentPanel();
});

sumoneCommentPanelActionBtn.addEventListener("click", async () => {
  const state = sumoneCommentPanelState;
  if (!state || !currentSumoneDetailId) return;

  if (state.mode === "view") {
    state.mode = "edit";
    renderSumoneCommentPanel();
    return;
  }

  // 저장 버튼을 누르는 시점(키보드가 닫히기 전)의 스크롤 위치를 미리 기억해둡니다.
  const scrollPanel = sumoneDetailModal.querySelector(".modal-panel");
  const scrollTarget = scrollPanel ? scrollPanel.scrollTop : 0;

  // 부가 기록이면 글 블록마다 어느 쪽 채팅인지(side)를 같이 저장합니다. 다른 종류로 쓰다가
  // 저장하는 경우엔 side를 저장하지 않습니다(Firestore는 undefined 값을 거부하므로 조건부로 넣음).
  const isNote = isAdmin && state.adminType === NOTE_COMMENT_TYPE;
  const content = sumoneCommentComposeBlocks
    .map((b) =>
      b.type === "image"
        ? { type: "image", urls: (b.urls || []).map((u) => u.trim()).filter(Boolean) }
        : finalizeCommentTextBlock(b, isNote ? { side: b.side === "right" ? "right" : "left" } : {})
    )
    .filter((b) => (b.type === "image" ? b.urls.length > 0 : !!b.text));

  const role = state.mode === "edit" ? state.role : isAdmin ? "admin" : "user";
  const type = isAdmin ? state.adminType : "wine";

  const arr = Array.isArray(currentSumoneComments[role]) ? currentSumoneComments[role].slice() : [];
  if (state.mode === "edit") {
    const idx = arr.findIndex((e) => e.id === state.entryId);
    if (idx !== -1) {
      if (content.length) {
        const { text, ...rest } = arr[idx];
        arr[idx] = { ...rest, type, content };
      } else {
        arr.splice(idx, 1);
      }
    }
  } else {
    if (!content.length) return;
    arr.push({ id: genCommentId(), type, content, createdAt: Date.now() });
  }

  await persistCommentRoleArray(
    doc(db, "sumoneCards", currentSumoneDetailId, "sumoneComments", "main"),
    role,
    arr,
    "코멘트 저장에 실패했습니다: ",
    () => {
      // 방금 내가 쓴 코멘트가 알림/뱃지에 "새 코멘트"로 뜨지 않도록 바로 확인 처리합니다.
      markTargetSeen("sumone", currentSumoneDetailId, "main", type);
      currentSumoneComments = { ...currentSumoneComments, [role]: arr };
      closeSumoneCommentPanel();
      // 상세 화면을 통째로 다시 불러오면(openSumoneDetail) 불필요하게 다시 읽어오고
      // 스크롤도 흐트러질 수 있으니, 코멘트 스택만 다시 그립니다.
      renderSumoneCommentStack();
      pinScrollPosition(scrollPanel, scrollTarget);
    }
  );
});

sumoneCommentPanelDeleteBtn.addEventListener("click", async () => {
  const state = sumoneCommentPanelState;
  if (!state || state.mode !== "view" || !currentSumoneDetailId) return;
  if (!confirm("이 코멘트를 삭제할까요? 되돌릴 수 없어요.")) return;

  const scrollPanel = sumoneDetailModal.querySelector(".modal-panel");
  const scrollTarget = scrollPanel ? scrollPanel.scrollTop : 0;

  const arr = (Array.isArray(currentSumoneComments[state.role]) ? currentSumoneComments[state.role] : []).filter(
    (e) => e.id !== state.entryId
  );

  await persistCommentRoleArray(
    doc(db, "sumoneCards", currentSumoneDetailId, "sumoneComments", "main"),
    state.role,
    arr,
    "코멘트 삭제에 실패했습니다: ",
    () => {
      currentSumoneComments = { ...currentSumoneComments, [state.role]: arr };
      closeSumoneCommentPanel();
      renderSumoneCommentStack();
      pinScrollPosition(scrollPanel, scrollTarget);
    }
  );
});

// ---------- 알림 ----------
// "확인 표시"는 두 단계로 따로 저장됩니다:
// - cardMarks: 홈 화면 카드의 새 코멘트 표시(파란 테두리)가 사라지는 기준.
//   카드(대화/카드) 상세를 "열기만" 해도 그 카드 전체가 확인된 것으로 칩니다.
// - targetMarks: 코멘트 하나(트윗/카톡 메시지/SumOne 카드)의 보기 버튼
//   강조색(말풍선 색)이 사라지는 기준. 그 코멘트를 실제로 열어봐야
//   확인된 것으로 칩니다 — 카드만 열어본 것으로는 안 지워집니다.
//   (벨 점도 같은 컬렉션에 한 줄로 저장됩니다. 아래 markBellSeen 참고.)
// 알림창 안의 줄은 확인 표시와 상관없이 생긴 지 20일이 지나야 사라집니다(buildNotifRows).
// 관리자는 모든 코멘트 알림을 보고, 비관리자는 관리자가 단 코멘트
// (message-circle/coffee)만 알림으로 봅니다(자기 자신의 wine 코멘트나
// 다른 사람의 wine 코멘트는 알림 대상이 아님).
function notifCardKey(section, cardId) {
  return section + ":" + cardId;
}
function notifTargetKey(section, cardId, targetKey, type) {
  return section + ":" + cardId + ":" + targetKey + ":" + type;
}

async function loadSeenMaps() {
  cardSeenMap = new Map();
  targetSeenMap = new Map();
  if (!currentUid) return;
  try {
    const cardSnap = await getDocs(collection(db, "notifSeen", currentUid, "cardMarks"));
    cardSnap.forEach((d) => cardSeenMap.set(d.id, d.data().seenAt || 0));
    const targetSnap = await getDocs(collection(db, "notifSeen", currentUid, "targetMarks"));
    targetSnap.forEach((d) => targetSeenMap.set(d.id, d.data().seenAt || 0));
  } catch (e) {
    console.error("알림 확인 기록을 불러오지 못했습니다.", e);
  }
}

// 세 카테고리의 모든 코멘트를 실시간으로 지켜봅니다. 카드마다 따로 불러오는
// 대신 collectionGroup으로 "tweetComments"라는 이름의 서브컬렉션 전체를
// 한 번에 구독합니다 — 어느 카드 밑에 있는지는 문서 참조의 부모의 부모
// (.ref.parent.parent.id)로 알 수 있습니다.
//
// 예전엔 getDocs로 로그인할 때/알림창을 열 때만 한 번씩 읽어서, 새 코멘트가 달려도
// 이미 켜져 있는 화면엔 다음 새로고침 전까지 안 보였습니다. onSnapshot으로 바꿔서
// 코멘트가 생기거나 바뀌면 바로 알림 데이터(notifEntriesCache)를 다시 만들고 벨
// 점/카드 테두리/알림창/사이드바를 갱신합니다. 처음 한 번은 전체를 읽지만(예전과
// 같은 양) 그 뒤로는 바뀐 문서만 서버에서 내려와서, 알림창을 열 때마다 전체를
// 다시 읽던 예전보다 읽기 횟수가 오히려 줄어듭니다.
const NOTIF_LISTENER_DEFS = [
  ["tweetComments", "x", null],
  ["kakaoComments", "kakao", null],
  ["sumoneComments", "sumone", "main"],
];
let notifUnsubscribers = [];
let notifListenersPromise = null;
const notifEntriesBySection = { x: [], kakao: [], sumone: [] };

function buildNotifEntriesFromSnapshot(snap, section, fixedTargetKey) {
  const entries = [];
  snap.forEach((docSnap) => {
    const cardId = docSnap.ref.parent.parent.id;
    const targetKey = fixedTargetKey || docSnap.id;
    const data = normalizeCommentDoc(docSnap.data());
    ["admin", "user"].forEach((role) => {
      (data[role] || []).forEach((entry) => {
        entries.push({
          section,
          cardId,
          targetKey,
          role,
          type: entry.type,
          createdAt: entry.createdAt || 0,
          // 부가 기록(message-circle-heart)이 이미지만 있는지, 글도 있는지 구분하려고
          // 글 블록이 하나라도 있는지 같이 저장해둡니다(알림 대상 판단에 씀).
          hasText: getCommentBlocks(entry).some((b) => b.type !== "image" && !!String(b.text || "").trim()),
        });
      });
    });
  });
  return entries;
}

function rebuildNotifEntriesCache() {
  notifEntriesCache = [].concat(notifEntriesBySection.x, notifEntriesBySection.kakao, notifEntriesBySection.sumone);
  updateNotifBellDots();
  renderSidebarLatestComment();
  refreshNewCommentMarks();
  if (!notifPanel.hidden) renderNotifPanel();
}

// 로그인한 뒤 한 번만 시작하고(여러 번 불려도 같은 약속을 돌려줌), 세 구독이 각각
// 첫 결과를 받은 뒤에 끝납니다.
function loadNotifEntries() {
  if (notifListenersPromise) return notifListenersPromise;
  notifListenersPromise = Promise.all(
    NOTIF_LISTENER_DEFS.map(
      ([subcollectionName, section, fixedTargetKey]) =>
        new Promise((resolve) => {
          let first = true;
          const unsubscribe = onSnapshot(
            collectionGroup(db, subcollectionName),
            (snap) => {
              notifEntriesBySection[section] = buildNotifEntriesFromSnapshot(snap, section, fixedTargetKey);
              rebuildNotifEntriesCache();
              if (first) {
                first = false;
                resolve();
              }
            },
            (e) => {
              console.error(subcollectionName + " 알림을 불러오지 못했습니다.", e);
              if (first) {
                first = false;
                resolve();
              }
            }
          );
          notifUnsubscribers.push(unsubscribe);
        })
    )
  );
  return notifListenersPromise;
}

// 로그아웃하면 구독을 끊고(안 끊으면 권한이 없어 오류가 계속 남) 모아둔 데이터를 비웁니다.
function stopNotifListeners() {
  notifUnsubscribers.forEach((unsubscribe) => unsubscribe());
  notifUnsubscribers = [];
  notifListenersPromise = null;
  notifEntriesBySection.x = [];
  notifEntriesBySection.kakao = [];
  notifEntriesBySection.sumone = [];
}

// 알림은 "상대가 쓴 코멘트"만 보이게 합니다: 관리자(message-circle/coffee
// 작성자)는 상대인 유저가 쓴 wine 알림만 보고, 유저는 관리자가 쓴
// message-circle/coffee 알림만 봅니다. SumOne의 부가 기록(message-circle-heart)은
// 유저에게만 보이되, 이미지만 있고 글이 없으면 알림 대상이 아닙니다.
function isNotifEntryVisible(entry) {
  if (isAdmin) return entry.type === "wine";
  if (entry.type === NOTE_COMMENT_TYPE) return !!entry.hasText;
  return entry.type === "message-circle" || entry.type === "coffee";
}

async function markCardSeen(section, cardId) {
  if (!currentUid) return;
  const key = notifCardKey(section, cardId);
  const now = Date.now();
  cardSeenMap.set(key, now);
  try {
    await setDoc(doc(db, "notifSeen", currentUid, "cardMarks", key), { seenAt: now });
  } catch (e) {
    console.error("카드 확인 표시 저장에 실패했습니다.", e);
  }
}

async function markTargetSeen(section, cardId, targetKey, type) {
  if (!currentUid) return;
  const key = notifTargetKey(section, cardId, targetKey, type);
  const now = Date.now();
  targetSeenMap.set(key, now);
  updateNotifBellDots();
  try {
    await setDoc(doc(db, "notifSeen", currentUid, "targetMarks", key), { seenAt: now });
  } catch (e) {
    console.error("코멘트 확인 표시 저장에 실패했습니다.", e);
  }
}

// 벨 아이콘 우측 상단 점은 "알림창을 마지막으로 연 뒤로 뭔가 새로 생겼는지"만
// 봅니다. 벨 점은 알림창을 여는 것 자체로 확인 처리되고, 알림창 안의 줄은 이것과
// 상관없이 생긴 지 20일이 지나야 사라집니다.
function notifBellSeenKey() {
  return notifTargetKey("_bell_", "_all_", "_all_", "_all_");
}
async function markBellSeen() {
  if (!currentUid) return;
  const key = notifBellSeenKey();
  const now = Date.now();
  targetSeenMap.set(key, now);
  try {
    await setDoc(doc(db, "notifSeen", currentUid, "targetMarks", key), { seenAt: now });
  } catch (e) {
    console.error("알림 확인 표시 저장에 실패했습니다.", e);
  }
}
function updateNotifBellDots() {
  const seenAt = targetSeenMap.get(notifBellSeenKey()) || 0;
  const hasUnseen = notifEntriesCache.filter(isNotifEntryVisible).some((e) => e.createdAt > seenAt);
  notifBellDots.forEach((dot) => {
    dot.hidden = !hasUnseen;
  });
}

function isTargetTypeUnseen(section, cardId, targetKey, type, createdAt) {
  const seenAt = targetSeenMap.get(notifTargetKey(section, cardId, targetKey, type)) || 0;
  return createdAt > seenAt;
}

// 이 카드에서 아직 안 본 코멘트 종류들을 돌려줍니다(최대 3개: message-circle/coffee/wine).
function getUnseenTypesForCard(section, cardId) {
  const seenAt = cardSeenMap.get(notifCardKey(section, cardId)) || 0;
  const types = new Set();
  notifEntriesCache.forEach((e) => {
    if (e.section !== section || e.cardId !== cardId) return;
    if (!isNotifEntryVisible(e)) return;
    if (e.createdAt > seenAt) types.add(e.type);
  });
  return Array.from(types);
}

// 새 코멘트가 있는 카드는 테두리를 테마 컬러로 강조합니다. 카드를 열어
// 확인하면(markCardSeen) 목록이 다시 그려지면서 이 클래스도 자연히 빠집니다.
// 카드 엘리먼트에 어느 카드인지(data-notif-*)도 같이 적어둬서, 실시간으로 코멘트가
// 바뀌었을 때 목록을 통째로 다시 그리지 않고(스크롤이 흔들림) 이미 그려진 카드들의
// 테두리만 refreshNewCommentMarks로 제자리에서 갱신할 수 있게 합니다.
function markCardHasNewComment(cardEl, section, cardId) {
  cardEl.dataset.notifSection = section;
  cardEl.dataset.notifCardId = cardId;
  cardEl.classList.toggle("has-new-comment", getUnseenTypesForCard(section, cardId).length > 0);
}
function refreshNewCommentMarks() {
  document.querySelectorAll("[data-notif-section]").forEach((el) => {
    markCardHasNewComment(el, el.dataset.notifSection, el.dataset.notifCardId);
  });
}

// 와인/커피/말풍선 코멘트가 새로 달렸을 때 보기 버튼의 말풍선 배경색을 그
// 종류의 색으로 바꿉니다(말풍선 SVG가 fill="currentColor"라 bubble-shape의
// color를 바꾸면 됩니다). 확인하면(그 버튼을 눌러서 보기/닫기) 원래
// 색으로 돌아옵니다.
const NOTIF_VIEW_BTN_COLOR = {
  coffee: "#B8E2DC",
  wine: "#7E212A",
  "message-circle": "var(--accent)",
};
// 배경이 어둡거나 진한 색(와인/말풍선)일 땐 그 위 아이콘도 흰색으로 바꿔야
// 잘 보입니다. 커피는 배경이 밝은 파스텔이라 원래 아이콘 색이 더 잘 보여서
// 그대로 둡니다.
const NOTIF_VIEW_BTN_WHITE_ICON_TYPES = new Set(["wine", "message-circle"]);
function applyNotifViewBtnColor(bubbleShapeEl, section, cardId, targetKey, type, createdAt) {
  if (!NOTIF_VIEW_BTN_COLOR[type]) return;
  if (isTargetTypeUnseen(section, cardId, targetKey, type, createdAt)) {
    bubbleShapeEl.style.color = NOTIF_VIEW_BTN_COLOR[type];
    if (NOTIF_VIEW_BTN_WHITE_ICON_TYPES.has(type)) {
      const iconEl = bubbleShapeEl.nextElementSibling;
      if (iconEl) iconEl.style.color = "#fff";
    }
  }
}
// 보기 버튼을 눌러 코멘트를 확인한 순간 바로 원래 색으로 되돌리고, 서버에도 기록합니다.
function acknowledgeNotifTarget(bubbleShapeEl, section, cardId, targetKey, type) {
  if (bubbleShapeEl) {
    bubbleShapeEl.style.color = "";
    const iconEl = bubbleShapeEl.nextElementSibling;
    if (iconEl) iconEl.style.color = "";
  }
  markTargetSeen(section, cardId, targetKey, type);
}

// n분/시간/일 전. 알림창의 코멘트 문구 바로 아래 회색 작은 글씨로 씁니다.
function formatRelativeTime(ms) {
  const diff = Math.max(0, Date.now() - ms);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "방금 전";
  if (diff < hour) return Math.floor(diff / minute) + "분 전";
  if (diff < day) return Math.floor(diff / hour) + "시간 전";
  return Math.floor(diff / day) + "일 전";
}

const NOTIF_TEXT_BY_TYPE = {
  "message-circle": "새 코멘트가 달렸어요",
  coffee: "윤 양이 새 코멘트를 달았어요",
  wine: "츄야 군이 새 코멘트를 달았어요",
  // SumOne 부가 기록(글이 있을 때만 알림 대상). 문구는 말풍선 코멘트와 같습니다.
  [NOTE_COMMENT_TYPE]: "새 코멘트가 달렸어요",
};

// 말풍선(message-circle) 코멘트 전용: 같은 화면(X/카카오/SumOne) 안에서는
// 어느 카드·트윗에 달렸든, 첫 코멘트가 달린 뒤 7일 안에 추가로 여러 개가
// 달려도 알림창엔 한 줄로만 뜨고, 표시 시각(과 컨텍스트로 보여줄 카드)은
// 그 묶음의 가장 마지막 코멘트 기준입니다. 첫 코멘트로부터 7일이 지난 뒤
// 또 달리면 별개의 새 묶음(=새 줄)으로 칩니다.
//
// 알림창의 모든 줄(말풍선/커피/와인)은 "확인했는지"와 무관하게 "생긴 지 20일이
// 지났는지"로만 없어집니다 — 말풍선 묶음은 그 안 가장 최근 코멘트 기준 20일.
// 보기 버튼의 강조색(개별 코멘트 확인 표시)은 이것과 별개입니다.
const NOTIF_MC_COALESCE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const NOTIF_EXPIRE_MS = 20 * 24 * 60 * 60 * 1000;
function coalesceMessageCircleEntries(entriesSortedAsc) {
  const groups = [];
  let current = null;
  entriesSortedAsc.forEach((e) => {
    if (!current || e.createdAt - current.firstAt > NOTIF_MC_COALESCE_WINDOW_MS) {
      current = { firstAt: e.createdAt, lastAt: e.createdAt, entries: [e] };
      groups.push(current);
    } else {
      current.lastAt = e.createdAt;
      current.entries.push(e);
    }
  });
  return groups;
}

// 알림창 한 줄이 어느 카드/대화에서 온 건지 보여주는 짧은 문구. 이미
// 메모리에 있는 카드 목록(loadedCards 등)에서 바로 찾아 쓰기 때문에
// Firestore를 추가로 읽지 않습니다.
const NOTIF_SECTION_LABEL = {
  x: "X(Twitter)",
  kakao: "KakaoTalk",
  sumone: "SumOne",
};
function getNotifContextLabel(section) {
  return NOTIF_SECTION_LABEL[section] || "";
}

// 알림창엔 확인(보기 버튼 클릭) 여부와 상관없이, 각 알림이 생긴 지 20일이
// 지나면 그때 사라지고, 말풍선/커피/와인을 다 합쳐서 최신 15개만 남기고
// 나머지(오래된 것)는 버립니다 — 확인 표시(벨 점, 카드 테두리, 보기 버튼 강조색)는
// 이것과 별개입니다.
const NOTIF_MAX_ROWS = 15;

function buildNotifRows() {
  const visible = notifEntriesCache.filter(isNotifEntryVisible);
  const rows = []; // { type, time, section, cardId }
  const now = Date.now();

  // 커피/와인(과 SumOne 부가 기록): 코멘트 하나하나가 각자 한 줄, 생긴 지 20일
  // 안 됐으면 계속 뜸.
  visible
    .filter((e) => e.type === "coffee" || e.type === "wine" || e.type === NOTE_COMMENT_TYPE)
    .forEach((e) => {
      if (now - e.createdAt >= NOTIF_EXPIRE_MS) return;
      rows.push({ type: e.type, time: e.createdAt, section: e.section, cardId: e.cardId });
    });

  // 말풍선: 화면(섹션) 단위로 묶어서, 그 화면 안 어느 카드/트윗에 달렸든
  // 7일 이내 묶음은 한 줄로. 그 줄이 사라지는 시점은 묶음 안 가장 최근
  // 코멘트를 기준으로 20일입니다.
  const bySection = new Map();
  visible
    .filter((e) => e.type === "message-circle")
    .forEach((e) => {
      if (!bySection.has(e.section)) bySection.set(e.section, []);
      bySection.get(e.section).push(e);
    });
  bySection.forEach((list, section) => {
    list.sort((a, b) => a.createdAt - b.createdAt);
    const groups = coalesceMessageCircleEntries(list);
    groups.forEach((g) => {
      if (now - g.lastAt >= NOTIF_EXPIRE_MS) return;
      const lastEntry = g.entries[g.entries.length - 1];
      rows.push({ type: "message-circle", time: g.lastAt, section, cardId: lastEntry.cardId });
    });
  });

  rows.sort((a, b) => b.time - a.time);
  return rows.slice(0, NOTIF_MAX_ROWS);
}

function renderNotifPanel() {
  const rows = buildNotifRows();
  notifPanelList.innerHTML = "";
  notifPanelEmpty.hidden = rows.length > 0;
  rows.forEach((row) => {
    const item = document.createElement("div");
    item.className = "notif-item";

    const body = document.createElement("div");
    body.className = "notif-item-body";
    const contextLabel = getNotifContextLabel(row.section);
    if (contextLabel) {
      const context = document.createElement("p");
      context.className = "notif-item-context";
      context.textContent = contextLabel;
      body.appendChild(context);
    }
    const text = document.createElement("p");
    text.className = "notif-item-text";
    text.textContent = NOTIF_TEXT_BY_TYPE[row.type] || NOTIF_TEXT_BY_TYPE["message-circle"];
    const time = document.createElement("p");
    time.className = "notif-item-time";
    time.textContent = formatRelativeTime(row.time);
    body.append(text, time);

    const icon = document.createElement("span");
    icon.className = "notif-item-icon";
    icon.innerHTML = COMMENT_TYPE_ICONS[row.type] || MESSAGE_CIRCLE_ICON_SVG;

    item.append(icon, body);
    notifPanelList.appendChild(item);
  });
}

async function openNotifPanel(anchorBtn) {
  await loadNotifEntries(); // 이미 실시간으로 구독 중이라 보통 바로 끝납니다(처음 한 번만 실제로 기다림).
  renderNotifPanel();
  notifPanel.hidden = false;
  const isDesktop = window.matchMedia("(min-width: 768px)").matches;
  if (isDesktop) {
    const rect = anchorBtn.getBoundingClientRect();
    notifPanel.classList.add("desktop-anchored");
    notifPanel.style.top = rect.bottom + 8 + "px";
    notifPanel.style.right = window.innerWidth - rect.right + "px";
    notifBackdrop.hidden = true;
  } else {
    notifPanel.classList.remove("desktop-anchored");
    notifPanel.style.top = "";
    notifPanel.style.right = "";
    notifBackdrop.hidden = false;
  }
  // 벨 아이콘 점은 알림창(목록)과 별개로, "알림창을 열어봤는지"만 봅니다.
  // 벨 점은 알림창을 여는 순간 사라지고, 목록 안의 줄은 생긴 지 20일이 지나야 사라집니다.
  markBellSeen();
  updateNotifBellDots();
}
function closeNotifPanel() {
  notifPanel.hidden = true;
  notifBackdrop.hidden = true;
}

notifBellBtns.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!notifPanel.hidden) {
      closeNotifPanel();
      return;
    }
    openNotifPanel(btn);
  });
});
notifBackdrop.addEventListener("click", closeNotifPanel);
document.addEventListener("click", (e) => {
  if (notifPanel.hidden) return;
  if (notifPanel.contains(e.target)) return;
  if (Array.from(notifBellBtns).some((b) => b.contains(e.target))) return;
  closeNotifPanel();
});

// ---------- 대화창이 열려 있는 동안 뒤의 목록 페이지 스크롤 잠금(터치 기기) ----------
// 트위터/카카오톡/SumOne 대화창, 갤러리 관리창, 이미지 원본 보기 중 하나라도 열려 있으면 html에
// scroll-locked를 붙입니다(실제로 막는 건 CSS, 터치 기기에서만). 대화창의 코멘트 창
// (바텀시트)이 떠 있는 동안에도 똑같이 잠급니다.
const SCROLL_LOCK_TARGETS = [detailModal, kakaoDetailModal, sumoneDetailModal, galleryManageModal, imageViewerModal, visitLogModal];
function updateScrollLock() {
  const locked = SCROLL_LOCK_TARGETS.some((modal) => !modal.hidden);
  document.documentElement.classList.toggle("scroll-locked", locked);
}
const scrollLockObserver = new MutationObserver(updateScrollLock);
SCROLL_LOCK_TARGETS.forEach((modal) => {
  scrollLockObserver.observe(modal, { attributes: true, attributeFilter: ["hidden"] });
});
updateScrollLock();
