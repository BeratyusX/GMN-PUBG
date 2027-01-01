import React, { useState, useEffect, useMemo } from "react";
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
  BookOpen,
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
  AlertTriangle,
  Lock,
  ImageOff,
  Megaphone,
  Upload,
  Gamepad2,
  MessageSquare,
  Send,
  Eye,
  X,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Images,
  MailCheck,
  KeyRound,
  RefreshCw,
  ExternalLink,
  Undo2,
  UserPlus,
  Check,
  Snowflake,
  Pin,
  Mail,
  Sparkles,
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

function fileToCompressedDataUrl(file, maxSize = 440, quality = 0.76) {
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
          reject(new Error("Görsel çok büyük, daha küçük veya sıkıştırılmış bir dosya seçin."));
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

const DEFAULT_HOME = {
  brandTitle: "PUBG",
  brandAccent: "KONSOL",
  brandBadge: "PK",
  brandLogoUrl: "",
  badge: "PUBG KONSOL TOPLULUK PLATFORMU",
  title: "Takımını bul, sahaya çık.",
  subtitle:
    "Takımları incele, kadro ilanlarından oyuncu profillerine gir, özel DM veya takım sohbetiyle organize ol ve turnuvalara kayıt yaptır.",
  slidesEyebrow: "VİTRİN AKIŞI",
  statsEyebrow: "LİG ÖZETİ",
  newsEyebrow: "SON DUYURU",
  heroImageUrl: "",
  winterTheme: true,
  pinnedNotice: "Yeni sezon kayıtları açık — lobi saatlerinden 15 dk önce hazır olun.",
};

const STATUS_META = {
  approved: {
    label: "Onaylandı",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  },
  rejected: {
    label: "Reddedildi",
    cls: "bg-red-500/15 text-red-300 border-red-400/30",
  },
  pending: {
    label: "Beklemede",
    cls: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  },
};

const SLIDE_TARGETS = [
  { id: "tournaments", label: "Turnuvalar" },
  { id: "players", label: "Oyuncular" },
  { id: "teams", label: "Takımlar" },
  { id: "market", label: "İlanlar" },
  { id: "news", label: "Haberler" },
  { id: "rules", label: "Kurallar" },
  { id: "chat", label: "Sohbet" },
];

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

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [emailInput, setEmailInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [platformInput, setPlatformInput] = useState("PS5");
  const [roleInput, setRoleInput] = useState("Fragger / Saldırı");
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [busy, setBusy] = useState(false);

  // Firestore collections
  const [users, setUsers] = useState([]);
  const [deletedUsers, setDeletedUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [optimisticRegs, setOptimisticRegs] = useState([]);
  const [invites, setInvites] = useState([]);
  const [news, setNews] = useState([]);
  const [rules, setRules] = useState([]);
  const [posts, setPosts] = useState([]);
  const [globalMessages, setGlobalMessages] = useState([]);
  const [teamMessages, setTeamMessages] = useState([]);
  const [dmMessages, setDmMessages] = useState([]);
  const [homeConfig, setHomeConfig] = useState(DEFAULT_HOME);
  const [homeSlides, setHomeSlides] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [collectionsReady, setCollectionsReady] = useState(false);

  // Navigation, search & modals
  const [activeTab, setActiveTab] = useState("home");
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerPlatformFilter, setPlayerPlatformFilter] = useState("ALL");
  const [selectedNewsId, setSelectedNewsId] = useState(null);
  const [inspectedTournamentId, setInspectedTournamentId] = useState(null);
  const [inspectedTeamId, setInspectedTeamId] = useState(null);
  const [inspectedUserId, setInspectedUserId] = useState(null);
  const [notice, setNotice] = useState(null);

  // Chat state
  const [chatChannel, setChatChannel] = useState("global");
  const [dmPeerId, setDmPeerId] = useState("");
  const [chatText, setChatText] = useState("");

  // Forms
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamLogoData, setNewTeamLogoData] = useState("");
  const [newTeamBio, setNewTeamBio] = useState("");

  const [profileTag, setProfileTag] = useState("");
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileAvatarData, setProfileAvatarData] = useState("");
  const [profileBannerData, setProfileBannerData] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileRole, setProfileRole] = useState("Fragger / Saldırı");
  const [profilePerspective, setProfilePerspective] = useState("TPP");
  const [profilePlaystyle, setProfilePlaystyle] = useState("Agro / Rush");
  const [profileActiveHours, setProfileActiveHours] = useState("21:00 - 01:00");
  const [profileBio, setProfileBio] = useState("");
  const [profileSnowEnabled, setProfileSnowEnabled] = useState(true);
  const [profileFeaturedAwards, setProfileFeaturedAwards] = useState([]);

  const [postType, setPostType] = useState("lft");
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  // Admin forms
  const [adminSubTab, setAdminSubTab] = useState("home");
  const [homeForm, setHomeForm] = useState(DEFAULT_HOME);
  const [homeConfigLoaded, setHomeConfigLoaded] = useState(false);
  const [slideTitleInput, setSlideTitleInput] = useState("");
  const [slideTargetTab, setSlideTargetTab] = useState("tournaments");
  const [slideImgData, setSlideImgData] = useState("");

  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsImgData, setNewsImgData] = useState("");
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleBody, setRuleBody] = useState("");
  const [tourTitle, setTourTitle] = useState("");
  const [tourDate, setTourDate] = useState("");
  const [tourPrize, setTourPrize] = useState("");
  const [tourRules, setTourRules] = useState("");
  const [tourLobby, setTourLobby] = useState("");
  const [tourImgData, setTourImgData] = useState("");
  const [standingsDraft, setStandingsDraft] = useState({});
  const [awardTargetType, setAwardTargetType] = useState("user");
  const [awardTargetId, setAwardTargetId] = useState("");
  const [awardText, setAwardText] = useState("");
  const [awardLogoData, setAwardLogoData] = useState("");

  const notify = (msg, type = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 3600);
  };

  const resetLocalState = () => {
    setProfileTag("");
    setProfileDirty(false);
    setProfileAvatarData("");
    setProfileBannerData("");
    setProfileBio("");
    setProfileFeaturedAwards([]);
    setNewTeamName("");
    setNewTeamLogoData("");
    setNewTeamBio("");
    setDmPeerId("");
    setOptimisticRegs([]);
  };

  useEffect(() => {
    let active = true;
    let unsubAuth = () => {};

    (async () => {
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch {
        // Tarayıcı kısıtlıysa varsayılan oturumla devam et
      }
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
                  role: "Squad Oyuncusu",
                  perspective: "TPP",
                  playstyle: "Agro / Rush",
                  activeHours: "21:00 - 01:00",
                  snowEnabled: true,
                  featuredAwardIds: [],
                  bio: "PUBG Konsol oyuncusu.",
                  friends: [],
                  awards: [],
                  banned: false,
                  createdAt: Date.now(),
                },
                { merge: true }
              );
            } else if (!snap.data()?.email && u.email) {
              await setDoc(userRef, { email: u.email.toLowerCase() }, { merge: true });
            }
          } catch {
            // Arayüzü kilitleme
          }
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
    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= 3) setCollectionsReady(true);
    };

    const safeSub = (colName, setter, sorter, countReady = false) =>
      onSnapshot(
        collection(db, colName),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...d.data() }));
          setter(sorter ? rows.sort(sorter) : rows);
          if (countReady) markReady();
        },
        () => {
          if (countReady) markReady();
        }
      );

    const byTime = (a, b) => (a.createdAt || 0) - (b.createdAt || 0);
    const unsubs = [
      safeSub("users", setUsers, null, true),
      safeSub("deletedUsers", setDeletedUsers),
      safeSub("teams", setTeams, null, true),
      safeSub(
        "tournaments",
        setTournaments,
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
        true
      ),
      safeSub("registrations", (rows) => {
        setRegistrations(rows);
        setOptimisticRegs((prev) =>
          prev.filter(
            (opt) =>
              !rows.some(
                (r) => r.tournamentId === opt.tournamentId && r.teamId === opt.teamId
              )
          )
        );
      }),
      safeSub("invites", setInvites, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("news", setNews, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("rules", setRules, byTime),
      safeSub("posts", setPosts, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("messages", setGlobalMessages, byTime),
      safeSub("teamMessages", setTeamMessages, byTime),
      safeSub("dms", setDmMessages, byTime),
      safeSub("homeSlides", setHomeSlides, byTime),
      onSnapshot(
        doc(db, "homeConfig", "main"),
        (snap) => {
          if (snap.exists()) {
            const merged = { ...DEFAULT_HOME, ...snap.data() };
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

  useEffect(() => {
    if (homeSlides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % homeSlides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [homeSlides.length]);

  useEffect(() => {
    if (slideIndex >= homeSlides.length) setSlideIndex(0);
  }, [homeSlides.length, slideIndex]);

  const effectiveRegistrations = useMemo(() => {
    const map = new Map();
    registrations.forEach((r) => map.set(`${r.tournamentId}__${r.teamId}`, r));
    optimisticRegs.forEach((r) => {
      const k = `${r.tournamentId}__${r.teamId}`;
      if (!map.has(k)) map.set(k, r);
    });
    return Array.from(map.values());
  }, [registrations, optimisticRegs]);

  const currentProfile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  const myFriends = useMemo(
    () => (Array.isArray(currentProfile?.friends) ? currentProfile.friends : []),
    [currentProfile]
  );

  const myInvites = useMemo(
    () => invites.filter((inv) => inv.toUserId === user?.uid && inv.status === "pending"),
    [invites, user]
  );

  const isAdmin =
    !!user?.email &&
    user.email.toLowerCase() === (ADMIN_EMAIL || "").toLowerCase();

  const snowActive = !!(homeConfig.winterTheme && profileSnowEnabled);

  const isDeletedAccount = useMemo(() => {
    if (!user) return false;
    return deletedUsers.some(
      (d) =>
        d.id === user.uid ||
        (user.email && (d.email || "").toLowerCase() === user.email.toLowerCase())
    );
  }, [deletedUsers, user]);

  const myTeam = useMemo(
    () => teams.find((t) => t.members?.includes(user?.uid)) || null,
    [teams, user]
  );

  const isCaptain = !!myTeam && myTeam.captainId === user?.uid;

  const selectedNews = useMemo(
    () => news.find((n) => n.id === selectedNewsId) || null,
    [news, selectedNewsId]
  );

  const inspectedTournament = useMemo(
    () => tournaments.find((t) => t.id === inspectedTournamentId) || null,
    [tournaments, inspectedTournamentId]
  );

  const inspectedTeam = useMemo(
    () => teams.find((t) => t.id === inspectedTeamId) || null,
    [teams, inspectedTeamId]
  );

  const inspectedUser = useMemo(
    () => users.find((u) => u.id === inspectedUserId) || null,
    [users, inspectedUserId]
  );

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (u.banned) return false;
      if (playerPlatformFilter !== "ALL" && (u.platform || "PS5") !== playerPlatformFilter) {
        return false;
      }
      if (!q) return true;
      const tag = (u.gamerTag || fallbackTagFromUid(u.id)).toLowerCase();
      const role = (u.role || "").toLowerCase();
      const style = (u.playstyle || "").toLowerCase();
      return tag.includes(q) || role.includes(q) || style.includes(q);
    });
  }, [users, playerSearch, playerPlatformFilter]);

  useEffect(() => {
    if (!user || !currentProfile || profileDirty) return;
    setProfileTag(currentProfile.gamerTag || fallbackTagFromUid(user.uid));
    setProfileAvatarData(currentProfile.avatarUrl || "");
    setProfileBannerData(currentProfile.bannerUrl || "");
    setProfilePlatform(currentProfile.platform || "PS5");
    setProfileRole(currentProfile.role || "Squad Oyuncusu");
    setProfilePerspective(currentProfile.perspective || "TPP");
    setProfilePlaystyle(currentProfile.playstyle || "Agro / Rush");
    setProfileActiveHours(currentProfile.activeHours || "21:00 - 01:00");
    setProfileBio(currentProfile.bio || "");
    setProfileSnowEnabled(currentProfile.snowEnabled !== false);
    setProfileFeaturedAwards(
      Array.isArray(currentProfile.featuredAwardIds)
        ? currentProfile.featuredAwardIds
        : []
    );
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

  const invitePlayerToTeam = async (targetUser) => {
    if (!user || !myTeam || !isCaptain) {
      return notify("Davet göndermek için takım kaptanı olmalısınız.", "err");
    }
    if (myTeam.members?.includes(targetUser.id)) {
      return notify("Oyuncu zaten kadronuzda.", "err");
    }
    const alreadyPending = invites.some(
      (i) =>
        i.teamId === myTeam.id &&
        i.toUserId === targetUser.id &&
        i.status === "pending"
    );
    if (alreadyPending) return notify("Bu oyuncuya zaten bekleyen davet var.", "err");

    try {
      await addDoc(collection(db, "invites"), {
        teamId: myTeam.id,
        teamName: myTeam.name,
        fromUserId: user.uid,
        fromTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
        toUserId: targetUser.id,
        status: "pending",
        createdAt: Date.now(),
      });
      notify(`${targetUser.gamerTag || "Oyuncu"} takımına davet edildi!`);
    } catch (err) {
      notify(`Davet gönderilemedi (${err.code || "hata"})`, "err");
    }
  };

  const respondInvite = async (inv, accept) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, "invites", inv.id), {
        status: accept ? "accepted" : "declined",
      });
      if (accept && !myTeam) {
        await updateDoc(doc(db, "teams", inv.teamId), {
          members: arrayUnion(user.uid),
        });
        await setDoc(doc(db, "users", user.uid), { teamId: inv.teamId }, { merge: true });
        setActiveTab("myteam");
        notify(`${inv.teamName} kadrosuna katıldınız!`);
      } else if (accept && myTeam) {
        notify("Zaten bir takımdasınız; davet kabul edildi.", "err");
      } else {
        notify("Davet reddedildi.");
      }
    } catch (err) {
      notify(`İşlem başarısız (${err.code || "hata"})`, "err");
    }
  };

  const toggleFeaturedAward = (awardId) => {
    setProfileDirty(true);
    setProfileFeaturedAwards((prev) => {
      if (prev.includes(awardId)) return prev.filter((id) => id !== awardId);
      if (prev.length >= 3) {
        notify("En fazla 3 ödül öne çıkarılabilir.", "err");
        return prev;
      }
      return [...prev, awardId];
    });
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthInfo("");
    const emailErr = validateRealEmail(emailInput);
    if (emailErr) {
      setAuthError(emailErr);
      return;
    }

    resetLocalState();
    setBusy(true);
    try {
      await setPersistence(auth, browserSessionPersistence).catch(() => {});
      const cleanEmail = emailInput.trim().toLowerCase();

      if (authMode === "reset") {
        await sendPasswordResetEmail(auth, cleanEmail);
        setAuthInfo(
          "Şifre sıfırlama bağlantısı e-posta adresinize gönderildi. Spam klasörünü de kontrol edin."
        );
        return;
      }

      if (authMode === "login") {
        await signInWithEmailAndPassword(auth, cleanEmail, passInput);
        setActiveTab("home");
        notify("Giriş başarılı.");
      } else {
        if (!tagInput.trim()) {
          setAuthError("Lütfen bir oyuncu adı girin.");
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passInput);
        await sendEmailVerification(cred.user);
        await setDoc(
          doc(db, "users", cred.user.uid),
          {
            email: cleanEmail,
            gamerTag: tagInput.trim(),
            platform: platformInput,
            role: roleInput,
            perspective: "TPP",
            playstyle: "Agro / Rush",
            activeHours: "21:00 - 01:00",
            snowEnabled: true,
            featuredAwardIds: [],
            avatarUrl: "",
            bannerUrl: "",
            bio: "Yeni PUBG Konsol oyuncusu.",
            friends: [],
            teamId: null,
            awards: [],
            banned: false,
            createdAt: Date.now(),
          },
          { merge: true }
        );
        setAuthInfo(
          "Kayıt alındı! Doğrulama bağlantısı e-postana gönderildi. Onayladıktan sonra giriş yap."
        );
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
    } catch (err) {
      notify(`Gönderilemedi (${err.code || "hata"})`, "err");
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
      if (auth.currentUser.emailVerified) {
        notify("E-postan doğrulandı!");
      } else {
        notify("Henüz doğrulanmamış görünüyor.", "err");
      }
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
      const cleanTag =
        profileTag.trim() || currentProfile?.gamerTag || fallbackTagFromUid(user.uid);
      await setDoc(
        doc(db, "users", user.uid),
        {
          email: (user.email || "").toLowerCase(),
          gamerTag: cleanTag,
          avatarUrl: profileAvatarData,
          bannerUrl: profileBannerData,
          platform: profilePlatform,
          role: profileRole,
          perspective: profilePerspective,
          playstyle: profilePlaystyle,
          activeHours: profileActiveHours.trim() || "21:00 - 01:00",
          bio: profileBio.trim(),
          snowEnabled: profileSnowEnabled,
          featuredAwardIds: profileFeaturedAwards.slice(0, 3),
        },
        { merge: true }
      );
      if (myTeam && myTeam.captainId === user.uid) {
        await updateDoc(doc(db, "teams", myTeam.id), { captainTag: cleanTag }).catch(
          () => {}
        );
      }
      setProfileDirty(false);
      notify("Profil özelleştirmeleri kaydedildi.");
    } catch (err) {
      notify(`Profil kaydedilemedi (${err.code || "hata"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const createTeam = async (e) => {
    e.preventDefault();
    if (!user) return notify("Önce giriş yapmalısınız.", "err");
    if (myTeam) return notify("Zaten bir takımdasınız (max 1 takım).", "err");
    const cleanName = newTeamName.trim();
    if (!cleanName) return;

    setBusy(true);
    try {
      const capTag = currentProfile?.gamerTag || fallbackTagFromUid(user.uid);
      const ref = await addDoc(collection(db, "teams"), {
        name: cleanName,
        logoUrl: newTeamLogoData,
        bio: newTeamBio.trim() || "Rekabetçi PUBG Konsol kadrosu.",
        captainId: user.uid,
        captainTag: capTag,
        members: [user.uid],
        awards: [],
        createdAt: Date.now(),
      });
      await setDoc(
        doc(db, "users", user.uid),
        { teamId: ref.id, gamerTag: capTag },
        { merge: true }
      );
      setNewTeamName("");
      setNewTeamLogoData("");
      setNewTeamBio("");
      setActiveTab("myteam");
      notify("Takım kuruldu!");
    } catch (err) {
      notify(`Takım kurulamadı (${err.code || "hata"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const joinTeam = async (team) => {
    if (!user) return notify("Önce giriş yapmalısınız.", "err");
    if (myTeam) return notify("Max 1 takım kuralı aktif.", "err");
    try {
      await updateDoc(doc(db, "teams", team.id), {
        members: arrayUnion(user.uid),
      });
      await setDoc(doc(db, "users", user.uid), { teamId: team.id }, { merge: true });
      setInspectedTeamId(null);
      setActiveTab("myteam");
      notify(`${team.name} takımına katıldınız!`);
    } catch (err) {
      notify(`Katılım hatası (${err.code || "hata"})`, "err");
    }
  };

  const leaveTeam = async () => {
    if (!myTeam || !user || isCaptain) return;
    try {
      await updateDoc(doc(db, "teams", myTeam.id), {
        members: arrayRemove(user.uid),
      });
      await setDoc(doc(db, "users", user.uid), { teamId: null }, { merge: true });
      setActiveTab("teams");
      notify("Takımdan ayrıldınız.");
    } catch (err) {
      notify(`Ayrılma hatası (${err.code || "hata"})`, "err");
    }
  };

  const kickMember = async (memberId) => {
    if (!myTeam || !isCaptain || memberId === user.uid) return;
    await updateDoc(doc(db, "teams", myTeam.id), {
      members: arrayRemove(memberId),
    });
    await setDoc(doc(db, "users", memberId), { teamId: null }, { merge: true });
    notify("Oyuncu takımdan çıkarıldı.");
  };

  const updateTeamLogoFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !myTeam || !isCaptain) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      await updateDoc(doc(db, "teams", myTeam.id), { logoUrl: dataUrl });
      notify("Takım logosu güncellendi.");
    } catch (err) {
      notify(err.message || "Logo yüklenemedi.", "err");
    }
  };

  const deleteTeam = async (team) => {
    for (const mid of team.members || []) {
      await setDoc(doc(db, "users", mid), { teamId: null }, { merge: true }).catch(
        () => {}
      );
    }
    await deleteDoc(doc(db, "teams", team.id));
    setInspectedTeamId(null);
    if (activeTab === "myteam") setActiveTab("teams");
    notify("Takım silindi.");
  };

  const registerForTournament = async (tour) => {
    if (!user || !myTeam || !isCaptain) {
      return notify("Turnuvaya sadece takım kaptanları kayıt olabilir.", "err");
    }
    const exists = effectiveRegistrations.find(
      (r) => r.tournamentId === tour.id && r.teamId === myTeam.id
    );
    if (exists) return notify("Takımınız bu turnuvaya zaten başvurdu.", "err");

    const tempId = `opt_${tour.id}_${myTeam.id}`;
    const payload = {
      tournamentId: tour.id,
      tournamentTitle: tour.title,
      teamId: myTeam.id,
      teamName: myTeam.name,
      captainId: user.uid,
      captainTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
      status: "pending",
      createdAt: Date.now(),
    };
    setOptimisticRegs((prev) => [...prev, { id: tempId, ...payload }]);
    notify("Başvuru gönderildi!");

    try {
      await addDoc(collection(db, "registrations"), payload);
    } catch (err) {
      setOptimisticRegs((prev) => prev.filter((r) => r.id !== tempId));
      notify(`Başvuru gönderilemedi (${err.code || "hata"})`, "err");
    }
  };

  const setRegistrationStatus = async (regId, status) => {
    setRegistrations((prev) =>
      prev.map((r) => (r.id === regId ? { ...r, status } : r))
    );
    await updateDoc(doc(db, "registrations", regId), { status });
    notify(status === "approved" ? "Takım onaylandı." : "Takım reddedildi.");
  };

  const saveStandingsRow = async (tour, teamId, rawPts) => {
    if (!isAdmin) return;
    const points = Number(rawPts) || 0;
    const current = Array.isArray(tour.standings) ? tour.standings : [];
    const next = current.filter((s) => s.teamId !== teamId);
    next.push({ teamId, points });
    next.sort((a, b) => b.points - a.points);
    await updateDoc(doc(db, "tournaments", tour.id), { standings: next });
    notify("Puan tablosu güncellendi.");
  };

  const deleteTournament = async (tourId) => {
    if (!isAdmin) return;
    try {
      const relatedRegs = registrations.filter((r) => r.tournamentId === tourId);
      for (const r of relatedRegs) {
        await deleteDoc(doc(db, "registrations", r.id)).catch(() => {});
      }
      await deleteDoc(doc(db, "tournaments", tourId));
      if (inspectedTournamentId === tourId) setInspectedTournamentId(null);
      notify("Turnuva ve bağlı başvuruları silindi.");
    } catch (err) {
      notify(`Turnuva silinemedi (${err.code || "hata"})`, "err");
    }
  };

  const deleteNews = async (newsId) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, "news", newsId));
      if (selectedNewsId === newsId) setSelectedNewsId(null);
      notify("Haber silindi.");
    } catch (err) {
      notify(`Haber silinemedi (${err.code || "hata"})`, "err");
    }
  };

  const createPost = async (e) => {
    e.preventDefault();
    if (!user || !postTitle.trim()) return;
    await addDoc(collection(db, "posts"), {
      type: postType,
      title: postTitle.trim(),
      desc: postDesc.trim(),
      authorId: user.uid,
      authorTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
      authorPlatform: currentProfile?.platform || "PS5",
      teamName: myTeam?.name || "",
      createdAt: Date.now(),
    });
    setPostTitle("");
    setPostDesc("");
    notify("İlan yayınlandı.");
  };

  const sendChatMessage = async (e) => {
    e.preventDefault();
    if (!user) return notify("Mesaj göndermek için giriş yapın.", "err");
    const text = chatText.trim();
    if (!text) return;
    const senderTag = currentProfile?.gamerTag || fallbackTagFromUid(user.uid);
    const senderAvatar = currentProfile?.avatarUrl || "";

    try {
      if (chatChannel === "global") {
        await addDoc(collection(db, "messages"), {
          text,
          senderId: user.uid,
          senderTag,
          senderAvatar,
          createdAt: Date.now(),
        });
      } else if (chatChannel === "team") {
        if (!myTeam) return notify("Takım sohbeti için bir takımda olun.", "err");
        await addDoc(collection(db, "teamMessages"), {
          teamId: myTeam.id,
          text,
          senderId: user.uid,
          senderTag,
          senderAvatar,
          createdAt: Date.now(),
        });
      } else if (chatChannel === "dm") {
        if (!dmPeerId || dmPeerId === user.uid) {
          return notify("Özel mesaj için bir oyuncu seçin.", "err");
        }
        await addDoc(collection(db, "dms"), {
          threadKey: dmThreadKey(user.uid, dmPeerId),
          participants: [user.uid, dmPeerId],
          text,
          senderId: user.uid,
          senderTag,
          senderAvatar,
          createdAt: Date.now(),
        });
      }
      setChatText("");
    } catch (err) {
      notify(`Mesaj gönderilemedi (${err.code || "hata"})`, "err");
    }
  };

  const openDmWith = (targetUid) => {
    if (!user) return notify("DM göndermek için önce giriş yapın.", "err");
    if (targetUid === user.uid) return notify("Kendinize DM atamazsınız.", "err");
    setInspectedUserId(null);
    setDmPeerId(targetUid);
    setChatChannel("dm");
    setActiveTab("chat");
  };

  // Admin actions
  const deleteUserCompletely = async (targetUser) => {
    if (!isAdmin || targetUser.id === user?.uid) return;
    try {
      const ut = userTeamOf(targetUser);
      if (ut) {
        await updateDoc(doc(db, "teams", ut.id), {
          members: arrayRemove(targetUser.id),
        }).catch(() => {});
      }
      await setDoc(doc(db, "deletedUsers", targetUser.id), {
        email: (targetUser.email || "").toLowerCase(),
        gamerTag: targetUser.gamerTag || fallbackTagFromUid(targetUser.id),
        deletedAt: Date.now(),
      });
      await deleteDoc(doc(db, "users", targetUser.id));
      if (inspectedUserId === targetUser.id) setInspectedUserId(null);
      notify("Kullanıcı silindi ve listeden kaldırıldı.");
    } catch (err) {
      notify(`Kullanıcı silinemedi (${err.code || "hata"})`, "err");
    }
  };

  const saveHomeConfig = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...DEFAULT_HOME,
        ...homeForm,
        updatedAt: Date.now(),
      };
      await setDoc(doc(db, "homeConfig", "main"), payload, { merge: true });
      setHomeConfig(payload);
      notify("Marka, kış teması ve ana sayfa güncellendi.");
    } catch (err) {
      notify(`Ana sayfa kaydedilemedi (${err.code || "hata"})`, "err");
    }
  };

  const addHomeSlide = async (e) => {
    e.preventDefault();
    if (!slideImgData) return notify("Önce bir slayt görseli seçin.", "err");
    try {
      await addDoc(collection(db, "homeSlides"), {
        title: slideTitleInput.trim() || "PUBG Konsol Vitrin",
        targetTab: slideTargetTab,
        imageUrl: slideImgData,
        createdAt: Date.now(),
      });
      setSlideTitleInput("");
      setSlideImgData("");
      notify("Slayt eklendi.");
    } catch (err) {
      notify(`Slayt eklenemedi (${err.code || "hata"})`, "err");
    }
  };

  const addNews = async (e) => {
    e.preventDefault();
    if (!newsTitle.trim()) return;
    await addDoc(collection(db, "news"), {
      title: newsTitle.trim(),
      body: newsBody.trim(),
      imageUrl: newsImgData,
      createdAt: Date.now(),
    });
    setNewsTitle("");
    setNewsBody("");
    setNewsImgData("");
    notify("Haber yayınlandı.");
  };

  const addRule = async (e) => {
    e.preventDefault();
    if (!ruleTitle.trim()) return;
    await addDoc(collection(db, "rules"), {
      title: ruleTitle.trim(),
      body: ruleBody.trim(),
      createdAt: Date.now(),
    });
    setRuleTitle("");
    setRuleBody("");
    notify("Kural eklendi.");
  };

  const addTournament = async (e) => {
    e.preventDefault();
    if (!tourTitle.trim()) return;
    await addDoc(collection(db, "tournaments"), {
      title: tourTitle.trim(),
      date: tourDate.trim(),
      prize: tourPrize.trim(),
      rules: tourRules.trim(),
      lobbyInfo: tourLobby.trim(),
      imageUrl: tourImgData,
      standings: [],
      createdAt: Date.now(),
    });
    setTourTitle("");
    setTourDate("");
    setTourPrize("");
    setTourRules("");
    setTourLobby("");
    setTourImgData("");
    notify("Turnuva oluşturuldu.");
  };

  const giveAward = async (e) => {
    e.preventDefault();
    if (!awardTargetId || !awardText.trim()) return;
    const col = awardTargetType === "user" ? "users" : "teams";
    const awardObj = {
      id: `aw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: awardText.trim(),
      logoUrl: awardLogoData || "",
    };
    await updateDoc(doc(db, col, awardTargetId), {
      awards: arrayUnion(awardObj),
    });
    setAwardText("");
    setAwardLogoData("");
    notify("Logolu ödül tanımlandı!");
  };

  const revokeAward = async (targetType, targetId, awardObj) => {
    if (!isAdmin || !targetId || !awardObj) return;
    const col = targetType === "user" ? "users" : "teams";
    const targetDoc =
      targetType === "user"
        ? users.find((u) => u.id === targetId)
        : teams.find((t) => t.id === targetId);
    const currentList = Array.isArray(targetDoc?.awards) ? targetDoc.awards : [];
    const nextList = currentList.filter((item, idx) => {
      if (typeof item === "string") {
        return awardObj.id !== `legacy_${idx}_${item}`;
      }
      if (awardObj.id && item?.id) return item.id !== awardObj.id;
      return item !== awardObj;
    });
    await updateDoc(doc(db, col, targetId), { awards: nextList });
    notify("Ödül geri alındı.");
  };

  const userTeamOf = (u) => teams.find((t) => t.id === u?.teamId) || null;

  const activeDmThread = useMemo(() => {
    if (!user || !dmPeerId) return [];
    const key = dmThreadKey(user.uid, dmPeerId);
    return dmMessages.filter((m) => m.threadKey === key);
  }, [dmMessages, user, dmPeerId]);

  const activeTeamChat = useMemo(() => {
    if (!myTeam) return [];
    return teamMessages.filter((m) => m.teamId === myTeam.id);
  }, [teamMessages, myTeam]);

  const dmContacts = useMemo(() => {
    if (!user) return [];
    const set = new Set(myFriends);
    dmMessages.forEach((m) => {
      if (m.participants?.includes(user.uid)) {
        m.participants.forEach((id) => {
          if (id !== user.uid) set.add(id);
        });
      }
    });
    if (dmPeerId && dmPeerId !== user.uid) set.add(dmPeerId);
    return Array.from(set);
  }, [dmMessages, user, dmPeerId, myFriends]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center font-bold">
        Yükleniyor...
      </div>
    );
  }

  if ((currentProfile?.banned || isDeletedAccount) && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="bg-[#121A29] border border-red-500/30 rounded-lg p-8 max-w-md text-center">
          <Ban className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-white mb-2">
            {isDeletedAccount ? "Hesabınız Silindi" : "Hesabınız Yasaklandı"}
          </h1>
          <button
            onClick={handleLogout}
            className={`bg-red-600 text-white px-5 py-2.5 rounded-md font-semibold mt-4 ${btnAnim}`}
          >
            Çıkış Yap
          </button>
        </div>
      </div>
    );
  }

  if (user && !user.emailVerified && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-6">
        <div className="bg-[#121A29] border border-white/10 rounded-lg p-8 max-w-md text-center space-y-4">
          <MailCheck className="w-12 h-12 text-amber-400 mx-auto" />
          <h1 className="text-2xl font-black">E-posta Doğrulaması Gerekli</h1>
          <p className="text-sm text-slate-300">
            <b>{user.email}</b> adresine doğrulama bağlantısı gönderildi. Onayladıktan sonra
            durumu yenile.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={refreshVerificationStatus}
              disabled={busy}
              className={`bg-amber-500 text-[#0B0F17] font-bold px-4 py-2.5 rounded-md text-sm flex items-center gap-1.5 ${btnAnim}`}
            >
              <RefreshCw className="w-4 h-4" /> Doğruladım, Yenile
            </button>
            <button
              onClick={resendVerification}
              disabled={busy}
              className={`bg-white/10 text-white font-semibold px-4 py-2.5 rounded-md text-sm ${btnAnim}`}
            >
              Tekrar Gönder
            </button>
            <button
              onClick={handleLogout}
              className={`bg-red-500/20 text-red-300 font-semibold px-4 py-2.5 rounded-md text-sm ${btnAnim}`}
            >
              Çıkış
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inspectedRegs = inspectedTournament
    ? effectiveRegistrations.filter((r) => r.tournamentId === inspectedTournament.id)
    : [];
  const inspectedMyReg =
    inspectedTournament && myTeam
      ? inspectedRegs.find((r) => r.teamId === myTeam.id) || null
      : null;

  const inspectedTeamAwards = inspectedTeam
    ? normalizeAwards(inspectedTeam.awards)
    : [];
  const inspectedUserAwards = inspectedUser
    ? normalizeAwards(inspectedUser.awards)
    : [];
  const inspectedUserFeatured = inspectedUser
    ? inspectedUserAwards.filter((a) =>
        (inspectedUser.featuredAwardIds || []).includes(a.id)
      )
    : [];
  const myAwardsNormalized = normalizeAwards(currentProfile?.awards);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 relative selection:bg-amber-400/30 selection:text-amber-200">
      <style>{`
        @keyframes pkTabEnter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pkSnowFall {
          0% { transform: translate3d(0, -12vh, 0); }
          50% { transform: translate3d(18px, 50vh, 0); }
          100% { transform: translate3d(-12px, 108vh, 0); }
        }
        .pk-tab-anim { animation: pkTabEnter 0.24s ease-out both; }
        .pk-flake {
          position: fixed;
          top: -12vh;
          border-radius: 9999px;
          background: #e0f2fe;
          box-shadow: 0 0 8px rgba(125, 211, 252, 0.55);
          pointer-events: none;
          z-index: 40;
          animation-name: pkSnowFall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
      `}</style>

      {/* Optional Winter Snow Layer */}
      {snowActive && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
          {SNOWFLAKES.map((f, i) => (
            <span
              key={i}
              className="pk-flake"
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
      )}

      {/* Header */}
      <header
        className={`sticky top-0 z-30 bg-[#0F1622]/90 backdrop-blur-md border-b ${
          snowActive ? "border-sky-400/25 shadow-[0_1px_18px_rgba(56,189,248,0.08)]" : "border-white/10"
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedNewsId(null);
              setActiveTab("home");
            }}
            className={`flex items-center gap-2.5 text-left ${btnAnim}`}
          >
            {homeConfig.brandLogoUrl ? (
              <img
                src={homeConfig.brandLogoUrl}
                alt={homeConfig.brandTitle}
                className="w-10 h-10 rounded-md object-contain bg-transparent p-0.5"
              />
            ) : (
              <div className="w-10 h-10 rounded-md bg-gradient-to-br from-amber-400 to-[#E85A2A] text-[#0B0F17] flex items-center justify-center font-black shadow">
                {homeConfig.brandBadge || "PK"}
              </div>
            )}
            <div>
              <div className="font-black tracking-tight text-white leading-none flex items-center gap-1.5">
                <span>
                  {homeConfig.brandTitle || "PUBG"}{" "}
                  <span className="text-amber-400">{homeConfig.brandAccent || "KONSOL"}</span>
                </span>
                {snowActive && <Snowflake className="w-3.5 h-3.5 text-sky-300" />}
              </div>
              <div className="text-[11px] text-slate-400">
                {teams.length} Takım • {users.length} Oyuncu
              </div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {[
              { id: "home", label: "Ana Sayfa", icon: Home },
              { id: "players", label: "Oyuncular", icon: UserCheck },
              { id: "teams", label: "Takımlar", icon: Users },
              { id: "market", label: "İlanlar", icon: Search },
              { id: "tournaments", label: "Turnuvalar", icon: Trophy },
              { id: "news", label: "Haberler", icon: Newspaper },
              { id: "chat", label: "Sohbet", icon: MessageSquare },
              { id: "rules", label: "Kurallar", icon: BookOpen },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedNewsId(null);
                    setActiveTab(item.id);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${btnAnim} ${
                    activeTab === item.id
                      ? "bg-amber-400 text-[#0B0F17] font-bold"
                      : "text-slate-300 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}

            {user && myTeam && (
              <button
                onClick={() => setActiveTab("myteam")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${btnAnim} ${
                  activeTab === "myteam"
                    ? "bg-amber-400 text-[#0B0F17] font-bold"
                    : "text-slate-300 hover:bg-white/10"
                }`}
              >
                <Shield className="w-4 h-4" />
                Takımım
              </button>
            )}

            {user ? (
              <>
                <button
                  onClick={() => setActiveTab("profile")}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${btnAnim} ${
                    activeTab === "profile"
                      ? "bg-[#E85A2A] text-white"
                      : "bg-[#121A29] border border-white/15 text-slate-100"
                  }`}
                >
                  <User className="w-4 h-4" />
                  {currentProfile?.gamerTag || fallbackTagFromUid(user.uid)}
                  {myInvites.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-red-500 text-white font-bold">
                      {myInvites.length}
                    </span>
                  )}
                </button>
                {isAdmin && (
                  <button
                    onClick={() => setActiveTab("admin")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold ${btnAnim} ${
                      activeTab === "admin"
                        ? "bg-red-600 text-white"
                        : "bg-red-500/15 text-red-300 border border-red-400/30"
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className={`p-2 rounded-md text-slate-400 hover:bg-white/10 hover:text-white ${btnAnim}`}
                  title="Çıkış Yap"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setActiveTab("auth")}
                className={`bg-gradient-to-r from-amber-400 to-[#E85A2A] text-[#0B0F17] px-3.5 py-1.5 rounded-md font-black ${btnAnim}`}
              >
                Giriş / Kayıt
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Toast */}
      {notice && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-md font-semibold shadow-xl text-sm border pk-tab-anim ${
            notice.type === "err"
              ? "bg-red-600 text-white border-red-400/40"
              : "bg-[#121A29] text-amber-300 border-amber-400/40"
          }`}
        >
          {notice.msg}
        </div>
      )}

      {/* Tournament Detail Modal + Standings */}
      {inspectedTournament && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121A29] border border-white/15 rounded-lg max-w-2xl w-full overflow-hidden max-h-[90vh] flex flex-col pk-tab-anim">
            {inspectedTournament.imageUrl && (
              <img
                src={inspectedTournament.imageUrl}
                alt={inspectedTournament.title}
                className="w-full h-56 object-cover border-b border-white/10"
              />
            )}
            <div className="p-6 space-y-5 overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm bg-amber-400/15 text-amber-300 mb-1">
                    TURNUVA DETAYI
                  </span>
                  <h2 className="text-2xl font-black text-white">
                    {inspectedTournament.title}
                  </h2>
                  <div className="text-sm text-slate-300 mt-1">
                    Tarih: <b>{inspectedTournament.date || "Belirtilmedi"}</b> • Ödül:{" "}
                    <b className="text-amber-300">{inspectedTournament.prize || "Belirtilmedi"}</b>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedTournamentId(null)}
                  className={`p-2 rounded-md bg-white/10 hover:bg-white/15 text-white ${btnAnim}`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-[#0B0F17] border border-white/10 rounded-md p-4 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Turnuva Kuralları & Format
                </div>
                <p className="text-sm text-slate-200 whitespace-pre-wrap">
                  {inspectedTournament.rules ||
                    "Standart konsol squad kuralları geçerlidir."}
                </p>
              </div>

              {(inspectedMyReg?.status === "approved" || isAdmin) && (
                <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-md p-4 text-sm text-emerald-200">
                  <b>Lobi Bilgileri:</b>{" "}
                  {inspectedTournament.lobbyInfo || "Henüz girilmedi."}
                </div>
              )}

              {/* Standings Table */}
              <div className="bg-[#0B0F17] border border-white/10 rounded-lg p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Puan & Sıralama Tablosu
                </h3>
                {(inspectedTournament.standings || []).length === 0 ? (
                  <div className="text-xs text-slate-400">Henüz puan girişi yapılmadı.</div>
                ) : (
                  <div className="space-y-1.5">
                    {[...(inspectedTournament.standings || [])]
                      .sort((a, b) => (b.points || 0) - (a.points || 0))
                      .map((row, idx) => {
                        const tObj = teams.find((t) => t.id === row.teamId);
                        return (
                          <div
                            key={row.teamId}
                            className="flex items-center justify-between bg-[#121A29] border border-white/10 px-3 py-2 rounded-md text-xs"
                          >
                            <div className="font-bold text-white">
                              #{idx + 1} {tObj?.name || "Takım"}
                            </div>
                            <span className="font-black text-amber-400">{row.points} P</span>
                          </div>
                        );
                      })}
                  </div>
                )}

                {isAdmin && inspectedRegs.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="text-[11px] font-bold text-slate-400">
                      Admin Puan Güncelle
                    </div>
                    {inspectedRegs.map((r) => {
                      const draftKey = `${inspectedTournament.id}_${r.teamId}`;
                      const existingPts =
                        (inspectedTournament.standings || []).find(
                          (s) => s.teamId === r.teamId
                        )?.points ?? 0;
                      const val = standingsDraft[draftKey] ?? existingPts;
                      return (
                        <div key={r.id} className="flex items-center gap-2 text-xs">
                          <span className="flex-1 font-semibold truncate text-slate-200">
                            {r.teamName}
                          </span>
                          <input
                            type="number"
                            className="w-20 bg-[#121A29] border border-white/15 text-white rounded-sm px-2 py-1"
                            value={val}
                            onChange={(e) =>
                              setStandingsDraft((p) => ({
                                ...p,
                                [draftKey]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              saveStandingsRow(inspectedTournament, r.teamId, val)
                            }
                            className={`bg-amber-400 text-[#0B0F17] px-2.5 py-1 rounded-sm font-bold ${btnAnim}`}
                          >
                            Kaydet
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-white mb-2">
                  Kayıtlı Takımlar ({inspectedRegs.length})
                </h3>
                {inspectedRegs.length === 0 ? (
                  <div className="text-xs text-slate-400 bg-[#0B0F17] p-3 rounded-md border border-white/10">
                    Henüz başvuran takım yok.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {inspectedRegs.map((r) => {
                      const meta = STATUS_META[r.status] || STATUS_META.pending;
                      const teamObj = teams.find((t) => t.id === r.teamId);
                      return (
                        <div
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-2 bg-[#0B0F17] border border-white/10 px-3.5 py-2.5 rounded-md text-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-white">{r.teamName}</span>
                            <span className="text-xs text-slate-400">
                              Kaptan: {r.captainTag}
                            </span>
                            {teamObj && (
                              <button
                                type="button"
                                onClick={() => {
                                  setInspectedTournamentId(null);
                                  setInspectedTeamId(teamObj.id);
                                }}
                                className={`text-xs text-amber-400 font-semibold underline ${btnAnim}`}
                              >
                                Takımı Gör
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-bold px-2.5 py-0.5 rounded-sm border ${meta.cls}`}
                            >
                              {meta.label}
                            </span>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setRegistrationStatus(r.id, "approved")}
                                  className={`text-xs bg-emerald-600 text-white px-2.5 py-1 rounded-sm font-semibold ${btnAnim}`}
                                >
                                  Onayla
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRegistrationStatus(r.id, "rejected")}
                                  className={`text-xs bg-red-600 text-white px-2.5 py-1 rounded-sm font-semibold ${btnAnim}`}
                                >
                                  Reddet
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  {inspectedMyReg ? (
                    <span
                      className={`inline-block text-xs font-bold px-3 py-1.5 rounded-sm border ${
                        (STATUS_META[inspectedMyReg.status] || STATUS_META.pending).cls
                      }`}
                    >
                      Takım Başvurusu:{" "}
                      {(STATUS_META[inspectedMyReg.status] || STATUS_META.pending).label}
                    </span>
                  ) : isCaptain ? (
                    <button
                      type="button"
                      onClick={() => registerForTournament(inspectedTournament)}
                      className={`bg-amber-400 text-[#0B0F17] font-black px-4 py-2 rounded-md text-sm ${btnAnim}`}
                    >
                      Takımını Kaydet ({myTeam.name})
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Başvuru için takım kaptanı olmalısınız.
                    </span>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => deleteTournament(inspectedTournament.id)}
                      className={`bg-red-600 text-white font-bold px-3.5 py-2 rounded-md text-sm flex items-center gap-1.5 ${btnAnim}`}
                    >
                      <Trash2 className="w-4 h-4" /> Turnuvayı Sil
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedTournamentId(null)}
                  className={`bg-white/10 text-white px-4 py-2 rounded-md text-sm font-semibold ${btnAnim}`}
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Team Inspection Modal */}
      {inspectedTeam && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121A29] border border-white/15 rounded-lg max-w-xl w-full p-6 space-y-5 max-h-[88vh] overflow-y-auto pk-tab-anim">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <img
                  src={inspectedTeam.logoUrl || makeAvatar(inspectedTeam.name)}
                  alt=""
                  className="w-16 h-16 rounded-md object-contain bg-white/5 p-1 border border-white/15"
                />
                <div>
                  <h2 className="text-2xl font-black text-white">{inspectedTeam.name}</h2>
                  <div className="text-xs text-slate-400">
                    Kaptan: {inspectedTeam.captainTag} • {(inspectedTeam.members || []).length} Oyuncu
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTeamId(null)}
                className={`p-2 rounded-md bg-white/10 text-white ${btnAnim}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectedTeam.bio && (
              <p className="text-sm text-slate-300 bg-[#0B0F17] border border-white/10 p-3.5 rounded-md">
                {inspectedTeam.bio}
              </p>
            )}

            <div className="bg-[#0B0F17] border border-white/10 rounded-lg p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Ödül Vitrini ({inspectedTeamAwards.length})
              </h3>
              {inspectedTeamAwards.length === 0 ? (
                <div className="text-xs text-slate-400">Henüz ödül tanımlanmamış.</div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {inspectedTeamAwards.map((a) => (
                    <div
                      key={a.id}
                      className="bg-[#121A29] border border-white/10 rounded-md p-3 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {a.logoUrl ? (
                          <img
                            src={a.logoUrl}
                            alt={a.title}
                            className="w-10 h-10 rounded-md object-contain bg-transparent shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-md bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
                            <Award className="w-5 h-5" />
                          </div>
                        )}
                        <span className="text-xs font-bold text-white truncate">
                          {a.title}
                        </span>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => revokeAward("team", inspectedTeam.id, a)}
                          className={`text-red-400 hover:bg-red-500/15 p-1.5 rounded-sm shrink-0 ${btnAnim}`}
                          title="Ödülü Geri Al"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Kadro
              </h3>
              <div className="space-y-2">
                {(inspectedTeam.members || []).map((mid) => {
                  const m = users.find((u) => u.id === mid);
                  const tag = m?.gamerTag || fallbackTagFromUid(mid);
                  return (
                    <button
                      type="button"
                      key={mid}
                      onClick={() => {
                        setInspectedTeamId(null);
                        setInspectedUserId(mid);
                      }}
                      className={`w-full flex items-center justify-between bg-[#0B0F17] hover:border-amber-400/60 border border-white/10 p-3 rounded-md text-left ${btnAnim}`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={m?.avatarUrl || makeAvatar(tag)}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div>
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            {tag}
                            {mid === inspectedTeam.captainId && (
                              <Crown className="w-4 h-4 text-amber-400" />
                            )}
                          </div>
                          <div className="text-xs text-slate-400">
                            {m?.platform || "PS5"} • {m?.role || "Oyuncu"}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs text-amber-400 font-semibold">Profil →</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {user && !myTeam && (
                <button
                  type="button"
                  onClick={() => joinTeam(inspectedTeam)}
                  className={`bg-amber-400 text-[#0B0F17] font-black px-4 py-2 rounded-md text-sm ${btnAnim}`}
                >
                  Takıma Katıl
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectedTeamId(null)}
                className={`bg-white/10 text-white px-4 py-2 rounded-md text-sm font-semibold ${btnAnim}`}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Profile Modal */}
      {inspectedUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121A29] border border-white/15 rounded-lg max-w-md w-full overflow-hidden max-h-[88vh] flex flex-col pk-tab-anim">
            <div className="h-24 bg-[#0B0F17] relative shrink-0">
              {inspectedUser.bannerUrl && (
                <img
                  src={inspectedUser.bannerUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setInspectedUserId(null)}
                className={`absolute top-3 right-3 p-1.5 rounded-md bg-black/60 text-white border border-white/15 ${btnAnim}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 pt-0 space-y-4 overflow-y-auto">
              <div className="flex items-end gap-3.5 -mt-8">
                <img
                  src={
                    inspectedUser.avatarUrl ||
                    makeAvatar(inspectedUser.gamerTag || fallbackTagFromUid(inspectedUser.id))
                  }
                  alt=""
                  className="w-16 h-16 rounded-full object-cover border-4 border-[#121A29] bg-[#0B0F17] shadow"
                />
                <div className="pt-8">
                  <h2 className="text-xl font-black text-white leading-tight">
                    {inspectedUser.gamerTag || fallbackTagFromUid(inspectedUser.id)}
                  </h2>
                  <div className="text-xs text-slate-400">
                    {inspectedUser.platform || "PS5"} • {inspectedUser.role || "Oyuncu"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded-sm bg-white/5 border border-white/10 text-slate-200">
                  {inspectedUser.perspective || "TPP"}
                </span>
                <span className="px-2 py-0.5 rounded-sm bg-amber-400/15 text-amber-300">
                  {inspectedUser.playstyle || "Agro / Rush"}
                </span>
                <span className="px-2 py-0.5 rounded-sm bg-white/5 border border-white/10 text-slate-200">
                  Saat: {inspectedUser.activeHours || "21:00 - 01:00"}
                </span>
                {userTeamOf(inspectedUser) && (
                  <span className="px-2 py-0.5 rounded-sm bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    {userTeamOf(inspectedUser).name}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-300 bg-[#0B0F17] border border-white/10 p-3.5 rounded-md">
                {inspectedUser.bio || "Biyografi eklenmemiş."}
              </p>

              {inspectedUserFeatured.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Öne Çıkan Rozetler
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {inspectedUserFeatured.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center gap-1.5 bg-amber-400/15 border border-amber-400/30 px-2.5 py-1 rounded-md text-xs font-bold text-amber-200"
                      >
                        {a.logoUrl && (
                          <img
                            src={a.logoUrl}
                            alt=""
                            className="w-5 h-5 rounded-sm object-contain"
                          />
                        )}
                        {a.title}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-[#0B0F17] border border-white/10 rounded-lg p-3.5 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Award className="w-4 h-4" /> Ödül Vitrini ({inspectedUserAwards.length})
                </div>
                {inspectedUserAwards.length === 0 ? (
                  <div className="text-xs text-slate-400">Henüz ödül yok.</div>
                ) : (
                  <div className="space-y-2">
                    {inspectedUserAwards.map((a) => (
                      <div
                        key={a.id}
                        className="bg-[#121A29] border border-white/10 rounded-md p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {a.logoUrl ? (
                            <img
                              src={a.logoUrl}
                              alt={a.title}
                              className="w-9 h-9 rounded-md object-contain shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-md bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
                              <Award className="w-4 h-4" />
                            </div>
                          )}
                          <span className="text-xs font-bold text-white truncate">{a.title}</span>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => revokeAward("user", inspectedUser.id, a)}
                            className={`text-red-400 hover:bg-red-500/15 p-1.5 rounded-sm shrink-0 ${btnAnim}`}
                            title="Ödülü Geri Al"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {user && inspectedUser.id !== user.uid && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleFriend(inspectedUser.id)}
                      className={`px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 border ${btnAnim} ${
                        myFriends.includes(inspectedUser.id)
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                          : "bg-white/5 text-white border-white/15"
                      }`}
                    >
                      {myFriends.includes(inspectedUser.id) ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Arkadaş
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" /> Arkadaş Ekle
                        </>
                      )}
                    </button>
                    {isCaptain && !(myTeam?.members || []).includes(inspectedUser.id) && (
                      <button
                        type="button"
                        onClick={() => invitePlayerToTeam(inspectedUser)}
                        className={`px-3 py-2 rounded-md text-xs font-bold bg-white/15 text-white flex items-center gap-1.5 ${btnAnim}`}
                      >
                        <Mail className="w-3.5 h-3.5" /> Kadroya Davet Et
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openDmWith(inspectedUser.id)}
                      className={`flex-1 bg-amber-400 text-[#0B0F17] font-black py-2 rounded-md text-xs flex items-center justify-center gap-1.5 ${btnAnim}`}
                    >
                      <Send className="w-3.5 h-3.5" /> DM
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <main key={activeTab} className="max-w-6xl mx-auto px-4 py-8 space-y-6 pk-tab-anim">
        {/* AUTH */}
        {activeTab === "auth" && !user && (
          <div className="max-w-md mx-auto bg-[#121A29] border border-white/10 rounded-lg p-6">
            <h2 className="text-xl font-black mb-4 text-center text-white">
              {authMode === "login"
                ? "Giriş Yap"
                : authMode === "register"
                ? "Hesap Oluştur"
                : "Şifre Sıfırlama"}
            </h2>
            {authError && (
              <div className="bg-red-500/15 border border-red-400/30 text-red-200 text-sm p-3 rounded-md mb-4">
                {authError}
              </div>
            )}
            {authInfo && (
              <div className="bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-sm p-3 rounded-md mb-4">
                {authInfo}
              </div>
            )}
            <form onSubmit={handleAuth} className="space-y-3">
              {authMode === "register" && (
                <>
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Oyuncu Adı (PSN / Xbox Tag)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                      value={platformInput}
                      onChange={(e) => setPlatformInput(e.target.value)}
                    >
                      <option value="PS5">PlayStation 5</option>
                      <option value="PS4">PlayStation 4</option>
                      <option value="Xbox Series X|S">Xbox Series X|S</option>
                      <option value="Xbox One">Xbox One</option>
                    </select>
                    <select
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                      value={roleInput}
                      onChange={(e) => setRoleInput(e.target.value)}
                    >
                      <option value="IGL / Kaptan">IGL / Kaptan</option>
                      <option value="Fragger / Saldırı">Fragger / Saldırı</option>
                      <option value="DMR / Keskin Nişancı">DMR / Keskin Nişancı</option>
                      <option value="Destek / Araç">Destek / Araç</option>
                    </select>
                  </div>
                </>
              )}
              <input
                type="email"
                className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                placeholder="Gerçek e-posta adresi"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
              {authMode !== "reset" && (
                <input
                  type="password"
                  className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  placeholder="Şifre (en az 6 karakter)"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  required
                />
              )}
              <button
                disabled={busy}
                className={`w-full bg-gradient-to-r from-amber-400 to-[#E85A2A] text-[#0B0F17] font-black py-2.5 rounded-md flex items-center justify-center gap-1.5 ${btnAnim}`}
              >
                {authMode === "reset" && <KeyRound className="w-4 h-4" />}
                {authMode === "login"
                  ? "Giriş Yap"
                  : authMode === "register"
                  ? "Kayıt Ol & Doğrulama Gönder"
                  : "Sıfırlama Maili Gönder"}
              </button>
            </form>
            <div className="flex flex-col gap-2 mt-4 text-sm text-center">
              {authMode !== "reset" && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setAuthInfo("");
                    setAuthMode(authMode === "login" ? "register" : "login");
                  }}
                  className={`text-slate-400 hover:text-amber-300 ${btnAnim}`}
                >
                  {authMode === "login" ? "Hesabın yok mu? Kayıt ol" : "Giriş yap"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAuthError("");
                  setAuthInfo("");
                  setAuthMode(authMode === "reset" ? "login" : "reset");
                }}
                className={`text-slate-400 hover:text-amber-300 ${btnAnim}`}
              >
                {authMode === "reset" ? "Giriş ekranına dön" : "Şifremi unuttum"}
              </button>
            </div>
          </div>
        )}

        {/* HOME */}
        {activeTab === "home" && (
          <div className="space-y-7">
            <section
              className={`relative overflow-hidden bg-gradient-to-br from-[#121A29] via-[#0F1622] to-[#171E2E] rounded-lg p-8 md:p-12 text-center space-y-4 border ${
                snowActive
                  ? "border-sky-400/30 shadow-[0_0_40px_rgba(56,189,248,0.08)]"
                  : "border-white/10"
              }`}
            >
              {homeConfig.heroImageUrl && (
                <img
                  src={homeConfig.heroImageUrl}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
                />
              )}
              <div className="relative z-10 max-w-2xl mx-auto space-y-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-sm bg-amber-400/15 text-amber-300 border border-amber-400/30">
                  {snowActive && <Snowflake className="w-3.5 h-3.5 text-sky-300" />}
                  {homeConfig.badge}
                </span>
                <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                  {homeConfig.title}
                </h1>
                <p className="text-sm md:text-base text-slate-300">{homeConfig.subtitle}</p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("teams")}
                    className={`bg-amber-400 text-[#0B0F17] font-black px-6 py-3 rounded-md text-sm ${btnAnim}`}
                  >
                    Takımları Gör →
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("tournaments")}
                    className={`bg-white/10 border border-white/15 text-white font-semibold px-6 py-3 rounded-md text-sm ${btnAnim}`}
                  >
                    Turnuvalar
                  </button>
                </div>
              </div>
            </section>

            {/* Sliding Clickable Carousel */}
            {homeSlides.length > 0 && (
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-sm bg-white/10 text-amber-300">
                    {homeConfig.slidesEyebrow}
                  </span>
                  {homeSlides.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      {homeSlides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSlideIndex(idx)}
                          aria-label={`Slayt ${idx + 1}`}
                          className={`h-2 rounded-sm transition-all duration-300 cursor-pointer ${
                            idx === slideIndex
                              ? "w-6 bg-amber-400"
                              : "w-2 bg-white/25 hover:bg-white/50"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative overflow-hidden rounded-lg border border-white/10 bg-[#121A29] h-72 md:h-96">
                  <div
                    className="flex h-full transition-transform duration-500 ease-out"
                    style={{ transform: `translateX(-${slideIndex * 100}%)` }}
                  >
                    {homeSlides.map((slide) => (
                      <div
                        key={slide.id}
                        onClick={() => {
                          setSelectedNewsId(null);
                          setActiveTab(slide.targetTab || "tournaments");
                        }}
                        className="relative w-full h-full shrink-0 cursor-pointer"
                      >
                        <img
                          src={slide.imageUrl}
                          alt={slide.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/90 via-[#0B0F17]/25 to-transparent flex items-end p-6 pr-28">
                          <div>
                            <div className="text-xl md:text-2xl font-black text-white">
                              {slide.title}
                            </div>
                            <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 mt-1">
                              Bölüme git <ExternalLink className="w-3.5 h-3.5" />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {homeSlides.length > 1 && (
                    <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSlideIndex(
                            (prev) => (prev - 1 + homeSlides.length) % homeSlides.length
                          );
                        }}
                        className={`p-2.5 rounded-md bg-[#121A29]/95 text-white border border-white/15 shadow-sm ${btnAnim}`}
                        aria-label="Önceki Slayt"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSlideIndex((prev) => (prev + 1) % homeSlides.length);
                        }}
                        className={`p-2.5 rounded-md bg-[#121A29]/95 text-white border border-white/15 shadow-sm ${btnAnim}`}
                        aria-label="Sonraki Slayt"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="space-y-2">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-sm bg-white/10 text-slate-300">
                {homeConfig.statsEyebrow}
              </span>
              {!collectionsReady ? (
                <div className="grid md:grid-cols-3 gap-4">
                  {[0, 1, 2].map((k) => (
                    <div
                      key={k}
                      className="bg-[#121A29] border border-white/10 rounded-lg p-5 h-24 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="bg-[#121A29] border border-white/10 rounded-lg p-5 transition hover:border-amber-400/50">
                    <div className="text-xs text-slate-400">Aktif Takım</div>
                    <div className="text-3xl font-black text-amber-400 mt-1">
                      {teams.length}
                    </div>
                  </div>
                  <div className="bg-[#121A29] border border-white/10 rounded-lg p-5 transition hover:border-white/30">
                    <div className="text-xs text-slate-400">Kayıtlı Oyuncu</div>
                    <div className="text-3xl font-black text-white mt-1">
                      {users.length}
                    </div>
                  </div>
                  <div className="bg-[#121A29] border border-white/10 rounded-lg p-5 transition hover:border-emerald-400/50">
                    <div className="text-xs text-slate-400">Turnuva</div>
                    <div className="text-3xl font-black text-emerald-400 mt-1">
                      {tournaments.length}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {news[0] && (
              <div
                onClick={() => {
                  setSelectedNewsId(news[0].id);
                  setActiveTab("news");
                }}
                className={`bg-[#121A29] border border-white/10 hover:border-amber-400/60 rounded-lg overflow-hidden grid md:grid-cols-2 ${btnAnim}`}
              >
                {news[0].imageUrl && (
                  <img
                    src={news[0].imageUrl}
                    alt=""
                    className="w-full h-56 object-cover"
                  />
                )}
                <div className="p-6 flex flex-col justify-center">
                  <span className="inline-block w-fit text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm bg-amber-400/15 text-amber-300 mb-2">
                    {homeConfig.newsEyebrow}
                  </span>
                  <h2 className="text-2xl font-black text-white mb-2">{news[0].title}</h2>
                  <p className="text-sm text-slate-300 line-clamp-3">{news[0].body}</p>
                  <span className="text-xs text-amber-400 font-bold mt-4">
                    Haberi detaylı oku →
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PLAYERS */}
        {activeTab === "players" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <UserCheck className="text-amber-400" /> Oyuncu Listesi ({filteredPlayers.length})
              </h1>
              <div className="flex flex-wrap gap-2">
                <input
                  className="bg-[#121A29] border border-white/15 text-white rounded-md px-3.5 py-2 text-sm"
                  placeholder="Oyuncu, rol veya tarz ara..."
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                />
                <select
                  className="bg-[#121A29] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  value={playerPlatformFilter}
                  onChange={(e) => setPlayerPlatformFilter(e.target.value)}
                >
                  <option value="ALL">Tüm Konsollar</option>
                  <option value="PS5">PS5</option>
                  <option value="PS4">PS4</option>
                  <option value="Xbox Series X|S">Xbox Series X|S</option>
                  <option value="Xbox One">Xbox One</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredPlayers.map((p) => {
                const tag = p.gamerTag || fallbackTagFromUid(p.id);
                const ut = userTeamOf(p);
                const isFriend = myFriends.includes(p.id);
                const pendingInvite =
                  myTeam &&
                  invites.some(
                    (i) =>
                      i.teamId === myTeam.id &&
                      i.toUserId === p.id &&
                      i.status === "pending"
                  );
                return (
                  <div
                    key={p.id}
                    className="bg-[#121A29] border border-white/10 hover:border-amber-400/40 transition rounded-lg p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={p.avatarUrl || makeAvatar(tag)}
                        alt={tag}
                        className="w-12 h-12 rounded-full object-cover border border-white/15"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate flex items-center gap-1.5">
                          {tag}
                          {isFriend && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                              Arkadaş
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {p.platform || "PS5"} • {p.perspective || "TPP"} •{" "}
                          {p.playstyle || "Agro"}
                        </div>
                        <div className="text-[11px] text-amber-400 font-semibold truncate">
                          {ut ? `Takım: ${ut.name}` : "Takımsız"}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedUserId(p.id)}
                        className={`flex-1 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold py-2 rounded-md flex items-center justify-center gap-1 ${btnAnim}`}
                      >
                        <Eye className="w-3.5 h-3.5" /> Profil
                      </button>
                      {user && p.id !== user.uid && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleFriend(p.id)}
                            className={`text-xs font-semibold px-2.5 py-2 rounded-md border flex items-center gap-1 ${btnAnim} ${
                              isFriend
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                : "bg-[#0B0F17] text-white border-white/15"
                            }`}
                            title={isFriend ? "Arkadaşlıktan Çıkar" : "Arkadaş Ekle"}
                          >
                            {isFriend ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <UserPlus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {isCaptain && !(myTeam?.members || []).includes(p.id) && (
                            <button
                              type="button"
                              disabled={pendingInvite}
                              onClick={() => invitePlayerToTeam(p)}
                              className={`text-xs font-semibold px-2.5 py-2 rounded-md bg-white/15 text-white disabled:opacity-40 ${btnAnim}`}
                              title={pendingInvite ? "Davet Bekliyor" : "Kadroya Davet Et"}
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openDmWith(p.id)}
                            className={`bg-amber-400 text-[#0B0F17] text-xs font-black px-3 py-2 rounded-md flex items-center gap-1 ${btnAnim}`}
                          >
                            <Send className="w-3.5 h-3.5" /> DM
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NEWS */}
        {activeTab === "news" && (
          <div className="space-y-5">
            {selectedNews ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedNewsId(null)}
                    className={`inline-flex items-center gap-1.5 bg-[#121A29] border border-white/15 text-white px-4 py-2 rounded-md text-sm font-semibold ${btnAnim}`}
                  >
                    <ArrowLeft className="w-4 h-4" /> Tüm Haberlere Dön
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => deleteNews(selectedNews.id)}
                      className={`inline-flex items-center gap-1.5 bg-red-600 text-white px-4 py-2 rounded-md text-sm font-bold ${btnAnim}`}
                    >
                      <Trash2 className="w-4 h-4" /> Haberi Sil
                    </button>
                  )}
                </div>
                <article className="bg-[#121A29] border border-white/10 rounded-lg overflow-hidden">
                  {selectedNews.imageUrl && (
                    <img
                      src={selectedNews.imageUrl}
                      alt={selectedNews.title}
                      className="w-full max-h-[420px] object-cover"
                    />
                  )}
                  <div className="p-7 space-y-3">
                    <h1 className="text-3xl font-black text-white">{selectedNews.title}</h1>
                    <p className="text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {selectedNews.body}
                    </p>
                  </div>
                </article>
              </div>
            ) : (
              <>
                <h1 className="text-2xl font-black text-white flex items-center gap-2">
                  <Newspaper className="text-amber-400" /> Haberler & Duyurular
                </h1>
                <div className="grid md:grid-cols-2 gap-4">
                  {news.map((n) => (
                    <article
                      key={n.id}
                      onClick={() => setSelectedNewsId(n.id)}
                      className={`relative bg-[#121A29] border border-white/10 hover:border-amber-400/60 rounded-lg overflow-hidden ${btnAnim}`}
                    >
                      {n.imageUrl && (
                        <img
                          src={n.imageUrl}
                          alt={n.title}
                          className="w-full h-52 object-cover"
                        />
                      )}
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h2 className="text-lg font-bold text-white">{n.title}</h2>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNews(n.id);
                              }}
                              className={`bg-red-500/20 text-red-300 border border-red-400/30 px-2.5 py-1 rounded-sm text-xs font-semibold flex items-center gap-1 shrink-0 ${btnAnim}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Sil
                            </button>
                          )}
                        </div>
                        <p className="text-slate-300 text-sm line-clamp-3">{n.body}</p>
                        <div className="text-xs text-amber-400 font-bold mt-3">
                          Detayları aç →
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TEAMS */}
        {activeTab === "teams" && (
          <div className="space-y-6">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Users className="text-amber-400" /> Takım Vitrini
            </h1>
            {user && !myTeam && (
              <form
                onSubmit={createTeam}
                className="bg-[#121A29] border border-white/10 rounded-lg p-5 grid md:grid-cols-4 gap-3"
              >
                <input
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2.5 text-sm"
                  placeholder="Yeni Takım Adı"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  required
                />
                <label
                  className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                >
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>{newTeamLogoData ? "Logo Seçildi" : "Logo Yükle (PNG/JPG)"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImagePick(e, setNewTeamLogoData)}
                  />
                </label>
                <input
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2.5 text-sm"
                  placeholder="Kısa Açıklama"
                  value={newTeamBio}
                  onChange={(e) => setNewTeamBio(e.target.value)}
                />
                <button
                  disabled={busy}
                  className={`bg-amber-400 text-[#0B0F17] font-black rounded-md px-4 py-2.5 text-sm ${btnAnim}`}
                >
                  + Takım Kur
                </button>
              </form>
            )}
            {user && myTeam && (
              <div className="bg-amber-500/15 border border-amber-400/30 rounded-md p-3 text-sm text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Tek takım kuralı aktif: <b>{myTeam.name}</b> kadrosundasınız.
              </div>
            )}
            <div className="grid md:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#121A29] border border-white/10 rounded-lg p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={t.logoUrl || makeAvatar(t.name)}
                      alt={t.name}
                      className="w-14 h-14 rounded-md object-contain bg-white/5 p-1 border border-white/10"
                    />
                    <div>
                      <h3 className="font-bold text-lg text-white">{t.name}</h3>
                      <div className="text-xs text-slate-400">
                        Kaptan: {t.captainTag || "Kaptan"} • {(t.members || []).length} Oyuncu
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectedTeamId(t.id)}
                      className={`flex-1 bg-white/10 hover:bg-white/15 text-white font-semibold py-2 rounded-md text-sm flex items-center justify-center gap-1.5 ${btnAnim}`}
                    >
                      <Eye className="w-4 h-4" /> İncele
                    </button>
                    {user && !myTeam && (
                      <button
                        type="button"
                        onClick={() => joinTeam(t)}
                        className={`bg-amber-400 text-[#0B0F17] font-black px-3 py-2 rounded-md text-sm ${btnAnim}`}
                      >
                        Katıl
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MY TEAM */}
        {activeTab === "myteam" && user && myTeam && (
          <div className="space-y-6">
            <div className="bg-[#121A29] border border-white/10 rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={myTeam.logoUrl || makeAvatar(myTeam.name)}
                  alt=""
                  className="w-20 h-20 rounded-md object-contain bg-white/5 p-1.5 border border-white/15"
                />
                <div>
                  <h1 className="text-2xl font-black text-white">{myTeam.name}</h1>
                  <p className="text-slate-300 text-sm">{myTeam.bio}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {isCaptain ? (
                  <>
                    <label
                      className={`bg-amber-400 text-[#0B0F17] px-4 py-2 rounded-md text-sm font-black flex items-center gap-1.5 ${btnAnim}`}
                    >
                      <Upload className="w-4 h-4" /> Logo Yükle
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={updateTeamLogoFile}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => deleteTeam(myTeam)}
                      className={`bg-red-500/20 text-red-300 border border-red-400/30 px-4 py-2 rounded-md text-sm font-semibold ${btnAnim}`}
                    >
                      Takımı Dağıt
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={leaveTeam}
                    className={`bg-red-500/20 text-red-300 border border-red-400/30 px-4 py-2 rounded-md text-sm font-semibold ${btnAnim}`}
                  >
                    Takımdan Ayrıl
                  </button>
                )}
              </div>
            </div>
            <div className="bg-[#121A29] border border-white/10 rounded-lg p-5 space-y-2">
              {(myTeam.members || []).map((mid) => {
                const m = users.find((u) => u.id === mid);
                const tag = m?.gamerTag || fallbackTagFromUid(mid);
                return (
                  <div
                    key={mid}
                    className="flex items-center justify-between bg-[#0B0F17] border border-white/10 p-3 rounded-md"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedUserId(mid)}
                      className={`flex items-center gap-3 text-left ${btnAnim}`}
                    >
                      <img
                        src={m?.avatarUrl || makeAvatar(tag)}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div>
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          {tag}
                          {mid === myTeam.captainId && (
                            <Crown className="w-4 h-4 text-amber-400" />
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {m?.platform || "PS5"} • {m?.role || "Squad Oyuncusu"}
                        </div>
                      </div>
                    </button>
                    {isCaptain && mid !== user.uid && (
                      <button
                        type="button"
                        onClick={() => kickMember(mid)}
                        className={`text-xs bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1.5 rounded-md flex items-center gap-1 ${btnAnim}`}
                      >
                        <UserMinus className="w-3.5 h-3.5" /> At
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MARKET */}
        {activeTab === "market" && (
          <div className="space-y-6">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Megaphone className="text-amber-400" /> Oyuncu Ara / Takım Ara
            </h1>
            {user && (
              <form
                onSubmit={createPost}
                className="bg-[#121A29] border border-white/10 rounded-lg p-5 grid md:grid-cols-4 gap-3"
              >
                <select
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value)}
                >
                  <option value="lft">Takım Arıyorum</option>
                  <option value="lfp">Oyuncu Arıyoruz</option>
                </select>
                <input
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  placeholder="Başlık"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  required
                />
                <input
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  placeholder="Detay"
                  value={postDesc}
                  onChange={(e) => setPostDesc(e.target.value)}
                />
                <button
                  className={`bg-amber-400 text-[#0B0F17] font-black rounded-md px-4 py-2 text-sm ${btnAnim}`}
                >
                  İlan Yayınla
                </button>
              </form>
            )}
            <div className="grid md:grid-cols-2 gap-4">
              {posts.map((p) => {
                const author = users.find((u) => u.id === p.authorId);
                const authorTag = author?.gamerTag || p.authorTag;
                return (
                  <div
                    key={p.id}
                    className="bg-[#121A29] border border-white/10 rounded-lg p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold px-2 py-0.5 rounded-sm bg-amber-400/15 text-amber-300">
                        {p.type === "lft" ? "TAKIM ARIYOR" : "OYUNCU ARIYOR"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectedUserId(p.authorId)}
                        className={`flex items-center gap-2 font-semibold text-slate-200 hover:text-amber-300 ${btnAnim}`}
                      >
                        <img
                          src={author?.avatarUrl || makeAvatar(authorTag)}
                          alt=""
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        {authorTag}
                      </button>
                    </div>
                    <h3 className="font-bold text-white">{p.title}</h3>
                    <p className="text-sm text-slate-300">{p.desc}</p>
                    {user && p.authorId !== user.uid && (
                      <button
                        type="button"
                        onClick={() => openDmWith(p.authorId)}
                        className={`text-xs bg-white/10 hover:bg-amber-400 hover:text-[#0B0F17] text-white font-semibold px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 ${btnAnim}`}
                      >
                        <Send className="w-3.5 h-3.5" /> Profil & DM
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TOURNAMENTS */}
        {activeTab === "tournaments" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Trophy className="text-amber-400" /> Turnuvalar
            </h1>
            <div className="grid md:grid-cols-2 gap-4">
              {tournaments.map((t) => {
                const myReg = myTeam
                  ? effectiveRegistrations.find(
                      (r) => r.tournamentId === t.id && r.teamId === myTeam.id
                    )
                  : null;
                const tourCount = effectiveRegistrations.filter(
                  (r) => r.tournamentId === t.id
                ).length;
                const statusMeta = myReg
                  ? STATUS_META[myReg.status] || STATUS_META.pending
                  : null;
                return (
                  <div
                    key={t.id}
                    onClick={() => setInspectedTournamentId(t.id)}
                    className={`bg-[#121A29] border border-white/10 hover:border-amber-400/60 rounded-lg overflow-hidden ${btnAnim}`}
                  >
                    {t.imageUrl && (
                      <img
                        src={t.imageUrl}
                        alt={t.title}
                        className="w-full h-44 object-cover"
                      />
                    )}
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xl font-bold text-white">{t.title}</h2>
                        {statusMeta && (
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-sm border ${statusMeta.cls}`}
                          >
                            {statusMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-slate-300">
                        Tarih: {t.date || "-"} • Ödül: {t.prize || "-"} • {tourCount} Takım
                      </div>
                      {(myReg?.status === "approved" || isAdmin) && (
                        <div className="bg-emerald-500/15 border border-emerald-400/30 rounded-md p-3 text-xs text-emerald-200">
                          <b>Lobi Bilgileri:</b> {t.lobbyInfo || "Henüz girilmedi."}
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-bold text-amber-400">
                          Detay, Puan & Kadrolar →
                        </span>
                        {!myReg && isCaptain && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              registerForTournament(t);
                            }}
                            className={`bg-amber-400 text-[#0B0F17] font-black px-3.5 py-1.5 rounded-md text-xs ${btnAnim}`}
                          >
                            Kaydet ({myTeam.name})
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CHAT */}
        {activeTab === "chat" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <MessageSquare className="text-amber-400" /> Sohbet Kanalları
              </h1>
              <div className="flex gap-2">
                {[
                  { id: "global", label: "Global Chat" },
                  { id: "team", label: "Takım Chat" },
                  { id: "dm", label: "Özel DM" },
                ].map((ch) => (
                  <button
                    type="button"
                    key={ch.id}
                    onClick={() => setChatChannel(ch.id)}
                    className={`px-4 py-2 rounded-md text-sm font-bold ${btnAnim} ${
                      chatChannel === ch.id
                        ? "bg-amber-400 text-[#0B0F17]"
                        : "bg-[#121A29] text-slate-300 border border-white/10"
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {chatChannel === "global" && homeConfig.pinnedNotice && (
              <div className="bg-amber-400/15 border border-amber-400/30 text-amber-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
                <Pin className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{homeConfig.pinnedNotice}</span>
              </div>
            )}

            <div className="grid md:grid-cols-4 gap-4">
              {chatChannel === "dm" && (
                <div className="bg-[#121A29] border border-white/10 rounded-lg p-3 space-y-1.5">
                  <div className="text-xs font-bold text-slate-400 px-2 py-1">
                    Arkadaşlar & Kişiler
                  </div>
                  {users
                    .filter((u) => u.id !== user?.uid && !u.banned)
                    .sort((a, b) => {
                      const af = myFriends.includes(a.id) ? 1 : 0;
                      const bf = myFriends.includes(b.id) ? 1 : 0;
                      if (af !== bf) return bf - af;
                      return dmContacts.includes(b.id) ? 1 : dmContacts.includes(a.id) ? -1 : 0;
                    })
                    .map((u) => {
                      const tag = u.gamerTag || fallbackTagFromUid(u.id);
                      const isFriend = myFriends.includes(u.id);
                      return (
                        <button
                          type="button"
                          key={u.id}
                          onClick={() => setDmPeerId(u.id)}
                          className={`w-full flex items-center justify-between gap-2 p-2 rounded-md text-left text-sm ${btnAnim} ${
                            dmPeerId === u.id
                              ? "bg-amber-400/15 text-amber-300 font-bold"
                              : "text-slate-200 hover:bg-white/10"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={u.avatarUrl || makeAvatar(tag)}
                              alt=""
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                            <span className="truncate">{tag}</span>
                          </div>
                          {isFriend && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-emerald-500/15 text-emerald-300 shrink-0">
                              Arkadaş
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              )}

              <div
                className={`${
                  chatChannel === "dm" ? "md:col-span-3" : "md:col-span-4"
                } bg-[#121A29] border border-white/10 rounded-lg flex flex-col h-[500px]`}
              >
                <div className="px-4 py-3 border-b border-white/10 text-sm font-bold text-white">
                  {chatChannel === "global" && "Global Kanal (Herkese Açık)"}
                  {chatChannel === "team" &&
                    (myTeam ? `Takım Kanalı — ${myTeam.name}` : "Bir takıma üye değilsiniz")}
                  {chatChannel === "dm" &&
                    (dmPeerId
                      ? `Özel DM — ${
                          users.find((u) => u.id === dmPeerId)?.gamerTag ||
                          fallbackTagFromUid(dmPeerId)
                        }`
                      : "Sol listeden bir oyuncu seçin")}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0B0F17]/70">
                  {(chatChannel === "global"
                    ? globalMessages
                    : chatChannel === "team"
                    ? activeTeamChat
                    : activeDmThread
                  ).map((m) => {
                    const sender = users.find((u) => u.id === m.senderId);
                    const senderName =
                      sender?.gamerTag ||
                      m.senderTag ||
                      fallbackTagFromUid(m.senderId || "");
                    const senderAvatar =
                      sender?.avatarUrl || m.senderAvatar || makeAvatar(senderName);
                    const isMine = m.senderId === user?.uid;

                    return (
                      <div
                        key={m.id}
                        className={`flex items-start gap-2.5 pk-tab-anim ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <button
                            type="button"
                            onClick={() => setInspectedUserId(m.senderId)}
                            className={`shrink-0 ${btnAnim}`}
                          >
                            <img
                              src={senderAvatar}
                              alt={senderName}
                              className="w-9 h-9 rounded-full object-cover border border-white/15"
                            />
                          </button>
                        )}
                        <div
                          className={`max-w-md px-3.5 py-2.5 rounded-md text-sm ${
                            isMine
                              ? "bg-amber-400 text-[#0B0F17] font-medium"
                              : "bg-[#121A29] text-slate-100 border border-white/10"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <button
                              type="button"
                              onClick={() => setInspectedUserId(m.senderId)}
                              className={`text-[11px] font-black ${
                                isMine ? "text-[#0B0F17] underline" : "text-amber-400"
                              }`}
                            >
                              {senderName}
                            </button>
                            {isMine && (
                              <span className="text-[10px] bg-black/15 px-1.5 py-0.5 rounded-sm font-bold">
                                Sen
                              </span>
                            )}
                          </div>
                          <div className="break-words">{m.text}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={sendChatMessage}
                  className="p-3 border-t border-white/10 flex gap-2 bg-[#121A29]"
                >
                  <input
                    className="flex-1 bg-[#0B0F17] border border-white/15 text-white rounded-md px-3.5 py-2 text-sm"
                    placeholder={
                      user ? "Mesaj yaz..." : "Mesaj göndermek için giriş yapın"
                    }
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    disabled={!user}
                  />
                  <button
                    disabled={!user}
                    className={`bg-amber-400 text-[#0B0F17] font-black px-4 py-2 rounded-md text-sm flex items-center gap-1.5 disabled:opacity-40 ${btnAnim}`}
                  >
                    <Send className="w-4 h-4" /> Gönder
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* RULES */}
        {activeTab === "rules" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <BookOpen className="text-amber-400" /> Topluluk Kuralları
            </h1>
            {rules.map((r, i) => (
              <div
                key={r.id}
                className="bg-[#121A29] border border-white/10 rounded-lg p-5"
              >
                <h3 className="font-bold text-amber-400 mb-1">
                  {i + 1}. {r.title}
                </h3>
                <p className="text-sm text-slate-300 whitespace-pre-wrap">{r.body}</p>
              </div>
            ))}
          </div>
        )}

        {/* PROFILE */}
        {activeTab === "profile" && user && (
          <div className="max-w-2xl mx-auto space-y-6">
            {myInvites.length > 0 && (
              <div className="bg-[#121A29] border border-amber-400/40 rounded-lg p-4 space-y-2.5">
                <h3 className="text-sm font-black text-amber-400 flex items-center gap-1.5">
                  <Mail className="w-4 h-4" /> Kadro Davetleri ({myInvites.length})
                </h3>
                {myInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-[#0B0F17] border border-white/10 p-3 rounded-md text-sm"
                  >
                    <div className="text-white">
                      <b>{inv.teamName}</b> seni kadroya davet etti{" "}
                      <span className="text-xs text-slate-400">({inv.fromTag})</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => respondInvite(inv, true)}
                        className={`bg-emerald-600 text-white px-3 py-1 rounded-sm text-xs font-bold ${btnAnim}`}
                      >
                        Kabul Et
                      </button>
                      <button
                        type="button"
                        onClick={() => respondInvite(inv, false)}
                        className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1 rounded-sm text-xs font-semibold ${btnAnim}`}
                      >
                        Reddet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-[#121A29] border border-white/10 rounded-lg overflow-hidden">
              <div className="h-32 bg-[#0B0F17] relative">
                {profileBannerData && (
                  <img
                    src={profileBannerData}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="p-6 pt-0 flex flex-wrap items-end gap-5 -mt-10">
                <img
                  src={
                    profileAvatarData ||
                    makeAvatar(profileTag || fallbackTagFromUid(user.uid))
                  }
                  alt=""
                  className="w-24 h-24 rounded-full object-cover border-4 border-[#121A29] bg-[#0B0F17] shadow"
                />
                <div className="pt-10 space-y-1">
                  <h2 className="text-2xl font-black text-white">
                    {profileTag || fallbackTagFromUid(user.uid)}
                  </h2>
                  <div className="text-sm text-slate-400 flex flex-wrap items-center gap-1.5">
                    <Gamepad2 className="w-4 h-4 text-amber-400" />
                    {profilePlatform} • {profileRole} • {profilePerspective} •{" "}
                    {profilePlaystyle}
                  </div>
                  <p className="text-xs text-slate-300">{profileBio}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {myTeam && (
                      <span className="inline-flex items-center bg-white/10 border border-white/10 rounded-sm px-2.5 py-0.5 text-xs font-semibold text-white">
                        {myTeam.name}
                      </span>
                    )}
                    <span className="inline-flex items-center bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 rounded-sm px-2.5 py-0.5 text-xs font-semibold">
                      {myFriends.length} Arkadaş
                    </span>
                    <span className="inline-flex items-center bg-white/10 border border-white/10 rounded-sm px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                      Aktif: {profileActiveHours}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={saveProfile}
              className="bg-[#121A29] border border-white/10 rounded-lg p-6 space-y-3"
            >
              <input
                className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                value={profileTag}
                onChange={(e) => {
                  setProfileDirty(true);
                  setProfileTag(e.target.value);
                }}
                placeholder="Oyuncu Adı"
              />
              <div className="grid sm:grid-cols-3 gap-2">
                <select
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  value={profilePerspective}
                  onChange={(e) => {
                    setProfileDirty(true);
                    setProfilePerspective(e.target.value);
                  }}
                >
                  <option value="TPP">TPP</option>
                  <option value="FPP">FPP</option>
                </select>
                <select
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  value={profilePlaystyle}
                  onChange={(e) => {
                    setProfileDirty(true);
                    setProfilePlaystyle(e.target.value);
                  }}
                >
                  <option value="Agro / Rush">Agro / Rush</option>
                  <option value="Pozisyon / Makro">Pozisyon / Makro</option>
                  <option value="Hibrit / Esnek">Hibrit / Esnek</option>
                </select>
                <input
                  className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                  placeholder="Aktif Saat (21:00-01:00)"
                  value={profileActiveHours}
                  onChange={(e) => {
                    setProfileDirty(true);
                    setProfileActiveHours(e.target.value);
                  }}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                <label
                  className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                >
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>Profil Fotoğrafı</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      setProfileDirty(true);
                      handleImagePick(e, setProfileAvatarData);
                    }}
                  />
                </label>
                <label
                  className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                >
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>Kapak / Banner Görseli</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      setProfileDirty(true);
                      handleImagePick(e, setProfileBannerData, 720);
                    }}
                  />
                </label>
              </div>

              {myAwardsNormalized.length > 0 && (
                <div className="bg-[#0B0F17] border border-white/10 rounded-md p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-400">
                    Öne Çıkan Rozetler (Max 3)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {myAwardsNormalized.map((a) => {
                      const active = profileFeaturedAwards.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => toggleFeaturedAward(a.id)}
                          className={`px-2.5 py-1 rounded-sm text-xs font-bold border ${btnAnim} ${
                            active
                              ? "bg-amber-400/20 text-amber-200 border-amber-400/40"
                              : "bg-[#121A29] text-slate-300 border-white/10"
                          }`}
                        >
                          {active ? "★ " : ""}
                          {a.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 bg-[#0B0F17] px-3 py-2.5 rounded-md border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileSnowEnabled}
                  onChange={(e) => {
                    setProfileDirty(true);
                    setProfileSnowEnabled(e.target.checked);
                  }}
                />
                <Snowflake className="w-4 h-4 text-sky-300" />
                Kış / Kar Yağışı Efektini Göster
              </label>

              <textarea
                className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                rows="3"
                value={profileBio}
                onChange={(e) => {
                  setProfileDirty(true);
                  setProfileBio(e.target.value);
                }}
              />
              <button
                className={`bg-amber-400 text-[#0B0F17] font-black px-5 py-2.5 rounded-md text-sm ${btnAnim}`}
              >
                Kaydet
              </button>
            </form>
          </div>
        )}

        {/* ADMIN */}
        {activeTab === "admin" && isAdmin && (
          <div className="space-y-6">
            <h1 className="text-2xl font-black text-red-400 flex items-center gap-2">
              <Lock /> Admin Yönetim Paneli
            </h1>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "home", label: "Marka, Kış & Slayt" },
                { id: "tournaments", label: "Turnuva & Onay" },
                { id: "users", label: "Oyuncular (Ban / Sil)" },
                { id: "news", label: "Haber" },
                { id: "rules", label: "Kurallar" },
                { id: "awards", label: "Ödül Ver / Geri Al" },
                { id: "teams", label: "Takımlar" },
              ].map((s) => (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => setAdminSubTab(s.id)}
                  className={`px-3.5 py-2 rounded-md text-sm font-semibold ${btnAnim} ${
                    adminSubTab === s.id
                      ? "bg-red-600 text-white"
                      : "bg-[#121A29] text-slate-300 border border-white/10"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {adminSubTab === "home" && (
              <div className="grid md:grid-cols-2 gap-5">
                <form
                  onSubmit={saveHomeConfig}
                  className="bg-[#121A29] border border-white/10 p-5 rounded-lg space-y-3"
                >
                  <h2 className="font-bold text-amber-400 flex items-center gap-2">
                    <Home className="w-4 h-4" /> Sol Üst Marka, Logo & Kış Teması
                  </h2>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-2.5 py-2 text-xs"
                      placeholder="Marka (PUBG)"
                      value={homeForm.brandTitle}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, brandTitle: e.target.value })
                      }
                    />
                    <input
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-2.5 py-2 text-xs"
                      placeholder="Vurgu (KONSOL)"
                      value={homeForm.brandAccent}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, brandAccent: e.target.value })
                      }
                    />
                    <input
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-2.5 py-2 text-xs"
                      placeholder="Kısa Kod (PK)"
                      value={homeForm.brandBadge}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, brandBadge: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex gap-2">
                    <label
                      className={`flex-1 flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2 text-xs ${btnAnim}`}
                    >
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>
                        {homeForm.brandLogoUrl ? "Üst Logo Seçildi" : "Sol Üst Logo (PNG/SVG)"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImagePick(
                            e,
                            (url) => setHomeForm((prev) => ({ ...prev, brandLogoUrl: url })),
                            220
                          )
                        }
                      />
                    </label>
                    {homeForm.brandLogoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setHomeForm((prev) => ({ ...prev, brandLogoUrl: "" }))
                        }
                        className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 rounded-md text-xs font-semibold ${btnAnim}`}
                      >
                        Logoyu Sil
                      </button>
                    )}
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-sky-200 bg-sky-500/15 border border-sky-400/30 px-3 py-2.5 rounded-md cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!homeForm.winterTheme}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, winterTheme: e.target.checked })
                      }
                    />
                    <Snowflake className="w-4 h-4 text-sky-300" />
                    Yeni Yıl / Kar Yağışı Temasını Aktif Et
                  </label>
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Global Sohbet Sabit Duyurusu"
                    value={homeForm.pinnedNotice || ""}
                    onChange={(e) =>
                      setHomeForm({ ...homeForm, pinnedNotice: e.target.value })
                    }
                  />
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Üst Mini Etiket"
                    value={homeForm.badge}
                    onChange={(e) => setHomeForm({ ...homeForm, badge: e.target.value })}
                  />
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Ana Başlık"
                    value={homeForm.title}
                    onChange={(e) => setHomeForm({ ...homeForm, title: e.target.value })}
                  />
                  <textarea
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    rows="2"
                    placeholder="Açıklama Metni"
                    value={homeForm.subtitle}
                    onChange={(e) =>
                      setHomeForm({ ...homeForm, subtitle: e.target.value })
                    }
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-2.5 py-2 text-xs"
                      placeholder="Slayt Mini Başlığı"
                      value={homeForm.slidesEyebrow}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, slidesEyebrow: e.target.value })
                      }
                    />
                    <input
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-2.5 py-2 text-xs"
                      placeholder="Özet Mini Başlığı"
                      value={homeForm.statsEyebrow}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, statsEyebrow: e.target.value })
                      }
                    />
                    <input
                      className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-2.5 py-2 text-xs"
                      placeholder="Duyuru Mini Başlığı"
                      value={homeForm.newsEyebrow}
                      onChange={(e) =>
                        setHomeForm({ ...homeForm, newsEyebrow: e.target.value })
                      }
                    />
                  </div>
                  <label
                    className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                  >
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span>
                      {homeForm.heroImageUrl
                        ? "Arka Plan Görseli Seçildi"
                        : "Arka Plan Görseli Yükle"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleImagePick(
                          e,
                          (url) => setHomeForm((prev) => ({ ...prev, heroImageUrl: url })),
                          680
                        )
                      }
                    />
                  </label>
                  <button
                    className={`bg-amber-400 text-[#0B0F17] font-black px-5 py-2 rounded-md text-sm ${btnAnim}`}
                  >
                    Kaydet
                  </button>
                </form>

                <div className="bg-[#121A29] border border-white/10 p-5 rounded-lg space-y-4">
                  <form onSubmit={addHomeSlide} className="space-y-3">
                    <h2 className="font-bold text-amber-400 flex items-center gap-2">
                      <Images className="w-4 h-4" /> Linkli Slayt Ekle
                    </h2>
                    <input
                      className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                      placeholder="Slayt Başlığı"
                      value={slideTitleInput}
                      onChange={(e) => setSlideTitleInput(e.target.value)}
                    />
                    <select
                      className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                      value={slideTargetTab}
                      onChange={(e) => setSlideTargetTab(e.target.value)}
                    >
                      {SLIDE_TARGETS.map((t) => (
                        <option key={t.id} value={t.id}>
                          Tıklanınca Git: {t.label}
                        </option>
                      ))}
                    </select>
                    <label
                      className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                    >
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>
                        {slideImgData ? "Slayt Görseli Seçildi" : "Slayt Görseli Seç"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImagePick(e, setSlideImgData, 680)}
                      />
                    </label>
                    <button
                      className={`bg-amber-400 text-[#0B0F17] font-black px-5 py-2 rounded-md text-sm ${btnAnim}`}
                    >
                      + Slayt Ekle
                    </button>
                  </form>

                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {homeSlides.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between bg-[#0B0F17] border border-white/10 p-2.5 rounded-md text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={s.imageUrl}
                            alt=""
                            className="w-14 h-9 rounded-sm object-cover shrink-0"
                          />
                          <div className="truncate">
                            <div className="font-medium text-white truncate">{s.title}</div>
                            <div className="text-[11px] text-slate-400">
                              Hedef: {s.targetTab || "tournaments"}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteDoc(doc(db, "homeSlides", s.id))}
                          className={`text-red-400 p-1.5 ${btnAnim}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === "tournaments" && (
              <div className="space-y-4">
                <form
                  onSubmit={addTournament}
                  className="bg-[#121A29] border border-white/10 p-5 rounded-lg grid md:grid-cols-2 gap-3"
                >
                  <input
                    className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Turnuva Adı"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    required
                  />
                  <input
                    className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Tarih"
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                  />
                  <input
                    className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Ödül"
                    value={tourPrize}
                    onChange={(e) => setTourPrize(e.target.value)}
                  />
                  <input
                    className="bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Lobi Bilgisi"
                    value={tourLobby}
                    onChange={(e) => setTourLobby(e.target.value)}
                  />
                  <textarea
                    className="md:col-span-2 bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    rows="2"
                    placeholder="Turnuva Kuralları & Detayları"
                    value={tourRules}
                    onChange={(e) => setTourRules(e.target.value)}
                  />
                  <label
                    className={`md:col-span-2 flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                  >
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span>
                      {tourImgData ? "Turnuva Görseli Seçildi" : "Turnuva Görseli Yükle"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setTourImgData, 640)}
                    />
                  </label>
                  <button
                    className={`md:col-span-2 bg-amber-400 text-[#0B0F17] font-black py-2 rounded-md text-sm ${btnAnim}`}
                  >
                    + Turnuva Oluştur
                  </button>
                </form>

                {tournaments.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Mevcut Turnuvalar
                    </h3>
                    {tournaments.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-wrap justify-between items-center gap-2 bg-[#121A29] border border-white/10 p-3 rounded-md text-sm"
                      >
                        <div>
                          <b className="text-white">{t.title}</b>{" "}
                          <span className="text-xs text-slate-400">
                            ({t.date || "Tarihsiz"} • {t.prize || "Ödülsüz"})
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectedTournamentId(t.id)}
                            className={`bg-white/10 text-white px-3 py-1 rounded-sm text-xs font-semibold ${btnAnim}`}
                          >
                            Detay & Puan
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTournament(t.id)}
                            className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1 rounded-sm text-xs font-semibold flex items-center gap-1 ${btnAnim}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Sil
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {effectiveRegistrations.map((r) => {
                  const meta = STATUS_META[r.status] || STATUS_META.pending;
                  return (
                    <div
                      key={r.id}
                      className="flex flex-wrap justify-between items-center gap-2 bg-[#121A29] border border-white/10 p-3 rounded-md text-sm"
                    >
                      <div className="flex items-center gap-2 text-white">
                        <b>{r.teamName}</b> → {r.tournamentTitle}
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-sm border ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setRegistrationStatus(r.id, "approved")}
                          className={`bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Onayla
                        </button>
                        <button
                          type="button"
                          onClick={() => setRegistrationStatus(r.id, "rejected")}
                          className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reddet
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {adminSubTab === "users" && (
              <div className="space-y-2">
                {users.map((u) => {
                  const ut = userTeamOf(u);
                  const tag = u.gamerTag || fallbackTagFromUid(u.id);
                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap justify-between items-center gap-2 bg-[#121A29] border border-white/10 p-3 rounded-md text-sm"
                    >
                      <span className="text-slate-200">
                        <b>{tag}</b> {u.email && `(${u.email})`}{" "}
                        {ut && `[${ut.name}]`}{" "}
                        {u.banned && (
                          <span className="text-red-400 font-bold">BANLI</span>
                        )}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), { avatarUrl: "" })
                          }
                          className={`bg-amber-500/20 text-amber-200 border border-amber-400/30 px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                        >
                          <ImageOff className="w-3.5 h-3.5" /> Fotoğrafı Kaldır
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), { banned: !u.banned })
                          }
                          className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                        >
                          <Ban className="w-3.5 h-3.5" />{" "}
                          {u.banned ? "Banı Kaldır" : "Banla"}
                        </button>
                        {u.id !== user.uid && (
                          <button
                            type="button"
                            onClick={() => deleteUserCompletely(u)}
                            className={`bg-red-600 text-white px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Sil
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {adminSubTab === "news" && (
              <div className="space-y-4">
                <form
                  onSubmit={addNews}
                  className="bg-[#121A29] border border-white/10 p-5 rounded-lg space-y-3"
                >
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Haber Başlığı"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    required
                  />
                  <label
                    className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                  >
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span>{newsImgData ? "Kapak Seçildi" : "Kapak Yükle"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setNewsImgData, 640)}
                    />
                  </label>
                  <textarea
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    rows="4"
                    value={newsBody}
                    onChange={(e) => setNewsBody(e.target.value)}
                  />
                  <button
                    className={`bg-amber-400 text-[#0B0F17] font-black px-5 py-2 rounded-md text-sm ${btnAnim}`}
                  >
                    Haber Yayınla
                  </button>
                </form>

                {news.map((n) => (
                  <div
                    key={n.id}
                    className="flex justify-between items-center bg-[#121A29] border border-white/10 p-3 rounded-md text-sm"
                  >
                    <b className="text-white">{n.title}</b>
                    <button
                      type="button"
                      onClick={() => deleteNews(n.id)}
                      className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1 rounded-sm text-xs font-semibold flex items-center gap-1 ${btnAnim}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Sil
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "rules" && (
              <div className="space-y-3">
                <form
                  onSubmit={addRule}
                  className="bg-[#121A29] border border-white/10 p-5 rounded-lg space-y-3"
                >
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Kural Başlığı"
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    required
                  />
                  <textarea
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    rows="2"
                    value={ruleBody}
                    onChange={(e) => setRuleBody(e.target.value)}
                  />
                  <button
                    className={`bg-amber-400 text-[#0B0F17] font-black px-5 py-2 rounded-md text-sm ${btnAnim}`}
                  >
                    + Kural Ekle
                  </button>
                </form>
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="flex justify-between items-center bg-[#121A29] border border-white/10 p-3 rounded-md text-sm"
                  >
                    <span className="text-white">{r.title}</span>
                    <button
                      type="button"
                      onClick={() => deleteDoc(doc(db, "rules", r.id))}
                      className={`text-red-400 ${btnAnim}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "awards" && (
              <div className="grid md:grid-cols-2 gap-5">
                <form
                  onSubmit={giveAward}
                  className="bg-[#121A29] border border-white/10 p-5 rounded-lg space-y-3"
                >
                  <h2 className="font-bold text-amber-400">Logolu Ödül Tanımla</h2>
                  <select
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    value={awardTargetType}
                    onChange={(e) => {
                      setAwardTargetType(e.target.value);
                      setAwardTargetId("");
                    }}
                  >
                    <option value="user">Bireysel Oyuncu</option>
                    <option value="team">Takım</option>
                  </select>
                  <select
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    value={awardTargetId}
                    onChange={(e) => setAwardTargetId(e.target.value)}
                    required
                  >
                    <option value="">Seçiniz...</option>
                    {(awardTargetType === "user" ? users : teams).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.gamerTag || item.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="w-full bg-[#0B0F17] border border-white/15 text-white rounded-md px-3 py-2 text-sm"
                    placeholder="Ödül Adı (ör. Sezon 1 Şampiyonu)"
                    value={awardText}
                    onChange={(e) => setAwardText(e.target.value)}
                    required
                  />
                  <label
                    className={`flex items-center justify-center gap-2 bg-[#0B0F17] border border-dashed border-white/25 text-slate-200 rounded-md px-3 py-2.5 text-sm ${btnAnim}`}
                  >
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span>{awardLogoData ? "Ödül Logosu Seçildi" : "Ödül Logosu (PNG/SVG)"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setAwardLogoData, 240)}
                    />
                  </label>
                  <button
                    className={`bg-amber-400 text-[#0B0F17] font-black px-5 py-2 rounded-md text-sm flex items-center gap-1.5 ${btnAnim}`}
                  >
                    <Plus className="w-4 h-4" /> Ödülü Tanımla
                  </button>
                </form>

                <div className="bg-[#121A29] border border-white/10 p-5 rounded-lg space-y-3 max-h-[460px] overflow-y-auto">
                  <h2 className="font-bold text-white">Verilen Ödüller (Geri Al)</h2>
                  {[
                    ...teams.flatMap((t) =>
                      normalizeAwards(t.awards).map((a) => ({
                        type: "team",
                        targetId: t.id,
                        targetLabel: `Takım: ${t.name}`,
                        award: a,
                      }))
                    ),
                    ...users.flatMap((u) =>
                      normalizeAwards(u.awards).map((a) => ({
                        type: "user",
                        targetId: u.id,
                        targetLabel: `Oyuncu: ${u.gamerTag || fallbackTagFromUid(u.id)}`,
                        award: a,
                      }))
                    ),
                  ].length === 0 ? (
                    <div className="text-xs text-slate-400">Henüz ödül verilmemiş.</div>
                  ) : (
                    [
                      ...teams.flatMap((t) =>
                        normalizeAwards(t.awards).map((a) => ({
                          type: "team",
                          targetId: t.id,
                          targetLabel: `Takım: ${t.name}`,
                          award: a,
                        }))
                      ),
                      ...users.flatMap((u) =>
                        normalizeAwards(u.awards).map((a) => ({
                          type: "user",
                          targetId: u.id,
                          targetLabel: `Oyuncu: ${u.gamerTag || fallbackTagFromUid(u.id)}`,
                          award: a,
                        }))
                      ),
                    ].map((row) => (
                      <div
                        key={`${row.type}_${row.targetId}_${row.award.id}`}
                        className="flex items-center justify-between gap-2 bg-[#0B0F17] border border-white/10 p-2.5 rounded-md text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {row.award.logoUrl ? (
                            <img
                              src={row.award.logoUrl}
                              alt=""
                              className="w-8 h-8 rounded-sm object-contain shrink-0"
                            />
                          ) : (
                            <Award className="w-5 h-5 text-amber-400 shrink-0" />
                          )}
                          <div className="truncate">
                            <div className="font-bold text-white truncate">{row.award.title}</div>
                            <div className="text-slate-400 truncate">{row.targetLabel}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => revokeAward(row.type, row.targetId, row.award)}
                          className={`bg-red-500/20 text-red-300 border border-red-400/30 px-2.5 py-1 rounded-sm font-semibold flex items-center gap-1 shrink-0 ${btnAnim}`}
                        >
                          <Undo2 className="w-3.5 h-3.5" /> Geri Al
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {adminSubTab === "teams" && (
              <div className="space-y-2">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="flex justify-between items-center bg-[#121A29] border border-white/10 p-3 rounded-md text-sm"
                  >
                    <span className="text-slate-200">
                      <b>{t.name}</b> — {t.captainTag}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateDoc(doc(db, "teams", t.id), { logoUrl: "" })
                        }
                        className={`bg-amber-500/20 text-amber-200 border border-amber-400/30 px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                      >
                        <ImageOff className="w-3.5 h-3.5" /> Logoyu Kaldır
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTeam(t)}
                        className={`bg-red-500/20 text-red-300 border border-red-400/30 px-3 py-1 rounded-sm flex items-center gap-1 ${btnAnim}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
