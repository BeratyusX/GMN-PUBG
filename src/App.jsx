import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  setPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import {
  Home,
  Shield,
  Users,
  UserCheck,
  Trophy,
  Newspaper,
  Award,
  LogOut,
  User,
  Plus,
  Trash2,
  CheckCircle,
  XCircle,
  Ban,
  Search,
  Crown,
  UserMinus,
  Lock,
  Upload,
  MessageSquare,
  Send,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  MailCheck,
  RefreshCw,
  Pin,
  Save,
  Heart,
  Eraser,
  UserPlus,
  ExternalLink,
  Pencil,
  ArrowLeft,
  Calendar,
  Flag,
  ShieldCheck,
  Archive,
  Clock,
  FolderArchive,
} from "lucide-react";
import { auth, db, ADMIN_EMAIL } from "./firebase";

const makeAvatar = (label = "PK") =>
  `https://ui-avatars.com/api/?background=121A29&color=FBBF24&bold=true&name=${encodeURIComponent(
    (label || "PK").slice(0, 16)
  )}`;

const fallbackTagFromUid = (uid = "") => `Konsolcu_${uid.slice(0, 5) || "Yeni"}`;

const normalizeAwards = (rawAwards = []) =>
  (Array.isArray(rawAwards) ? rawAwards : []).map((a, idx) =>
    typeof a === "string"
      ? { id: `legacy_${idx}_${a}`, title: a, logoUrl: "" }
      : {
          id: a?.id || `award_${idx}`,
          title: a?.title || "Ödül",
          logoUrl: a?.logoUrl || "",
        }
  );

const formatTime = (ts) => {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const BLOCKED_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "10minutemail.com",
  "guerrillamail.com",
  "guerrillamail.info",
  "yopmail.com",
  "trashmail.com",
  "getnada.com",
  "sharklasers.com",
  "dispostable.com",
  "fakeinbox.com",
  "maildrop.cc",
  "temp-mail.org",
]);

function validateRealEmail(rawEmail) {
  const email = (rawEmail || "").trim().toLowerCase();
  const parts = email.split("@");
  if (parts.length !== 2) return "Geçerli bir e-posta adresi girin.";
  const [local, domain] = parts;
  if (!local || local.length < 2 || !domain.includes(".")) {
    return "Geçerli bir e-posta adresi girin.";
  }
  const tld = domain.split(".").pop();
  if (!tld || tld.length < 2 || /^\d+$/.test(tld)) {
    return "E-posta uzantısı geçersiz görünüyor.";
  }
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return "Geçici veya sahte e-posta adresleriyle kayıt olunamaz.";
  }
  return null;
}

function fileToCompressedDataUrl(file, maxSize = 440, quality = 0.74) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Lütfen geçerli bir görsel dosyası seçin."));
      return;
    }
    const preserveAlpha =
      file.type === "image/png" || file.type === "image/webp" || file.type === "image/svg+xml";
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.onload = () => {
      if (file.type === "image/svg+xml") {
        resolve(String(reader.result || ""));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Görsel işlenemedi."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = preserveAlpha
          ? canvas.toDataURL("image/png")
          : canvas.toDataURL("image/jpeg", quality);
        if (out.length > 900000) {
          reject(new Error("Görsel çok büyük, daha küçük bir dosya seçin."));
          return;
        }
        resolve(out);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const btnAnim =
  "transform transition duration-150 ease-out active:scale-95 hover:-translate-y-0.5 cursor-pointer select-none";

const dmThreadKey = (a, b) => [a, b].sort().join("__");

const isRootAdminEmail = (email) =>
  !!email && email.toLowerCase() === (ADMIN_EMAIL || "").toLowerCase();

const isUserAdmin = (profile) =>
  !!profile && (profile.isAdmin === true || isRootAdminEmail(profile.email));

const AdminVerifiedBadge = ({ styleType = "blue", size = 18 }) => {
  const fillColor = styleType === "pink-scallop" ? "#EC4899" : "#0EA5E9";
  return (
    <span
      title="Onaylı Admin"
      className="inline-flex items-center justify-center shrink-0 align-middle"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" className="w-full h-full">
        <path
          fill={fillColor}
          d="M12 1.4l2.2 2.1 3-.5 1.1 2.8 2.9 1-.5 3 2.1 2.2-2.1 2.2.5 3-2.9 1-1.1 2.8-3-.5L12 22.6l-2.2-2.1-3 .5-1.1-2.8-2.9-1 .5-3L1.4 12l2.1-2.2-.5-3 2.9-1 1.1-2.8 3 .5L12 1.4z"
        />
        <path
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8.3 12.2l2.4 2.4 5-5"
        />
      </svg>
    </span>
  );
};

const ConsoleLogo = ({ platform = "PS5", size = 22 }) => {
  const isXbox = String(platform || "").toLowerCase().includes("xbox");
  if (isXbox) {
    return (
      <span
        title="Xbox"
        className="inline-flex items-center justify-center shrink-0 align-middle"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path
            fill="#107C10"
            d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-4.4 4.1c1.3-.9 2.8-1.4 4.4-1.4s3.1.5 4.4 1.4c-.7.6-1.9 1.6-3.1 2.9-.5-.4-.9-.7-1.3-.9-.4.2-.8.5-1.3.9-1.2-1.3-2.4-2.3-3.1-2.9zm-1.4 1.6c1.2 1.1 2.7 2.6 4.1 4.4-1.6 2-2.8 4-3.4 5.5A7.5 7.5 0 0 1 4.5 12c0-1.6.6-3.1 1.7-4.3zm11.6 0c1.1 1.2 1.7 2.7 1.7 4.3 0 2.1-.9 4-2.4 5.4-.6-1.5-1.8-3.5-3.4-5.5 1.4-1.8 2.9-3.3 4.1-4.4zM12 13.5c1.8 3 3.2 5 3.9 5.9a7.5 7.5 0 0 1-7.8 0c.7-.9 2.1-2.9 3.9-5.9z"
          />
        </svg>
      </span>
    );
  }
  return (
    <span
      title="PlayStation"
      className="inline-flex items-center justify-center shrink-0 align-middle"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" className="w-full h-full">
        <path
          fill="#2E6FDB"
          d="M8.985 2.596v17.548l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.181.76.814.76 1.505v5.876c2.441 1.193 4.362-.002 4.362-3.315 0-3.409-1.857-4.715-5.401-5.942-1.454-.503-2.996-.994-4.43-1.228zm-3.04 12.16-4.79 1.703c-.942.345-.942.905 0 1.25l5.424 1.943c.406.146.939.184 1.35.125v-2.707l-1.984-.716v-1.606zm16.925 2.286-5.58 1.989c-.669.239-1.477.319-2.257.274v-2.75l3.606-1.285c.942-.345.942-.905 0-1.25l-1.65-.588v-2.55l3.733 1.33c2.148.765 2.148 1.482 2.148 2.137z"
        />
      </svg>
    </span>
  );
};

const PosterFadeImage = ({ src, className = "w-full h-48 object-cover" }) => (
  <div className="relative overflow-hidden bg-[#070B12]">
    <img
      src={src}
      alt=""
      className={className}
      style={{
        WebkitMaskImage: "linear-gradient(to bottom, #000 42%, transparent 100%)",
        maskImage: "linear-gradient(to bottom, #000 42%, transparent 100%)",
      }}
    />
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0E1525] via-[#0E1525]/60 to-transparent" />
  </div>
);

const DEFAULT_HOME = {
  siteName: "SOLACE LEAGUE",
  siteMotto: "Kadronu Kur, Puanları Topla, Zirveye Yerleş. Büyük Ödüller Seni Bekliyor!",
  brandTitle: "SOLACE",
  brandAccent: "LEAGUE",
  brandBadge: "SL",
  brandLogoUrl: "",
  badge: "XBOX - PS OYUNCULARININ TOPLANMA MERKEZİ",
  title: "Takımını bul, sahaya çık.",
  subtitle:
    "Takımları incele, kadro ilanlarından oyuncu profillerine gir, özel DM veya takım sohbetiyle organize ol ve turnuvalara kayıt yaptır.",
  slidesEyebrow: "VİTRİN AKIŞI",
  heroImageUrl: "",
  pinnedNotice: "Yeni sezon kayıtları açık — maç saatlerinden 15 dk önce hazır olun.",
};

const SNOWFLAKES = [
  { left: "4%", size: 7, dur: "11s", delay: "0s", op: 0.72 },
  { left: "12%", size: 5, dur: "14s", delay: "-3s", op: 0.5 },
  { left: "21%", size: 8, dur: "12s", delay: "-6s", op: 0.68 },
  { left: "30%", size: 4, dur: "16s", delay: "-2s", op: 0.42 },
  { left: "39%", size: 7, dur: "13s", delay: "-8s", op: 0.62 },
  { left: "48%", size: 6, dur: "15s", delay: "-4s", op: 0.56 },
  { left: "57%", size: 8, dur: "11.5s", delay: "-7s", op: 0.7 },
  { left: "66%", size: 5, dur: "14.5s", delay: "-1s", op: 0.48 },
  { left: "75%", size: 7, dur: "12.5s", delay: "-9s", op: 0.66 },
  { left: "84%", size: 6, dur: "13.5s", delay: "-5s", op: 0.58 },
  { left: "92%", size: 8, dur: "15.5s", delay: "-3.5s", op: 0.62 },
];

const CLEAR_STORAGE_KEY = "pk_cleared_chats_v2";
const DM_SEEN_KEY = "pk_dm_seen_v1";

function readJsonStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const isRegistrationClosed = (tour) =>
  !tour ||
  tour.status === "finished" ||
  tour.registrationClosed === true ||
  (tour.mode || "registration") === "matchday";

const sortStandings = (rows = []) =>
  [...rows].sort((a, b) => {
    const pDiff = Number(b.points || 0) - Number(a.points || 0);
    if (pDiff !== 0) return pDiff;
    const kDiff = Number(b.kills || 0) - Number(a.kills || 0);
    if (kDiff !== 0) return kDiff;
    return String(a.teamName || "").localeCompare(String(b.teamName || ""), "tr");
  });

const safeLogoForResult = (logo = "") => (typeof logo === "string" ? logo : "");

const sanitizeLogoForDoc = (logo = "") => {
  if (typeof logo !== "string") return "";
  const trimmed = logo.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return "";
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [emailInput, setEmailInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [platformInput, setPlatformInput] = useState("PS5");
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const [users, setUsers] = useState([]);
  const [deletedUsers, setDeletedUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [overallStandingsDocs, setOverallStandingsDocs] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [invites, setInvites] = useState([]);
  const [postApplications, setPostApplications] = useState([]);
  const [news, setNews] = useState([]);
  const [posts, setPosts] = useState([]);
  const [teamMessages, setTeamMessages] = useState([]);
  const [dmMessages, setDmMessages] = useState([]);
  const [homeConfig, setHomeConfig] = useState(DEFAULT_HOME);
  const [homeSlides, setHomeSlides] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [suggestionSeed, setSuggestionSeed] = useState(() => Math.random());

  const [clearedChats, setClearedChats] = useState(() => readJsonStorage(CLEAR_STORAGE_KEY));
  const [dmSeenMap, setDmSeenMap] = useState(() => readJsonStorage(DM_SEEN_KEY));

  const [activeTab, setActiveTab] = useState("home");
  const [returnTab, setReturnTab] = useState("home");
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerPlatformFilter, setPlayerPlatformFilter] = useState("ALL");
  const [marketFilter, setMarketFilter] = useState("ALL");
  const [selectedNewsId, setSelectedNewsId] = useState(null);
  const [inspectedTournamentId, setInspectedTournamentId] = useState(null);
  const [inspectedTeamId, setInspectedTeamId] = useState(null);
  const [inspectedUserId, setInspectedUserId] = useState(null);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const [teamsSubTab, setTeamsSubTab] = useState("standings");
  const [selectedArchiveTournamentId, setSelectedArchiveTournamentId] = useState("overall");

  const [scoringTournamentId, setScoringTournamentId] = useState(null);
  const [scoreDrafts, setScoreDrafts] = useState({});
  const [savingResults, setSavingResults] = useState(false);
  const [decidingRegId, setDecidingRegId] = useState(null);

  const [manualStandingsForm, setManualStandingsForm] = useState({
    teamId: "",
    points: "0",
    kills: "0",
    tournamentsPlayed: "1",
  });

  const [chatChannel, setChatChannel] = useState("dm");
  const [dmPeerId, setDmPeerId] = useState("");
  const [chatText, setChatText] = useState("");
  const chatEndRef = useRef(null);

  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamLogoData, setNewTeamLogoData] = useState("");
  const [newTeamBio, setNewTeamBio] = useState("");

  const [teamEditName, setTeamEditName] = useState("");
  const [teamEditLogo, setTeamEditLogo] = useState("");
  const [teamEditBio, setTeamEditBio] = useState("");

  const [profileTag, setProfileTag] = useState("");
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileAvatarData, setProfileAvatarData] = useState("");
  const [profileBannerData, setProfileBannerData] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileBio, setProfileBio] = useState("");
  const [profileBadgeStyle, setProfileBadgeStyle] = useState("blue");

  const [postType, setPostType] = useState("lft");
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  const [adminSubTab, setAdminSubTab] = useState("home");
  const [adminTourFolder, setAdminTourFolder] = useState("active");
  const [homeForm, setHomeForm] = useState(DEFAULT_HOME);
  const [homeConfigLoaded, setHomeConfigLoaded] = useState(false);

  const [slideTitleInput, setSlideTitleInput] = useState("");
  const [slideLinkTab, setSlideLinkTab] = useState("tournaments");
  const [slideImgData, setSlideImgData] = useState("");
  const [editingSlideId, setEditingSlideId] = useState(null);
  const [editSlideForm, setEditSlideForm] = useState({ title: "", linkTab: "tournaments", imageUrl: "" });

  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsImgData, setNewsImgData] = useState("");
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [editNewsForm, setEditNewsForm] = useState({ title: "", body: "", imageUrl: "" });

  const [tourTitle, setTourTitle] = useState("");
  const [tourDate, setTourDate] = useState("");
  const [tourRegDeadline, setTourRegDeadline] = useState("");
  const [tourPrize, setTourPrize] = useState("");
  const [tourRules, setTourRules] = useState("");
  const [tourImgData, setTourImgData] = useState("");
  const [editingTourId, setEditingTourId] = useState(null);
  const [editTourForm, setEditTourForm] = useState({
    title: "",
    date: "",
    registrationDeadline: "",
    prize: "",
    rules: "",
    imageUrl: "",
    mode: "registration",
    registrationClosed: false,
    matchDayInfo: "",
  });

  const notify = (msg, type = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 4500);
  };

  const resetLocalState = () => {
    setProfileTag("");
    setProfileDirty(false);
    setProfileAvatarData("");
    setProfileBannerData("");
    setProfileBio("");
    setProfileBadgeStyle("blue");
    setNewTeamName("");
    setNewTeamLogoData("");
    setNewTeamBio("");
    setDmPeerId("");
    setDmMessages([]);
    setTeamMessages([]);
    setChatChannel("dm");
  };

  useEffect(() => {
    let active = true;
    let unsubAuth = () => {};

    (async () => {
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch {}
      if (!active) return;

      unsubAuth = onAuthStateChanged(auth, async (u) => {
        setUser(u);
        if (!u) {
          resetLocalState();
        } else if (u.emailVerified) {
          try {
            const userRef = doc(db, "users", u.uid);
            const snap = await getDoc(userRef);
            if (!snap.exists()) {
              await setDoc(
                userRef,
                {
                  email: (u.email || "").toLowerCase(),
                  gamerTag: fallbackTagFromUid(u.uid),
                  platform: "PS5",
                  bio: "PUBG Konsol oyuncusu.",
                  friends: [],
                  awards: [],
                  isAdmin: isRootAdminEmail(u.email),
                  adminBadgeStyle: "blue",
                  banned: false,
                  createdAt: Date.now(),
                },
                { merge: true }
              );
            }
          } catch {}
        }
        setAuthLoading(false);
      });
    })();

    return () => {
      active = false;
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const safeSub = (colName, setter, sorter) =>
      onSnapshot(
        collection(db, colName),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }));
          setter(sorter ? rows.sort(sorter) : rows);
        },
        () => {}
      );

    const byTime = (a, b) => (a.createdAt || 0) - (b.createdAt || 0);
    const unsubs = [
      safeSub("users", setUsers),
      safeSub("deletedUsers", setDeletedUsers),
      safeSub("teams", setTeams),
      safeSub("tournaments", setTournaments, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("overallStandings", setOverallStandingsDocs),
      safeSub("registrations", setRegistrations, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("invites", setInvites, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("postApplications", setPostApplications, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("news", setNews, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("posts", setPosts, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("homeSlides", setHomeSlides, byTime),
      onSnapshot(
        doc(db, "homeConfig", "main"),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data();
            const merged = {
              ...DEFAULT_HOME,
              ...raw,
              siteName:
                raw.siteName ||
                `${raw.brandTitle || DEFAULT_HOME.brandTitle} ${raw.brandAccent || DEFAULT_HOME.brandAccent}`.trim(),
            };
            setHomeConfig(merged);
            if (!homeConfigLoaded) {
              setHomeForm(merged);
              setHomeConfigLoaded(true);
            }
          }
        },
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [homeConfigLoaded]);

  const currentProfile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  const isAdmin = isRootAdminEmail(user?.email) || currentProfile?.isAdmin === true;

  const myTeam = useMemo(
    () => teams.find((t) => t.members?.includes(user?.uid)) || null,
    [teams, user]
  );

  const isCaptain = !!myTeam && myTeam.captainId === user?.uid;

  const myActivePosts = useMemo(
    () => (user ? posts.filter((p) => p.authorId === user.uid) : []),
    [posts, user]
  );

  useEffect(() => {
    if (!myTeam) return;
    setTeamEditName(myTeam.name || "");
    setTeamEditLogo(myTeam.logoUrl || "");
    setTeamEditBio(myTeam.bio || "");
  }, [myTeam]);

  useEffect(() => {
    if (!isCaptain && postType === "lfp") {
      setPostType("lft");
    }
  }, [isCaptain, postType]);

  useEffect(() => {
    if (!myTeam && chatChannel === "team") {
      setChatChannel("dm");
    }
  }, [myTeam, chatChannel]);

  useEffect(() => {
    if (!user || !myTeam) {
      setTeamMessages([]);
      return;
    }
    const qTeam = query(collection(db, "teamMessages"), where("teamId", "==", myTeam.id));
    return onSnapshot(
      qTeam,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setTeamMessages(rows);
      },
      () => {}
    );
  }, [user, myTeam]);

  useEffect(() => {
    if (!user) {
      setDmMessages([]);
      return;
    }
    const qDm = query(
      collection(db, "dms"),
      where("participants", "array-contains", user.uid)
    );
    return onSnapshot(
      qDm,
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setDmMessages(rows);
      },
      () => {}
    );
  }, [user]);

  useEffect(() => {
    if (homeSlides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % homeSlides.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [homeSlides.length]);

  useEffect(() => {
    if (!user || activeTab !== "chat" || chatChannel !== "dm" || !dmPeerId) return;
    const key = `${user.uid}__${dmThreadKey(user.uid, dmPeerId)}`;
    const latest = dmMessages
      .filter((m) => m.threadKey === dmThreadKey(user.uid, dmPeerId))
      .reduce((max, m) => Math.max(max, m.createdAt || 0), 0);
    if (!latest) return;
    if ((dmSeenMap[key] || 0) >= latest) return;
    const next = { ...dmSeenMap, [key]: latest };
    setDmSeenMap(next);
    try {
      localStorage.setItem(DM_SEEN_KEY, JSON.stringify(next));
    } catch {}
  }, [user, activeTab, chatChannel, dmPeerId, dmMessages, dmSeenMap]);

  const unreadDmCount = useMemo(() => {
    if (!user) return 0;
    return dmMessages.filter((m) => {
      if (m.senderId === user.uid) return false;
      const key = `${user.uid}__${m.threadKey || ""}`;
      return (m.createdAt || 0) > (dmSeenMap[key] || 0);
    }).length;
  }, [user, dmMessages, dmSeenMap]);

  const activeTournaments = useMemo(
    () => tournaments.filter((t) => t.status !== "finished"),
    [tournaments]
  );

  const completedTournaments = useMemo(
    () =>
      tournaments
        .filter((t) => t.status === "finished")
        .sort((a, b) => (b.finishedAt || b.createdAt || 0) - (a.finishedAt || a.createdAt || 0)),
    [tournaments]
  );

  const recentThreeTournaments = useMemo(
    () => completedTournaments.slice(0, 3),
    [completedTournaments]
  );

  const pendingRegistrations = useMemo(
    () => registrations.filter((r) => !r.status || r.status === "pending"),
    [registrations]
  );

  const deletedUserIds = useMemo(() => {
    const set = new Set();
    for (const d of deletedUsers) {
      if (d.id) set.add(d.id);
    }
    return set;
  }, [deletedUsers]);

  const myFriends = useMemo(() => {
    const raw = Array.isArray(currentProfile?.friends) ? currentProfile.friends : [];
    return raw.filter((fid) => fid && fid !== user?.uid && !deletedUserIds.has(fid));
  }, [currentProfile, user, deletedUserIds]);

  const myFriendProfiles = useMemo(
    () =>
      myFriends.map(
        (fid) =>
          users.find((u) => u.id === fid) || {
            id: fid,
            gamerTag: fallbackTagFromUid(fid),
            platform: "PS5",
          }
      ),
    [myFriends, users]
  );

  const myInvites = useMemo(
    () => invites.filter((inv) => inv.toUserId === user?.uid && inv.status === "pending"),
    [invites, user]
  );

  const myTeamApplications = useMemo(() => {
    if (!myTeam || !isCaptain) return [];
    return postApplications.filter((a) => a.teamId === myTeam.id && a.status === "pending");
  }, [postApplications, myTeam, isCaptain]);

  const myAwards = useMemo(
    () => normalizeAwards(currentProfile?.awards),
    [currentProfile]
  );

  const isDeletedAccount = useMemo(() => {
    if (!user) return false;
    return deletedUsers.some(
      (d) =>
        d.id === user.uid ||
        (user.email && (d.email || "").toLowerCase() === user.email.toLowerCase())
    );
  }, [deletedUsers, user]);

  const selectedNews = useMemo(
    () => news.find((n) => n.id === selectedNewsId) || null,
    [news, selectedNewsId]
  );

  const inspectedTournament = useMemo(
    () => tournaments.find((t) => t.id === inspectedTournamentId) || null,
    [tournaments, inspectedTournamentId]
  );

  const scoringTournament = useMemo(
    () => tournaments.find((t) => t.id === scoringTournamentId) || null,
    [tournaments, scoringTournamentId]
  );

  const inspectedTeam = useMemo(
    () => teams.find((t) => t.id === inspectedTeamId) || null,
    [teams, inspectedTeamId]
  );

  const inspectedUser = useMemo(
    () => users.find((u) => u.id === inspectedUserId) || null,
    [users, inspectedUserId]
  );

  const dmPeerProfile = useMemo(
    () => users.find((u) => u.id === dmPeerId) || null,
    [users, dmPeerId]
  );

  const overallTeamStandings = useMemo(() => {
    const map = new Map();

    for (const t of tournaments) {
      if (t.status !== "finished" || !Array.isArray(t.results)) continue;
      for (const r of t.results) {
        const teamId = String(r?.teamId || "").trim();
        if (!teamId) continue;
        const liveTeam = teams.find((tm) => tm.id === teamId);
        const prev = map.get(teamId) || {
          teamId,
          teamName: liveTeam?.name || r.teamName || "Takım",
          teamLogo: liveTeam?.logoUrl || r.teamLogo || "",
          points: 0,
          kills: 0,
          tournamentsPlayed: 0,
          manualBonusPoints: 0,
          manualBonusKills: 0,
        };
        prev.teamName = liveTeam?.name || r.teamName || prev.teamName;
        prev.teamLogo = liveTeam?.logoUrl || r.teamLogo || prev.teamLogo;
        prev.points += Number(r.points || 0);
        prev.kills += Number(r.kills || 0);
        prev.tournamentsPlayed += 1;
        map.set(teamId, prev);
      }
    }

    for (const docRow of overallStandingsDocs) {
      const teamId = String(docRow.teamId || docRow.id || "").trim();
      if (!teamId) continue;
      const liveTeam = teams.find((tm) => tm.id === teamId);
      const bonusP = Number(docRow.manualBonusPoints || 0);
      const bonusK = Number(docRow.manualBonusKills || 0);
      const prev = map.get(teamId);
      if (prev) {
        prev.points = Math.max(0, prev.points + bonusP);
        prev.kills = Math.max(0, prev.kills + bonusK);
        prev.manualBonusPoints = bonusP;
        prev.manualBonusKills = bonusK;
      } else if (docRow.manualOverride || Number(docRow.points || 0) > 0 || Number(docRow.kills || 0) > 0) {
        map.set(teamId, {
          teamId,
          teamName: liveTeam?.name || docRow.teamName || "Takım",
          teamLogo: liveTeam?.logoUrl || docRow.teamLogo || "",
          points: Math.max(0, Number(docRow.points || 0)),
          kills: Math.max(0, Number(docRow.kills || 0)),
          tournamentsPlayed: Number(docRow.tournamentsPlayed || 0),
          manualBonusPoints: bonusP,
          manualBonusKills: bonusK,
        });
      }
    }

    return sortStandings(Array.from(map.values()));
  }, [overallStandingsDocs, tournaments, teams]);

  const activeArchiveTournament = useMemo(
    () => completedTournaments.find((t) => t.id === selectedArchiveTournamentId) || null,
    [completedTournaments, selectedArchiveTournamentId]
  );

  const archiveTableRows = useMemo(() => {
    if (selectedArchiveTournamentId === "overall" || !activeArchiveTournament) {
      return overallTeamStandings;
    }
    const res = Array.isArray(activeArchiveTournament.results) ? activeArchiveTournament.results : [];
    return sortStandings(
      res.map((r) => {
        const liveTeam = teams.find((tm) => tm.id === r.teamId);
        return {
          teamId: r.teamId,
          teamName: liveTeam?.name || r.teamName || "Takım",
          teamLogo: liveTeam?.logoUrl || r.teamLogo || "",
          points: Number(r.points || 0),
          kills: Number(r.kills || 0),
          tournamentsPlayed: 1,
        };
      })
    );
  }, [selectedArchiveTournamentId, activeArchiveTournament, overallTeamStandings, teams]);

  const friendUsers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (u.banned || u.id === user?.uid) return false;
      if (!myFriends.includes(u.id)) return false;
      if (playerPlatformFilter !== "ALL" && (u.platform || "PS5") !== playerPlatformFilter) {
        return false;
      }
      if (!q) return true;
      const tag = (u.gamerTag || fallbackTagFromUid(u.id)).toLowerCase();
      return tag.includes(q);
    });
  }, [users, user, myFriends, playerSearch, playerPlatformFilter]);

  const suggestedUsers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    const pool = users.filter((u) => {
      if (u.banned || u.id === user?.uid) return false;
      if (playerPlatformFilter !== "ALL" && (u.platform || "PS5") !== playerPlatformFilter) {
        return false;
      }
      if (!q) return true;
      const tag = (u.gamerTag || fallbackTagFromUid(u.id)).toLowerCase();
      return tag.includes(q);
    });
    const hash = (str = "") => {
      let h = Math.floor(suggestionSeed * 100000);
      for (let i = 0; i < str.length; i++) {
        h = (h * 31 + str.charCodeAt(i)) % 1000000007;
      }
      return h;
    };
    return [...pool].sort((a, b) => hash(a.id) - hash(b.id));
  }, [users, user, playerSearch, playerPlatformFilter, suggestionSeed]);

  const sortedPosts = useMemo(() => {
    const base = [...posts].sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    if (marketFilter === "PINNED") return base.filter((p) => !!p.pinned);
    if (marketFilter === "LFT" || marketFilter === "LFP") {
      return base.filter((p) => (p.type || "lft").toLowerCase() === marketFilter.toLowerCase());
    }
    return base;
  }, [posts, marketFilter]);

  useEffect(() => {
    if (!user || !currentProfile || profileDirty) return;
    setProfileTag(currentProfile.gamerTag || fallbackTagFromUid(user.uid));
    setProfileAvatarData(currentProfile.avatarUrl || "");
    setProfileBannerData(currentProfile.bannerUrl || "");
    setProfilePlatform(currentProfile.platform || "PS5");
    setProfileBio(currentProfile.bio || "");
    setProfileBadgeStyle(currentProfile.adminBadgeStyle || "blue");
  }, [user, currentProfile, profileDirty]);

  const handleImagePick = async (e, setter, maxSize = 440) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, maxSize);
      setter(dataUrl);
      notify("Görsel hazırlandı.");
    } catch (err) {
      notify(err.message || "Görsel yüklenemedi.", "err");
    }
  };

  const openUserPage = (targetUid) => {
    if (!targetUid) return;
    setFriendsModalOpen(false);
    if (targetUid === user?.uid) {
      setActiveTab("profile");
      return;
    }
    if (!["playerDetail", "teamDetail", "tournamentDetail"].includes(activeTab)) {
      setReturnTab(activeTab);
    }
    setInspectedUserId(targetUid);
    setActiveTab("playerDetail");
  };

  const openTeamPage = (teamId) => {
    if (!teamId) return;
    setFriendsModalOpen(false);
    if (!["playerDetail", "teamDetail", "tournamentDetail"].includes(activeTab)) {
      setReturnTab(activeTab);
    }
    setInspectedTeamId(teamId);
    setActiveTab("teamDetail");
  };

  const openTournamentPage = (tour) => {
    if (!tour) return;
    if (!["playerDetail", "teamDetail", "tournamentDetail"].includes(activeTab)) {
      setReturnTab(activeTab);
    }
    setInspectedTournamentId(tour.id);
    setActiveTab("tournamentDetail");
  };

  const openArchivedTournamentInTeams = (tourId) => {
    setSelectedArchiveTournamentId(tourId || "overall");
    setTeamsSubTab("standings");
    setActiveTab("teams");
  };

  const toggleUserAdminRole = async (targetUser) => {
    if (!isAdmin || !targetUser) return;
    if (isRootAdminEmail(targetUser.email)) {
      return notify("Ana admin hesabının yetkisi kaldırılamaz.", "err");
    }
    const nextAdmin = !isUserAdmin(targetUser);
    try {
      await setDoc(
        doc(db, "users", targetUser.id),
        {
          isAdmin: nextAdmin,
          adminBadgeStyle: targetUser.adminBadgeStyle || "blue",
        },
        { merge: true }
      );
      notify(
        nextAdmin
          ? `${targetUser.gamerTag || "Kullanıcı"} admin yapıldı.`
          : `${targetUser.gamerTag || "Kullanıcı"} adminliği alındı.`
      );
    } catch (err) {
      notify(`Yetki güncellenemedi (${err.code || "hata"})`, "err");
    }
  };

  const openScoringModal = (tour) => {
    if (!isAdmin || !tour) return;
    const approved = Array.isArray(tour.approvedTeams) ? tour.approvedTeams : [];
    const existingResults = Array.isArray(tour.results) ? tour.results : [];
    const drafts = {};
    for (const tm of approved) {
      if (!tm?.teamId) continue;
      const prev = existingResults.find((r) => r.teamId === tm.teamId);
      drafts[tm.teamId] = {
        points: prev ? String(prev.points ?? 0) : "0",
        kills: prev ? String(prev.kills ?? 0) : "0",
      };
    }
    setScoreDrafts(drafts);
    setScoringTournamentId(tour.id);
  };

  const confirmTournamentResults = async (e) => {
    e.preventDefault();
    if (!isAdmin || !scoringTournament || savingResults) return;
    const approved = Array.isArray(scoringTournament.approvedTeams)
      ? scoringTournament.approvedTeams
      : [];

    const results = sortStandings(
      approved
        .filter((tm) => tm?.teamId)
        .map((tm) => {
          const liveTeam = teams.find((x) => x.id === tm.teamId);
          const draft = scoreDrafts[tm.teamId] || { points: 0, kills: 0 };
          const parsedPoints = Number(draft.points);
          const parsedKills = Number(draft.kills);
          return {
            teamId: String(tm.teamId),
            teamName: String(liveTeam?.name || tm.teamName || "Takım"),
            teamLogo: sanitizeLogoForDoc(liveTeam?.logoUrl || tm.teamLogo),
            points: Number.isFinite(parsedPoints) && parsedPoints >= 0 ? Math.floor(parsedPoints) : 0,
            kills: Number.isFinite(parsedKills) && parsedKills >= 0 ? Math.floor(parsedKills) : 0,
          };
        })
    );

    const sanitizedApproved = approved.map((tm) => ({
      ...tm,
      teamLogo: sanitizeLogoForDoc(tm?.teamLogo),
    }));

    setSavingResults(true);
    try {
      await setDoc(
        doc(db, "tournaments", scoringTournament.id),
        {
          status: "finished",
          mode: "matchday",
          registrationClosed: true,
          approvedTeams: sanitizedApproved,
          results,
          finishedAt: Date.now(),
        },
        { merge: true }
      );

      for (const r of results) {
        const liveTeam = teams.find((x) => x.id === r.teamId);
        const existingDoc = overallStandingsDocs.find((d) => (d.teamId || d.id) === r.teamId);
        await setDoc(
          doc(db, "overallStandings", r.teamId),
          {
            teamId: String(r.teamId),
            teamName: String(liveTeam?.name || r.teamName || existingDoc?.teamName || "Takım"),
            teamLogo: sanitizeLogoForDoc(liveTeam?.logoUrl || r.teamLogo || existingDoc?.teamLogo),
            manualBonusPoints: Number(existingDoc?.manualBonusPoints || 0),
            manualBonusKills: Number(existingDoc?.manualBonusKills || 0),
            updatedAt: Date.now(),
          },
          { merge: true }
        );
      }

      const finishedId = scoringTournament.id;
      setScoringTournamentId(null);
      setSelectedArchiveTournamentId(finishedId);
      setTeamsSubTab("standings");
      setActiveTab("teams");
      notify("Turnuva tamamlandı; sonuçlar genel toplama eklendi ve Arşiv Turnuvalar klasörüne taşındı.");
    } catch (err) {
      notify(
        `Sonuçlar kaydedilemedi (${err?.code || "hata"}: ${err?.message || "izin veya bağlantı sorunu"})`,
        "err"
      );
    } finally {
      setSavingResults(false);
    }
  };

  const saveManualStandingsRow = async (e) => {
    e.preventDefault();
    if (!isAdmin) return notify("Admin yetkisi gerekli.", "err");
    if (!manualStandingsForm.teamId) return notify("Lütfen bir takım seçin.", "err");
    const team = teams.find((t) => t.id === manualStandingsForm.teamId);
    const existing = overallStandingsDocs.find(
      (d) => (d.teamId || d.id) === manualStandingsForm.teamId
    );

    const finishedSum = tournaments
      .filter((t) => t.status === "finished" && Array.isArray(t.results))
      .reduce(
        (acc, t) => {
          const row = t.results.find((r) => r.teamId === manualStandingsForm.teamId);
          if (!row) return acc;
          return {
            points: acc.points + Number(row.points || 0),
            kills: acc.kills + Number(row.kills || 0),
          };
        },
        { points: 0, kills: 0 }
      );

    const targetPoints = Math.max(0, Math.floor(Number(manualStandingsForm.points) || 0));
    const targetKills = Math.max(0, Math.floor(Number(manualStandingsForm.kills) || 0));
    const bonusPoints = targetPoints - finishedSum.points;
    const bonusKills = targetKills - finishedSum.kills;

    try {
      await setDoc(
        doc(db, "overallStandings", manualStandingsForm.teamId),
        {
          teamId: String(manualStandingsForm.teamId),
          teamName: String(team?.name || existing?.teamName || "Takım"),
          teamLogo: sanitizeLogoForDoc(team?.logoUrl || existing?.teamLogo),
          manualBonusPoints: bonusPoints,
          manualBonusKills: bonusKills,
          manualOverride: true,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      notify("Genel puan ayarı güncellendi (turnuva toplamlarıyla senkron).");
    } catch (err) {
      notify(
        `Genel puan kaydedilemedi (${err?.code || "hata"}: ${err?.message || "izin sorunu"})`,
        "err"
      );
    }
  };

  const openDmWith = (targetUid) => {
    if (!targetUid || targetUid === user?.uid) return;
    setFriendsModalOpen(false);
    setDmPeerId(targetUid);
    setChatChannel("dm");
    setActiveTab("chat");
  };

  const currentClearKey = useMemo(() => {
    if (!user) return "";
    if (chatChannel === "team") return `${user.uid}__team_${myTeam?.id || "none"}`;
    return `${user.uid}__dm_${dmThreadKey(user.uid, dmPeerId || "none")}`;
  }, [user, chatChannel, myTeam, dmPeerId]);

  const clearMyChatScreen = () => {
    if (!currentClearKey) return;
    const cutoff = Date.now() + 1000;
    const next = { ...clearedChats, [currentClearKey]: cutoff };
    setClearedChats(next);
    try {
      localStorage.setItem(CLEAR_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    notify("Sohbet sadece senin ekranında sıfırlandı.");
  };

  const activeChatList = useMemo(() => {
    const raw =
      chatChannel === "team"
        ? teamMessages
        : dmMessages.filter((m) => m.threadKey === dmThreadKey(user?.uid || "", dmPeerId || ""));
    const cutoff = Number(clearedChats[currentClearKey] || 0);
    if (!cutoff) return raw;
    return raw.filter((m) => {
      const ts = Number(m.createdAt || 0);
      return ts === 0 || ts > cutoff;
    });
  }, [chatChannel, teamMessages, dmMessages, user, dmPeerId, clearedChats, currentClearKey]);

  useEffect(() => {
    if (activeTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChatList.length, chatChannel, dmPeerId, activeTab]);

  const toggleFriend = async (targetUid) => {
    if (!user) return notify("Arkadaş eklemek için giriş yapın.", "err");
    if (targetUid === user.uid) return;
    const exists = myFriends.includes(targetUid);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        friends: exists ? arrayRemove(targetUid) : arrayUnion(targetUid),
      });
      notify(exists ? "Arkadaşlıktan çıkarıldı." : "Arkadaş eklendi!");
    } catch (err) {
      notify(`İşlem başarısız (${err.code || "hata"})`, "err");
    }
  };

  const invitePlayerToTeam = async (targetUserId, targetTag = "Oyuncu") => {
    if (!user || !myTeam || !isCaptain) {
      return notify("Davet göndermek için takım kaptanı olmalısınız.", "err");
    }
    if (targetUserId === user.uid) return notify("Kendinizi davet edemezsiniz.", "err");
    if (myTeam.members?.includes(targetUserId)) {
      return notify("Oyuncu zaten kadronuzda.", "err");
    }
    const targetInAnyTeam = teams.some((t) => t.members?.includes(targetUserId));
    if (targetInAnyTeam) {
      return notify("Bu oyuncu zaten bir takımda, davet gönderilemez.", "err");
    }
    try {
      await addDoc(collection(db, "invites"), {
        teamId: myTeam.id,
        teamName: myTeam.name,
        fromUserId: user.uid,
        fromTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
        toUserId: targetUserId,
        status: "pending",
        createdAt: Date.now(),
      });
      notify(`${targetTag} takımına davet edildi!`);
    } catch (err) {
      notify(`Davet gönderilemedi (${err.code || "hata"})`, "err");
    }
  };

  const applyToLfpPost = async (post) => {
    if (!user) return notify("Başvurmak için giriş yapın.", "err");
    if (myTeam) return notify("Zaten bir takımdasın, başka takıma başvuramazsın.", "err");
    if (!post.teamId) return notify("Bu ilana bağlı takım bulunamadı.", "err");
    const targetTeam = teams.find((t) => t.id === post.teamId);
    if (targetTeam?.members?.includes(user.uid)) {
      return notify("Zaten bu takımın üyesisiniz.", "err");
    }
    const already = postApplications.some(
      (a) => a.postId === post.id && a.applicantId === user.uid && a.status === "pending"
    );
    if (already) return notify("Bu ilana zaten bekleyen başvurunuz var.", "err");

    try {
      await addDoc(collection(db, "postApplications"), {
        postId: post.id,
        postTitle: post.title,
        teamId: post.teamId,
        teamName: post.teamName || targetTeam?.name || "Takım",
        captainId: post.authorId,
        applicantId: user.uid,
        applicantTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
        status: "pending",
        createdAt: Date.now(),
      });
      notify("Takıma başvurunuz gönderildi!");
    } catch (err) {
      notify(`Başvuru gönderilemedi (${err.code || "hata"})`, "err");
    }
  };

  const decidePostApplication = async (app, approve) => {
    if (!user || !isCaptain || !myTeam) return;
    try {
      if (approve) {
        const applicantInTeam = teams.some((t) => t.members?.includes(app.applicantId));
        if (applicantInTeam) {
          await deleteDoc(doc(db, "postApplications", app.id));
          return notify("Bu oyuncu zaten başka bir takımda.", "err");
        }
        await updateDoc(doc(db, "teams", myTeam.id), {
          members: arrayUnion(app.applicantId),
        });
        await setDoc(
          doc(db, "users", app.applicantId),
          { teamId: myTeam.id },
          { merge: true }
        );
        notify(`${app.applicantTag} takıma kaydedildi!`);
      } else {
        notify("Başvuru reddedildi.");
      }
      await deleteDoc(doc(db, "postApplications", app.id));
    } catch (err) {
      notify(`İşlem başarısız (${err.code || "hata"})`, "err");
    }
  };

  const respondInvite = async (inv, accept) => {
    if (!user) return;
    try {
      if (accept && !myTeam) {
        await updateDoc(doc(db, "teams", inv.teamId), {
          members: arrayUnion(user.uid),
        });
        await setDoc(doc(db, "users", user.uid), { teamId: inv.teamId }, { merge: true });
        setActiveTab("myteam");
        notify(`${inv.teamName} kadrosuna katıldınız!`);
      } else {
        notify(accept ? "Zaten bir takımdasınız." : "Davet reddedildi.", accept ? "err" : "ok");
      }
      await deleteDoc(doc(db, "invites", inv.id));
    } catch (err) {
      notify(`İşlem başarısız (${err.code || "hata"})`, "err");
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthInfo("");
    const emailErr = validateRealEmail(emailInput);
    if (emailErr) return setAuthError(emailErr);

    resetLocalState();
    setBusy(true);
    try {
      await setPersistence(auth, browserSessionPersistence).catch(() => {});
      const cleanEmail = emailInput.trim().toLowerCase();

      if (authMode === "reset") {
        await sendPasswordResetEmail(auth, cleanEmail);
        setAuthInfo("Şifre sıfırlama bağlantısı gönderildi.");
        return;
      }

      if (authMode === "login") {
        await signInWithEmailAndPassword(auth, cleanEmail, passInput);
        setActiveTab("home");
        notify("Giriş başarılı.");
      } else {
        if (!tagInput.trim()) return setAuthError("Lütfen bir oyuncu adı girin.");
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passInput);
        await sendEmailVerification(cred.user);
        await setDoc(
          doc(db, "users", cred.user.uid),
          {
            email: cleanEmail,
            gamerTag: tagInput.trim(),
            platform: platformInput,
            avatarUrl: "",
            bannerUrl: "",
            bio: "Yeni PUBG Konsol oyuncusu.",
            friends: [],
            teamId: null,
            awards: [],
            isAdmin: isRootAdminEmail(cleanEmail),
            adminBadgeStyle: "blue",
            banned: false,
            createdAt: Date.now(),
          },
          { merge: true }
        );
        setAuthInfo("Doğrulama e-postası gönderildi.");
        setAuthMode("login");
      }
      setEmailInput("");
      setPassInput("");
      setTagInput("");
    } catch (err) {
      setAuthError(`${err.code || "hata"}: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      notify("Doğrulama e-postası tekrar gönderildi.");
    } finally {
      setBusy(false);
    }
  };

  const refreshVerificationStatus = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    try {
      await auth.currentUser.reload();
      setUser(auth.currentUser);
      notify(
        auth.currentUser.emailVerified ? "E-postan doğrulandı!" : "Henüz doğrulanmamış.",
        auth.currentUser.emailVerified ? "ok" : "err"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    resetLocalState();
    setActiveTab("home");
    await signOut(auth);
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    try {
      const cleanTag = profileTag.trim() || currentProfile?.gamerTag || fallbackTagFromUid(user.uid);
      const patch = {
        email: (user.email || "").toLowerCase(),
        gamerTag: cleanTag,
        avatarUrl: profileAvatarData,
        bannerUrl: profileBannerData,
        platform: profilePlatform,
        bio: profileBio.trim(),
      };
      if (isAdmin) {
        patch.adminBadgeStyle = profileBadgeStyle === "pink-scallop" ? "pink-scallop" : "blue";
      }
      await setDoc(doc(db, "users", user.uid), patch, { merge: true });
      if (myTeam && myTeam.captainId === user.uid) {
        await updateDoc(doc(db, "teams", myTeam.id), { captainTag: cleanTag }).catch(() => {});
      }
      setProfileDirty(false);
      notify("Profil kaydedildi.");
    } catch (err) {
      notify(`Profil kaydedilemedi (${err.code || "hata"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const createTeam = async (e) => {
    e.preventDefault();
    if (!user || myTeam || !newTeamName.trim()) return;
    setBusy(true);
    try {
      const capTag = currentProfile?.gamerTag || fallbackTagFromUid(user.uid);
      const ref = await addDoc(collection(db, "teams"), {
        name: newTeamName.trim(),
        logoUrl: newTeamLogoData,
        bio: newTeamBio.trim() || "Rekabetçi PUBG Konsol kadrosu.",
        captainId: user.uid,
        captainTag: capTag,
        members: [user.uid],
        awards: [],
        lastIdentityChangeAt: 0,
        createdAt: Date.now(),
      });
      await setDoc(doc(db, "users", user.uid), { teamId: ref.id, gamerTag: capTag }, { merge: true });
      setNewTeamName("");
      setNewTeamLogoData("");
      setNewTeamBio("");
      setActiveTab("myteam");
      notify("Takım kuruldu!");
    } finally {
      setBusy(false);
    }
  };

  const saveTeamSettings = async (e) => {
    e.preventDefault();
    if (!myTeam || !isCaptain) return;
    const nextName = (teamEditName || "").trim() || myTeam.name;
    const nextLogo = teamEditLogo || "";
    const nextBio = (teamEditBio || "").trim();

    const identityChanged =
      nextName !== (myTeam.name || "") || nextLogo !== (myTeam.logoUrl || "");
    const now = Date.now();
    const lastChange = Number(myTeam.lastIdentityChangeAt || 0);

    if (identityChanged && now - lastChange < ONE_WEEK_MS) {
      const remainingDays = Math.ceil((ONE_WEEK_MS - (now - lastChange)) / (24 * 60 * 60 * 1000));
      return notify(
        `Takım adı ve logosu haftada 1 değiştirilebilir. ${remainingDays} gün sonra tekrar deneyin.`,
        "err"
      );
    }

    setBusy(true);
    try {
      const patch = { bio: nextBio };
      if (identityChanged) {
        patch.name = nextName;
        patch.logoUrl = nextLogo;
        patch.lastIdentityChangeAt = now;
      }
      await updateDoc(doc(db, "teams", myTeam.id), patch);
      notify(
        identityChanged
          ? "Takım adı, logosu ve açıklaması güncellendi."
          : "Takım açıklaması güncellendi."
      );
    } catch (err) {
      notify(`Güncellenemedi (${err.code || "hata"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const joinTeam = async (team) => {
    if (!user) return;
    if (myTeam) return notify("Zaten bir takımdasın, başka takıma katılamazsın.", "err");
    await updateDoc(doc(db, "teams", team.id), { members: arrayUnion(user.uid) });
    await setDoc(doc(db, "users", user.uid), { teamId: team.id }, { merge: true });
    setInspectedTeamId(null);
    setActiveTab("myteam");
    notify(`${team.name} takımına katıldınız!`);
  };

  const leaveTeam = async () => {
    if (!myTeam || !user || isCaptain) return;
    await updateDoc(doc(db, "teams", myTeam.id), { members: arrayRemove(user.uid) });
    await setDoc(doc(db, "users", user.uid), { teamId: null }, { merge: true });
    setActiveTab("teams");
    notify("Takımdan ayrıldınız.");
  };

  const kickMember = async (memberId) => {
    if (!myTeam || !isCaptain || memberId === user.uid) return;
    await updateDoc(doc(db, "teams", myTeam.id), { members: arrayRemove(memberId) });
    await setDoc(doc(db, "users", memberId), { teamId: null }, { merge: true });
    notify("Oyuncu takımdan çıkarıldı.");
  };

  const deleteTeam = async (team) => {
    for (const mid of team.members || []) {
      await setDoc(doc(db, "users", mid), { teamId: null }, { merge: true }).catch(() => {});
    }
    await deleteDoc(doc(db, "teams", team.id));
    setInspectedTeamId(null);
    if (activeTab === "myteam" || activeTab === "teamDetail") setActiveTab("teams");
    notify("Takım silindi.");
  };

  const registerForTournament = async (tour) => {
    if (!user || !myTeam || !isCaptain) return notify("Sadece kaptanlar kayıt olabilir.", "err");
    if (isRegistrationClosed(tour)) {
      return notify("Bu turnuvada kayıtlar kapatıldı.", "err");
    }
    const tourId = String(tour.id || "").trim();
    const teamId = String(myTeam.id || "").trim();
    if (!tourId || !teamId) return notify("Takım veya turnuva bilgisi eksik.", "err");

    const isApproved = (tour.approvedTeams || []).some((t) => String(t?.teamId || "") === teamId);
    if (isApproved) return notify("Takımınız bu turnuvada zaten onaylı.", "err");

    const exists = registrations.find(
      (r) =>
        String(r.tournamentId || "") === tourId &&
        String(r.teamId || "") === teamId &&
        (!r.status || r.status === "pending")
    );
    if (exists) return notify("Zaten bekleyen başvurunuz var.", "err");

    try {
      await addDoc(collection(db, "registrations"), {
        tournamentId: tourId,
        tournamentTitle: tour.title || "Turnuva",
        teamId,
        teamName: myTeam.name || "Takım",
        teamLogo: sanitizeLogoForDoc(myTeam.logoUrl),
        captainId: user.uid,
        captainTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
        status: "pending",
        createdAt: Date.now(),
      });
      notify("Başvuru gönderildi!");
    } catch (err) {
      notify(`Başvuru hatası (${err.code || "hata"})`, "err");
    }
  };

  const decideTournamentRegistration = async (reg, approve) => {
    if (!isAdmin) return notify("Admin yetkisi gerekli.", "err");
    if (!reg || decidingRegId === reg.id) return;

    const tourId = String(reg.tournamentId || "").trim();
    const teamId = String(reg.teamId || "").trim();

    setDecidingRegId(reg.id);
    try {
      if (approve && tourId && teamId) {
        const tourRef = doc(db, "tournaments", tourId);
        const snap = await getDoc(tourRef);
        const liveTeam = teams.find((t) => t.id === teamId);
        const entry = {
          teamId,
          teamName: String(liveTeam?.name || reg.teamName || "Takım"),
          teamLogo: sanitizeLogoForDoc(liveTeam?.logoUrl || reg.teamLogo),
          captainTag: String(reg.captainTag || liveTeam?.captainTag || ""),
          approvedAt: Date.now(),
        };

        if (snap.exists()) {
          const data = snap.data();
          const currentList = Array.isArray(data.approvedTeams) ? data.approvedTeams : [];
          const sanitizedList = currentList
            .filter((t) => String(t?.teamId || "") !== teamId)
            .map((t) => ({
              ...t,
              teamLogo: sanitizeLogoForDoc(t?.teamLogo),
            }));
          await setDoc(
            tourRef,
            { approvedTeams: [...sanitizedList, entry] },
            { merge: true }
          );
        }
        notify(`${entry.teamName} onaylandı ve turnuva kadrosuna eklendi.`);
      } else if (!approve) {
        notify("Başvuru reddedildi.");
      }

      const matchingRegs = registrations.filter(
        (r) =>
          r.id === reg.id ||
          (tourId &&
            teamId &&
            String(r.tournamentId || "") === tourId &&
            String(r.teamId || "") === teamId &&
            (!r.status || r.status === "pending"))
      );
      for (const item of matchingRegs) {
        await deleteDoc(doc(db, "registrations", item.id)).catch(() => {});
      }
    } catch (err) {
      notify(`İşlem başarısız (${err?.code || "hata"}: ${err?.message || "izin sorunu"})`, "err");
    } finally {
      setDecidingRegId(null);
    }
  };

  const toggleTournamentMode = async (tour) => {
    if (!isAdmin) return;
    const currentlyClosed = isRegistrationClosed(tour);
    const nextClosed = !currentlyClosed;
    await updateDoc(doc(db, "tournaments", tour.id), {
      registrationClosed: nextClosed,
      mode: nextClosed ? "matchday" : "registration",
    });
    notify(nextClosed ? "Turnuva kayıtları kapatıldı." : "Turnuva kayıtları açıldı.");
  };

  const deleteTournament = async (tourId) => {
    if (!isAdmin) return;
    const relatedRegs = registrations.filter((r) => r.tournamentId === tourId);
    for (const r of relatedRegs) await deleteDoc(doc(db, "registrations", r.id)).catch(() => {});
    await deleteDoc(doc(db, "tournaments", tourId));
    if (inspectedTournamentId === tourId) {
      setInspectedTournamentId(null);
      setActiveTab("tournaments");
    }
    notify("Turnuva silindi.");
  };

  const deleteNews = async (newsId) => {
    if (!isAdmin) return;
    await deleteDoc(doc(db, "news", newsId));
    if (selectedNewsId === newsId) setSelectedNewsId(null);
    notify("Haber silindi.");
  };

  const togglePinPost = async (post) => {
    if (!isAdmin) return notify("İlan sabitleme yetkiniz yok.", "err");
    try {
      await updateDoc(doc(db, "posts", post.id), { pinned: !post.pinned });
      notify(post.pinned ? "Sabitleme kaldırıldı." : "İlan üste sabitlendi.");
    } catch (err) {
      notify(`İşlem başarısız (${err.code || "hata"})`, "err");
    }
  };

  const deletePost = async (postId) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    if (!isAdmin && target.authorId !== user?.uid) {
      return notify("Bu ilanı silme yetkiniz yok.", "err");
    }
    try {
      await deleteDoc(doc(db, "posts", postId));
      notify("İlan silindi.");
    } catch (err) {
      notify(`İlan silinemedi (${err.code || "hata"})`, "err");
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    const activeAuthUser = auth.currentUser || user;
    if (!activeAuthUser) return notify("Mesaj göndermek için giriş yapın.", "err");
    const text = chatText.trim();
    if (!text) return;

    const senderTag = currentProfile?.gamerTag || fallbackTagFromUid(activeAuthUser.uid);
    const senderAvatar = currentProfile?.avatarUrl || makeAvatar(senderTag);
    const now = Date.now();
    try {
      if (chatChannel === "team") {
        if (!myTeam) return notify("Önce bir takıma katılın.", "err");
        await addDoc(collection(db, "teamMessages"), {
          teamId: myTeam.id,
          text,
          senderId: activeAuthUser.uid,
          senderTag,
          senderAvatar,
          createdAt: now,
        });
      } else {
        if (!dmPeerId || dmPeerId === activeAuthUser.uid) {
          return notify("Önce bir kişi seçin.", "err");
        }
        await addDoc(collection(db, "dms"), {
          threadKey: dmThreadKey(activeAuthUser.uid, dmPeerId),
          participants: [activeAuthUser.uid, dmPeerId],
          text,
          senderId: activeAuthUser.uid,
          senderTag,
          senderAvatar,
          createdAt: now,
        });
      }
      setChatText("");
    } catch (err) {
      notify(
        `Mesaj gönderilemedi (${err.code || "permission-denied"})`,
        "err"
      );
    }
  };

  if (authLoading) {
    return <div className="min-h-screen bg-[#070B12] text-slate-200 p-8">Yükleniyor...</div>;
  }

  if (user && isDeletedAccount && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#070B12] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 rounded-2xl p-6 text-center space-y-4">
          <Ban className="w-10 h-10 text-red-400 mx-auto" />
          <h2 className="text-lg font-bold">Hesap Silinmiş</h2>
          <button onClick={handleLogout} className={`px-4 py-2 rounded-xl bg-red-600 text-white text-sm ${btnAnim}`}>
            Çıkış Yap
          </button>
        </div>
      </div>
    );
  }

  if (user && !user.emailVerified && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#070B12] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 rounded-2xl p-6 text-center space-y-4">
          <MailCheck className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold">E-posta Doğrulaması Gerekli</h2>
          <p className="text-sm text-slate-300">{user.email}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button onClick={refreshVerificationStatus} disabled={busy} className={`px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1 ${btnAnim}`}>
              <RefreshCw className="w-3.5 h-3.5" /> Doğruladım
            </button>
            <button onClick={resendVerification} disabled={busy} className={`px-3 py-2 rounded-xl bg-slate-800 text-xs ${btnAnim}`}>
              Tekrar Gönder
            </button>
            <button onClick={handleLogout} className={`px-3 py-2 rounded-xl bg-red-600/20 text-red-200 text-xs ${btnAnim}`}>
              Çıkış
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: "home", label: "Ana Sayfa", icon: Home },
    { id: "friends", label: "Arkadaşlarım", icon: UserCheck },
    { id: "teams", label: "Takımlar", icon: Users },
    ...(myTeam ? [{ id: "myteam", label: "Takımım", icon: Shield, logoUrl: myTeam.logoUrl || "" }] : []),
    { id: "market", label: "İlanlar", icon: Search },
    { id: "tournaments", label: "Turnuvalar", icon: Trophy },
    { id: "news", label: "Haberler", icon: Newspaper },
    { id: "chat", label: "Sohbet", icon: MessageSquare, badge: unreadDmCount },
  ];

  const activeSlide = homeSlides[slideIndex] || null;
  const displaySiteName = (homeConfig.siteName || `${homeConfig.brandTitle} ${homeConfig.brandAccent}`).trim();

  const canChangeTeamIdentity =
    !myTeam || Date.now() - Number(myTeam.lastIdentityChangeAt || 0) >= ONE_WEEK_MS;
  const remainingIdentityDays = myTeam
    ? Math.max(
        0,
        Math.ceil((ONE_WEEK_MS - (Date.now() - Number(myTeam.lastIdentityChangeAt || 0))) / (24 * 60 * 60 * 1000))
      )
    : 0;

  const adminVisibleTournaments =
    adminTourFolder === "archive" ? completedTournaments : activeTournaments;

  const renderFriendCard = (u) => {
    const tag = u.gamerTag || fallbackTagFromUid(u.id);
    const isFriend = myFriends.includes(u.id);
    const uTeam = teams.find((t) => t.members?.includes(u.id));
    const uIsAdmin = isUserAdmin(u);
    return (
      <div key={u.id} className="bg-[#0E1525] rounded-2xl p-4 space-y-3">
        <div onClick={() => openUserPage(u.id)} className={`flex items-center gap-3 ${btnAnim}`}>
          <img src={u.avatarUrl || makeAvatar(tag)} alt="" className="w-11 h-11 rounded-xl object-cover" />
          <div className="min-w-0">
            <p className="font-bold text-sm truncate flex items-center gap-1.5">
              <span>{tag}</span>
              {uIsAdmin && <AdminVerifiedBadge styleType={u.adminBadgeStyle || "blue"} size={16} />}
            </p>
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <ConsoleLogo platform={u.platform || "PS5"} size={14} />
              <span>{u.platform || "PS5"}</span>
              {uTeam ? ` · ${uTeam.name}` : ""}
            </p>
          </div>
        </div>
        {user && u.id !== user.uid && (
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => openUserPage(u.id)} className={`px-2.5 py-1 rounded-lg text-xs bg-slate-900 ${btnAnim}`}>
              Profil
            </button>
            <button onClick={() => toggleFriend(u.id)} className={`px-2.5 py-1 rounded-lg text-xs bg-slate-900 flex items-center gap-1 ${btnAnim}`}>
              <Heart className={`w-3.5 h-3.5 ${isFriend ? "text-rose-400 fill-rose-400" : ""}`} />
              {isFriend ? "Arkadaş" : "Ekle"}
            </button>
            <button onClick={() => openDmWith(u.id)} className={`px-2.5 py-1 rounded-lg text-xs bg-slate-900 ${btnAnim}`}>
              DM
            </button>
            {isCaptain && !uTeam && (
              <button onClick={() => invitePlayerToTeam(u.id, tag)} className={`px-2.5 py-1 rounded-lg text-xs bg-amber-400/20 text-amber-200 ${btnAnim}`}>
                Davet
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderListingCard = (post, compact = false) => {
    const isLfp = (post.type || "lft").toLowerCase() === "lfp";
    const postTeam = post.teamId ? teams.find((t) => t.id === post.teamId) : null;
    const authorProfile = users.find((u) => u.id === post.authorId);
    const authorTag = authorProfile?.gamerTag || post.authorTag || fallbackTagFromUid(post.authorId);
    const platform = authorProfile?.platform || post.platform || "PS5";

    const mediaSrc = isLfp
      ? postTeam?.logoUrl || post.teamLogo || makeAvatar(post.teamName || authorTag)
      : authorProfile?.avatarUrl || post.authorAvatar || makeAvatar(authorTag);

    const alreadyInPostTeam = !!(postTeam && user && postTeam.members?.includes(user.uid));
    const existingPendingApp = user
      ? postApplications.find(
          (a) => a.postId === post.id && a.applicantId === user.uid && a.status === "pending"
        )
      : null;

    return (
      <article
        key={post.id}
        className={`rounded-2xl p-3.5 space-y-2.5 transition ${
          post.pinned
            ? "bg-gradient-to-r from-amber-950/35 via-[#0E1525] to-[#0E1525]"
            : "bg-gradient-to-r from-[#11192C] via-[#0E1525] to-[#090E1A]"
        }`}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => (isLfp && post.teamId ? openTeamPage(post.teamId) : openUserPage(post.authorId))}
            className={`shrink-0 ${btnAnim}`}
          >
            <img
              src={mediaSrc}
              alt=""
              className={`w-11 h-11 object-cover bg-slate-900 ${
                isLfp ? "rounded-xl" : "rounded-full"
              }`}
            />
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ConsoleLogo platform={platform} size={18} />
                <button
                  type="button"
                  onClick={() => openUserPage(post.authorId)}
                  className="text-xs text-slate-300 hover:text-amber-300 inline-flex items-center gap-1 font-semibold truncate"
                >
                  <span className="truncate">{authorTag}</span>
                  {authorProfile && isUserAdmin(authorProfile) && (
                    <AdminVerifiedBadge styleType={authorProfile.adminBadgeStyle || "blue"} size={13} />
                  )}
                </button>
                {post.pinned && (
                  <Pin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
              </div>
            </div>

            <h3 className="font-bold text-sm text-white truncate">{post.title}</h3>

            {post.desc && (
              <p className={`text-xs text-slate-300 ${compact ? "line-clamp-1" : ""}`}>{post.desc}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {user && post.authorId !== user.uid && (
            <button
              onClick={() => openDmWith(post.authorId)}
              className={`px-2.5 py-1 rounded-lg text-[11px] bg-sky-500/15 text-sky-200 flex items-center gap-1 ${btnAnim}`}
            >
              <MessageSquare className="w-3 h-3" /> DM
            </button>
          )}

          {isLfp && user && post.authorId !== user.uid && !alreadyInPostTeam && !myTeam && (
            <button
              disabled={!!existingPendingApp}
              onClick={() => applyToLfpPost(post)}
              className={`px-2.5 py-1 rounded-lg text-[11px] ${
                existingPendingApp
                  ? "bg-amber-500/20 text-amber-200"
                  : "bg-emerald-500/20 text-emerald-200"
              } ${btnAnim}`}
            >
              {existingPendingApp ? "Başvuruldu" : "Başvur"}
            </button>
          )}

          {!isLfp && isCaptain && user && post.authorId !== user.uid && !teams.some((t) => t.members?.includes(post.authorId)) && (
            <button
              onClick={() => invitePlayerToTeam(post.authorId, authorTag)}
              className={`px-2.5 py-1 rounded-lg text-[11px] bg-amber-500/15 text-amber-200 flex items-center gap-1 ${btnAnim}`}
            >
              <UserPlus className="w-3 h-3" /> Davet
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => togglePinPost(post)}
              className={`px-2 py-1 rounded-lg text-[11px] bg-amber-500/15 text-amber-200 flex items-center gap-1 ${btnAnim}`}
            >
              <Pin className="w-3 h-3" /> {post.pinned ? "Sabiti Kaldır" : "Sabitle"}
            </button>
          )}
          {(isAdmin || post.authorId === user?.uid) && (
            <button
              onClick={() => deletePost(post.id)}
              className={`px-2 py-1 rounded-lg text-[11px] bg-red-500/15 text-red-200 flex items-center gap-1 ${btnAnim}`}
            >
              <Trash2 className="w-3 h-3" /> Sil
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100 relative overflow-x-hidden">
      <style>{`
        @keyframes snowfall {
          0% { transform: translateY(-10vh) translateX(0); }
          50% { transform: translateX(18px); }
          100% { transform: translateY(110vh) translateX(-12px); }
        }
        @keyframes pageSoftIn {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideFadeSmooth {
          0% { opacity: 0.15; transform: scale(1.02); }
          100% { opacity: 1; transform: scale(1); }
        }
        .page-transition {
          animation: pageSoftIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .slide-smooth {
          animation: slideFadeSmooth 650ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .snow-flake {
          position: fixed;
          top: -20px;
          border-radius: 9999px;
          background: radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.45) 70%, transparent 100%);
          pointer-events: none;
          z-index: 40;
          animation-name: snowfall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
      `}</style>

      <div className="pointer-events-none fixed inset-0 overflow-hidden z-40" aria-hidden="true">
        {SNOWFLAKES.map((f, idx) => (
          <span
            key={idx}
            className="snow-flake"
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.op,
              animationDuration: f.dur,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>

      {notice && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl text-xs font-medium shadow-xl page-transition ${
            notice.type === "err"
              ? "bg-red-950/95 text-red-200"
              : "bg-emerald-950/95 text-emerald-200"
          }`}
        >
          {notice.msg}
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#0B111E]/90 backdrop-blur">
        <div className="max-w-[1600px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <button onClick={() => setActiveTab("home")} className={`flex items-center ${btnAnim}`} aria-label="Ana Sayfa">
            <img
              src={homeConfig.brandLogoUrl || makeAvatar(homeConfig.brandBadge)}
              alt=""
              className="w-9 h-9 rounded-lg object-cover"
            />
          </button>

          <nav className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs ${
                    active
                      ? "bg-amber-400/20 text-amber-300 font-semibold"
                      : "bg-slate-900/80 text-slate-300 hover:text-white"
                  } ${btnAnim}`}
                >
                  {item.logoUrl ? (
                    <img src={item.logoUrl} alt="" className="w-4 h-4 rounded object-cover" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                  {item.label}
                  {item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                      +{item.badge}
                    </span>
                  )}
                </button>
              );
            })}
            {isAdmin && (
              <button
                onClick={() => setActiveTab("admin")}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs ${
                  activeTab === "admin"
                    ? "bg-rose-500/25 text-rose-200 font-semibold"
                    : "bg-rose-950/50 text-rose-200"
                } ${btnAnim}`}
              >
                <Lock className="w-3.5 h-3.5" /> Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  onClick={() => setActiveTab("profile")}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 text-xs ${btnAnim}`}
                >
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span>{currentProfile?.gamerTag || fallbackTagFromUid(user.uid)}</span>
                  {isAdmin && <AdminVerifiedBadge styleType={currentProfile?.adminBadgeStyle || "blue"} size={14} />}
                  {(myInvites.length + myTeamApplications.length) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">
                      +{myInvites.length + myTeamApplications.length}
                    </span>
                  )}
                </button>
                <button
                  onClick={handleLogout}
                  className={`p-1.5 rounded-xl bg-slate-900 text-slate-300 hover:text-red-300 ${btnAnim}`}
                  title="Çıkış"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setActiveTab("auth")}
                className={`px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold ${btnAnim}`}
              >
                Giriş Yap
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        key={activeTab}
        className={`${activeTab === "home" ? "max-w-[1600px]" : "max-w-6xl"} mx-auto px-3 md:px-5 py-5 space-y-6 page-transition`}
      >
        {activeTab === "auth" && !user && (
          <form onSubmit={handleAuth} className="max-w-md mx-auto bg-[#0E1525] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold">
              {authMode === "login" ? "Giriş Yap" : authMode === "register" ? "Kayıt Ol" : "Şifre Sıfırla"}
            </h2>
            {authError && <p className="text-xs text-red-400">{authError}</p>}
            {authInfo && <p className="text-xs text-emerald-400">{authInfo}</p>}
            {authMode === "register" && (
              <>
                <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="Oyuncu Adı" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                <select value={platformInput} onChange={(e) => setPlatformInput(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm">
                  <option value="PS5">PS5</option>
                  <option value="Xbox">Xbox</option>
                </select>
              </>
            )}
            <input type="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="E-posta" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
            {authMode !== "reset" && (
              <input type="password" value={passInput} onChange={(e) => setPassInput(e.target.value)} placeholder="Şifre" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
            )}
            <button disabled={busy} className={`w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm ${btnAnim}`}>
              {busy ? "İşleniyor..." : "Devam Et"}
            </button>
            <div className="flex justify-between text-xs text-slate-400">
              <button type="button" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>
                {authMode === "login" ? "Hesap oluştur" : "Girişe dön"}
              </button>
              <button type="button" onClick={() => setAuthMode("reset")}>Şifremi unuttum</button>
            </div>
          </form>
        )}

        {activeTab === "home" && (
          <div className="space-y-6">
            <section className="w-full py-5 border-y border-slate-800/70 flex flex-col items-center text-center gap-2">
              {homeConfig.badge && (
                <p className="text-[11px] uppercase tracking-[0.28em] text-amber-400 font-bold">
                  {homeConfig.badge}
                </p>
              )}
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-white">
                {displaySiteName}
              </h1>
              {homeConfig.siteMotto && (
                <p className="text-sm md:text-base text-amber-200/90 font-medium">
                  {homeConfig.siteMotto}
                </p>
              )}
              {homeConfig.pinnedNotice && (
                <p className="text-xs text-slate-400 inline-flex items-center gap-1.5 pt-0.5">
                  <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{homeConfig.pinnedNotice}</span>
                </p>
              )}
            </section>

            {activeSlide && (
              <section className="rounded-3xl bg-[#0E1525] p-3 md:p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] uppercase tracking-[0.22em] text-amber-400 font-bold">
                    {homeConfig.slidesEyebrow || "VİTRİN AKIŞI"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {homeSlides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIndex(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === slideIndex ? "w-6 bg-amber-400" : "w-2 bg-slate-700"
                        }`}
                        aria-label={`Slayt ${idx + 1}`}
                      />
                    ))}
                    <button onClick={() => setSlideIndex((i) => (i - 1 + homeSlides.length) % homeSlides.length)} className={`p-1.5 rounded-lg bg-slate-900 ${btnAnim}`}>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button onClick={() => setSlideIndex((i) => (i + 1) % homeSlides.length)} className={`p-1.5 rounded-lg bg-slate-900 ${btnAnim}`}>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div
                  onClick={() => setActiveTab(activeSlide.linkTab || "tournaments")}
                  className={`relative h-64 md:h-80 rounded-2xl overflow-hidden ${btnAnim}`}
                >
                  <img
                    key={activeSlide.id + "_" + slideIndex}
                    src={activeSlide.imageUrl}
                    alt=""
                    className="w-full h-full object-cover slide-smooth"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/65 to-transparent p-5 flex items-end justify-between gap-3">
                    <p className="font-bold text-base md:text-lg text-white">{activeSlide.title}</p>
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-amber-400/20 text-amber-200 flex items-center gap-1 shrink-0">
                      <ExternalLink className="w-3.5 h-3.5" /> Git
                    </span>
                  </div>
                </div>
              </section>
            )}

            <section className="flex flex-col lg:flex-row justify-between gap-5 items-start">
              <aside className="w-full lg:w-[340px] xl:w-[380px] shrink-0 rounded-3xl bg-[#0E1525] p-4 space-y-3 lg:sticky lg:top-20">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">Lig Tablosu</p>
                    <h2 className="text-base font-black text-white flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-amber-400" /> Genel Sıralama
                    </h2>
                  </div>
                  <button
                    onClick={() => openArchivedTournamentInTeams("overall")}
                    className={`text-[11px] px-2.5 py-1 rounded-lg bg-amber-400/15 text-amber-200 font-semibold ${btnAnim}`}
                  >
                    Arşiv
                  </button>
                </div>

                {overallTeamStandings.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">Henüz tamamlanmış turnuva puanı bulunmuyor.</p>
                ) : (
                  <div className="space-y-1.5 max-h-[780px] overflow-y-auto pr-1">
                    {overallTeamStandings.map((row, idx) => (
                      <div
                        key={row.teamId}
                        onClick={() => openTeamPage(row.teamId)}
                        className={`flex items-center justify-between gap-2.5 bg-slate-950/90 rounded-xl px-3 py-2.5 ${btnAnim}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md font-black text-[11px] flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? "bg-amber-400 text-slate-950"
                                : idx === 1
                                ? "bg-slate-300 text-slate-950"
                                : idx === 2
                                ? "bg-amber-700 text-amber-100"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <img
                            src={row.teamLogo || makeAvatar(row.teamName)}
                            alt=""
                            className="w-8 h-8 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-xs truncate">{row.teamName}</p>
                            <p className="text-[10px] text-slate-400">{row.kills} Kill · {row.tournamentsPlayed} Turnuva</p>
                          </div>
                        </div>
                        <span className="text-xs font-black text-amber-300 shrink-0">{row.points} P</span>
                      </div>
                    ))}
                  </div>
                )}
              </aside>

              <aside className="w-full lg:w-[340px] xl:w-[380px] shrink-0 rounded-3xl bg-[#0E1525] p-4 space-y-3 lg:sticky lg:top-20 lg:ml-auto">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-sky-400 font-bold">Canlı Akış</p>
                    <h2 className="text-base font-black text-white">Güncel İlanlar</h2>
                  </div>
                  <button
                    onClick={() => setActiveTab("market")}
                    className={`text-[11px] px-2.5 py-1 rounded-lg bg-slate-900 text-slate-200 font-semibold ${btnAnim}`}
                  >
                    Daha Fazla
                  </button>
                </div>

                {sortedPosts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">Henüz yayınlanmış ilan yok.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                    {sortedPosts.map((post) => renderListingCard(post, true))}
                  </div>
                )}
              </aside>
            </section>

            {homeConfig.heroImageUrl && (
              <section className="rounded-3xl bg-[#0E1525] overflow-hidden">
                <div className="grid md:grid-cols-2 gap-6 p-6 items-center">
                  <div className="space-y-2">
                    <h2 className="text-xl font-black">{homeConfig.title}</h2>
                    <p className="text-sm text-slate-300">{homeConfig.subtitle}</p>
                  </div>
                  <div className="h-52 rounded-2xl overflow-hidden">
                    <img src={homeConfig.heroImageUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === "friends" && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <input value={playerSearch} onChange={(e) => setPlayerSearch(e.target.value)} placeholder="Kullanıcı ara..." className="px-3.5 py-2 rounded-xl bg-slate-900 text-sm flex-1 min-w-[200px]" />
              {["ALL", "PS5", "Xbox"].map((p) => (
                <button key={p} onClick={() => setPlayerPlatformFilter(p)} className={`px-3 py-2 rounded-xl text-xs ${playerPlatformFilter === p ? "bg-amber-400/20 text-amber-300" : "bg-slate-900"} ${btnAnim}`}>
                  {p === "ALL" ? "Tümü" : p}
                </button>
              ))}
            </div>

            <section className="space-y-3">
              <h2 className="text-base font-black text-amber-300 flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-400 fill-rose-400" /> Arkadaşlarım ({friendUsers.length})
              </h2>
              {friendUsers.length === 0 ? (
                <div className="bg-[#0E1525] rounded-2xl p-5 text-xs text-slate-400">
                  Henüz arkadaşın yok. Aşağıdaki önerilerden oyuncu ekleyebilirsin.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {friendUsers.map(renderFriendCard)}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-slate-100 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-400" /> Arkadaş Önerileri
                </h2>
                <button
                  type="button"
                  onClick={() => setSuggestionSeed(Math.random())}
                  className={`px-3 py-1.5 rounded-xl bg-slate-900 text-xs text-amber-300 flex items-center gap-1.5 ${btnAnim}`}
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Yenile
                </button>
              </div>
              {suggestedUsers.length === 0 ? (
                <p className="text-xs text-slate-400">Önerilecek kullanıcı bulunamadı.</p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {suggestedUsers.map(renderFriendCard)}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "playerDetail" && inspectedUser && (
          <div className="space-y-5">
            <button
              onClick={() => setActiveTab(returnTab || "friends")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-xs text-slate-200 ${btnAnim}`}
            >
              <ArrowLeft className="w-4 h-4" /> Geri Dön
            </button>

            <section className="bg-[#0E1525] rounded-3xl overflow-hidden">
              <div className="h-44 md:h-56 bg-gradient-to-r from-slate-900 via-[#152036] to-amber-950/30 relative">
                {inspectedUser.bannerUrl && (
                  <img src={inspectedUser.bannerUrl} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="p-6 md:px-8 -mt-12 relative space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <img
                      src={inspectedUser.avatarUrl || makeAvatar(inspectedUser.gamerTag)}
                      alt=""
                      className="w-24 h-24 rounded-2xl object-cover bg-slate-900"
                    />
                    <div className="pb-1">
                      <h1 className="text-2xl font-black flex items-center gap-2">
                        <span>{inspectedUser.gamerTag || fallbackTagFromUid(inspectedUser.id)}</span>
                        {isUserAdmin(inspectedUser) && (
                          <AdminVerifiedBadge styleType={inspectedUser.adminBadgeStyle || "blue"} size={22} />
                        )}
                      </h1>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-300">
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/15 text-amber-300 font-semibold flex items-center gap-1.5">
                          <ConsoleLogo platform={inspectedUser.platform || "PS5"} size={15} />
                          <span>{inspectedUser.platform || "PS5"}</span>
                        </span>
                        {isUserAdmin(inspectedUser) && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-sky-500/15 text-sky-200 font-semibold">
                            Onaylı Admin
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {user && inspectedUser.id !== user.uid && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => openDmWith(inspectedUser.id)}
                        className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 ${btnAnim}`}
                      >
                        <MessageSquare className="w-4 h-4" /> DM Gönder
                      </button>
                      <button
                        onClick={() => toggleFriend(inspectedUser.id)}
                        className={`px-3.5 py-2 rounded-xl bg-slate-900 text-xs flex items-center gap-1.5 ${btnAnim}`}
                      >
                        <Heart className={`w-4 h-4 ${myFriends.includes(inspectedUser.id) ? "text-rose-400 fill-rose-400" : ""}`} />
                        {myFriends.includes(inspectedUser.id) ? "Arkadaş" : "Arkadaş Ekle"}
                      </button>
                      {isCaptain && !teams.some((t) => t.members?.includes(inspectedUser.id)) && (
                        <button
                          onClick={() => invitePlayerToTeam(inspectedUser.id, inspectedUser.gamerTag)}
                          className={`px-3.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-200 text-xs flex items-center gap-1.5 ${btnAnim}`}
                        >
                          <UserPlus className="w-4 h-4" /> Takıma Davet Et
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid md:grid-cols-3 gap-4 pt-2">
                  <div className="md:col-span-2 bg-slate-950/90 rounded-2xl p-4 space-y-2">
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Biyografi</h2>
                    <p className="text-sm text-slate-200 whitespace-pre-line">
                      {inspectedUser.bio || "Henüz biyografi eklenmemiş."}
                    </p>
                  </div>

                  <div className="bg-slate-950/90 rounded-2xl p-4 space-y-2.5">
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Takım Bilgisi</h2>
                    {(() => {
                      const uTeam = teams.find((t) => t.members?.includes(inspectedUser.id));
                      if (!uTeam) {
                        return <p className="text-xs text-slate-400">Şu an bir takımda değil.</p>;
                      }
                      return (
                        <div
                          onClick={() => openTeamPage(uTeam.id)}
                          className={`flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/90 ${btnAnim}`}
                        >
                          <img src={uTeam.logoUrl || makeAvatar(uTeam.name)} alt="" className="w-11 h-11 rounded-xl object-cover" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-amber-300 truncate">{uTeam.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {uTeam.captainId === inspectedUser.id ? "Kaptan" : "Üye"} · {(uTeam.members || []).length} Kişi
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {normalizeAwards(inspectedUser.awards).length > 0 && (
                  <div className="bg-slate-950/90 rounded-2xl p-4 space-y-3">
                    <h2 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Award className="w-4 h-4" /> Ödüller ve Rozetler
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {normalizeAwards(inspectedUser.awards).map((a) => (
                        <div key={a.id} className="flex items-center gap-2 bg-slate-900 px-3 py-2 rounded-xl text-xs text-amber-100">
                          {a.logoUrl && <img src={a.logoUrl} alt="" className="w-5 h-5 rounded object-cover" />}
                          <span>{a.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === "teams" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-black text-white">Takımlar & Sıralama Merkezi</h1>
                <p className="text-xs text-slate-400">
                  Genel puan durumu, biten turnuvaların arşivi ve kayıtlı takımlar.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setTeamsSubTab("standings")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    teamsSubTab === "standings"
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-900 text-slate-200"
                  } ${btnAnim}`}
                >
                  Sıralamalar & Arşiv
                </button>
                <button
                  onClick={() => setTeamsSubTab("roster")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    teamsSubTab === "roster"
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-900 text-slate-200"
                  } ${btnAnim}`}
                >
                  Takımlar ({teams.length})
                </button>
              </div>
            </div>

            {teamsSubTab === "standings" ? (
              <div className="space-y-5">
                <section className="bg-[#0E1525] rounded-3xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1.5">
                        <Archive className="w-3.5 h-3.5" /> Puan & Turnuva Arşivi
                      </p>
                      <h2 className="text-xl font-black text-white">
                        {selectedArchiveTournamentId === "overall" || !activeArchiveTournament
                          ? "Genel Takım Sıralaması"
                          : `${activeArchiveTournament.title} — Turnuva Sonuçları`}
                      </h2>
                    </div>

                    <select
                      value={selectedArchiveTournamentId}
                      onChange={(e) => setSelectedArchiveTournamentId(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-950 text-xs font-semibold text-amber-200"
                    >
                      <option value="overall">Genel Sıralama (Tüm Turnuvalar Toplamı)</option>
                      {completedTournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} (Tamamlandı)
                        </option>
                      ))}
                    </select>
                  </div>

                  {archiveTableRows.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">Bu görünümde gösterilecek puan kaydı yok.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="text-xs text-slate-400 uppercase">
                          <tr>
                            <th className="py-3 px-3">#</th>
                            <th className="py-3 px-3">Takım</th>
                            {selectedArchiveTournamentId === "overall" && (
                              <th className="py-3 px-3 text-center">Turnuva</th>
                            )}
                            <th className="py-3 px-3 text-right">Kill</th>
                            <th className="py-3 px-3 text-right">Puan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                          {archiveTableRows.map((row, idx) => (
                            <tr
                              key={row.teamId || idx}
                              onClick={() => row.teamId && openTeamPage(row.teamId)}
                              className={`hover:bg-slate-900/70 ${btnAnim}`}
                            >
                              <td className="py-3 px-3 font-black text-amber-400">{idx + 1}.</td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={row.teamLogo || makeAvatar(row.teamName)}
                                    alt=""
                                    className="w-9 h-9 rounded-xl object-cover shrink-0"
                                  />
                                  <span className="font-bold text-white">{row.teamName}</span>
                                </div>
                              </td>
                              {selectedArchiveTournamentId === "overall" && (
                                <td className="py-3 px-3 text-center text-xs text-slate-300">
                                  {row.tournamentsPlayed ?? 0}
                                </td>
                              )}
                              <td className="py-3 px-3 text-right text-slate-300">{row.kills ?? 0}</td>
                              <td className="py-3 px-3 text-right font-black text-amber-300">{row.points ?? 0} P</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {recentThreeTournaments.length > 0 && (
                  <section className="grid md:grid-cols-3 gap-4">
                    {recentThreeTournaments.map((tour) => {
                      const rows = sortStandings(
                        (Array.isArray(tour.results) ? tour.results : []).map((r) => {
                          const liveTeam = teams.find((tm) => tm.id === r.teamId);
                          return {
                            teamId: r.teamId,
                            teamName: liveTeam?.name || r.teamName || "Takım",
                            teamLogo: liveTeam?.logoUrl || r.teamLogo || "",
                            points: Number(r.points || 0),
                            kills: Number(r.kills || 0),
                          };
                        })
                      );

                      return (
                        <div key={tour.id} className="bg-[#0E1525] rounded-3xl overflow-hidden flex flex-col">
                          <div
                            onClick={() => setSelectedArchiveTournamentId(tour.id)}
                            className={`relative h-28 flex items-end p-4 bg-slate-950 ${btnAnim}`}
                          >
                            {tour.imageUrl && (
                              <img
                                src={tour.imageUrl}
                                alt=""
                                className="absolute inset-0 w-full h-full object-cover opacity-55"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#0E1525] via-[#070B12]/70 to-transparent" />
                            <h3 className="relative z-10 font-black text-base text-white truncate">
                              {tour.title}
                            </h3>
                          </div>

                          <div className="p-3.5 space-y-1.5 flex-1">
                            {rows.length === 0 ? (
                              <p className="text-xs text-slate-400 py-4 text-center">Sonuç girilmemiş.</p>
                            ) : (
                              rows.map((r, idx) => (
                                <div
                                  key={r.teamId || idx}
                                  onClick={() => r.teamId && openTeamPage(r.teamId)}
                                  className={`flex items-center justify-between gap-2 bg-slate-950/90 rounded-xl px-2.5 py-2 text-xs ${btnAnim}`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="w-5 h-5 rounded bg-amber-400/15 text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">
                                      {idx + 1}
                                    </span>
                                    <img
                                      src={r.teamLogo || makeAvatar(r.teamName)}
                                      alt=""
                                      className="w-6 h-6 rounded-md object-cover shrink-0"
                                    />
                                    <span className="font-bold text-white truncate">{r.teamName}</span>
                                  </div>
                                  <span className="font-black text-amber-300 shrink-0">
                                    {r.points} P <span className="text-[10px] text-slate-400 font-normal">({r.kills}K)</span>
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </section>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {user && !myTeam && (
                  <form onSubmit={createTeam} className="bg-[#0E1525] rounded-2xl p-4 flex flex-wrap gap-2">
                    <input value={newTeamName} onChange={(e) => setNewTeamName(e.target.value)} placeholder="Yeni takım adı" className="px-3 py-2 rounded-xl bg-slate-950 text-sm flex-1 min-w-[180px]" />
                    <input value={newTeamBio} onChange={(e) => setNewTeamBio(e.target.value)} placeholder="Açıklama" className="px-3 py-2 rounded-xl bg-slate-950 text-sm flex-1 min-w-[180px]" />
                    <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs flex items-center gap-1 ${btnAnim}`}>
                      <Upload className="w-3.5 h-3.5" /> Logo
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, setNewTeamLogoData, 320)} />
                    </label>
                    <button disabled={busy} className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 ${btnAnim}`}>
                      <Plus className="w-4 h-4" /> Kur
                    </button>
                  </form>
                )}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {teams.map((t) => (
                    <div key={t.id} className="bg-[#0E1525] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <img src={t.logoUrl || makeAvatar(t.name)} alt="" className="w-12 h-12 rounded-xl object-cover" />
                        <div>
                          <p className="font-bold text-sm">{t.name}</p>
                          <p className="text-xs text-slate-400">{(t.members || []).length} Üye</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300">{t.bio}</p>
                      <div className="flex gap-2">
                        <button onClick={() => openTeamPage(t.id)} className={`px-2.5 py-1.5 rounded-xl bg-slate-900 text-xs flex items-center gap-1 ${btnAnim}`}>
                          <Eye className="w-3.5 h-3.5" /> İncele
                        </button>
                        {user && !myTeam && (
                          <button onClick={() => joinTeam(t)} className={`px-2.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-200 text-xs ${btnAnim}`}>
                            Katıl
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "teamDetail" && inspectedTeam && (
          <div className="space-y-5">
            <button
              onClick={() => setActiveTab(returnTab || "teams")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-xs text-slate-200 ${btnAnim}`}
            >
              <ArrowLeft className="w-4 h-4" /> Geri Dön
            </button>

            <section className="bg-[#0E1525] rounded-3xl p-6 md:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={inspectedTeam.logoUrl || makeAvatar(inspectedTeam.name)}
                    alt=""
                    className="w-20 h-20 rounded-2xl object-cover"
                  />
                  <div>
                    <h1 className="text-2xl font-black">{inspectedTeam.name}</h1>
                    <p className="text-xs text-slate-400 mt-1">
                      Kaptan:{" "}
                      <button onClick={() => openUserPage(inspectedTeam.captainId)} className="text-amber-300 font-semibold hover:underline">
                        {inspectedTeam.captainTag || fallbackTagFromUid(inspectedTeam.captainId)}
                      </button>{" "}
                      · {(inspectedTeam.members || []).length} Oyuncu
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {user && inspectedTeam.captainId && inspectedTeam.captainId !== user.uid && (
                    <button
                      onClick={() => openDmWith(inspectedTeam.captainId)}
                      className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 ${btnAnim}`}
                    >
                      <MessageSquare className="w-4 h-4" /> Kaptana DM
                    </button>
                  )}
                  {user && !myTeam && (
                    <button
                      onClick={() => joinTeam(inspectedTeam)}
                      className={`px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-200 font-semibold text-xs ${btnAnim}`}
                    >
                      Takıma Katıl
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      onClick={() => deleteTeam(inspectedTeam)}
                      className={`px-3.5 py-2 rounded-xl bg-red-600/20 text-red-200 text-xs ${btnAnim}`}
                    >
                      Takımı Sil
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-slate-950 rounded-2xl p-4 space-y-1.5">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Takım Hakkında</h2>
                <p className="text-sm text-slate-200 whitespace-pre-line">
                  {inspectedTeam.bio || "Rekabetçi PUBG Konsol kadrosu."}
                </p>
              </div>

              <div className="space-y-2.5">
                <h2 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  Kadro Listesi ({(inspectedTeam.members || []).length})
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {(inspectedTeam.members || []).map((mid) => {
                    const mem = users.find((u) => u.id === mid);
                    const tag = mem?.gamerTag || fallbackTagFromUid(mid);
                    const isCap = mid === inspectedTeam.captainId;
                    return (
                      <div
                        key={mid}
                        onClick={() => openUserPage(mid)}
                        className={`flex items-center justify-between bg-slate-950 rounded-2xl px-4 py-3 ${btnAnim}`}
                      >
                        <div className="flex items-center gap-3">
                          <img src={mem?.avatarUrl || makeAvatar(tag)} alt="" className="w-10 h-10 rounded-xl object-cover" />
                          <div>
                            <p className="text-sm font-bold flex items-center gap-1.5">
                              {isCap && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                              <span>{tag}</span>
                              {mem && isUserAdmin(mem) && (
                                <AdminVerifiedBadge styleType={mem.adminBadgeStyle || "blue"} size={15} />
                              )}
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1">
                              <span>{isCap ? "Takım Kaptanı" : "Oyuncu"}</span>
                              <span>·</span>
                              <ConsoleLogo platform={mem?.platform || "PS5"} size={13} />
                              <span>{mem?.platform || "PS5"}</span>
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-amber-300">Profil →</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === "myteam" && myTeam && (
          <div className="bg-[#0E1525] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src={myTeam.logoUrl || makeAvatar(myTeam.name)} alt="" className="w-14 h-14 rounded-2xl object-cover" />
                <div>
                  <h2 className="text-xl font-bold">{myTeam.name}</h2>
                  <p className="text-xs text-slate-400">{myTeam.bio}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {isCaptain ? (
                  <button onClick={() => deleteTeam(myTeam)} className={`px-3 py-2 rounded-xl bg-red-600/20 text-red-200 text-xs ${btnAnim}`}>
                    Takımı Sil
                  </button>
                ) : (
                  <button onClick={leaveTeam} className={`px-3 py-2 rounded-xl bg-red-600/20 text-red-200 text-xs ${btnAnim}`}>
                    Ayrıl
                  </button>
                )}
              </div>
            </div>

            {isCaptain && (
              <form onSubmit={saveTeamSettings} className="bg-slate-950 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">Takımı Düzenle</h3>
                  <span className="text-[11px] text-slate-400">
                    {canChangeTeamIdentity
                      ? "İsim ve logo değişikliği aktif (haftada 1)"
                      : `İsim/logo hakkı ${remainingIdentityDays} gün sonra açılır`}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    value={teamEditName}
                    onChange={(e) => setTeamEditName(e.target.value)}
                    disabled={!canChangeTeamIdentity}
                    placeholder="Takım adı"
                    className="px-3 py-2 rounded-xl bg-slate-900 text-sm disabled:opacity-50"
                  />
                  <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs flex items-center gap-2 ${canChangeTeamIdentity ? "cursor-pointer" : "opacity-50 cursor-not-allowed"} ${btnAnim}`}>
                    <Upload className="w-3.5 h-3.5" /> {teamEditLogo ? "Logo Seçildi" : "Logo Değiştir"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={!canChangeTeamIdentity}
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setTeamEditLogo, 320)}
                    />
                  </label>
                </div>
                <textarea
                  value={teamEditBio}
                  onChange={(e) => setTeamEditBio(e.target.value)}
                  placeholder="Takım açıklaması (istediğin zaman değiştirebilirsin)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 text-sm"
                />
                <button disabled={busy} className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 ${btnAnim}`}>
                  <Save className="w-4 h-4" /> Kaydet
                </button>
              </form>
            )}

            {isCaptain && myTeamApplications.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-amber-300">Bekleyen İlan Başvuruları</h3>
                {myTeamApplications.map((app) => (
                  <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 rounded-xl px-3.5 py-2.5 text-xs">
                    <div>
                      <button onClick={() => openUserPage(app.applicantId)} className="font-bold text-white hover:text-amber-300">
                        {app.applicantTag}
                      </button>
                      <span className="text-slate-400"> · {app.postTitle}</span>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => openDmWith(app.applicantId)} className={`px-2.5 py-1 rounded bg-slate-800 text-slate-200 ${btnAnim}`}>DM</button>
                      <button onClick={() => decidePostApplication(app, true)} className={`px-2.5 py-1 rounded bg-emerald-600 text-white ${btnAnim}`}>Onayla</button>
                      <button onClick={() => decidePostApplication(app, false)} className={`px-2.5 py-1 rounded bg-red-600 text-white ${btnAnim}`}>Reddet</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400">Kadro</h3>
              {(myTeam.members || []).map((mid) => {
                const mem = users.find((u) => u.id === mid);
                const tag = mem?.gamerTag || fallbackTagFromUid(mid);
                return (
                  <div key={mid} className="flex items-center justify-between bg-slate-950 rounded-xl px-3 py-2 text-xs">
                    <button onClick={() => openUserPage(mid)} className="flex items-center gap-1.5 hover:text-amber-300">
                      {mid === myTeam.captainId && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                      <span>{tag}</span>
                      {mem && isUserAdmin(mem) && (
                        <AdminVerifiedBadge styleType={mem.adminBadgeStyle || "blue"} size={14} />
                      )}
                    </button>
                    {isCaptain && mid !== user?.uid && (
                      <button onClick={() => kickMember(mid)} className={`text-red-300 flex items-center gap-1 ${btnAnim}`}>
                        <UserMinus className="w-3.5 h-3.5" /> Çıkar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "market" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {[
                  { id: "ALL", label: "Tümü" },
                  { id: "PINNED", label: "Sabitli" },
                  { id: "LFT", label: "Takım Arıyorum" },
                  { id: "LFP", label: "Oyuncu Arıyorum" },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setMarketFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs ${
                      marketFilter === f.id
                        ? "bg-amber-400/20 text-amber-300"
                        : "bg-slate-900 text-slate-300"
                    } ${btnAnim}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {isAdmin && (
                <span className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-200 font-semibold">
                  Admin Kontrolü Aktif
                </span>
              )}
            </div>

            {user && (
              myActivePosts.length > 0 && !isAdmin ? (
                <div className="bg-[#0E1525] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <p className="text-slate-300">
                    Zaten aktif bir ilanınız var (<strong className="text-amber-300">{myActivePosts[0].title}</strong>). Yeni ilan açmak için mevcut ilanınızı silin.
                  </p>
                  <button
                    onClick={() => deletePost(myActivePosts[0].id)}
                    className={`px-3 py-1.5 rounded-xl bg-red-500/20 text-red-200 font-semibold flex items-center gap-1 ${btnAnim}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> İlanı Sil
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!postTitle.trim()) return;
                    if (myActivePosts.length > 0 && !isAdmin) {
                      return notify("Aynı anda yalnızca 1 ilan paylaşabilirsin.", "err");
                    }
                    if (postType === "lfp" && !isCaptain) {
                      return notify("Oyuncu arama ilanını sadece takım kaptanları açabilir.", "err");
                    }
                    const tag = currentProfile?.gamerTag || fallbackTagFromUid(user.uid);
                    await addDoc(collection(db, "posts"), {
                      type: postType,
                      platform: currentProfile?.platform || "PS5",
                      title: postTitle.trim(),
                      desc: postDesc.trim(),
                      authorId: user.uid,
                      authorTag: tag,
                      authorAvatar: currentProfile?.avatarUrl || "",
                      teamId: postType === "lfp" ? myTeam?.id || null : null,
                      teamName: postType === "lfp" ? myTeam?.name || "" : "",
                      teamLogo: postType === "lfp" ? sanitizeLogoForDoc(myTeam?.logoUrl) : "",
                      pinned: false,
                      createdAt: Date.now(),
                    });
                    setPostTitle("");
                    setPostDesc("");
                    notify("İlan yayınlandı.");
                  }}
                  className="bg-[#0E1525] rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={postType} onChange={(e) => setPostType(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-950 text-xs">
                      <option value="lft">Takım Arıyorum</option>
                      {isCaptain && <option value="lfp">Oyuncu Arıyorum</option>}
                    </select>
                    <ConsoleLogo platform={currentProfile?.platform || "PS5"} size={22} />
                    <input value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="İlan başlığı" className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                  </div>
                  <input value={postDesc} onChange={(e) => setPostDesc(e.target.value)} placeholder="Detay / saat" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                  <button className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs ${btnAnim}`}>İlan Yayınla</button>
                </form>
              )
            )}

            <div className="space-y-3">
              {sortedPosts.map((post) => renderListingCard(post, false))}
            </div>
          </div>
        )}

        {activeTab === "tournaments" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-black text-white">Aktif & Yaklaşan Turnuvalar</h1>
                <p className="text-xs text-slate-400">
                  Tamamlanan turnuvalar buradan düşer; sonuçlarını Takımlar sekmesindeki arşivden inceleyebilirsin.
                </p>
              </div>
              {completedTournaments.length > 0 && (
                <button
                  onClick={() => openArchivedTournamentInTeams(completedTournaments[0].id)}
                  className={`px-3.5 py-2 rounded-xl bg-amber-400/15 text-amber-200 text-xs font-bold flex items-center gap-1.5 ${btnAnim}`}
                >
                  <Archive className="w-3.5 h-3.5" /> Biten Turnuvalar ({completedTournaments.length})
                </button>
              )}
            </div>

            {activeTournaments.length === 0 ? (
              <div className="bg-[#0E1525] rounded-2xl p-8 text-center space-y-2">
                <p className="text-sm font-bold text-slate-200">Şu an aktif veya yaklaşan turnuva yok.</p>
                <p className="text-xs text-slate-400">Geçmiş sonuçlar için Takımlar → Sıralamalar & Arşiv bölümüne bakabilirsin.</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {activeTournaments.map((t) => {
                  const approvedTeams = Array.isArray(t.approvedTeams) ? t.approvedTeams : [];
                  const isApproved = !!(myTeam && approvedTeams.some((item) => item.teamId === myTeam.id));
                  const pendingReg = myTeam
                    ? registrations.find((r) => r.tournamentId === t.id && r.teamId === myTeam.id && (!r.status || r.status === "pending"))
                    : null;
                  const closed = isRegistrationClosed(t);

                  return (
                    <div key={t.id} className="bg-[#0E1525] rounded-2xl overflow-hidden flex flex-col">
                      {t.imageUrl && <PosterFadeImage src={t.imageUrl} className="w-full h-48 object-cover" />}
                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-bold text-base">{t.title}</h3>
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 ${
                                closed
                                  ? "bg-rose-500/15 text-rose-200"
                                  : "bg-sky-500/15 text-sky-200"
                              }`}
                            >
                              {closed ? "Kayıt Kapalı" : "Kayıt Açık"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                            <span>{t.date}</span>
                            {t.registrationDeadline && (
                              <span className="text-amber-300 inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Son Kayıt: {t.registrationDeadline}
                              </span>
                            )}
                            <span>· {t.prize} · {approvedTeams.length} Takım</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button onClick={() => openTournamentPage(t)} className={`px-3 py-1.5 rounded-xl bg-slate-900 text-xs ${btnAnim}`}>
                            Detay
                          </button>
                          {isApproved ? (
                            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-200 text-xs font-semibold flex items-center gap-1">
                              <CheckCircle className="w-3.5 h-3.5" /> Onaylandı
                            </span>
                          ) : pendingReg ? (
                            <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-200 text-xs font-semibold">
                              Başvuru Beklemede
                            </span>
                          ) : closed ? (
                            <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-slate-400 text-xs">
                              Kayıtlar Kapalı
                            </span>
                          ) : isCaptain ? (
                            <button onClick={() => registerForTournament(t)} className={`px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs ${btnAnim}`}>
                              Başvur
                            </button>
                          ) : null}
                          {isAdmin && (
                            <>
                              <button
                                onClick={() => toggleTournamentMode(t)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                                  closed
                                    ? "bg-sky-500/20 text-sky-200"
                                    : "bg-slate-900 text-slate-200"
                                } ${btnAnim}`}
                              >
                                {closed ? "Kaydı Aç" : "Kaydı Kapat"}
                              </button>
                              <button
                                onClick={() => openScoringModal(t)}
                                className={`px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-200 text-xs font-semibold flex items-center gap-1 ${btnAnim}`}
                              >
                                <Flag className="w-3.5 h-3.5" /> Turnuvayı Bitir
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "tournamentDetail" && inspectedTournament && (() => {
          const approvedTeams = Array.isArray(inspectedTournament.approvedTeams) ? inspectedTournament.approvedTeams : [];
          const results = sortStandings(Array.isArray(inspectedTournament.results) ? inspectedTournament.results : []);
          const isFinished = inspectedTournament.status === "finished";
          const isApproved = !!(myTeam && approvedTeams.some((item) => item.teamId === myTeam.id));
          const pendingReg = myTeam
            ? registrations.find((r) => r.tournamentId === inspectedTournament.id && r.teamId === myTeam.id && (!r.status || r.status === "pending"))
            : null;
          const closed = isRegistrationClosed(inspectedTournament);

          if (isFinished) {
            return (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => openArchivedTournamentInTeams(inspectedTournament.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-xs text-slate-200 ${btnAnim}`}
                  >
                    <ArrowLeft className="w-4 h-4" /> Takımlar Arşivinde Gör
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => openScoringModal(inspectedTournament)}
                      className={`px-3.5 py-1.5 rounded-xl bg-rose-500/20 text-rose-200 text-xs font-semibold flex items-center gap-1.5 ${btnAnim}`}
                    >
                      <Flag className="w-3.5 h-3.5" /> Puan Düzenle
                    </button>
                  )}
                </div>

                <section className="bg-[#0E1525] rounded-3xl p-6 md:p-8 space-y-4">
                  <h1 className="text-xl md:text-2xl font-black text-amber-300 flex items-center gap-2">
                    <Trophy className="w-5 h-5" /> {inspectedTournament.title} — Turnuva Sonuçları
                  </h1>
                  {results.length === 0 ? (
                    <p className="text-xs text-slate-400">Sonuç tablosu bulunmuyor.</p>
                  ) : (
                    <div className="space-y-2">
                      {results.map((r, idx) => {
                        const liveTeam = teams.find((x) => x.id === r.teamId);
                        const logo = liveTeam?.logoUrl || r.teamLogo || makeAvatar(liveTeam?.name || r.teamName);
                        return (
                          <div
                            key={r.teamId}
                            onClick={() => openTeamPage(r.teamId)}
                            className={`flex items-center justify-between bg-slate-950 rounded-2xl px-4 py-3 ${btnAnim}`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                                {idx + 1}.
                              </span>
                              <img src={logo} alt="" className="w-9 h-9 rounded-xl object-cover shrink-0" />
                              <span className="font-bold text-sm truncate">{liveTeam?.name || r.teamName}</span>
                            </div>
                            <div className="flex items-baseline gap-2 shrink-0">
                              <span className="text-base font-black text-amber-300">{r.points} P</span>
                              <span className="text-[11px] text-slate-400">({r.kills} Kill)</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            );
          }

          return (
            <div className="space-y-5">
              <button
                onClick={() => setActiveTab(returnTab || "tournaments")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-xs text-slate-200 ${btnAnim}`}
              >
                <ArrowLeft className="w-4 h-4" /> Turnuvalara Dön
              </button>

              <section className="bg-[#0E1525] rounded-3xl overflow-hidden">
                {inspectedTournament.imageUrl && (
                  <PosterFadeImage src={inspectedTournament.imageUrl} className="w-full h-64 md:h-80 object-cover" />
                )}

                <div className="p-6 md:p-8 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      {closed && (
                        <span className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-rose-500/15 text-rose-200 font-semibold">
                          Kayıtlar Kapalı
                        </span>
                      )}
                      {isApproved && (
                        <span className="inline-flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-200 font-semibold">
                          <CheckCircle className="w-3.5 h-3.5" /> Takımınız Onaylandı
                        </span>
                      )}
                      <h1 className="text-2xl md:text-3xl font-black">{inspectedTournament.title}</h1>
                      <p className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                        <span>{inspectedTournament.date}</span>
                        {inspectedTournament.registrationDeadline && (
                          <span className="text-amber-300 font-semibold">
                            · Son Kayıt: {inspectedTournament.registrationDeadline}
                          </span>
                        )}
                        <span>· Ödül: <strong className="text-amber-300">{inspectedTournament.prize}</strong> · {approvedTeams.length} Takım</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!isApproved && !pendingReg && !closed && isCaptain && (
                        <button
                          onClick={() => registerForTournament(inspectedTournament)}
                          className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs ${btnAnim}`}
                        >
                          Turnuvaya Başvur
                        </button>
                      )}
                      {pendingReg && (
                        <span className="px-4 py-2 rounded-xl bg-amber-500/15 text-amber-200 text-xs font-semibold">
                          Başvuru Beklemede
                        </span>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => toggleTournamentMode(inspectedTournament)}
                            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                              closed
                                ? "bg-sky-500/20 text-sky-200"
                                : "bg-slate-900 text-slate-200"
                            } ${btnAnim}`}
                          >
                            {closed ? "Kayıtları Aç" : "Kayıtları Kapat"}
                          </button>
                          <button
                            onClick={() => openScoringModal(inspectedTournament)}
                            className={`px-4 py-2 rounded-xl bg-rose-500/20 text-rose-200 font-semibold text-xs flex items-center gap-1.5 ${btnAnim}`}
                          >
                            <Flag className="w-4 h-4" /> Turnuvayı Bitir
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {inspectedTournament.rules && (
                    <div className="bg-slate-950 rounded-2xl p-4 space-y-1.5">
                      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Turnuva Kuralları</h2>
                      <p className="text-sm text-slate-200 whitespace-pre-line">{inspectedTournament.rules}</p>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <h2 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                      Onaylanan Takımlar ({approvedTeams.length})
                    </h2>
                    {approvedTeams.length === 0 ? (
                      <p className="text-xs text-slate-400">Henüz onaylanan takım yok.</p>
                    ) : (
                      approvedTeams.map((item, idx) => {
                        const liveTeam = teams.find((x) => x.id === item.teamId);
                        const logo = liveTeam?.logoUrl || item.teamLogo || makeAvatar(liveTeam?.name || item.teamName);
                        return (
                          <div key={item.teamId} className="flex items-center justify-between bg-slate-950 rounded-2xl px-4 py-3 text-xs">
                            <div
                              onClick={() => openTeamPage(item.teamId)}
                              className={`flex items-center gap-3 ${btnAnim}`}
                            >
                              <span className="w-7 h-7 rounded-lg bg-amber-400/15 text-amber-300 font-black flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <img src={logo} alt="" className="w-8 h-8 rounded-lg object-cover" />
                              <span className="font-bold text-sm text-white">{liveTeam?.name || item.teamName}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>
            </div>
          );
        })()}

        {activeTab === "news" && (
          <div className="grid sm:grid-cols-2 gap-4">
            {news.map((n) => (
              <div key={n.id} onClick={() => setSelectedNewsId(n.id)} className={`bg-[#0E1525] rounded-2xl overflow-hidden ${btnAnim}`}>
                {n.imageUrl && <img src={n.imageUrl} alt="" className="w-full h-44 object-cover" />}
                <div className="p-4 space-y-1">
                  <h3 className="font-bold text-sm">{n.title}</h3>
                  <p className="text-xs text-slate-300 line-clamp-2">{n.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "chat" && (
          <div className="bg-[#0B111E] rounded-2xl overflow-hidden flex flex-col h-[560px]">
            <div className="p-3 bg-[#0E1525] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {[
                  { id: "dm", label: "Özel DM", badge: unreadDmCount },
                  ...(myTeam ? [{ id: "team", label: "Takım" }] : []),
                ].map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setChatChannel(ch.id)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs ${
                      chatChannel === ch.id
                        ? "bg-amber-400/20 text-amber-300 font-semibold"
                        : "bg-slate-900 text-slate-300"
                    } ${btnAnim}`}
                  >
                    {ch.label}
                    {ch.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                        +{ch.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {chatChannel === "dm" && (
                  <div className="flex items-center gap-2">
                    {dmPeerProfile && (
                      <img
                        src={dmPeerProfile.avatarUrl || makeAvatar(dmPeerProfile.gamerTag)}
                        alt=""
                        className="w-7 h-7 rounded-full object-cover"
                      />
                    )}
                    <select value={dmPeerId} onChange={(e) => setDmPeerId(e.target.value)} className="px-3 py-1.5 rounded-xl bg-slate-950 text-xs">
                      <option value="">Kişi seçin...</option>
                      {users.filter((u) => u.id !== user?.uid && !u.banned).map((u) => {
                        const peerUnread = dmMessages.filter(
                          (m) =>
                            m.senderId === u.id &&
                            (m.createdAt || 0) > (dmSeenMap[`${user?.uid}__${dmThreadKey(user?.uid || "", u.id)}`] || 0)
                        ).length;
                        return (
                          <option key={u.id} value={u.id}>
                            {u.gamerTag || fallbackTagFromUid(u.id)}{peerUnread > 0 ? ` (+${peerUnread})` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {user && (
                  <button
                    type="button"
                    onClick={clearMyChatScreen}
                    className={`px-2.5 py-1.5 rounded-xl text-xs bg-slate-900 text-slate-300 hover:text-amber-300 flex items-center gap-1 ${btnAnim}`}
                    title="Sadece kendi ekranında sohbeti temizle"
                  >
                    <Eraser className="w-3.5 h-3.5" /> Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#070B12]">
              {activeChatList.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-12">
                  {chatChannel === "dm" && !dmPeerId
                    ? "Mesajlaşmak için yukarıdan bir kişi seç."
                    : "Bu ekranda görüntülenecek mesaj yok."}
                </p>
              ) : (
                activeChatList.map((m) => {
                  const isMine = m.senderId === user?.uid;
                  const senderProfile = users.find((u) => u.id === m.senderId);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2.5 page-transition ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      {!isMine && (
                        <img
                          onClick={() => openUserPage(m.senderId)}
                          src={m.senderAvatar || makeAvatar(m.senderTag)}
                          alt=""
                          className={`w-8 h-8 rounded-full object-cover shrink-0 ${btnAnim}`}
                        />
                      )}
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 ${
                          isMine
                            ? "bg-amber-400/15 text-amber-50 rounded-br-sm"
                            : "bg-[#11192B] text-slate-100 rounded-bl-sm"
                        }`}
                      >
                        {!isMine && (
                          <button
                            type="button"
                            onClick={() => openUserPage(m.senderId)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 mb-0.5 hover:underline"
                          >
                            <span>{m.senderTag}</span>
                            {senderProfile && isUserAdmin(senderProfile) && (
                              <AdminVerifiedBadge styleType={senderProfile.adminBadgeStyle || "blue"} size={13} />
                            )}
                          </button>
                        )}
                        <p className="text-sm leading-relaxed break-words">{m.text}</p>
                        {m.createdAt && (
                          <p className={`text-[10px] mt-1 ${isMine ? "text-amber-200/70 text-right" : "text-slate-400"}`}>
                            {formatTime(m.createdAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={sendMessage} className="p-3 bg-[#0E1525] flex gap-2">
              <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder={user ? "Mesaj yaz..." : "Mesaj yazmak için giriş yapın"} disabled={!user} className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 text-sm" />
              <button disabled={!user} className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 ${btnAnim}`}>
                <Send className="w-3.5 h-3.5" /> Gönder
              </button>
            </form>
          </div>
        )}

        {activeTab === "profile" && user && (
          <div className="max-w-5xl space-y-5">
            <form onSubmit={saveProfile} className="bg-[#0E1525] rounded-3xl overflow-hidden">
              {profileBannerData ? (
                <img src={profileBannerData} alt="" className="w-full h-44 object-cover" />
              ) : (
                <div className="h-32 bg-gradient-to-r from-slate-900 via-[#152036] to-amber-950/30" />
              )}
              <div className="p-6 md:px-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <img src={profileAvatarData || makeAvatar(profileTag)} alt="" className="w-16 h-16 rounded-2xl object-cover" />
                    <div>
                      <h2 className="font-black text-xl flex items-center gap-2">
                        <span>{profileTag || "Profil"}</span>
                        {isAdmin && <AdminVerifiedBadge styleType={profileBadgeStyle} size={20} />}
                      </h2>
                      <p className="text-xs text-slate-400">{user.email}</p>
                    </div>
                  </div>

                  <div className="bg-slate-950 rounded-2xl px-4 py-2.5 flex items-center gap-3">
                    {myTeam ? (
                      <>
                        <img src={myTeam.logoUrl || makeAvatar(myTeam.name)} alt="" className="w-9 h-9 rounded-xl object-cover" />
                        <div>
                          <p className="text-[11px] text-slate-400">Takımın</p>
                          <p className="text-sm font-bold text-amber-300">{myTeam.name}</p>
                        </div>
                      </>
                    ) : (
                      <div>
                        <p className="text-[11px] text-slate-400">Takım</p>
                        <p className="text-xs text-slate-300">Takımda değilsin</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <input value={profileTag} onChange={(e) => { setProfileDirty(true); setProfileTag(e.target.value); }} placeholder="Oyuncu Adı" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 text-sm" />
                  <select value={profilePlatform} onChange={(e) => { setProfileDirty(true); setProfilePlatform(e.target.value); }} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 text-sm">
                    <option value="PS5">PS5</option>
                    <option value="Xbox">Xbox</option>
                  </select>
                </div>

                {isAdmin && (
                  <div className="bg-slate-950 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-bold text-amber-300">Admin Onay Tiki Rengi</p>
                      <p className="text-slate-400">Profilinde görünecek tırtıklı onay rozetini seç.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setProfileDirty(true); setProfileBadgeStyle("blue"); }}
                        className={`px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 ${
                          profileBadgeStyle === "blue"
                            ? "bg-sky-500/20 text-sky-200 font-semibold"
                            : "bg-slate-900 text-slate-300"
                        } ${btnAnim}`}
                      >
                        <AdminVerifiedBadge styleType="blue" size={16} /> Mavi Tırtıklı
                      </button>
                      <button
                        type="button"
                        onClick={() => { setProfileDirty(true); setProfileBadgeStyle("pink-scallop"); }}
                        className={`px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 ${
                          profileBadgeStyle === "pink-scallop"
                            ? "bg-pink-500/20 text-pink-200 font-semibold"
                            : "bg-slate-900 text-slate-300"
                        } ${btnAnim}`}
                      >
                        <AdminVerifiedBadge styleType="pink-scallop" size={16} /> Pembe Tırtıklı
                      </button>
                    </div>
                  </div>
                )}

                <textarea value={profileBio} onChange={(e) => { setProfileDirty(true); setProfileBio(e.target.value); }} placeholder="Biyografi" rows={3} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 text-sm" />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <label className={`px-3.5 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                      Avatar Seç
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { setProfileDirty(true); handleImagePick(e, setProfileAvatarData, 320); }} />
                    </label>
                    <label className={`px-3.5 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                      Banner Seç
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { setProfileDirty(true); handleImagePick(e, setProfileBannerData, 640); }} />
                    </label>
                  </div>
                  <button disabled={busy} className={`px-5 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 ${btnAnim}`}>
                    <Save className="w-4 h-4" /> Kaydet
                  </button>
                </div>

                {myInvites.length > 0 && (
                  <div className="pt-3 space-y-2">
                    <p className="text-xs font-bold text-amber-300">Takım Davetleri</p>
                    {myInvites.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between bg-slate-950 p-2.5 rounded-xl text-xs">
                        <span>{inv.teamName}</span>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => respondInvite(inv, true)} className="px-2.5 py-1 rounded bg-emerald-600 text-white">Kabul</button>
                          <button type="button" onClick={() => respondInvite(inv, false)} className="px-2.5 py-1 rounded bg-red-600 text-white">Red</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>

            {myAwards.length > 0 && (
              <div className="bg-[#0E1525] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                  <Award className="w-4 h-4" /> Ödüllerim
                </h3>
                <div className="flex flex-wrap gap-2">
                  {myAwards.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 bg-slate-950 px-3 py-2 rounded-xl text-xs">
                      {a.logoUrl && <img src={a.logoUrl} alt="" className="w-5 h-5 rounded object-cover" />}
                      <span>{a.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "admin" && isAdmin && (
          <div className="bg-[#0E1525] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "home", label: "Ana Sayfa" },
                { id: "standings", label: "Genel Puan" },
                { id: "slides", label: "Slaytlar" },
                { id: "news", label: "Haberler" },
                { id: "tournaments", label: "Turnuvalar" },
                { id: "regs", label: `Başvurular (${pendingRegistrations.length})` },
                { id: "users", label: "Kullanıcılar" },
              ].map((t) => (
                <button key={t.id} onClick={() => setAdminSubTab(t.id)} className={`px-3 py-1.5 rounded-xl text-xs ${adminSubTab === t.id ? "bg-rose-500/20 text-rose-200" : "bg-slate-900"} ${btnAnim}`}>
                  {t.label}
                </button>
              ))}
            </div>

            {adminSubTab === "standings" && (
              <div className="space-y-4">
                <form onSubmit={saveManualStandingsRow} className="grid sm:grid-cols-5 gap-2">
                  <select
                    value={manualStandingsForm.teamId}
                    onChange={(e) => {
                      const id = e.target.value;
                      const found = overallTeamStandings.find((r) => r.teamId === id);
                      setManualStandingsForm({
                        teamId: id,
                        points: found ? String(found.points) : "0",
                        kills: found ? String(found.kills) : "0",
                        tournamentsPlayed: found ? String(found.tournamentsPlayed) : "0",
                      });
                    }}
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 text-xs"
                  >
                    <option value="">Takım seçin...</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={manualStandingsForm.points}
                    onChange={(e) => setManualStandingsForm({ ...manualStandingsForm, points: e.target.value })}
                    placeholder="Puan"
                    className="px-3 py-2 rounded-xl bg-slate-950 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={manualStandingsForm.kills}
                    onChange={(e) => setManualStandingsForm({ ...manualStandingsForm, kills: e.target.value })}
                    placeholder="Kill"
                    className="px-3 py-2 rounded-xl bg-slate-950 text-xs"
                  />
                  <button className={`px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs ${btnAnim}`}>
                    Kaydet
                  </button>
                </form>

                <div className="space-y-2">
                  {overallTeamStandings.map((row, idx) => (
                    <div key={row.teamId} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-3 rounded-xl text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="text-amber-300 font-bold">{idx + 1}.</span>
                        <img src={row.teamLogo || makeAvatar(row.teamName)} alt="" className="w-7 h-7 rounded object-cover" />
                        <span className="font-semibold">{row.teamName}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-amber-300">{row.points} P · {row.kills} Kill · {row.tournamentsPlayed} Turnuva</span>
                        <button
                          type="button"
                          onClick={() =>
                            setManualStandingsForm({
                              teamId: row.teamId,
                              points: String(row.points),
                              kills: String(row.kills),
                              tournamentsPlayed: String(row.tournamentsPlayed || 0),
                            })
                          }
                          className="text-amber-300 hover:underline"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDoc(doc(db, "overallStandings", row.teamId))}
                          className="text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === "home" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanName = (homeForm.siteName || "").trim() || DEFAULT_HOME.siteName;
                  const words = cleanName.split(/\s+/);
                  await setDoc(
                    doc(db, "homeConfig", "main"),
                    {
                      ...homeForm,
                      siteName: cleanName,
                      brandTitle: words[0] || DEFAULT_HOME.brandTitle,
                      brandAccent: words.slice(1).join(" "),
                      siteMotto: (homeForm.siteMotto || "").trim(),
                    },
                    { merge: true }
                  );
                  notify("Ana sayfa kaydedildi.");
                }}
                className="space-y-2.5"
              >
                <input value={homeForm.siteName || ""} onChange={(e) => setHomeForm({ ...homeForm, siteName: e.target.value })} placeholder="Web sitesi ismi (ana sayfa)" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                <input value={homeForm.siteMotto || ""} onChange={(e) => setHomeForm({ ...homeForm, siteMotto: e.target.value })} placeholder="Ana sayfa reklam / motto yazısı" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                <input value={homeForm.title || ""} onChange={(e) => setHomeForm({ ...homeForm, title: e.target.value })} placeholder="Tanıtım başlığı" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                <input value={homeForm.subtitle || ""} onChange={(e) => setHomeForm({ ...homeForm, subtitle: e.target.value })} placeholder="Alt başlık" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                <input value={homeForm.pinnedNotice || ""} onChange={(e) => setHomeForm({ ...homeForm, pinnedNotice: e.target.value })} placeholder="Sabit duyuru" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                <div className="flex flex-wrap gap-2">
                  <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                    Marka Logosu
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, (url) => setHomeForm((p) => ({ ...p, brandLogoUrl: url })), 260)} />
                  </label>
                  <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                    Ana Sayfa Görseli
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, (url) => setHomeForm((p) => ({ ...p, heroImageUrl: url })), 760)} />
                  </label>
                  <button className={`px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs ${btnAnim}`}>Kaydet</button>
                </div>
              </form>
            )}

            {adminSubTab === "slides" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!slideImgData) return notify("Görsel seçin.", "err");
                    await addDoc(collection(db, "homeSlides"), {
                      title: slideTitleInput || "Vitrin",
                      linkTab: slideLinkTab || "tournaments",
                      imageUrl: slideImgData,
                      createdAt: Date.now(),
                    });
                    setSlideTitleInput("");
                    setSlideImgData("");
                    notify("Slayt eklendi.");
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input value={slideTitleInput} onChange={(e) => setSlideTitleInput(e.target.value)} placeholder="Slayt başlığı" className="px-3 py-2 rounded-xl bg-slate-950 text-sm flex-1 min-w-[180px]" />
                  <select value={slideLinkTab} onChange={(e) => setSlideLinkTab(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-950 text-xs">
                    <option value="tournaments">Turnuvalar</option>
                    <option value="teams">Takımlar</option>
                    <option value="market">İlanlar</option>
                    <option value="news">Haberler</option>
                  </select>
                  <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                    Görsel
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, setSlideImgData, 760)} />
                  </label>
                  <button className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs ${btnAnim}`}>Ekle</button>
                </form>

                {editingSlideId && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await updateDoc(doc(db, "homeSlides", editingSlideId), {
                        title: editSlideForm.title.trim() || "Vitrin",
                        linkTab: editSlideForm.linkTab || "tournaments",
                        imageUrl: editSlideForm.imageUrl,
                      });
                      setEditingSlideId(null);
                      notify("Slayt güncellendi.");
                    }}
                    className="bg-slate-950 rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Slayt Düzenle</span>
                      <button type="button" onClick={() => setEditingSlideId(null)}><X className="w-4 h-4" /></button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input value={editSlideForm.title} onChange={(e) => setEditSlideForm({ ...editSlideForm, title: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-900 text-sm flex-1" />
                      <select value={editSlideForm.linkTab} onChange={(e) => setEditSlideForm({ ...editSlideForm, linkTab: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-900 text-xs">
                        <option value="tournaments">Turnuvalar</option>
                        <option value="teams">Takımlar</option>
                        <option value="market">İlanlar</option>
                        <option value="news">Haberler</option>
                      </select>
                      <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                        Görsel Değiştir
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, (url) => setEditSlideForm((p) => ({ ...p, imageUrl: url })), 760)} />
                      </label>
                      <button className={`px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs ${btnAnim}`}>Kaydet</button>
                    </div>
                  </form>
                )}

                {homeSlides.map((s) => (
                  <div key={s.id} className="flex items-center justify-between bg-slate-950 p-2.5 rounded-xl text-xs">
                    <div className="flex items-center gap-2.5">
                      {s.imageUrl && <img src={s.imageUrl} alt="" className="w-12 h-8 rounded object-cover" />}
                      <span>{s.title} <span className="text-slate-400">({s.linkTab || "tournaments"})</span></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingSlideId(s.id);
                          setEditSlideForm({ title: s.title || "", linkTab: s.linkTab || "tournaments", imageUrl: s.imageUrl || "" });
                        }}
                        className="text-amber-300"
                        title="Düzenle"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteDoc(doc(db, "homeSlides", s.id))} className="text-red-300"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "news" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newsTitle.trim()) return;
                    await addDoc(collection(db, "news"), {
                      title: newsTitle.trim(),
                      body: newsBody.trim(),
                      imageUrl: newsImgData,
                      createdAt: Date.now(),
                    });
                    setNewsTitle(""); setNewsBody(""); setNewsImgData("");
                    notify("Haber eklendi.");
                  }}
                  className="space-y-2"
                >
                  <input value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} placeholder="Haber başlığı" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                  <textarea value={newsBody} onChange={(e) => setNewsBody(e.target.value)} placeholder="İçerik" className="w-full px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                  {newsImgData && <img src={newsImgData} alt="" className="w-36 h-24 rounded-xl object-cover" />}
                  <div className="flex gap-2">
                    <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer flex items-center gap-1 ${btnAnim}`}>
                      <Upload className="w-3.5 h-3.5" /> Görsel Ekle
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, setNewsImgData, 680)} />
                    </label>
                    <button className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs ${btnAnim}`}>Yayınla</button>
                  </div>
                </form>

                {editingNewsId && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await updateDoc(doc(db, "news", editingNewsId), {
                        title: editNewsForm.title.trim(),
                        body: editNewsForm.body.trim(),
                        imageUrl: editNewsForm.imageUrl,
                      });
                      setEditingNewsId(null);
                      notify("Haber güncellendi.");
                    }}
                    className="bg-slate-950 rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Haber Düzenle</span>
                      <button type="button" onClick={() => setEditingNewsId(null)}><X className="w-4 h-4" /></button>
                    </div>
                    <input value={editNewsForm.title} onChange={(e) => setEditNewsForm({ ...editNewsForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                    <textarea value={editNewsForm.body} onChange={(e) => setEditNewsForm({ ...editNewsForm, body: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                    <div className="flex gap-2">
                      <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                        Görsel Değiştir
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, (url) => setEditNewsForm((p) => ({ ...p, imageUrl: url })), 680)} />
                      </label>
                      <button className={`px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs ${btnAnim}`}>Kaydet</button>
                    </div>
                  </form>
                )}

                {news.map((n) => (
                  <div key={n.id} className="flex items-center justify-between bg-slate-950 p-3 rounded-xl text-xs">
                    <div className="flex items-center gap-2.5">
                      {n.imageUrl && <img src={n.imageUrl} alt="" className="w-12 h-8 rounded object-cover" />}
                      <span>{n.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingNewsId(n.id);
                          setEditNewsForm({ title: n.title || "", body: n.body || "", imageUrl: n.imageUrl || "" });
                        }}
                        className="text-amber-300"
                        title="Düzenle"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteNews(n.id)} className="text-red-300"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "tournaments" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAdminTourFolder("active")}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                        adminTourFolder === "active"
                          ? "bg-amber-400 text-slate-950"
                          : "bg-slate-950 text-slate-300"
                      } ${btnAnim}`}
                    >
                      <Trophy className="w-3.5 h-3.5" /> Aktif Turnuvalar ({activeTournaments.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminTourFolder("archive")}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                        adminTourFolder === "archive"
                          ? "bg-amber-400 text-slate-950"
                          : "bg-slate-950 text-slate-300"
                      } ${btnAnim}`}
                    >
                      <FolderArchive className="w-3.5 h-3.5" /> Arşiv Turnuvalar ({completedTournaments.length})
                    </button>
                  </div>
                </div>

                {adminTourFolder === "active" && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!tourTitle.trim()) return notify("Turnuva adı girin.", "err");
                      try {
                        await addDoc(collection(db, "tournaments"), {
                          title: tourTitle.trim(),
                          date: tourDate.trim(),
                          registrationDeadline: tourRegDeadline.trim(),
                          prize: tourPrize.trim(),
                          rules: tourRules.trim(),
                          imageUrl: tourImgData || "",
                          mode: "registration",
                          registrationClosed: false,
                          status: "active",
                          approvedTeams: [],
                          results: [],
                          matchDayInfo: "",
                          createdAt: Date.now(),
                        });
                        setTourTitle("");
                        setTourDate("");
                        setTourRegDeadline("");
                        setTourPrize("");
                        setTourRules("");
                        setTourImgData("");
                        notify("Turnuva oluşturuldu.");
                      } catch (err) {
                        notify(
                          `Turnuva açılamadı (${err?.code || "hata"}: ${err?.message || "izin veya boyut sorunu"})`,
                          "err"
                        );
                      }
                    }}
                    className="grid sm:grid-cols-2 gap-2"
                  >
                    <input value={tourTitle} onChange={(e) => setTourTitle(e.target.value)} placeholder="Turnuva adı" className="px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                    <input value={tourDate} onChange={(e) => setTourDate(e.target.value)} placeholder="Turnuva tarihi (örn. 15 Ocak 21:00)" className="px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                    <input value={tourRegDeadline} onChange={(e) => setTourRegDeadline(e.target.value)} placeholder="Son kayıt tarihi (örn. 14 Ocak 20:00)" className="px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                    <input value={tourPrize} onChange={(e) => setTourPrize(e.target.value)} placeholder="Ödül" className="px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                    <input value={tourRules} onChange={(e) => setTourRules(e.target.value)} placeholder="Kurallar" className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 text-sm" />
                    <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer flex items-center gap-1.5 ${btnAnim}`}>
                      <Upload className="w-3.5 h-3.5" /> {tourImgData ? "Ana Afiş Seçildi" : "Ana Afiş Görseli"}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, setTourImgData, 640)} />
                    </label>
                    <button className={`px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs ${btnAnim}`}>Oluştur</button>
                  </form>
                )}

                {editingTourId && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        const closed = editTourForm.mode === "matchday" || !!editTourForm.registrationClosed;
                        await updateDoc(doc(db, "tournaments", editingTourId), {
                          title: editTourForm.title.trim(),
                          date: editTourForm.date.trim(),
                          registrationDeadline: (editTourForm.registrationDeadline || "").trim(),
                          prize: editTourForm.prize.trim(),
                          rules: editTourForm.rules.trim(),
                          imageUrl: editTourForm.imageUrl || "",
                          mode: closed ? "matchday" : "registration",
                          registrationClosed: closed,
                          matchDayInfo: editTourForm.matchDayInfo || "",
                        });
                        setEditingTourId(null);
                        notify("Turnuva güncellendi.");
                      } catch (err) {
                        notify(`Güncellenemedi (${err?.code || "hata"})`, "err");
                      }
                    }}
                    className="bg-slate-950 rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Turnuva Düzenle</span>
                      <button type="button" onClick={() => setEditingTourId(null)}><X className="w-4 h-4" /></button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input value={editTourForm.title} onChange={(e) => setEditTourForm({ ...editTourForm, title: e.target.value })} placeholder="Turnuva adı" className="px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                      <input value={editTourForm.date} onChange={(e) => setEditTourForm({ ...editTourForm, date: e.target.value })} placeholder="Turnuva tarihi" className="px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                      <input value={editTourForm.registrationDeadline || ""} onChange={(e) => setEditTourForm({ ...editTourForm, registrationDeadline: e.target.value })} placeholder="Son kayıt tarihi" className="px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                      <input value={editTourForm.prize} onChange={(e) => setEditTourForm({ ...editTourForm, prize: e.target.value })} placeholder="Ödül" className="px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                      <select value={editTourForm.mode} onChange={(e) => setEditTourForm({ ...editTourForm, mode: e.target.value, registrationClosed: e.target.value === "matchday" })} className="px-3 py-2 rounded-xl bg-slate-900 text-xs">
                        <option value="registration">Kayıt Açık</option>
                        <option value="matchday">Kayıt Kapalı</option>
                      </select>
                    </div>
                    <input value={editTourForm.rules} onChange={(e) => setEditTourForm({ ...editTourForm, rules: e.target.value })} placeholder="Kurallar" className="w-full px-3 py-2 rounded-xl bg-slate-900 text-sm" />
                    <div className="flex flex-wrap gap-2">
                      <label className={`px-3 py-2 rounded-xl bg-slate-900 text-xs cursor-pointer ${btnAnim}`}>
                        Afiş Değiştir
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, (url) => setEditTourForm((p) => ({ ...p, imageUrl: url })), 640)} />
                      </label>
                      <button className={`px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs ${btnAnim}`}>Kaydet</button>
                    </div>
                  </form>
                )}

                {adminVisibleTournaments.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    {adminTourFolder === "archive"
                      ? "Arşiv turnuvalar klasöründe turnuva yok."
                      : "Aktif turnuva bulunmuyor."}
                  </p>
                ) : (
                  adminVisibleTournaments.map((t) => {
                    const closed = isRegistrationClosed(t);
                    return (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-3 rounded-xl text-xs">
                        <div className="flex items-center gap-2.5">
                          {t.imageUrl && <img src={t.imageUrl} alt="" className="w-11 h-8 rounded object-cover" />}
                          <div>
                            <span className="font-semibold">{t.title}</span>
                            <span className="text-slate-400">
                              {" "}· {t.status === "finished" ? "Arşivde" : closed ? "Kayıt Kapalı" : "Kayıt Açık"}
                              {t.registrationDeadline ? ` · Son Kayıt: ${t.registrationDeadline}` : ""}
                              {" "}· {(t.approvedTeams || []).length} Takım
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button onClick={() => openScoringModal(t)} className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-200 font-semibold">
                            {t.status === "finished" ? "Puan Düzenle" : "Bitir & Puan Ver"}
                          </button>
                          {t.status !== "finished" && (
                            <button onClick={() => toggleTournamentMode(t)} className="px-2.5 py-1 rounded bg-sky-500/20 text-sky-200">
                              {closed ? "Kayıtları Aç" : "Kayıtları Kapat"}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditingTourId(t.id);
                              setEditTourForm({
                                title: t.title || "",
                                date: t.date || "",
                                registrationDeadline: t.registrationDeadline || "",
                                prize: t.prize || "",
                                rules: t.rules || "",
                                imageUrl: t.imageUrl || "",
                                mode: closed ? "matchday" : "registration",
                                registrationClosed: closed,
                                matchDayInfo: t.matchDayInfo || "",
                              });
                            }}
                            className="text-amber-300"
                            title="Düzenle"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => deleteTournament(t.id)} className="text-red-300"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {adminSubTab === "regs" && (
              <div className="space-y-2">
                {pendingRegistrations.length === 0 ? (
                  <p className="text-xs text-slate-400">Bekleyen başvuru yok.</p>
                ) : (
                  pendingRegistrations.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-3 rounded-xl text-xs">
                      <span><b>{r.teamName}</b> · {r.tournamentTitle}</span>
                      <div className="flex gap-1.5">
                        <button disabled={decidingRegId === r.id} onClick={() => decideTournamentRegistration(r, true)} className="px-2.5 py-1 rounded bg-emerald-600 text-white flex items-center gap-1 disabled:opacity-50"><CheckCircle className="w-3.5 h-3.5" /> Onayla</button>
                        <button disabled={decidingRegId === r.id} onClick={() => decideTournamentRegistration(r, false)} className="px-2.5 py-1 rounded bg-red-600 text-white flex items-center gap-1 disabled:opacity-50"><XCircle className="w-3.5 h-3.5" /> Reddet</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {adminSubTab === "users" && (
              <div className="space-y-2">
                {users.map((u) => {
                  const targetIsAdmin = isUserAdmin(u);
                  const targetIsRoot = isRootAdminEmail(u.email);
                  return (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 p-3 rounded-xl text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{u.gamerTag || fallbackTagFromUid(u.id)}</span>
                        {targetIsAdmin && <AdminVerifiedBadge styleType={u.adminBadgeStyle || "blue"} size={15} />}
                        <span className="text-slate-400">· {u.platform || "PS5"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {!targetIsRoot && (
                          <button
                            onClick={() => toggleUserAdminRole(u)}
                            className={`px-2.5 py-1 rounded flex items-center gap-1 ${
                              targetIsAdmin
                                ? "bg-amber-500/20 text-amber-200"
                                : "bg-sky-600 text-white"
                            } ${btnAnim}`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {targetIsAdmin ? "Adminliği Al" : "Admin Yap"}
                          </button>
                        )}
                        <button onClick={() => updateDoc(doc(db, "users", u.id), { banned: !u.banned })} className={`px-2.5 py-1 rounded bg-rose-600 text-white ${btnAnim}`}>
                          {u.banned ? "Yasağı Kaldır" : "Yasakla"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {friendsModalOpen && user && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 page-transition" onClick={() => setFriendsModalOpen(false)}>
          <div className="bg-[#0E1525] rounded-2xl max-w-md w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm text-amber-300">Arkadaşlarım ({myFriendProfiles.length})</h3>
              <button onClick={() => setFriendsModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
              {myFriendProfiles.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Henüz ekli arkadaşın yok.</p>
              ) : (
                myFriendProfiles.map((f) => (
                  <div key={f.id} className="flex items-center justify-between bg-slate-950 rounded-xl px-3 py-2.5 text-xs">
                    <button onClick={() => openUserPage(f.id)} className="flex items-center gap-2.5 text-left hover:text-amber-300">
                      <img src={f.avatarUrl || makeAvatar(f.gamerTag)} alt="" className="w-8 h-8 rounded-lg object-cover" />
                      <span className="font-bold flex items-center gap-1">
                        {f.gamerTag || fallbackTagFromUid(f.id)}
                        {isUserAdmin(f) && <AdminVerifiedBadge styleType={f.adminBadgeStyle || "blue"} size={14} />}
                      </span>
                    </button>
                    <div className="flex gap-1.5">
                      <button onClick={() => openDmWith(f.id)} className={`px-2.5 py-1 rounded bg-slate-800 text-slate-200 ${btnAnim}`}>DM</button>
                      <button onClick={() => toggleFriend(f.id)} className={`px-2.5 py-1 rounded bg-red-500/20 text-red-200 ${btnAnim}`}>Çıkar</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {isAdmin && scoringTournament && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 page-transition" onClick={() => !savingResults && setScoringTournamentId(null)}>
          <form
            onSubmit={confirmTournamentResults}
            className="bg-[#0E1525] rounded-2xl max-w-xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-amber-300">Turnuva Sonuçları & Puan Girişi</h3>
                <p className="text-xs text-slate-400">{scoringTournament.title}</p>
              </div>
              <button type="button" disabled={savingResults} onClick={() => setScoringTournamentId(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
              {(scoringTournament.approvedTeams || []).length === 0 ? (
                <p className="text-xs text-slate-400">Bu turnuvada onaylı takım bulunmuyor.</p>
              ) : (
                (scoringTournament.approvedTeams || []).map((tm) => {
                  const liveTeam = teams.find((x) => x.id === tm.teamId);
                  const draft = scoreDrafts[tm.teamId] || { points: "0", kills: "0" };
                  return (
                    <div key={tm.teamId} className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 rounded-xl px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img src={liveTeam?.logoUrl || tm.teamLogo || makeAvatar(liveTeam?.name || tm.teamName)} alt="" className="w-8 h-8 rounded-lg object-cover" />
                        <span className="text-sm font-bold truncate">{liveTeam?.name || tm.teamName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-400 flex items-center gap-1">
                          Puan
                          <input
                            type="number"
                            min="0"
                            value={draft.points}
                            onChange={(e) =>
                              setScoreDrafts((prev) => ({
                                ...prev,
                                [tm.teamId]: { ...draft, points: e.target.value },
                              }))
                            }
                            className="w-20 px-2 py-1.5 rounded-lg bg-slate-900 text-xs text-white"
                          />
                        </label>
                        <label className="text-[11px] text-slate-400 flex items-center gap-1">
                          Kill
                          <input
                            type="number"
                            min="0"
                            value={draft.kills}
                            onChange={(e) =>
                              setScoreDrafts((prev) => ({
                                ...prev,
                                [tm.teamId]: { ...draft, kills: e.target.value },
                              }))
                            }
                            className="w-20 px-2 py-1.5 rounded-lg bg-slate-900 text-xs text-white"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 flex justify-end gap-2">
              <button type="button" disabled={savingResults} onClick={() => setScoringTournamentId(null)} className={`px-3.5 py-2 rounded-xl bg-slate-900 text-xs ${btnAnim}`}>
                İptal
              </button>
              <button type="submit" disabled={savingResults} className={`px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 ${btnAnim}`}>
                <CheckCircle className="w-4 h-4" /> {savingResults ? "Kaydediliyor..." : "Turnuvayı Bitir ve Onayla"}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedNews && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 page-transition" onClick={() => setSelectedNewsId(null)}>
          <div className="bg-[#0E1525] rounded-2xl max-w-lg w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {selectedNews.imageUrl && <img src={selectedNews.imageUrl} alt="" className="w-full h-48 object-cover" />}
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">{selectedNews.title}</h3>
                <button onClick={() => setSelectedNewsId(null)}><X className="w-5 h-5" /></button>
              </div>
              <p className="text-sm text-slate-300 whitespace-pre-line">{selectedNews.body}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
