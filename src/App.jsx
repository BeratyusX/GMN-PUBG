import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Award,
  Ban,
  BookOpen,
  Check,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Crown,
  ExternalLink,
  Eye,
  Gamepad2,
  Heart,
  Home,
  ImageOff,
  Images,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Megaphone,
  MessageSquare,
  Newspaper,
  Pin,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Shield,
  Snowflake,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
  Upload,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { auth, db } from "./firebase";

const ADMIN_EMAILS = ["admin@pubgkonsol.local"];

const DEFAULT_HOME = {
  brandTitle: "PUBG",
  brandAccent: "KONSOL",
  brandBadge: "PK",
  brandLogoUrl: "",
  badge: "SEZON VITRIN",
  title: "Konsol Rekabeti",
  subtitle: "Kadro kur, turnuvalara katıl, anlık iletişimde kal.",
  heroImageUrl: "",
  slidesEyebrow: "Öne Çıkanlar",
  statsEyebrow: "Özet",
  newsEyebrow: "Duyuru",
  pinnedNotice: "",
  winterTheme: false,
};

const STATUS_META = {
  pending: {
    label: "Beklemede",
    cls: "bg-amber-400/15 text-amber-200 border-amber-300/35",
  },
  approved: {
    label: "Onaylandı",
    cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  },
  rejected: {
    label: "Reddedildi",
    cls: "bg-rose-500/20 text-rose-200 border-rose-400/40",
  },
};

const SLIDE_TARGETS = [
  { id: "tournaments", label: "Turnuvalar" },
  { id: "teams", label: "Takımlar" },
  { id: "market", label: "İlanlar" },
  { id: "news", label: "Haberler" },
  { id: "chat", label: "Sohbet" },
];

const SNOWFLAKES = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 5.7) % 100}%`,
  size: 3 + (i % 3) * 2,
  op: 0.25 + (i % 4) * 0.12,
  dur: `${11 + (i % 7) * 2}s`,
  delay: `${-(i % 9) * 1.4}s`,
}));

const fallbackTagFromUid = (uid = "") => `Oyuncu_${uid.slice(0, 5) || "PK"}`;

const makeAvatar = (label = "PK") => {
  const safe = encodeURIComponent((label || "PK").slice(0, 2).toUpperCase());
  return `https://ui-avatars.com/api/?name=${safe}&background=121A29&color=FBBF24&bold=true`;
};

const dmThreadKey = (a, b) => [a, b].sort().join("__");

const normalizeAwards = (raw) => {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) =>
    typeof item === "string"
      ? { id: `legacy_${idx}_${item}`, title: item, logoUrl: "" }
      : {
          id: item?.id || `aw_${idx}`,
          title: item?.title || "Ödül",
          logoUrl: item?.logoUrl || "",
        }
  );
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const [activeTab, setActiveTab] = useState("home");
  const [adminSubTab, setAdminSubTab] = useState("home");
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");

  const [emailInput, setEmailInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [platformInput, setPlatformInput] = useState("PS5");
  const [roleInput, setRoleInput] = useState("IGL / Kaptan");

  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [posts, setPosts] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [standingsRows, setStandingsRows] = useState([]);
  const [standingDrafts, setStandingDrafts] = useState({});
  const [selectedStandingTourId, setSelectedStandingTourId] = useState("");
  const [invites, setInvites] = useState([]);
  const [news, setNews] = useState([]);
  const [rules, setRules] = useState([]);
  const [homeSlides, setHomeSlides] = useState([]);
  const [globalMessages, setGlobalMessages] = useState([]);
  const [teamMessages, setTeamMessages] = useState([]);
  const [dmMessages, setDmMessages] = useState([]);
  const [deletedUsersMap, setDeletedUsersMap] = useState({});
  const [collectionsReady, setCollectionsReady] = useState(false);

  const [homeConfig, setHomeConfig] = useState(DEFAULT_HOME);
  const [homeForm, setHomeForm] = useState(DEFAULT_HOME);
  const [slideIndex, setSlideIndex] = useState(0);

  const [inspectedTournamentId, setInspectedTournamentId] = useState(null);
  const [inspectedTeamId, setInspectedTeamId] = useState(null);
  const [inspectedUserId, setInspectedUserId] = useState(null);
  const [selectedNewsId, setSelectedNewsId] = useState(null);

  const [playerSearch, setPlayerSearch] = useState("");
  const [playerPlatformFilter, setPlayerPlatformFilter] = useState("ALL");
  const [friendSearch, setFriendSearch] = useState("");

  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamBio, setNewTeamBio] = useState("");
  const [newTeamLogoData, setNewTeamLogoData] = useState("");

  const [postType, setPostType] = useState("lft");
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  const [chatChannel, setChatChannel] = useState("global");
  const [dmPeerId, setDmPeerId] = useState("");
  const [chatText, setChatText] = useState("");

  const [profileTag, setProfileTag] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileRole, setProfileRole] = useState("Squad Oyuncusu");
  const [profilePerspective, setProfilePerspective] = useState("TPP");
  const [profilePlaystyle, setProfilePlaystyle] = useState("Agro / Rush");
  const [profileActiveHours, setProfileActiveHours] = useState("21:00 - 01:00");
  const [profileAvatarData, setProfileAvatarData] = useState("");
  const [profileBannerData, setProfileBannerData] = useState("");
  const [profileFeaturedAwards, setProfileFeaturedAwards] = useState([]);
  const [profileSnowEnabled, setProfileSnowEnabled] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);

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
  const [awardTargetType, setAwardTargetType] = useState("user");
  const [awardTargetId, setAwardTargetId] = useState("");
  const [awardText, setAwardText] = useState("");
  const [awardLogoData, setAwardLogoData] = useState("");

  const notify = (msg, type = "ok") => setNotice({ msg, type });

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current || null);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= 3) setCollectionsReady(true);
    };

    const bindCol = (colName, setter, sorter, onFirst) =>
      onSnapshot(
        collection(db, colName),
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (sorter) rows.sort(sorter);
          setter(rows);
          if (onFirst) onFirst();
        },
        () => {
          if (onFirst) onFirst();
        }
      );

    const u1 = bindCol("users", setUsers, null, markReady);
    const u2 = bindCol(
      "teams",
      setTeams,
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
      markReady
    );
    const u3 = bindCol(
      "tournaments",
      setTournaments,
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
      markReady
    );
    const u4 = bindCol(
      "posts",
      setPosts,
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
    const u5 = bindCol("registrations", setRegistrations);
    const u6 = bindCol("teamInvites", setInvites);
    const u7 = bindCol(
      "news",
      setNews,
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
    const u8 = bindCol("rules", setRules, (a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const u9 = bindCol(
      "homeSlides",
      setHomeSlides,
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );
    const u10 = bindCol(
      "globalMessages",
      setGlobalMessages,
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );
    const u11 = bindCol(
      "teamMessages",
      setTeamMessages,
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );
    const u12 = bindCol(
      "dms",
      setDmMessages,
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );
    const u13 = bindCol("tournamentStandings", setStandingsRows);
    const u14 = onSnapshot(collection(db, "deletedUsers"), (snap) => {
      const map = {};
      snap.docs.forEach((d) => {
        map[d.id] = d.data();
      });
      setDeletedUsersMap(map);
    });
    const u15 = onSnapshot(doc(db, "homeConfig", "main"), (snap) => {
      if (snap.exists()) {
        const merged = { ...DEFAULT_HOME, ...snap.data() };
        setHomeConfig(merged);
        setHomeForm(merged);
      }
    });

    return () => {
      [u1, u2, u3, u4, u5, u6, u7, u8, u9, u10, u11, u12, u13, u14, u15].forEach(
        (fn) => fn && fn()
      );
    };
  }, []);

  useEffect(() => {
    if (!selectedStandingTourId && tournaments.length > 0) {
      setSelectedStandingTourId(tournaments[0].id);
    }
  }, [tournaments, selectedStandingTourId]);

  const activeUserMap = useMemo(() => {
    const map = new Map();
    users.forEach((u) => {
      if (!u.banned && !deletedUsersMap[u.id]) map.set(u.id, u);
    });
    return map;
  }, [users, deletedUsersMap]);

  const currentProfile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  useEffect(() => {
    if (!currentProfile || profileDirty) return;
    setProfileTag(currentProfile.gamerTag || fallbackTagFromUid(currentProfile.id));
    setProfileBio(currentProfile.bio || "");
    setProfilePlatform(currentProfile.platform || "PS5");
    setProfileRole(currentProfile.role || "Squad Oyuncusu");
    setProfilePerspective(currentProfile.perspective || "TPP");
    setProfilePlaystyle(currentProfile.playstyle || "Agro / Rush");
    setProfileActiveHours(currentProfile.activeHours || "21:00 - 01:00");
    setProfileAvatarData(currentProfile.avatarUrl || "");
    setProfileBannerData(currentProfile.bannerUrl || "");
    setProfileFeaturedAwards(
      Array.isArray(currentProfile.featuredAwardIds)
        ? currentProfile.featuredAwardIds
        : []
    );
    setProfileSnowEnabled(!!currentProfile.snowEnabled);
  }, [currentProfile, profileDirty]);

  const isAdmin = useMemo(() => {
    const email = (user?.email || "").toLowerCase();
    return Boolean(
      (email && ADMIN_EMAILS.includes(email)) || currentProfile?.role === "admin"
    );
  }, [user, currentProfile]);

  const isDeletedAccount = Boolean(
    user &&
      (deletedUsersMap[user.uid] ||
        Object.values(deletedUsersMap).some(
          (d) => (d.email || "").toLowerCase() === (user.email || "").toLowerCase()
        ))
  );

  const myTeam = useMemo(() => {
    if (!user) return null;
    return (
      teams.find(
        (t) => t.captainId === user.uid || (t.members || []).includes(user.uid)
      ) || null
    );
  }, [teams, user]);

  const isCaptain = Boolean(user && myTeam && myTeam.captainId === user.uid);

  const activeFriends = useMemo(() => {
    const raw = Array.isArray(currentProfile?.friends) ? currentProfile.friends : [];
    return raw.filter((id) => activeUserMap.has(id));
  }, [currentProfile, activeUserMap]);

  const myInvites = useMemo(
    () =>
      user
        ? invites.filter((i) => i.toUserId === user.uid && i.status === "pending")
        : [],
    [invites, user]
  );

  const effectiveRegistrations = useMemo(() => {
    const teamIds = new Set(teams.map((t) => t.id));
    const tourIds = new Set(tournaments.map((t) => t.id));
    return registrations.filter(
      (r) => teamIds.has(r.teamId) && tourIds.has(r.tournamentId)
    );
  }, [registrations, teams, tournaments]);

  const visiblePosts = useMemo(
    () => posts.filter((p) => !deletedUsersMap[p.authorId]),
    [posts, deletedUsersMap]
  );

  const generalStandings = useMemo(() => {
    const totals = new Map();
    teams.forEach((t) => {
      totals.set(t.id, { team: t, points: 0, wins: 0, kills: 0 });
    });
    standingsRows.forEach((row) => {
      const entry = totals.get(row.teamId);
      if (!entry) return;
      entry.points += Number(row.points) || 0;
      entry.wins += Number(row.wins) || 0;
      entry.kills += Number(row.kills) || 0;
    });
    return Array.from(totals.values()).sort(
      (a, b) => b.points - a.points || b.wins - a.wins || b.kills - a.kills
    );
  }, [teams, standingsRows]);

  const selectedTournamentStandings = useMemo(() => {
    if (!selectedStandingTourId) return [];
    const teamMap = new Map(teams.map((t) => [t.id, t]));
    const rowsMap = new Map();

    effectiveRegistrations
      .filter((r) => r.tournamentId === selectedStandingTourId)
      .forEach((r) => {
        const team = teamMap.get(r.teamId);
        if (team) {
          rowsMap.set(team.id, { team, points: 0, wins: 0, kills: 0 });
        }
      });

    standingsRows
      .filter((r) => r.tournamentId === selectedStandingTourId)
      .forEach((r) => {
        const team = teamMap.get(r.teamId);
        if (!team) return;
        rowsMap.set(team.id, {
          team,
          points: Number(r.points) || 0,
          wins: Number(r.wins) || 0,
          kills: Number(r.kills) || 0,
        });
      });

    return Array.from(rowsMap.values()).sort(
      (a, b) => b.points - a.points || b.wins - a.wins || b.kills - a.kills
    );
  }, [selectedStandingTourId, teams, effectiveRegistrations, standingsRows]);

  const snowActive = Boolean(homeConfig.winterTheme || profileSnowEnabled);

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
  const selectedNews = useMemo(
    () => news.find((n) => n.id === selectedNewsId) || null,
    [news, selectedNewsId]
  );

  const featuredTeam = generalStandings[0]?.team || teams[0] || null;

  const recentActivity = useMemo(() => {
    const items = [
      ...visiblePosts.slice(0, 3).map((p) => ({
        id: `post_${p.id}`,
        badge: p.type === "lft" ? "LFT" : "LFP",
        text: p.title,
        sub: p.authorTag || "Oyuncu",
        at: p.createdAt || 0,
        onClick: () => setActiveTab("market"),
      })),
      ...teams.slice(0, 3).map((t) => ({
        id: `team_${t.id}`,
        badge: "TAKIM",
        text: t.name,
        sub: `Kaptan: ${t.captainTag || "Kaptan"}`,
        at: t.createdAt || 0,
        onClick: () => setInspectedTeamId(t.id),
      })),
      ...tournaments.slice(0, 2).map((t) => ({
        id: `tour_${t.id}`,
        badge: "TURNUVA",
        text: t.title,
        sub: t.date || "Yakında",
        at: t.createdAt || 0,
        onClick: () => setInspectedTournamentId(t.id),
      })),
    ];
    return items.sort((a, b) => b.at - a.at).slice(0, 4);
  }, [visiblePosts, teams, tournaments]);

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return Array.from(activeUserMap.values()).filter((u) => {
      if (playerPlatformFilter !== "ALL" && (u.platform || "PS5") !== playerPlatformFilter)
        return false;
      if (!q) return true;
      const hay = [u.gamerTag, u.role, u.playstyle, u.platform, u.perspective]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeUserMap, playerSearch, playerPlatformFilter]);

  const friendProfiles = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    return activeFriends
      .map((id) => activeUserMap.get(id))
      .filter((u) => u && (!q || (u.gamerTag || "").toLowerCase().includes(q)));
  }, [activeFriends, activeUserMap, friendSearch]);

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
    const set = new Set(activeFriends);
    dmMessages.forEach((m) => {
      if (m.participants?.includes(user.uid)) {
        m.participants.forEach((id) => {
          if (id !== user.uid && activeUserMap.has(id)) set.add(id);
        });
      }
    });
    if (dmPeerId && dmPeerId !== user.uid) set.add(dmPeerId);
    return Array.from(set);
  }, [dmMessages, user, dmPeerId, activeFriends, activeUserMap]);

  const handleImagePick = (e, setter, maxSize = 480) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setter(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthInfo("");
    setBusy(true);
    try {
      const cleanEmail = emailInput.trim().toLowerCase();
      if (authMode === "reset") {
        await sendPasswordResetEmail(auth, cleanEmail);
        setAuthInfo("Şifre sıfırlama bağlantısı gönderildi.");
      } else if (authMode === "login") {
        await signInWithEmailAndPassword(auth, cleanEmail, passInput);
        setActiveTab("home");
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passInput);
        const tag = tagInput.trim() || fallbackTagFromUid(cred.user.uid);
        await setDoc(doc(db, "users", cred.user.uid), {
          email: cleanEmail,
          gamerTag: tag,
          platform: platformInput,
          role: roleInput,
          perspective: "TPP",
          playstyle: "Agro / Rush",
          activeHours: "21:00 - 01:00",
          friends: [],
          awards: [],
          featuredAwardIds: [],
          createdAt: Date.now(),
        });
        await sendEmailVerification(cred.user);
        setAuthInfo("Doğrulama e-postası gönderildi.");
      }
    } catch (err) {
      setAuthError(err?.code || "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setActiveTab("home");
  };

  const refreshVerificationStatus = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    try {
      await reload(auth.currentUser);
      setUser({ ...auth.currentUser });
    } finally {
      setBusy(false);
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      notify("Doğrulama maili tekrar gönderildi.");
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    await setDoc(
      doc(db, "users", user.uid),
      {
        gamerTag: profileTag.trim() || fallbackTagFromUid(user.uid),
        bio: profileBio.trim(),
        perspective: profilePerspective,
        playstyle: profilePlaystyle,
        activeHours: profileActiveHours.trim() || "21:00 - 01:00",
        avatarUrl: profileAvatarData,
        bannerUrl: profileBannerData,
        featuredAwardIds: profileFeaturedAwards.slice(0, 3),
        snowEnabled: profileSnowEnabled,
      },
      { merge: true }
    );
    setProfileDirty(false);
    notify("Profil güncellendi.");
  };

  const toggleFeaturedAward = (id) => {
    setProfileDirty(true);
    setProfileFeaturedAwards((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const toggleFriend = async (targetUid) => {
    if (!user || targetUid === user.uid) return;
    const exists = activeFriends.includes(targetUid);
    await updateDoc(doc(db, "users", user.uid), {
      friends: exists ? arrayRemove(targetUid) : arrayUnion(targetUid),
    });
    notify(exists ? "Arkadaşlıktan çıkarıldı." : "Arkadaş eklendi.");
  };

  const pruneDeadFriends = async () => {
    if (!user) return;
    const raw = Array.isArray(currentProfile?.friends) ? currentProfile.friends : [];
    const dead = raw.filter((uid) => !activeUserMap.has(uid));
    if (dead.length === 0) return notify("Temizlenecek silinmiş hesap yok.");
    await setDoc(doc(db, "users", user.uid), { friends: activeFriends }, { merge: true });
    notify(`${dead.length} silinmiş hesap arkadaş listesinden çıkarıldı.`);
  };

  const purgeDeletedUserPosts = async () => {
    if (!isAdmin) return;
    const deadPosts = posts.filter((p) => deletedUsersMap[p.authorId]);
    for (const p of deadPosts) {
      await deleteDoc(doc(db, "posts", p.id)).catch(() => {});
    }
    notify(`${deadPosts.length} eski ilan temizlendi.`);
  };

  const saveTournamentStandingRow = async (tourId, teamId) => {
    if (!isAdmin || !tourId || !teamId) return;
    setBusy(true);
    try {
      const key = `${tourId}__${teamId}`;
      const existing = standingsRows.find(
        (r) => r.tournamentId === tourId && r.teamId === teamId
      );
      const draft = standingDrafts[key] || {
        points: existing?.points || 0,
        wins: existing?.wins || 0,
        kills: existing?.kills || 0,
      };
      const payload = {
        tournamentId: tourId,
        teamId,
        points: Number(draft.points) || 0,
        wins: Number(draft.wins) || 0,
        kills: Number(draft.kills) || 0,
        updatedAt: Date.now(),
      };
      const docId = existing?.id || key;
      await setDoc(doc(db, "tournamentStandings", docId), payload, { merge: true });
      notify("Turnuva puanı kaydedildi.");
    } catch (err) {
      notify(`Puan kaydedilemedi (${err?.code || "yetki/bağlantı"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const createTeam = async (e) => {
    e.preventDefault();
    if (!user || myTeam || !newTeamName.trim()) return;
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, "teams"), {
        name: newTeamName.trim(),
        bio: newTeamBio.trim(),
        logoUrl: newTeamLogoData || "",
        captainId: user.uid,
        captainTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
        members: [user.uid],
        awards: [],
        createdAt: Date.now(),
      });
      await setDoc(doc(db, "users", user.uid), { teamId: ref.id }, { merge: true });
      setNewTeamName("");
      setNewTeamBio("");
      setNewTeamLogoData("");
      notify("Takım kuruldu.");
    } finally {
      setBusy(false);
    }
  };

  const joinTeam = async (team) => {
    if (!user || myTeam) return;
    await updateDoc(doc(db, "teams", team.id), { members: arrayUnion(user.uid) });
    await setDoc(doc(db, "users", user.uid), { teamId: team.id }, { merge: true });
    notify(`${team.name} kadrosuna katıldın.`);
  };

  const leaveTeam = async () => {
    if (!user || !myTeam || isCaptain) return;
    await updateDoc(doc(db, "teams", myTeam.id), { members: arrayRemove(user.uid) });
    await setDoc(doc(db, "users", user.uid), { teamId: "" }, { merge: true });
    setActiveTab("teams");
  };

  const kickMember = async (memberId) => {
    if (!isCaptain || !myTeam || memberId === user.uid) return;
    await updateDoc(doc(db, "teams", myTeam.id), { members: arrayRemove(memberId) });
    await setDoc(doc(db, "users", memberId), { teamId: "" }, { merge: true });
  };

  const deleteTeam = async (team) => {
    if (!team) return;
    for (const mid of team.members || []) {
      await setDoc(doc(db, "users", mid), { teamId: "" }, { merge: true }).catch(() => {});
    }
    await deleteDoc(doc(db, "teams", team.id));
    if (inspectedTeamId === team.id) setInspectedTeamId(null);
    if (myTeam?.id === team.id) setActiveTab("teams");
    notify("Takım dağıtıldı.");
  };

  const updateTeamLogoFile = (e) => {
    if (!isCaptain || !myTeam) return;
    handleImagePick(e, async (url) => {
      await updateDoc(doc(db, "teams", myTeam.id), { logoUrl: url });
      notify("Logo güncellendi.");
    });
  };

  const invitePlayerToTeam = async (targetUser) => {
    if (!isCaptain || !myTeam || !user) return;
    await addDoc(collection(db, "teamInvites"), {
      teamId: myTeam.id,
      teamName: myTeam.name,
      toUserId: targetUser.id,
      fromUserId: user.uid,
      fromTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
      status: "pending",
      createdAt: Date.now(),
    });
    notify("Davet gönderildi.");
  };

  const respondInvite = async (inv, accept) => {
    if (!user) return;
    await updateDoc(doc(db, "teamInvites", inv.id), {
      status: accept ? "accepted" : "rejected",
    });
    if (accept && !myTeam) {
      await updateDoc(doc(db, "teams", inv.teamId), { members: arrayUnion(user.uid) });
      await setDoc(doc(db, "users", user.uid), { teamId: inv.teamId }, { merge: true });
      notify(`${inv.teamName} kadrosuna katıldın.`);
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
      createdAt: Date.now(),
    });
    setPostTitle("");
    setPostDesc("");
    notify("İlan yayınlandı.");
  };

  const deletePost = async (postId) => {
    if (!isAdmin || !postId) return;
    try {
      await deleteDoc(doc(db, "posts", postId));
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      notify("İlan kaldırıldı.");
    } catch (err) {
      notify(`İlan kaldırılamadı (${err?.code || "hata"})`, "err");
    }
  };

  const deleteNews = async (newsId) => {
    if (!isAdmin || !newsId) return;
    await deleteDoc(doc(db, "news", newsId));
    if (selectedNewsId === newsId) setSelectedNewsId(null);
    notify("Haber silindi.");
  };

  const deleteTournament = async (tourId) => {
    if (!isAdmin || !tourId) return;
    await deleteDoc(doc(db, "tournaments", tourId));
    if (inspectedTournamentId === tourId) setInspectedTournamentId(null);
    notify("Turnuva silindi.");
  };

  const registerForTournament = async (tour) => {
    if (!isCaptain || !myTeam) return;
    const existing = registrations.find(
      (r) => r.tournamentId === tour.id && r.teamId === myTeam.id
    );
    if (existing) return notify("Zaten başvuru var.");
    await addDoc(collection(db, "registrations"), {
      tournamentId: tour.id,
      tournamentTitle: tour.title,
      teamId: myTeam.id,
      teamName: myTeam.name,
      captainTag: myTeam.captainTag || fallbackTagFromUid(user.uid),
      status: "pending",
      createdAt: Date.now(),
    });
    notify("Başvuru alındı.");
  };

  const setRegistrationStatus = async (regId, nextStatus) => {
    if (!isAdmin || !regId) return;
    setBusy(true);
    try {
      const targetRef = doc(db, "registrations", regId);
      try {
        await updateDoc(targetRef, { status: nextStatus, updatedAt: Date.now() });
      } catch {
        await setDoc(
          targetRef,
          { status: nextStatus, updatedAt: Date.now() },
          { merge: true }
        );
      }
      setRegistrations((prev) =>
        prev.map((item) => (item.id === regId ? { ...item, status: nextStatus } : item))
      );
      notify(
        nextStatus === "approved"
          ? "Turnuva kaydı onaylandı."
          : "Turnuva kaydı reddedildi."
      );
    } catch (err) {
      notify(`Onay başarısız (${err?.code || "yetki/bağlantı"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const sendChatMessage = async (e) => {
    e.preventDefault();
    const activeAuthUser = auth.currentUser || user;
    if (!activeAuthUser || !chatText.trim()) return;
    const text = chatText.trim();
    const senderTag = currentProfile?.gamerTag || fallbackTagFromUid(activeAuthUser.uid);
    const senderAvatar = currentProfile?.avatarUrl || makeAvatar(senderTag);
    setBusy(true);
    try {
      if (chatChannel === "global") {
        await addDoc(collection(db, "globalMessages"), {
          text,
          senderId: activeAuthUser.uid,
          senderTag,
          senderAvatar,
          createdAt: Date.now(),
        });
      } else if (chatChannel === "team") {
        if (!myTeam) return notify("Önce bir takıma katıl.", "err");
        await addDoc(collection(db, "teamMessages"), {
          teamId: myTeam.id,
          text,
          senderId: activeAuthUser.uid,
          senderTag,
          senderAvatar,
          createdAt: Date.now(),
        });
      } else if (chatChannel === "dm") {
        if (!dmPeerId || dmPeerId === activeAuthUser.uid)
          return notify("Sol listeden kişi seç.", "err");
        await addDoc(collection(db, "dms"), {
          threadKey: dmThreadKey(activeAuthUser.uid, dmPeerId),
          participants: [activeAuthUser.uid, dmPeerId],
          text,
          senderId: activeAuthUser.uid,
          senderTag,
          senderAvatar,
          createdAt: Date.now(),
        });
      }
      setChatText("");
    } catch (err) {
      notify(`Mesaj gönderilemedi (${err?.code || "permission-denied"})`, "err");
    } finally {
      setBusy(false);
    }
  };

  const openDmWith = (targetUid) => {
    if (!user || targetUid === user.uid) return;
    setInspectedUserId(null);
    setDmPeerId(targetUid);
    setChatChannel("dm");
    setActiveTab("chat");
  };

  const deleteUserCompletely = async (targetUser) => {
    if (!isAdmin || targetUser.id === user?.uid) return;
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
    notify("Kullanıcı silindi.");
  };

  const saveHomeConfig = async (e) => {
    e.preventDefault();
    const payload = { ...DEFAULT_HOME, ...homeForm, updatedAt: Date.now() };
    await setDoc(doc(db, "homeConfig", "main"), payload, { merge: true });
    setHomeConfig(payload);
    notify("Ana sayfa güncellendi.");
  };

  const addHomeSlide = async (e) => {
    e.preventDefault();
    if (!slideImgData) return notify("Görsel seç.", "err");
    await addDoc(collection(db, "homeSlides"), {
      title: slideTitleInput.trim() || "PUBG Konsol",
      targetTab: slideTargetTab,
      imageUrl: slideImgData,
      createdAt: Date.now(),
    });
    setSlideTitleInput("");
    setSlideImgData("");
    notify("Slayt eklendi.");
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
    await updateDoc(doc(db, col, awardTargetId), { awards: arrayUnion(awardObj) });
    setAwardText("");
    setAwardLogoData("");
    notify("Ödül tanımlandı.");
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
      if (typeof item === "string") return awardObj.id !== `legacy_${idx}_${item}`;
      if (awardObj.id && item?.id) return item.id !== awardObj.id;
      return item !== awardObj;
    });
    await updateDoc(doc(db, col, targetId), { awards: nextList });
    notify("Ödül geri alındı.");
  };

  const glassBtn =
    "backdrop-blur-md border transition-all duration-200 active:scale-[0.98] disabled:opacity-40 cursor-pointer";

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070B12] text-slate-100 flex items-center justify-center font-bold">
        Yükleniyor...
      </div>
    );
  }

  if ((currentProfile?.banned || isDeletedAccount) && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#070B12] flex items-center justify-center p-6">
        <div className="pk-glass-card rounded-2xl p-8 max-w-md text-center space-y-4">
          <Ban className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-xl font-black text-white">
            {isDeletedAccount ? "Hesap Silindi" : "Hesap Yasaklandı"}
          </h1>
          <button
            type="button"
            onClick={handleLogout}
            className={`${glassBtn} px-5 py-2.5 rounded-xl text-sm font-bold bg-rose-500/20 text-rose-200 border-rose-400/40`}
          >
            Çıkış
          </button>
        </div>
      </div>
    );
  }

  if (user && !user.emailVerified && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#070B12] text-slate-100 flex items-center justify-center p-6">
        <div className="pk-glass-card rounded-2xl p-8 max-w-md text-center space-y-4">
          <MailCheck className="w-12 h-12 text-amber-300 mx-auto" />
          <h1 className="text-xl font-black">E-posta Doğrulaması</h1>
          <p className="text-sm text-slate-300">{user.email}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={refreshVerificationStatus}
              disabled={busy}
              className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/20 text-amber-200 border-amber-300/40 flex items-center gap-1.5`}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Yenile
            </button>
            <button
              type="button"
              onClick={resendVerification}
              disabled={busy}
              className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-white`}
            >
              Tekrar Gönder
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/20 text-rose-200 border-rose-400/40`}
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
  const inspectedTeamAwards = inspectedTeam ? normalizeAwards(inspectedTeam.awards) : [];
  const featuredTeamAwards = featuredTeam ? normalizeAwards(featuredTeam.awards) : [];
  const inspectedUserAwards = inspectedUser ? normalizeAwards(inspectedUser.awards) : [];
  const inspectedUserFeatured = inspectedUser
    ? inspectedUserAwards.filter((a) =>
        (inspectedUser.featuredAwardIds || []).includes(a.id)
      )
    : [];
  const myAwardsNormalized = normalizeAwards(currentProfile?.awards);

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100 relative selection:bg-amber-400/30 selection:text-amber-200">
      <style>{`
        @keyframes pkTabEnter {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pkSnowFall {
          0% { transform: translate3d(0, -12vh, 0); }
          50% { transform: translate3d(16px, 50vh, 0); }
          100% { transform: translate3d(-12px, 108vh, 0); }
        }
        .pk-tab-anim { animation: pkTabEnter 0.22s ease-out both; }
        .pk-glass-card {
          background: linear-gradient(145deg, rgba(18, 27, 43, 0.72), rgba(10, 15, 26, 0.84));
          backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.09);
        }
        .pk-flake {
          position: fixed;
          top: -12vh;
          border-radius: 9999px;
          background: #e0f2fe;
          box-shadow: 0 0 8px rgba(125, 211, 252, 0.5);
          pointer-events: none;
          z-index: 40;
          animation-name: pkSnowFall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
      `}</style>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/5 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl" />
      </div>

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

      <header className="sticky top-0 z-30 bg-[#090E18]/75 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedNewsId(null);
              setActiveTab("home");
            }}
            className={`${glassBtn} flex items-center gap-2.5 text-left border-transparent px-2 py-1 rounded-xl hover:bg-white/5`}
          >
            {homeConfig.brandLogoUrl ? (
              <img
                src={homeConfig.brandLogoUrl}
                alt={homeConfig.brandTitle}
                className="w-9 h-9 rounded-lg object-contain"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center font-black text-sm">
                {homeConfig.brandBadge || "PK"}
              </div>
            )}
            <div className="leading-tight">
              <div className="font-black tracking-tight text-white text-sm flex items-center gap-1.5">
                <span>{homeConfig.brandTitle || "PUBG"}</span>
                <span className="text-amber-300">{homeConfig.brandAccent || "KONSOL"}</span>
                {snowActive && <Snowflake className="w-3.5 h-3.5 text-sky-300" />}
              </div>
              <div className="text-[11px] text-slate-400">
                {teams.length} Takım · {activeUserMap.size} Oyuncu
              </div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: "home", label: "Ana Sayfa", icon: Home },
              { id: "players", label: "Oyuncular", icon: UserCheck },
              {
                id: "friends",
                label: "Arkadaşlar",
                icon: Heart,
                badge: activeFriends.length,
              },
              { id: "teams", label: "Takımlar", icon: Users },
              { id: "market", label: "İlanlar", icon: Search },
              { id: "tournaments", label: "Turnuvalar", icon: Trophy },
              { id: "news", label: "Haberler", icon: Newspaper },
              { id: "chat", label: "Sohbet", icon: MessageSquare },
              { id: "rules", label: "Kurallar", icon: BookOpen },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedNewsId(null);
                    setActiveTab(item.id);
                  }}
                  className={`${glassBtn} flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold ${
                    active
                      ? "bg-amber-400/20 text-amber-200 border-amber-300/45 shadow-[0_0_20px_rgba(251,191,36,0.16)]"
                      : "bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.09] hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {user && typeof item.badge === "number" && item.badge > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {user && myTeam && (
              <button
                type="button"
                onClick={() => setActiveTab("myteam")}
                className={`${glassBtn} flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold ${
                  activeTab === "myteam"
                    ? "bg-sky-400/20 text-sky-200 border-sky-300/45"
                    : "bg-white/[0.04] text-slate-300 border-white/10"
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                Takımım
              </button>
            )}

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className={`${glassBtn} flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold bg-orange-500/15 text-orange-200 border-orange-400/35`}
                >
                  <User className="w-3.5 h-3.5" />
                  {currentProfile?.gamerTag || fallbackTagFromUid(user.uid)}
                  {myInvites.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500/30 text-rose-200 border border-rose-300/40">
                      {myInvites.length}
                    </span>
                  )}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("admin")}
                    className={`${glassBtn} flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-rose-500/15 text-rose-200 border-rose-400/40`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`${glassBtn} p-2 rounded-xl bg-white/[0.04] border-white/10 text-slate-300 hover:text-white`}
                  title="Çıkış"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("auth")}
                className={`${glassBtn} px-3.5 py-1.5 rounded-xl font-bold bg-gradient-to-r from-amber-400/30 to-orange-500/30 text-amber-100 border-amber-300/45`}
              >
                Giriş
              </button>
            )}
          </nav>
        </div>
      </header>

      {notice && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl font-semibold shadow-xl text-xs backdrop-blur-xl border pk-tab-anim ${
            notice.type === "err"
              ? "bg-rose-500/25 text-rose-100 border-rose-400/45"
              : "bg-emerald-500/20 text-emerald-100 border-emerald-400/45"
          }`}
        >
          {notice.msg}
        </div>
      )}

      {inspectedTournament && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="pk-glass-card rounded-2xl max-w-2xl w-full overflow-hidden max-h-[88vh] flex flex-col pk-tab-anim">
            {inspectedTournament.imageUrl && (
              <img
                src={inspectedTournament.imageUrl}
                alt={inspectedTournament.title}
                className="w-full h-52 object-cover border-b border-white/10"
              />
            )}
            <div className="p-6 space-y-5 overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                    Turnuva
                  </span>
                  <h2 className="text-2xl font-black text-white">
                    {inspectedTournament.title}
                  </h2>
                  <div className="text-xs text-slate-300 mt-1 flex flex-wrap gap-3">
                    <span>{inspectedTournament.date || "Tarih yok"}</span>
                    <span className="text-amber-300 font-semibold">
                      {inspectedTournament.prize || "Ödül yok"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedTournamentId(null)}
                  className={`${glassBtn} p-2 rounded-xl bg-white/10 border-white/15 text-white`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {inspectedTournament.rules && (
                <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 text-sm text-slate-200 whitespace-pre-wrap">
                  {inspectedTournament.rules}
                </div>
              )}

              {(inspectedMyReg?.status === "approved" || isAdmin) &&
                inspectedTournament.lobbyInfo && (
                  <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 p-3.5 text-xs text-emerald-200">
                    <b>Lobi:</b> {inspectedTournament.lobbyInfo}
                  </div>
                )}

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Başvurular ({inspectedRegs.length})
                </div>
                {inspectedRegs.length === 0 ? (
                  <div className="text-xs text-slate-400 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                    Henüz başvuru yok.
                  </div>
                ) : (
                  inspectedRegs.map((r) => {
                    const meta = STATUS_META[r.status] || STATUS_META.pending;
                    return (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-white">{r.teamName}</span>
                          <span className="text-xs text-slate-400">{r.captainTag}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                disabled={busy || r.status === "approved"}
                                onClick={() => setRegistrationStatus(r.id, "approved")}
                                className={`${glassBtn} px-3 py-1 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-200 border-emerald-400/40`}
                              >
                                Onayla
                              </button>
                              <button
                                type="button"
                                disabled={busy || r.status === "rejected"}
                                onClick={() => setRegistrationStatus(r.id, "rejected")}
                                className={`${glassBtn} px-3 py-1 rounded-lg text-xs font-bold bg-rose-500/20 text-rose-200 border-rose-400/40`}
                              >
                                Reddet
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2">
                  {!inspectedMyReg && isCaptain && (
                    <button
                      type="button"
                      onClick={() => registerForTournament(inspectedTournament)}
                      className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-200 border-amber-300/45`}
                    >
                      Kaydet ({myTeam.name})
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => deleteTournament(inspectedTournament.id)}
                      className={`${glassBtn} px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/20 text-rose-200 border-rose-400/40 flex items-center gap-1.5`}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Sil
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedTournamentId(null)}
                  className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-white`}
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {inspectedTeam && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="pk-glass-card rounded-2xl max-w-xl w-full p-6 space-y-5 max-h-[88vh] overflow-y-auto pk-tab-anim">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <img
                  src={inspectedTeam.logoUrl || makeAvatar(inspectedTeam.name)}
                  alt=""
                  className="w-16 h-16 rounded-xl object-contain bg-white/5 p-1 border border-white/15"
                />
                <div>
                  <h2 className="text-2xl font-black text-white">{inspectedTeam.name}</h2>
                  <div className="text-xs text-slate-400">
                    {inspectedTeam.captainTag} · {(inspectedTeam.members || []).length} Oyuncu
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTeamId(null)}
                className={`${glassBtn} p-2 rounded-xl bg-white/10 border-white/15 text-white`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectedTeam.bio && (
              <p className="text-sm text-slate-300 rounded-xl bg-white/[0.04] border border-white/10 p-3.5">
                {inspectedTeam.bio}
              </p>
            )}

            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Ödüller ({inspectedTeamAwards.length})
              </div>
              {inspectedTeamAwards.length === 0 ? (
                <div className="text-xs text-slate-400">Ödül yok.</div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {inspectedTeamAwards.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {a.logoUrl ? (
                          <img src={a.logoUrl} alt="" className="w-8 h-8 object-contain" />
                        ) : (
                          <Award className="w-4 h-4 text-amber-300 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-white truncate">{a.title}</span>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => revokeAward("team", inspectedTeam.id, a)}
                          className={`${glassBtn} p-1.5 rounded-lg bg-rose-500/20 text-rose-200 border-rose-400/35`}
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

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
                    className={`${glassBtn} w-full flex items-center justify-between bg-white/[0.04] border-white/10 hover:border-amber-300/40 p-3 rounded-xl text-left`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={m?.avatarUrl || makeAvatar(tag)}
                        alt=""
                        className="w-9 h-9 rounded-full object-cover"
                      />
                      <div>
                        <div className="font-semibold text-white text-sm flex items-center gap-1.5">
                          {tag}
                          {mid === inspectedTeam.captainId && (
                            <Crown className="w-3.5 h-3.5 text-amber-300" />
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {m?.platform || "PS5"} · {m?.role || "Oyuncu"}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-amber-300 font-semibold">Profil →</span>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end gap-2">
              {user && !myTeam && (
                <button
                  type="button"
                  onClick={() => joinTeam(inspectedTeam)}
                  className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-200 border-amber-300/45`}
                >
                  Katıl
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectedTeamId(null)}
                className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-white`}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectedUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="pk-glass-card rounded-2xl max-w-md w-full overflow-hidden max-h-[88vh] flex flex-col pk-tab-anim">
            <div className="h-24 bg-white/5 relative shrink-0">
              {inspectedUser.bannerUrl && (
                <img src={inspectedUser.bannerUrl} alt="" className="w-full h-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => setInspectedUserId(null)}
                className={`${glassBtn} absolute top-3 right-3 p-1.5 rounded-xl bg-black/50 border-white/15 text-white`}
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
                  className="w-16 h-16 rounded-full object-cover border-4 border-[#0E1524]"
                />
                <div className="pt-8">
                  <h2 className="text-xl font-black text-white">
                    {inspectedUser.gamerTag || fallbackTagFromUid(inspectedUser.id)}
                  </h2>
                  <div className="text-xs text-slate-400">
                    {inspectedUser.platform || "PS5"} · {inspectedUser.role || "Oyuncu"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="px-2.5 py-0.5 rounded-lg bg-white/5 border border-white/10">
                  {inspectedUser.perspective || "TPP"}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/15 text-amber-200 border border-amber-300/30">
                  {inspectedUser.playstyle || "Agro"}
                </span>
                {userTeamOf(inspectedUser) && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-200 border border-emerald-400/30">
                    {userTeamOf(inspectedUser).name}
                  </span>
                )}
              </div>

              {inspectedUser.bio && (
                <p className="text-sm text-slate-300 rounded-xl bg-white/[0.04] border border-white/10 p-3">
                  {inspectedUser.bio}
                </p>
              )}

              {inspectedUserFeatured.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {inspectedUserFeatured.map((a) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-400/15 text-amber-200 border border-amber-300/30"
                    >
                      <Sparkles className="w-3 h-3" /> {a.title}
                    </span>
                  ))}
                </div>
              )}

              {inspectedUserAwards.length > 0 && (
                <div className="space-y-1.5">
                  {inspectedUserAwards.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-white truncate">{a.title}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => revokeAward("user", inspectedUser.id, a)}
                          className={`${glassBtn} p-1 rounded-lg bg-rose-500/20 text-rose-200 border-rose-400/35`}
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {user && inspectedUser.id !== user.uid && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFriend(inspectedUser.id)}
                    className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                      activeFriends.includes(inspectedUser.id)
                        ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
                        : "bg-white/10 text-white border-white/15"
                    }`}
                  >
                    {activeFriends.includes(inspectedUser.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Arkadaş
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" /> Ekle
                      </>
                    )}
                  </button>
                  {isCaptain && !(myTeam?.members || []).includes(inspectedUser.id) && (
                    <button
                      type="button"
                      onClick={() => invitePlayerToTeam(inspectedUser)}
                      className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-bold bg-sky-500/20 text-sky-200 border-sky-400/40 flex items-center gap-1.5`}
                    >
                      <Mail className="w-3.5 h-3.5" /> Davet
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openDmWith(inspectedUser.id)}
                    className={`${glassBtn} flex-1 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center justify-center gap-1.5`}
                  >
                    <Send className="w-3.5 h-3.5" /> DM
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <main key={activeTab} className="max-w-6xl mx-auto px-4 py-8 space-y-6 pk-tab-anim relative z-10">
        {activeTab === "auth" && !user && (
          <div className="max-w-md mx-auto pk-glass-card rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-black text-center text-white">
              {authMode === "login"
                ? "Giriş"
                : authMode === "register"
                ? "Kayıt"
                : "Şifre Sıfırla"}
            </h2>
            {authError && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs p-3">
                {authError}
              </div>
            )}
            {authInfo && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs p-3">
                {authInfo}
              </div>
            )}
            <form onSubmit={handleAuth} className="space-y-3">
              {authMode === "register" && (
                <>
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="Oyuncu Adı"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
                      value={platformInput}
                      onChange={(e) => setPlatformInput(e.target.value)}
                    >
                      <option value="PS5">PS5</option>
                      <option value="PS4">PS4</option>
                      <option value="Xbox Series X|S">Xbox Series X|S</option>
                      <option value="Xbox One">Xbox One</option>
                    </select>
                    <select
                      className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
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
                className="w-full bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-sm"
                placeholder="E-posta"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
              {authMode !== "reset" && (
                <input
                  type="password"
                  className="w-full bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Şifre"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  required
                />
              )}
              <button
                disabled={busy}
                className={`${glassBtn} w-full py-2.5 rounded-xl text-sm font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center justify-center gap-1.5`}
              >
                {authMode === "reset" && <KeyRound className="w-4 h-4" />}
                {authMode === "login"
                  ? "Giriş Yap"
                  : authMode === "register"
                  ? "Kayıt Ol"
                  : "Bağlantı Gönder"}
              </button>
            </form>
            <div className="flex flex-col gap-1.5 text-xs text-center">
              {authMode !== "reset" && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setAuthInfo("");
                    setAuthMode(authMode === "login" ? "register" : "login");
                  }}
                  className="text-slate-400 hover:text-amber-300 cursor-pointer"
                >
                  {authMode === "login" ? "Hesap oluştur" : "Giriş yap"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAuthError("");
                  setAuthInfo("");
                  setAuthMode(authMode === "reset" ? "login" : "reset");
                }}
                className="text-slate-400 hover:text-amber-300 cursor-pointer"
              >
                {authMode === "reset" ? "Girişe dön" : "Şifremi unuttum"}
              </button>
            </div>
          </div>
        )}

        {activeTab === "home" && (
          <div className="space-y-6">
            <section className="pk-glass-card relative overflow-hidden rounded-2xl p-10 md:p-14 text-center space-y-5">
              {homeConfig.heroImageUrl && (
                <img
                  src={homeConfig.heroImageUrl}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
                />
              )}
              <div className="relative z-10 max-w-2xl mx-auto space-y-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-amber-400/15 text-amber-200 border border-amber-300/30">
                  {snowActive && <Snowflake className="w-3.5 h-3.5 text-sky-300" />}
                  {homeConfig.badge}
                </span>
                <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white">
                  {homeConfig.title}
                </h1>
                <p className="text-sm md:text-base text-slate-300/90 max-w-xl mx-auto">
                  {homeConfig.subtitle}
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("teams")}
                    className={`${glassBtn} px-6 py-3 rounded-xl text-sm font-black bg-amber-400/25 text-amber-100 border-amber-300/50`}
                  >
                    Takımlar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("tournaments")}
                    className={`${glassBtn} px-6 py-3 rounded-xl text-sm font-bold bg-sky-400/15 text-sky-100 border-sky-300/35`}
                  >
                    Turnuvalar
                  </button>
                </div>
              </div>
            </section>

            <section className="pk-glass-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Genel Sıralama
                  </span>
                  <h2 className="text-xl font-black text-white">
                    Sezon Toplam Puan Tablosu
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Tüm turnuvalardan gelen manuel puanların toplamı
                </span>
              </div>

              {generalStandings.length === 0 ? (
                <div className="text-xs text-slate-400 py-3">Henüz takım yok.</div>
              ) : (
                <div className="divide-y divide-white/10">
                  {generalStandings.slice(0, 8).map((row, idx) => (
                    <button
                      type="button"
                      key={row.team.id}
                      onClick={() => setInspectedTeamId(row.team.id)}
                      className="w-full flex items-center justify-between gap-3 py-3 px-2 hover:bg-white/[0.04] rounded-xl transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border ${
                            idx === 0
                              ? "bg-amber-400/25 text-amber-200 border-amber-300/45"
                              : idx === 1
                              ? "bg-slate-300/15 text-slate-200 border-white/20"
                              : idx === 2
                              ? "bg-orange-400/15 text-orange-200 border-orange-300/30"
                              : "bg-white/5 text-slate-400 border-white/10"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <img
                          src={row.team.logoUrl || makeAvatar(row.team.name)}
                          alt=""
                          className="w-8 h-8 rounded-lg object-contain bg-white/5 p-0.5 border border-white/10"
                        />
                        <div className="truncate">
                          <div className="font-bold text-white text-sm truncate">
                            {row.team.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {row.wins} W · {row.kills} Kill
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-black text-amber-300">
                          {row.points} <span className="text-[11px] font-semibold">PUAN</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="pk-glass-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Turnuva Sıralaması
                  </span>
                  <h2 className="text-xl font-black text-white">
                    Turnuvaya Özel Puan Tablosu
                  </h2>
                </div>
                <select
                  className="bg-white/[0.06] border border-white/15 text-white rounded-xl px-3.5 py-2 text-xs font-bold"
                  value={selectedStandingTourId}
                  onChange={(e) => setSelectedStandingTourId(e.target.value)}
                >
                  {tournaments.length === 0 ? (
                    <option value="">Turnuva yok</option>
                  ) : (
                    tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {selectedTournamentStandings.length === 0 ? (
                <div className="text-xs text-slate-400 py-3">
                  Bu turnuva için kayıtlı veya puanlanmış takım yok.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedTournamentStandings.map((row, idx) => {
                    const key = `${selectedStandingTourId}__${row.team.id}`;
                    const draft = standingDrafts[key] || {
                      points: row.points,
                      wins: row.wins,
                      kills: row.kills,
                    };
                    return (
                      <div
                        key={key}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/10 px-4 py-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xs font-black text-sky-300 w-6">
                            #{idx + 1}
                          </span>
                          <span className="font-bold text-white text-sm truncate">
                            {row.team.name}
                          </span>
                        </div>

                        {isAdmin ? (
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <label className="flex items-center gap-1 text-slate-300">
                              Puan
                              <input
                                type="number"
                                className="w-16 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-amber-200 font-bold"
                                value={draft.points}
                                onChange={(e) =>
                                  setStandingDrafts((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, points: e.target.value },
                                  }))
                                }
                              />
                            </label>
                            <label className="flex items-center gap-1 text-slate-300">
                              W
                              <input
                                type="number"
                                className="w-14 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-white"
                                value={draft.wins}
                                onChange={(e) =>
                                  setStandingDrafts((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, wins: e.target.value },
                                  }))
                                }
                              />
                            </label>
                            <label className="flex items-center gap-1 text-slate-300">
                              Kill
                              <input
                                type="number"
                                className="w-14 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-white"
                                value={draft.kills}
                                onChange={(e) =>
                                  setStandingDrafts((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, kills: e.target.value },
                                  }))
                                }
                              />
                            </label>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                saveTournamentStandingRow(selectedStandingTourId, row.team.id)
                              }
                              className={`${glassBtn} px-3 py-1.5 rounded-lg font-bold bg-emerald-500/20 text-emerald-200 border-emerald-400/40 flex items-center gap-1`}
                            >
                              <Save className="w-3.5 h-3.5" /> Kaydet
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-4 text-xs">
                            <span className="text-slate-400">{row.wins} W</span>
                            <span className="text-slate-400">{row.kills} Kill</span>
                            <span className="font-black text-sky-300">{row.points} Puan</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {homeSlides.length > 0 && (
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {homeConfig.slidesEyebrow}
                  </span>
                  {homeSlides.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      {homeSlides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSlideIndex(idx)}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === slideIndex ? "w-6 bg-amber-300" : "w-2 bg-white/25"
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className="pk-glass-card relative overflow-hidden rounded-2xl h-72 md:h-96">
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
                        <div className="absolute inset-0 bg-gradient-to-t from-[#070B12]/90 via-transparent to-transparent flex items-end p-6 pr-28">
                          <div>
                            <div className="text-2xl font-black text-white">{slide.title}</div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 mt-1">
                              Aç <ExternalLink className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {homeSlides.length > 1 && (
                    <div className="absolute bottom-5 right-5 z-20 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSlideIndex(
                            (p) => (p - 1 + homeSlides.length) % homeSlides.length
                          )
                        }
                        className={`${glassBtn} p-2.5 rounded-xl bg-black/45 border-white/15 text-white`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlideIndex((p) => (p + 1) % homeSlides.length)}
                        className={`${glassBtn} p-2.5 rounded-xl bg-black/45 border-white/15 text-white`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            {!collectionsReady ? (
              <div className="grid grid-cols-3 gap-4">
                {[0, 1, 2].map((k) => (
                  <div key={k} className="pk-glass-card rounded-2xl h-24 animate-pulse" />
                ))}
              </div>
            ) : (
              <section className="grid grid-cols-3 gap-4">
                <div className="pk-glass-card rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Takım</div>
                  <div className="text-3xl font-black text-amber-300 mt-1">{teams.length}</div>
                </div>
                <div className="pk-glass-card rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Oyuncu</div>
                  <div className="text-3xl font-black text-white mt-1">
                    {activeUserMap.size}
                  </div>
                </div>
                <div className="pk-glass-card rounded-2xl p-5">
                  <div className="text-xs text-slate-400">Turnuva</div>
                  <div className="text-3xl font-black text-emerald-300 mt-1">
                    {tournaments.length}
                  </div>
                </div>
              </section>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {featuredTeam && (
                <div
                  onClick={() => setInspectedTeamId(featuredTeam.id)}
                  className={`${glassBtn} pk-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-amber-300/40`}
                >
                  <div className="space-y-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Crown className="w-3.5 h-3.5" /> Lider Takım
                    </span>
                    <div className="flex items-center gap-4">
                      <img
                        src={featuredTeam.logoUrl || makeAvatar(featuredTeam.name)}
                        alt=""
                        className="w-16 h-16 rounded-xl object-contain bg-white/5 p-1 border border-white/10"
                      />
                      <div className="min-w-0">
                        <h3 className="text-xl font-black text-white truncate">
                          {featuredTeam.name}
                        </h3>
                        <div className="text-xs text-slate-400">
                          {featuredTeam.captainTag} · {(featuredTeam.members || []).length} Oyuncu
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
                    <span className="text-emerald-300 font-semibold">
                      {featuredTeamAwards.length} Ödül
                    </span>
                    <span className="text-amber-300 font-bold">İncele →</span>
                  </div>
                </div>
              )}

              <div className="pk-glass-card rounded-2xl p-5 space-y-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <Activity className="w-3.5 h-3.5" /> Son Aktivite
                </span>
                {recentActivity.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4">Kayıt yok.</div>
                ) : (
                  <div className="space-y-2">
                    {recentActivity.map((act) => (
                      <button
                        type="button"
                        key={act.id}
                        onClick={act.onClick}
                        className={`${glassBtn} w-full flex items-center justify-between gap-3 bg-white/[0.03] border-white/10 rounded-xl px-3.5 py-2 text-left`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{act.text}</div>
                          <div className="text-[11px] text-slate-400 truncate">{act.sub}</div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-200 shrink-0">
                          {act.badge}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "friends" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <Heart className="text-amber-300" /> Arkadaşlar ({friendProfiles.length})
              </h1>
              {user && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={pruneDeadFriends}
                    className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-slate-200`}
                  >
                    Silinenleri Temizle
                  </button>
                  <input
                    className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2 text-sm"
                    placeholder="Ara..."
                    value={friendSearch}
                    onChange={(e) => setFriendSearch(e.target.value)}
                  />
                </div>
              )}
            </div>
            {!user ? (
              <div className="pk-glass-card rounded-2xl p-6 text-center space-y-3">
                <p className="text-sm text-slate-300">Giriş yapın.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab("auth")}
                  className={`${glassBtn} px-5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                >
                  Giriş
                </button>
              </div>
            ) : friendProfiles.length === 0 ? (
              <div className="pk-glass-card rounded-2xl p-6 text-center text-sm text-slate-400">
                Aktif arkadaş yok.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
                {friendProfiles.map((f) => {
                  const tag = f.gamerTag || fallbackTagFromUid(f.id);
                  const ft = userTeamOf(f);
                  return (
                    <div
                      key={f.id}
                      className="pk-glass-card rounded-2xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={f.avatarUrl || makeAvatar(tag)}
                          alt=""
                          className="w-12 h-12 rounded-full object-cover border border-white/15"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{tag}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {f.platform || "PS5"} · {ft ? ft.name : "Takımsız"}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectedUserId(f.id)}
                          className={`${glassBtn} flex-1 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-white flex items-center justify-center gap-1`}
                        >
                          <Eye className="w-3.5 h-3.5" /> Profil
                        </button>
                        <button
                          type="button"
                          onClick={() => openDmWith(f.id)}
                          className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center gap-1`}
                        >
                          <Send className="w-3.5 h-3.5" /> DM
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFriend(f.id)}
                          className={`${glassBtn} px-2.5 py-2 rounded-xl text-xs bg-rose-500/20 text-rose-200 border-rose-400/40`}
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "players" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <UserCheck className="text-amber-300" /> Oyuncular ({filteredPlayers.length})
              </h1>
              <div className="flex flex-wrap gap-2">
                <input
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2 text-sm"
                  placeholder="Ara..."
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                />
                <select
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
                  value={playerPlatformFilter}
                  onChange={(e) => setPlayerPlatformFilter(e.target.value)}
                >
                  <option value="ALL">Tümü</option>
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
                const isFriend = activeFriends.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className="pk-glass-card rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={p.avatarUrl || makeAvatar(tag)}
                        alt=""
                        className="w-12 h-12 rounded-full object-cover border border-white/15"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{tag}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {p.platform || "PS5"} · {ut ? ut.name : "Takımsız"}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedUserId(p.id)}
                        className={`${glassBtn} flex-1 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-white flex items-center justify-center gap-1`}
                      >
                        <Eye className="w-3.5 h-3.5" /> Profil
                      </button>
                      {user && p.id !== user.uid && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleFriend(p.id)}
                            className={`${glassBtn} px-2.5 py-2 rounded-xl text-xs ${
                              isFriend
                                ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
                                : "bg-white/5 text-white border-white/15"
                            }`}
                          >
                            {isFriend ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <UserPlus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDmWith(p.id)}
                            className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center gap-1`}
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

        {activeTab === "news" && (
          <div className="space-y-5">
            {selectedNews ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedNewsId(null)}
                    className={`${glassBtn} inline-flex items-center gap-1.5 bg-white/10 border-white/15 text-white px-4 py-2 rounded-xl text-xs font-semibold`}
                  >
                    <ArrowLeft className="w-4 h-4" /> Geri
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => deleteNews(selectedNews.id)}
                      className={`${glassBtn} inline-flex items-center gap-1.5 bg-rose-500/20 text-rose-200 border-rose-400/40 px-4 py-2 rounded-xl text-xs font-bold`}
                    >
                      <Trash2 className="w-4 h-4" /> Sil
                    </button>
                  )}
                </div>
                <article className="pk-glass-card rounded-2xl overflow-hidden">
                  {selectedNews.imageUrl && (
                    <img
                      src={selectedNews.imageUrl}
                      alt=""
                      className="w-full max-h-[420px] object-cover"
                    />
                  )}
                  <div className="p-7 space-y-3">
                    <h1 className="text-3xl font-black text-white">{selectedNews.title}</h1>
                    <p className="text-slate-300 whitespace-pre-wrap">{selectedNews.body}</p>
                  </div>
                </article>
              </div>
            ) : (
              <>
                <h1 className="text-2xl font-black text-white flex items-center gap-2">
                  <Newspaper className="text-amber-300" /> Haberler
                </h1>
                <div className="grid md:grid-cols-2 gap-4">
                  {news.map((n) => (
                    <article
                      key={n.id}
                      onClick={() => setSelectedNewsId(n.id)}
                      className={`${glassBtn} pk-glass-card rounded-2xl overflow-hidden hover:border-amber-300/40`}
                    >
                      {n.imageUrl && (
                        <img src={n.imageUrl} alt="" className="w-full h-52 object-cover" />
                      )}
                      <div className="p-5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-lg font-bold text-white">{n.title}</h2>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNews(n.id);
                              }}
                              className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1`}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Sil
                            </button>
                          )}
                        </div>
                        <p className="text-slate-300 text-sm line-clamp-3">{n.body}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "teams" && (
          <div className="space-y-6">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Users className="text-amber-300" /> Takımlar
            </h1>
            {user && !myTeam && (
              <form
                onSubmit={createTeam}
                className="pk-glass-card rounded-2xl p-5 grid md:grid-cols-4 gap-3"
              >
                <input
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Takım Adı"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  required
                />
                <label
                  className={`${glassBtn} flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 text-slate-200 rounded-xl px-3 py-2.5 text-xs`}
                >
                  <Upload className="w-4 h-4 text-amber-300" />
                  <span>{newTeamLogoData ? "Logo Seçildi" : "Logo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImagePick(e, setNewTeamLogoData)}
                  />
                </label>
                <input
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Açıklama"
                  value={newTeamBio}
                  onChange={(e) => setNewTeamBio(e.target.value)}
                />
                <button
                  disabled={busy}
                  className={`${glassBtn} rounded-xl px-4 py-2.5 text-sm font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                >
                  + Kur
                </button>
              </form>
            )}
            {user && myTeam && (
              <div className="rounded-xl bg-amber-400/15 border border-amber-300/35 p-3 text-xs text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  <b>{myTeam.name}</b> kadrosundasın.
                </span>
              </div>
            )}
            <div className="grid md:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div key={t.id} className="pk-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={t.logoUrl || makeAvatar(t.name)}
                      alt=""
                      className="w-14 h-14 rounded-xl object-contain bg-white/5 p-1 border border-white/10"
                    />
                    <div>
                      <h3 className="font-bold text-lg text-white">{t.name}</h3>
                      <div className="text-xs text-slate-400">
                        {t.captainTag} · {(t.members || []).length} Oyuncu
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectedTeamId(t.id)}
                      className={`${glassBtn} flex-1 py-2 rounded-xl text-xs font-semibold bg-white/10 border-white/15 text-white flex items-center justify-center gap-1.5`}
                    >
                      <Eye className="w-4 h-4" /> İncele
                    </button>
                    {user && !myTeam && (
                      <button
                        type="button"
                        onClick={() => joinTeam(t)}
                        className={`${glassBtn} px-3.5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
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

        {activeTab === "myteam" && user && myTeam && (
          <div className="space-y-6">
            <div className="pk-glass-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={myTeam.logoUrl || makeAvatar(myTeam.name)}
                  alt=""
                  className="w-20 h-20 rounded-xl object-contain bg-white/5 p-1.5 border border-white/15"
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
                      className={`${glassBtn} bg-amber-400/25 text-amber-100 border-amber-300/45 px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5`}
                    >
                      <Upload className="w-4 h-4" /> Logo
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
                      className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-4 py-2 rounded-xl text-xs font-semibold`}
                    >
                      Dağıt
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={leaveTeam}
                    className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-4 py-2 rounded-xl text-xs font-semibold`}
                  >
                    Ayrıl
                  </button>
                )}
              </div>
            </div>
            <div className="pk-glass-card rounded-2xl p-5 space-y-2">
              {(myTeam.members || []).map((mid) => {
                const m = users.find((u) => u.id === mid);
                const tag = m?.gamerTag || fallbackTagFromUid(mid);
                return (
                  <div
                    key={mid}
                    className="flex items-center justify-between bg-white/[0.04] border border-white/10 p-3 rounded-xl"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedUserId(mid)}
                      className="flex items-center gap-3 text-left cursor-pointer"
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
                            <Crown className="w-4 h-4 text-amber-300" />
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {m?.platform || "PS5"} · {m?.role || "Oyuncu"}
                        </div>
                      </div>
                    </button>
                    {isCaptain && mid !== user.uid && (
                      <button
                        type="button"
                        onClick={() => kickMember(mid)}
                        className={`${glassBtn} text-xs bg-rose-500/20 text-rose-200 border-rose-400/40 px-3 py-1.5 rounded-xl flex items-center gap-1`}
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

        {activeTab === "market" && (
          <div className="space-y-6">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Megaphone className="text-amber-300" /> İlanlar
            </h1>
            {user && (
              <form
                onSubmit={createPost}
                className="pk-glass-card rounded-2xl p-5 grid md:grid-cols-4 gap-3"
              >
                <select
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value)}
                >
                  <option value="lft">Takım Arıyorum</option>
                  <option value="lfp">Oyuncu Arıyoruz</option>
                </select>
                <input
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
                  placeholder="Başlık"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  required
                />
                <input
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
                  placeholder="Detay"
                  value={postDesc}
                  onChange={(e) => setPostDesc(e.target.value)}
                />
                <button
                  className={`${glassBtn} rounded-xl px-4 py-2 text-sm font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                >
                  Yayınla
                </button>
              </form>
            )}
            <div className="grid md:grid-cols-2 gap-4">
              {visiblePosts.map((p) => {
                const author = users.find((u) => u.id === p.authorId);
                const authorTag = author?.gamerTag || p.authorTag;
                return (
                  <div key={p.id} className="pk-glass-card rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold px-2.5 py-0.5 rounded-lg bg-amber-400/15 text-amber-200 border border-amber-300/30">
                        {p.type === "lft" ? "LFT" : "LFP"}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectedUserId(p.authorId)}
                          className="flex items-center gap-2 font-semibold text-slate-200 hover:text-amber-300 cursor-pointer"
                        >
                          <img
                            src={author?.avatarUrl || makeAvatar(authorTag)}
                            alt=""
                            className="w-6 h-6 rounded-full object-cover"
                          />
                          {authorTag}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => deletePost(p.id)}
                            className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1`}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Kaldır
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="font-bold text-white">{p.title}</h3>
                    <p className="text-sm text-slate-300">{p.desc}</p>
                    {user && p.authorId !== user.uid && (
                      <button
                        type="button"
                        onClick={() => openDmWith(p.authorId)}
                        className={`${glassBtn} text-xs bg-sky-500/20 text-sky-200 border-sky-400/40 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold`}
                      >
                        <Send className="w-3.5 h-3.5" /> DM
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "tournaments" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Trophy className="text-amber-300" /> Turnuvalar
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
                    className={`${glassBtn} pk-glass-card rounded-2xl overflow-hidden hover:border-amber-300/40 text-left`}
                  >
                    {t.imageUrl && (
                      <img src={t.imageUrl} alt="" className="w-full h-44 object-cover" />
                    )}
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xl font-bold text-white">{t.title}</h2>
                        {statusMeta && (
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${statusMeta.cls}`}
                          >
                            {statusMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-300">
                        {t.date || "-"} · {t.prize || "-"} · {tourCount} Takım
                      </div>
                      {!myReg && isCaptain && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            registerForTournament(t);
                          }}
                          className={`${glassBtn} bg-amber-400/25 text-amber-100 border-amber-300/45 px-3.5 py-1.5 rounded-xl text-xs font-black`}
                        >
                          Kaydet
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "chat" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-white flex items-center gap-2">
                <MessageSquare className="text-amber-300" /> Sohbet
              </h1>
              <div className="flex gap-2">
                {[
                  { id: "global", label: "Global" },
                  { id: "team", label: "Takım" },
                  { id: "dm", label: "DM" },
                ].map((ch) => (
                  <button
                    type="button"
                    key={ch.id}
                    onClick={() => setChatChannel(ch.id)}
                    className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold ${
                      chatChannel === ch.id
                        ? "bg-amber-400/25 text-amber-100 border-amber-300/45"
                        : "bg-white/[0.04] text-slate-300 border-white/10"
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {chatChannel === "global" && homeConfig.pinnedNotice && (
              <div className="rounded-xl bg-amber-400/15 border border-amber-300/35 text-amber-200 px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
                <Pin className="w-4 h-4 shrink-0" />
                <span>{homeConfig.pinnedNotice}</span>
              </div>
            )}

            <div className="grid md:grid-cols-4 gap-4">
              {chatChannel === "dm" && (
                <div className="pk-glass-card rounded-2xl p-3 space-y-1.5">
                  {users
                    .filter((u) => u.id !== user?.uid && !u.banned && !deletedUsersMap[u.id])
                    .sort((a, b) => {
                      const af = activeFriends.includes(a.id) ? 1 : 0;
                      const bf = activeFriends.includes(b.id) ? 1 : 0;
                      if (af !== bf) return bf - af;
                      return dmContacts.includes(b.id) ? 1 : dmContacts.includes(a.id) ? -1 : 0;
                    })
                    .map((u) => {
                      const tag = u.gamerTag || fallbackTagFromUid(u.id);
                      return (
                        <button
                          type="button"
                          key={u.id}
                          onClick={() => setDmPeerId(u.id)}
                          className={`${glassBtn} w-full flex items-center justify-between gap-2 p-2 rounded-xl text-left text-xs ${
                            dmPeerId === u.id
                              ? "bg-amber-400/20 text-amber-200 border-amber-300/40 font-bold"
                              : "bg-transparent border-transparent text-slate-200 hover:bg-white/5"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={u.avatarUrl || makeAvatar(tag)}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover"
                            />
                            <span className="truncate">{tag}</span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

              <div
                className={`${
                  chatChannel === "dm" ? "md:col-span-3" : "md:col-span-4"
                } pk-glass-card rounded-2xl flex flex-col h-[500px]`}
              >
                <div className="px-4 py-3 border-b border-white/10 text-xs font-bold text-white">
                  {chatChannel === "global" && "Global"}
                  {chatChannel === "team" && (myTeam ? myTeam.name : "Takım yok")}
                  {chatChannel === "dm" &&
                    (dmPeerId
                      ? users.find((u) => u.id === dmPeerId)?.gamerTag ||
                        fallbackTagFromUid(dmPeerId)
                      : "Kişi seç")}
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {(chatChannel === "global"
                    ? globalMessages
                    : chatChannel === "team"
                    ? activeTeamChat
                    : activeDmThread
                  ).map((m) => {
                    const sender = users.find((u) => u.id === m.senderId);
                    const senderName =
                      sender?.gamerTag || m.senderTag || fallbackTagFromUid(m.senderId || "");
                    const isMine = m.senderId === user?.uid;
                    return (
                      <div
                        key={m.id}
                        className={`flex items-start gap-2.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <button
                            type="button"
                            onClick={() => setInspectedUserId(m.senderId)}
                            className="shrink-0 cursor-pointer"
                          >
                            <img
                              src={sender?.avatarUrl || m.senderAvatar || makeAvatar(senderName)}
                              alt=""
                              className="w-8 h-8 rounded-full object-cover border border-white/15"
                            />
                          </button>
                        )}
                        <div
                          className={`max-w-md px-3.5 py-2.5 rounded-2xl text-sm border ${
                            isMine
                              ? "bg-amber-400/25 text-amber-100 border-amber-300/40"
                              : "bg-white/[0.05] text-slate-100 border-white/10"
                          }`}
                        >
                          <div className="text-[11px] font-bold text-amber-300 mb-0.5">
                            {senderName}
                          </div>
                          <div className="break-words">{m.text}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={sendChatMessage} className="p-3 border-t border-white/10 flex gap-2">
                  <input
                    className="flex-1 bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2 text-sm"
                    placeholder={user ? "Mesaj..." : "Giriş yap"}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    disabled={!user || busy}
                  />
                  <button
                    disabled={!user || busy}
                    className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center gap-1.5`}
                  >
                    <Send className="w-3.5 h-3.5" /> Gönder
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {activeTab === "rules" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <BookOpen className="text-amber-300" /> Kurallar
            </h1>
            {rules.map((r, i) => (
              <div key={r.id} className="pk-glass-card rounded-2xl p-5 space-y-1">
                <h3 className="font-bold text-amber-300">
                  {i + 1}. {r.title}
                </h3>
                <p className="text-sm text-slate-300 whitespace-pre-wrap">{r.body}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === "profile" && user && (
          <div className="max-w-2xl mx-auto space-y-6">
            {myInvites.length > 0 && (
              <div className="pk-glass-card rounded-2xl p-4 space-y-2 border-amber-300/40">
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Mail className="w-4 h-4" /> Davetler ({myInvites.length})
                </div>
                {myInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 bg-white/[0.04] border border-white/10 p-3 rounded-xl text-sm"
                  >
                    <span>
                      <b>{inv.teamName}</b> · {inv.fromTag}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => respondInvite(inv, true)}
                        className={`${glassBtn} bg-emerald-500/20 text-emerald-200 border-emerald-400/40 px-3 py-1 rounded-lg text-xs font-bold`}
                      >
                        Kabul
                      </button>
                      <button
                        type="button"
                        onClick={() => respondInvite(inv, false)}
                        className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-3 py-1 rounded-lg text-xs font-semibold`}
                      >
                        Red
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pk-glass-card rounded-2xl overflow-hidden">
              <div className="h-32 bg-white/5">
                {profileBannerData && (
                  <img src={profileBannerData} alt="" className="w-full h-full object-cover" />
                )}
              </div>
              <div className="p-6 pt-0 flex flex-wrap items-end gap-5 -mt-10">
                <img
                  src={
                    profileAvatarData ||
                    makeAvatar(profileTag || fallbackTagFromUid(user.uid))
                  }
                  alt=""
                  className="w-24 h-24 rounded-full object-cover border-4 border-[#0E1524]"
                />
                <div className="pt-10 space-y-1">
                  <h2 className="text-2xl font-black text-white">
                    {profileTag || fallbackTagFromUid(user.uid)}
                  </h2>
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Gamepad2 className="w-4 h-4 text-amber-300" />
                    {profilePlatform} · {profileRole} · {profilePerspective}
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={saveProfile} className="pk-glass-card rounded-2xl p-6 space-y-3">
              <input
                className="w-full bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2 text-sm"
                value={profileTag}
                onChange={(e) => {
                  setProfileDirty(true);
                  setProfileTag(e.target.value);
                }}
              />
              <div className="grid sm:grid-cols-3 gap-2">
                <select
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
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
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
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
                  className="bg-white/[0.05] border border-white/15 text-white rounded-xl px-3 py-2 text-sm"
                  value={profileActiveHours}
                  onChange={(e) => {
                    setProfileDirty(true);
                    setProfileActiveHours(e.target.value);
                  }}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <label
                  className={`${glassBtn} flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 rounded-xl px-3 py-2.5 text-xs`}
                >
                  <Upload className="w-4 h-4 text-amber-300" /> Avatar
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
                  className={`${glassBtn} flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 rounded-xl px-3 py-2.5 text-xs`}
                >
                  <Upload className="w-4 h-4 text-amber-300" /> Banner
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
                <div className="flex flex-wrap gap-1.5">
                  {myAwardsNormalized.map((a) => {
                    const active = profileFeaturedAwards.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleFeaturedAward(a.id)}
                        className={`${glassBtn} px-2.5 py-1 rounded-lg text-xs font-bold ${
                          active
                            ? "bg-amber-400/20 text-amber-200 border-amber-300/40"
                            : "bg-white/5 text-slate-300 border-white/10"
                        }`}
                      >
                        {active ? "★ " : ""}
                        {a.title}
                      </button>
                    );
                  })}
                </div>
              )}
              <label className="flex items-center gap-2 text-xs font-semibold text-sky-200 bg-sky-500/10 border border-sky-400/25 px-3 py-2.5 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileSnowEnabled}
                  onChange={(e) => {
                    setProfileDirty(true);
                    setProfileSnowEnabled(e.target.checked);
                  }}
                />
                <Snowflake className="w-4 h-4 text-sky-300" /> Kar Yağışı
              </label>
              <textarea
                className="w-full bg-white/[0.05] border border-white/15 text-white rounded-xl px-3.5 py-2 text-sm"
                rows="3"
                value={profileBio}
                onChange={(e) => {
                  setProfileDirty(true);
                  setProfileBio(e.target.value);
                }}
              />
              <button
                className={`${glassBtn} px-5 py-2.5 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
              >
                Kaydet
              </button>
            </form>
          </div>
        )}

        {activeTab === "admin" && isAdmin && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black text-rose-300 flex items-center gap-2">
                <Lock /> Admin
              </h1>
              <button
                type="button"
                onClick={purgeDeletedUserPosts}
                className={`${glassBtn} px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/20 text-rose-200 border-rose-400/40`}
              >
                Silinen Hesap İlanlarını Temizle
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "home", label: "Vitrin" },
                { id: "tournaments", label: "Turnuvalar" },
                { id: "users", label: "Oyuncular" },
                { id: "news", label: "Haber" },
                { id: "rules", label: "Kurallar" },
                { id: "awards", label: "Ödül" },
                { id: "teams", label: "Takımlar" },
              ].map((s) => (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => setAdminSubTab(s.id)}
                  className={`${glassBtn} px-3.5 py-2 rounded-xl text-xs font-bold ${
                    adminSubTab === s.id
                      ? "bg-rose-500/25 text-rose-100 border-rose-400/45"
                      : "bg-white/[0.04] text-slate-300 border-white/10"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {adminSubTab === "home" && (
              <div className="grid md:grid-cols-2 gap-5">
                <form onSubmit={saveHomeConfig} className="pk-glass-card p-5 rounded-2xl space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      className="bg-white/[0.05] border border-white/15 rounded-xl px-2.5 py-2 text-xs"
                      value={homeForm.brandTitle}
                      onChange={(e) => setHomeForm({ ...homeForm, brandTitle: e.target.value })}
                    />
                    <input
                      className="bg-white/[0.05] border border-white/15 rounded-xl px-2.5 py-2 text-xs"
                      value={homeForm.brandAccent}
                      onChange={(e) => setHomeForm({ ...homeForm, brandAccent: e.target.value })}
                    />
                    <input
                      className="bg-white/[0.05] border border-white/15 rounded-xl px-2.5 py-2 text-xs"
                      value={homeForm.brandBadge}
                      onChange={(e) => setHomeForm({ ...homeForm, brandBadge: e.target.value })}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-sky-200 bg-sky-500/15 border border-sky-400/30 px-3 py-2 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!homeForm.winterTheme}
                      onChange={(e) => setHomeForm({ ...homeForm, winterTheme: e.target.checked })}
                    />
                    <Snowflake className="w-4 h-4 text-sky-300" /> Kış Teması
                  </label>
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Sabit Duyuru"
                    value={homeForm.pinnedNotice || ""}
                    onChange={(e) => setHomeForm({ ...homeForm, pinnedNotice: e.target.value })}
                  />
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    value={homeForm.badge}
                    onChange={(e) => setHomeForm({ ...homeForm, badge: e.target.value })}
                  />
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    value={homeForm.title}
                    onChange={(e) => setHomeForm({ ...homeForm, title: e.target.value })}
                  />
                  <textarea
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    rows="2"
                    value={homeForm.subtitle}
                    onChange={(e) => setHomeForm({ ...homeForm, subtitle: e.target.value })}
                  />
                  <button
                    className={`${glassBtn} px-5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    Kaydet
                  </button>
                </form>

                <div className="pk-glass-card p-5 rounded-2xl space-y-4">
                  <form onSubmit={addHomeSlide} className="space-y-3">
                    <div className="font-bold text-amber-300 text-sm flex items-center gap-2">
                      <Images className="w-4 h-4" /> Slayt
                    </div>
                    <input
                      className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                      placeholder="Başlık"
                      value={slideTitleInput}
                      onChange={(e) => setSlideTitleInput(e.target.value)}
                    />
                    <select
                      className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                      value={slideTargetTab}
                      onChange={(e) => setSlideTargetTab(e.target.value)}
                    >
                      {SLIDE_TARGETS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <label
                      className={`${glassBtn} flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 rounded-xl px-3 py-2.5 text-xs`}
                    >
                      <Upload className="w-4 h-4 text-amber-300" />
                      <span>{slideImgData ? "Seçildi" : "Görsel"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImagePick(e, setSlideImgData, 680)}
                      />
                    </label>
                    <button
                      className={`${glassBtn} px-5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                    >
                      + Ekle
                    </button>
                  </form>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {homeSlides.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between bg-white/[0.04] border border-white/10 p-2 rounded-xl text-xs"
                      >
                        <span className="truncate">{s.title}</span>
                        <button
                          type="button"
                          onClick={() => deleteDoc(doc(db, "homeSlides", s.id))}
                          className="text-rose-300 p-1 cursor-pointer"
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
                  className="pk-glass-card p-5 rounded-2xl grid md:grid-cols-2 gap-3"
                >
                  <input
                    className="bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Turnuva Adı"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    required
                  />
                  <input
                    className="bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Tarih"
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                  />
                  <input
                    className="bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Ödül"
                    value={tourPrize}
                    onChange={(e) => setTourPrize(e.target.value)}
                  />
                  <input
                    className="bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Lobi"
                    value={tourLobby}
                    onChange={(e) => setTourLobby(e.target.value)}
                  />
                  <textarea
                    className="md:col-span-2 bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    rows="2"
                    placeholder="Kurallar"
                    value={tourRules}
                    onChange={(e) => setTourRules(e.target.value)}
                  />
                  <label
                    className={`${glassBtn} md:col-span-2 flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 rounded-xl px-3 py-2.5 text-xs`}
                  >
                    <Upload className="w-4 h-4 text-amber-300" />
                    <span>{tourImgData ? "Seçildi" : "Görsel"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setTourImgData, 640)}
                    />
                  </label>
                  <button
                    className={`${glassBtn} md:col-span-2 py-2.5 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    + Oluştur
                  </button>
                </form>

                {effectiveRegistrations.map((r) => {
                  const meta = STATUS_META[r.status] || STATUS_META.pending;
                  return (
                    <div
                      key={r.id}
                      className="pk-glass-card flex flex-wrap justify-between items-center gap-2 p-3.5 rounded-xl text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <b>{r.teamName}</b> · {r.tournamentTitle}
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy || r.status === "approved"}
                          onClick={() => setRegistrationStatus(r.id, "approved")}
                          className={`${glassBtn} bg-emerald-500/20 text-emerald-200 border-emerald-400/40 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1`}
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Onayla
                        </button>
                        <button
                          type="button"
                          disabled={busy || r.status === "rejected"}
                          onClick={() => setRegistrationStatus(r.id, "rejected")}
                          className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1`}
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
                  const tag = u.gamerTag || fallbackTagFromUid(u.id);
                  return (
                    <div
                      key={u.id}
                      className="pk-glass-card flex flex-wrap justify-between items-center gap-2 p-3 rounded-xl text-xs"
                    >
                      <span>
                        <b>{tag}</b> {u.email && `(${u.email})`}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => updateDoc(doc(db, "users", u.id), { avatarUrl: "" })}
                          className={`${glassBtn} bg-amber-400/20 text-amber-200 border-amber-300/35 px-2.5 py-1 rounded-lg flex items-center gap-1`}
                        >
                          <ImageOff className="w-3.5 h-3.5" /> Avatar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), { banned: !u.banned })
                          }
                          className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-2.5 py-1 rounded-lg flex items-center gap-1`}
                        >
                          <Ban className="w-3.5 h-3.5" /> {u.banned ? "Aç" : "Ban"}
                        </button>
                        {u.id !== user.uid && (
                          <button
                            type="button"
                            onClick={() => deleteUserCompletely(u)}
                            className={`${glassBtn} bg-rose-600/35 text-white border-rose-400/50 px-2.5 py-1 rounded-lg flex items-center gap-1`}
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
                <form onSubmit={addNews} className="pk-glass-card p-5 rounded-2xl space-y-3">
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Başlık"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    required
                  />
                  <label
                    className={`${glassBtn} flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 rounded-xl px-3 py-2.5 text-xs`}
                  >
                    <Upload className="w-4 h-4 text-amber-300" />
                    <span>{newsImgData ? "Seçildi" : "Kapak"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setNewsImgData, 640)}
                    />
                  </label>
                  <textarea
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    rows="3"
                    value={newsBody}
                    onChange={(e) => setNewsBody(e.target.value)}
                  />
                  <button
                    className={`${glassBtn} px-5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    Yayınla
                  </button>
                </form>
                {news.map((n) => (
                  <div
                    key={n.id}
                    className="pk-glass-card flex justify-between items-center p-3 rounded-xl text-sm"
                  >
                    <b>{n.title}</b>
                    <button
                      type="button"
                      onClick={() => deleteNews(n.id)}
                      className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-3 py-1 rounded-lg text-xs`}
                    >
                      Sil
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "rules" && (
              <div className="space-y-3">
                <form onSubmit={addRule} className="pk-glass-card p-5 rounded-2xl space-y-3">
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Kural"
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    required
                  />
                  <textarea
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    rows="2"
                    value={ruleBody}
                    onChange={(e) => setRuleBody(e.target.value)}
                  />
                  <button
                    className={`${glassBtn} px-5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    + Ekle
                  </button>
                </form>
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="pk-glass-card flex justify-between items-center p-3 rounded-xl text-sm"
                  >
                    <span>{r.title}</span>
                    <button
                      type="button"
                      onClick={() => deleteDoc(doc(db, "rules", r.id))}
                      className="text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "awards" && (
              <div className="grid md:grid-cols-2 gap-5">
                <form onSubmit={giveAward} className="pk-glass-card p-5 rounded-2xl space-y-3">
                  <select
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    value={awardTargetType}
                    onChange={(e) => {
                      setAwardTargetType(e.target.value);
                      setAwardTargetId("");
                    }}
                  >
                    <option value="user">Oyuncu</option>
                    <option value="team">Takım</option>
                  </select>
                  <select
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    value={awardTargetId}
                    onChange={(e) => setAwardTargetId(e.target.value)}
                    required
                  >
                    <option value="">Seç...</option>
                    {(awardTargetType === "user" ? users : teams).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.gamerTag || item.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="w-full bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 text-sm"
                    placeholder="Ödül Adı"
                    value={awardText}
                    onChange={(e) => setAwardText(e.target.value)}
                    required
                  />
                  <label
                    className={`${glassBtn} flex items-center justify-center gap-2 bg-white/[0.04] border-dashed border-white/25 rounded-xl px-3 py-2.5 text-xs`}
                  >
                    <Upload className="w-4 h-4 text-amber-300" />
                    <span>{awardLogoData ? "Seçildi" : "Logo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setAwardLogoData, 240)}
                    />
                  </label>
                  <button
                    className={`${glassBtn} px-5 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center gap-1.5`}
                  >
                    <Plus className="w-4 h-4" /> Ver
                  </button>
                </form>

                <div className="pk-glass-card p-5 rounded-2xl space-y-2 max-h-[420px] overflow-y-auto">
                  {[
                    ...teams.flatMap((t) =>
                      normalizeAwards(t.awards).map((a) => ({
                        type: "team",
                        targetId: t.id,
                        label: t.name,
                        award: a,
                      }))
                    ),
                    ...users.flatMap((u) =>
                      normalizeAwards(u.awards).map((a) => ({
                        type: "user",
                        targetId: u.id,
                        label: u.gamerTag || fallbackTagFromUid(u.id),
                        award: a,
                      }))
                    ),
                  ].map((row) => (
                    <div
                      key={`${row.type}_${row.targetId}_${row.award.id}`}
                      className="flex items-center justify-between gap-2 bg-white/[0.04] border border-white/10 p-2.5 rounded-xl text-xs"
                    >
                      <div className="truncate">
                        <b>{row.award.title}</b> · {row.label}
                      </div>
                      <button
                        type="button"
                        onClick={() => revokeAward(row.type, row.targetId, row.award)}
                        className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-2.5 py-1 rounded-lg`}
                      >
                        Geri Al
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === "teams" && (
              <div className="space-y-2">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="pk-glass-card flex justify-between items-center p-3 rounded-xl text-xs"
                  >
                    <span>
                      <b>{t.name}</b> · {t.captainTag}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateDoc(doc(db, "teams", t.id), { logoUrl: "" })}
                        className={`${glassBtn} bg-amber-400/20 text-amber-200 border-amber-300/35 px-2.5 py-1 rounded-lg`}
                      >
                        Logo Sil
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTeam(t)}
                        className={`${glassBtn} bg-rose-500/20 text-rose-200 border-rose-400/40 px-2.5 py-1 rounded-lg`}
                      >
                        Sil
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
