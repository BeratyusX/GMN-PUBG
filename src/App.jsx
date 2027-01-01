import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Heart,
  Home,
  Lock,
  LogOut,
  MailCheck,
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
  Trash2,
  Trophy,
  Upload,
  User,
  UserCheck,
  Users,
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

// Kendi Firebase giriş e-postanı küçük harfle ekle:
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
  pinnedNotice: "",
  winterTheme: false,
};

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

  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [posts, setPosts] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [invites, setInvites] = useState([]);
  const [news, setNews] = useState([]);
  const [rules, setRules] = useState([]);
  const [homeSlides, setHomeSlides] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [globalMessages, setGlobalMessages] = useState([]);
  const [teamMessages, setTeamMessages] = useState([]);
  const [dmMessages, setDmMessages] = useState([]);
  const [deletedUsersMap, setDeletedUsersMap] = useState({});

  const [homeConfig, setHomeConfig] = useState(DEFAULT_HOME);
  const [homeForm, setHomeForm] = useState(DEFAULT_HOME);

  const [playerSearch, setPlayerSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("ALL");

  const [chatChannel, setChatChannel] = useState("global");
  const [dmPeerId, setDmPeerId] = useState("");
  const [chatText, setChatText] = useState("");

  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamBio, setNewTeamBio] = useState("");
  const [newTeamLogo, setNewTeamLogo] = useState("");

  const [postType, setPostType] = useState("lft");
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  const [profileTag, setProfileTag] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileRole, setProfileRole] = useState("Squad Oyuncusu");
  const [profileAvatar, setProfileAvatar] = useState("");
  const [profileBanner, setProfileBanner] = useState("");
  const [profileSnowEnabled, setProfileSnowEnabled] = useState(false);

  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsImg, setNewsImg] = useState("");
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleBody, setRuleBody] = useState("");
  const [tourTitle, setTourTitle] = useState("");
  const [tourDate, setTourDate] = useState("");
  const [tourPrize, setTourPrize] = useState("");
  const [tourImg, setTourImg] = useState("");
  const [slideTitle, setSlideTitle] = useState("");
  const [slideImg, setSlideImg] = useState("");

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
    const bindCol = (colName, setter, sorter) =>
      onSnapshot(
        collection(db, colName),
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          if (sorter) rows.sort(sorter);
          setter(rows);
        },
        () => {}
      );

    const unsubs = [
      bindCol("users", setUsers),
      bindCol("teams", setTeams, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      bindCol("tournaments", setTournaments, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      bindCol("posts", setPosts, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      bindCol("registrations", setRegistrations),
      bindCol("teamInvites", setInvites),
      bindCol("news", setNews, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      bindCol("rules", setRules, (a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
      bindCol("homeSlides", setHomeSlides, (a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
      bindCol("globalMessages", setGlobalMessages, (a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
      bindCol("teamMessages", setTeamMessages, (a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
      bindCol("dms", setDmMessages, (a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
      onSnapshot(collection(db, "deletedUsers"), (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data();
        });
        setDeletedUsersMap(map);
      }),
      onSnapshot(doc(db, "homeConfig", "main"), (snap) => {
        if (snap.exists()) {
          const merged = { ...DEFAULT_HOME, ...snap.data() };
          setHomeConfig(merged);
          setHomeForm(merged);
        }
      }),
    ];

    return () => unsubs.forEach((fn) => fn && fn());
  }, []);

  const currentProfile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  useEffect(() => {
    if (!currentProfile) return;
    setProfileTag(currentProfile.gamerTag || fallbackTagFromUid(currentProfile.id));
    setProfileBio(currentProfile.bio || "");
    setProfilePlatform(currentProfile.platform || "PS5");
    setProfileRole(currentProfile.role || "Squad Oyuncusu");
    setProfileAvatar(currentProfile.avatarUrl || "");
    setProfileBanner(currentProfile.bannerUrl || "");
    setProfileSnowEnabled(!!currentProfile.snowEnabled);
  }, [currentProfile]);

  const isAdmin = useMemo(() => {
    const email = (user?.email || currentProfile?.email || "").toLowerCase().trim();
    const role = String(currentProfile?.role || "").toLowerCase().trim();
    return Boolean(
      (email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(email)) ||
        role === "admin" ||
        role === "superadmin" ||
        currentProfile?.isAdmin === true ||
        currentProfile?.is_admin === true
    );
  }, [user, currentProfile]);

  const activeUserMap = useMemo(() => {
    const map = new Map();
    users.forEach((u) => {
      if (!u.banned && !deletedUsersMap[u.id]) map.set(u.id, u);
    });
    return map;
  }, [users, deletedUsersMap]);

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return Array.from(activeUserMap.values()).filter((u) => {
      if (platformFilter !== "ALL" && (u.platform || "PS5") !== platformFilter) return false;
      if (!q) return true;
      return [u.gamerTag, u.platform, u.role]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [activeUserMap, playerSearch, platformFilter]);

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

  const snowActive = Boolean(homeConfig.winterTheme || profileSnowEnabled);

  const pickImage = (e, setter, maxSize = 540) => {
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
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        setter(canvas.toDataURL("image/jpeg", 0.84));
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
          platform: "PS5",
          role: "user",
          friends: [],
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

  const sendChatMessage = async (e) => {
    e.preventDefault();
    const activeAuthUser = auth.currentUser || user;
    if (!activeAuthUser) return notify("Önce giriş yap.", "err");
    const text = chatText.trim();
    if (!text) return;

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
        if (!dmPeerId || dmPeerId === activeAuthUser.uid) {
          return notify("Önce bir kişi seç.", "err");
        }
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

  const glassBtn =
    "backdrop-blur-md border transition-all duration-200 active:scale-[0.98] disabled:opacity-40 cursor-pointer";

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070B12] text-slate-100 flex items-center justify-center font-bold">
        Yükleniyor...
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
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await reload(auth.currentUser);
                setUser({ ...auth.currentUser });
              }}
              className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/20 text-amber-200 border-amber-300/40 flex items-center gap-1.5`}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Yenile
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

  const activeSlide = homeSlides[slideIndex % Math.max(1, homeSlides.length)] || null;

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100 relative">
      <style>{`
        @keyframes pkSnowFall {
          0% { transform: translate3d(0, -12vh, 0); }
          50% { transform: translate3d(16px, 50vh, 0); }
          100% { transform: translate3d(-12px, 108vh, 0); }
        }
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
          pointer-events: none;
          z-index: 40;
          animation: pkSnowFall linear infinite;
        }
      `}</style>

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

      <header className="sticky top-0 z-30 bg-[#090E18]/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            {homeConfig.brandLogoUrl ? (
              <img
                src={homeConfig.brandLogoUrl}
                alt={homeConfig.brandTitle}
                className="w-9 h-9 rounded-lg object-cover border border-amber-300/35"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center font-black text-sm">
                {homeConfig.brandBadge || "PK"}
              </div>
            )}
            <div className="font-black tracking-tight text-white text-sm flex items-center gap-1.5">
              <span>{homeConfig.brandTitle}</span>
              <span className="text-amber-300">{homeConfig.brandAccent}</span>
              {snowActive && <Snowflake className="w-3.5 h-3.5 text-sky-300" />}
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: "home", label: "Ana Sayfa", icon: Home },
              { id: "players", label: "Oyuncular", icon: UserCheck },
              { id: "friends", label: "Arkadaşlar", icon: Heart },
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
                  onClick={() => setActiveTab(item.id)}
                  className={`${glassBtn} flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold ${
                    active
                      ? "bg-amber-400/20 text-amber-200 border-amber-300/45"
                      : "bg-white/[0.04] text-slate-300 border-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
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
                    <span className="px-1.5 rounded-full bg-rose-500/30 text-rose-200 text-[10px]">
                      {myInvites.length}
                    </span>
                  )}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("admin")}
                    className={`${glassBtn} flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-rose-500/20 text-rose-200 border-rose-400/45`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Admin Paneli
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`${glassBtn} p-2 rounded-xl bg-white/[0.04] border-white/10 text-slate-300`}
                  title="Çıkış"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("auth")}
                className={`${glassBtn} px-3.5 py-1.5 rounded-xl font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
              >
                Giriş
              </button>
            )}
          </nav>
        </div>
      </header>

      {notice && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl font-semibold text-xs border ${
            notice.type === "err"
              ? "bg-rose-500/25 text-rose-100 border-rose-400/45"
              : "bg-emerald-500/20 text-emerald-100 border-emerald-400/45"
          }`}
        >
          {notice.msg}
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {activeTab === "home" && (
          <div className="space-y-6">
            <section className="pk-glass-card rounded-2xl overflow-hidden relative">
              {homeConfig.heroImageUrl && (
                <img
                  src={homeConfig.heroImageUrl}
                  alt={homeConfig.title}
                  className="w-full h-64 object-cover opacity-45"
                />
              )}
              <div className="p-8 space-y-3">
                <div className="text-xs font-black tracking-widest text-amber-300">
                  {homeConfig.badge}
                </div>
                <h1 className="text-3xl font-black text-white">{homeConfig.title}</h1>
                <p className="text-sm text-slate-300">{homeConfig.subtitle}</p>
                {homeConfig.pinnedNotice && (
                  <div className="rounded-xl bg-amber-400/10 border border-amber-300/30 px-4 py-3 text-xs text-amber-100 flex items-center gap-2">
                    <Pin className="w-4 h-4 shrink-0" />
                    {homeConfig.pinnedNotice}
                  </div>
                )}
              </div>
            </section>

            {activeSlide && (
              <section className="pk-glass-card rounded-2xl overflow-hidden relative">
                <img
                  src={activeSlide.imageUrl}
                  alt={activeSlide.title || "Slayt"}
                  className="w-full h-72 object-cover"
                />
                <div className="p-4 flex items-center justify-between bg-black/40">
                  <span className="font-bold text-white text-sm">{activeSlide.title}</span>
                  {homeSlides.length > 1 && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSlideIndex((i) => (i - 1 + homeSlides.length) % homeSlides.length)
                        }
                        className={`${glassBtn} p-2 rounded-lg bg-white/10 border-white/15`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlideIndex((i) => (i + 1) % homeSlides.length)}
                        className={`${glassBtn} p-2 rounded-lg bg-white/10 border-white/15`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === "players" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <input
                className="flex-1 min-w-[200px] bg-white/5 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white"
                placeholder="Oyuncu adı veya rol ara..."
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
              />
              {["ALL", "PS5", "Xbox"].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatformFilter(p)}
                  className={`${glassBtn} px-3.5 py-2 rounded-xl text-xs font-bold ${
                    platformFilter === p
                      ? "bg-amber-400/20 text-amber-200 border-amber-300/45"
                      : "bg-white/5 text-slate-300 border-white/10"
                  }`}
                >
                  {p === "ALL" ? "Tümü" : p}
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPlayers.map((u) => {
                const tag = u.gamerTag || fallbackTagFromUid(u.id);
                const isFriend = activeFriends.includes(u.id);
                return (
                  <div
                    key={u.id}
                    className="pk-glass-card rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={u.avatarUrl || makeAvatar(tag)}
                        alt={tag}
                        className="w-11 h-11 rounded-xl object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-white text-sm truncate">{tag}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {u.platform || "PS5"} · {u.role || "Squad Oyuncusu"}
                        </div>
                      </div>
                    </div>
                    {user && u.id !== user.uid && (
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc(doc(db, "users", user.uid), {
                              friends: isFriend ? arrayRemove(u.id) : arrayUnion(u.id),
                            })
                          }
                          className={`${glassBtn} px-2.5 py-1 rounded-lg text-xs font-bold bg-white/10 border-white/15`}
                        >
                          {isFriend ? "Çıkar" : "Ekle"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDmPeerId(u.id);
                            setChatChannel("dm");
                            setActiveTab("chat");
                          }}
                          className={`${glassBtn} px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-400/20 text-amber-100 border-amber-300/40`}
                        >
                          DM
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "friends" && (
          <div className="space-y-2">
            {activeFriends.length === 0 ? (
              <div className="pk-glass-card rounded-xl p-6 text-xs text-slate-400">
                Henüz arkadaşın yok.
              </div>
            ) : (
              activeFriends.map((id) => {
                const u = activeUserMap.get(id);
                if (!u) return null;
                const tag = u.gamerTag || fallbackTagFromUid(u.id);
                return (
                  <div
                    key={id}
                    className="pk-glass-card rounded-xl p-4 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={u.avatarUrl || makeAvatar(tag)}
                        alt={tag}
                        className="w-10 h-10 rounded-xl object-cover"
                      />
                      <span className="font-bold text-white text-sm">{tag}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDmPeerId(id);
                        setChatChannel("dm");
                        setActiveTab("chat");
                      }}
                      className={`${glassBtn} px-3 py-1 rounded-lg text-xs font-bold bg-amber-400/20 text-amber-100 border-amber-300/40`}
                    >
                      Mesaj At
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === "teams" && (
          <div className="space-y-4">
            {user && !myTeam && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newTeamName.trim()) return;
                  const ref = await addDoc(collection(db, "teams"), {
                    name: newTeamName.trim(),
                    bio: newTeamBio.trim(),
                    logoUrl: newTeamLogo || "",
                    captainId: user.uid,
                    captainTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
                    members: [user.uid],
                    createdAt: Date.now(),
                  });
                  await setDoc(doc(db, "users", user.uid), { teamId: ref.id }, { merge: true });
                  setNewTeamName("");
                  setNewTeamBio("");
                  setNewTeamLogo("");
                  notify("Takım kuruldu.");
                }}
                className="pk-glass-card rounded-xl p-4 flex flex-wrap items-center gap-2"
              >
                <input
                  className="flex-1 min-w-[180px] bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  placeholder="Yeni takım adı"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                />
                <input
                  className="flex-1 min-w-[180px] bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  placeholder="Kısa açıklama"
                  value={newTeamBio}
                  onChange={(e) => setNewTeamBio(e.target.value)}
                />
                <label className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-bold bg-white/10 border-white/15 flex items-center gap-1`}>
                  <Upload className="w-3.5 h-3.5" /> Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => pickImage(e, setNewTeamLogo, 320)}
                  />
                </label>
                <button
                  type="submit"
                  className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center gap-1`}
                >
                  <Plus className="w-3.5 h-3.5" /> Takım Kur
                </button>
              </form>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="pk-glass-card rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={t.logoUrl || makeAvatar(t.name)}
                      alt={t.name}
                      className="w-12 h-12 rounded-xl object-cover border border-white/15"
                    />
                    <div>
                      <div className="font-bold text-white">{t.name}</div>
                      <div className="text-xs text-slate-400">{t.bio || "Kadro"}</div>
                    </div>
                  </div>
                  {user && !myTeam && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, "teams", t.id), { members: arrayUnion(user.uid) });
                        await setDoc(doc(db, "users", user.uid), { teamId: t.id }, { merge: true });
                        notify(`${t.name} kadrosuna katıldın.`);
                      }}
                      className={`${glassBtn} px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-200 border-emerald-400/40`}
                    >
                      Katıl
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "myteam" && myTeam && (
          <div className="pk-glass-card rounded-xl p-6 flex items-center gap-4">
            <img
              src={myTeam.logoUrl || makeAvatar(myTeam.name)}
              alt={myTeam.name}
              className="w-16 h-16 rounded-2xl object-cover border border-white/15"
            />
            <div className="space-y-1">
              <h1 className="text-xl font-black text-white">{myTeam.name}</h1>
              <p className="text-xs text-slate-400">{myTeam.bio || "Takım açıklaması yok."}</p>
              <div className="text-xs text-amber-300">
                Üye sayısı: {(myTeam.members || []).length}
              </div>
            </div>
          </div>
        )}

        {activeTab === "market" && (
          <div className="space-y-4">
            {user && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!postTitle.trim()) return;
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
                }}
                className="pk-glass-card rounded-xl p-4 space-y-2"
              >
                <div className="flex gap-2">
                  <select
                    value={postType}
                    onChange={(e) => setPostType(e.target.value)}
                    className="bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="lft">LFT</option>
                    <option value="lfp">LFP</option>
                  </select>
                  <input
                    className="flex-1 bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                    placeholder="İlan başlığı"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                  />
                </div>
                <input
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                  placeholder="Açıklama"
                  value={postDesc}
                  onChange={(e) => setPostDesc(e.target.value)}
                />
                <button
                  type="submit"
                  className={`${glassBtn} px-4 py-2 rounded-lg text-xs font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
                >
                  İlan Ver
                </button>
              </form>
            )}
            {posts.map((p) => (
              <div key={p.id} className="pk-glass-card rounded-xl p-4 flex justify-between">
                <div>
                  <div className="text-xs font-bold text-amber-300">
                    {p.type?.toUpperCase()} · {p.authorTag}
                  </div>
                  <div className="font-bold text-white text-sm">{p.title}</div>
                  <div className="text-xs text-slate-400">{p.desc}</div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => deleteDoc(doc(db, "posts", p.id))}
                    className="text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === "tournaments" && (
          <div className="grid md:grid-cols-2 gap-4">
            {tournaments.map((t) => {
              const applied = myTeam
                ? registrations.some((r) => r.tournamentId === t.id && r.teamId === myTeam.id)
                : false;
              return (
                <div key={t.id} className="pk-glass-card rounded-xl overflow-hidden">
                  {t.imageUrl && (
                    <img src={t.imageUrl} alt={t.title} className="w-full h-40 object-cover" />
                  )}
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-white">{t.title}</div>
                      <div className="text-xs text-slate-400">
                        {t.date || "Yakında"} {t.prize ? `· ${t.prize}` : ""}
                      </div>
                    </div>
                    {isCaptain && (
                      <button
                        type="button"
                        disabled={applied}
                        onClick={async () => {
                          await addDoc(collection(db, "registrations"), {
                            tournamentId: t.id,
                            tournamentTitle: t.title,
                            teamId: myTeam.id,
                            teamName: myTeam.name,
                            status: "pending",
                            createdAt: Date.now(),
                          });
                          notify("Başvuru alındı.");
                        }}
                        className={`${glassBtn} px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-400/20 text-amber-100 border-amber-300/40`}
                      >
                        {applied ? "Başvuruldu" : "Başvur"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "news" && (
          <div className="grid md:grid-cols-2 gap-4">
            {news.map((n) => (
              <div key={n.id} className="pk-glass-card rounded-xl overflow-hidden">
                {n.imageUrl && (
                  <img src={n.imageUrl} alt={n.title} className="w-full h-44 object-cover" />
                )}
                <div className="p-4">
                  <div className="font-bold text-white">{n.title}</div>
                  <div className="text-sm text-slate-300 mt-1">{n.body}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "rules" && (
          <div className="space-y-2">
            {rules.map((r) => (
              <div key={r.id} className="pk-glass-card rounded-xl p-4">
                <div className="font-bold text-white">{r.title}</div>
                <div className="text-sm text-slate-300 mt-1">{r.body}</div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "chat" && (
          <div className="pk-glass-card rounded-2xl flex flex-col h-[540px]">
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">Sohbet</span>
              <div className="flex gap-2">
                {[
                  { id: "global", label: "Genel" },
                  { id: "team", label: "Takım" },
                  { id: "dm", label: "DM" },
                ].map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChatChannel(ch.id)}
                    className={`${glassBtn} px-3 py-1 rounded-lg text-xs font-bold ${
                      chatChannel === ch.id
                        ? "bg-amber-400/25 text-amber-100 border-amber-300/45"
                        : "bg-white/5 text-slate-300 border-white/10"
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {chatChannel === "dm" && (
              <div className="px-4 py-2 border-b border-white/10 flex items-center gap-2 text-xs">
                <span className="text-slate-400">Kişi:</span>
                <select
                  value={dmPeerId}
                  onChange={(e) => setDmPeerId(e.target.value)}
                  className="bg-black/40 border border-white/15 rounded-lg px-2.5 py-1 text-white"
                >
                  <option value="">Seç</option>
                  {Array.from(activeUserMap.values())
                    .filter((u) => u.id !== user?.uid)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.gamerTag || fallbackTagFromUid(u.id)}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {(chatChannel === "global"
                ? globalMessages
                : chatChannel === "team"
                ? teamMessages.filter((m) => m.teamId === myTeam?.id)
                : dmMessages.filter((m) => m.threadKey === dmThreadKey(user?.uid || "", dmPeerId))
              ).map((m) => (
                <div
                  key={m.id}
                  className="bg-white/[0.05] border border-white/10 rounded-xl p-3 flex items-start gap-3"
                >
                  <img
                    src={m.senderAvatar || makeAvatar(m.senderTag)}
                    alt={m.senderTag || "Oyuncu"}
                    className="w-8 h-8 rounded-lg object-cover shrink-0"
                  />
                  <div>
                    <div className="text-[11px] font-bold text-amber-300">
                      {m.senderTag || "Oyuncu"}
                    </div>
                    <div className="text-sm text-white break-words">{m.text}</div>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={sendChatMessage} className="p-3 border-t border-white/10 flex gap-2">
              <input
                type="text"
                className="flex-1 bg-white/[0.06] border border-white/15 text-white rounded-xl px-3.5 py-2 text-sm"
                placeholder={user ? "Mesaj yaz..." : "Giriş yap"}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                disabled={!user || busy}
              />
              <button
                type="submit"
                disabled={!user || busy}
                className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-black bg-amber-400/25 text-amber-100 border-amber-300/45 flex items-center gap-1.5`}
              >
                <Send className="w-3.5 h-3.5" /> Gönder
              </button>
            </form>
          </div>
        )}

        {activeTab === "profile" && user && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await setDoc(
                doc(db, "users", user.uid),
                {
                  gamerTag: profileTag.trim() || fallbackTagFromUid(user.uid),
                  bio: profileBio.trim(),
                  platform: profilePlatform,
                  role: profileRole,
                  avatarUrl: profileAvatar,
                  bannerUrl: profileBanner,
                  snowEnabled: profileSnowEnabled,
                },
                { merge: true }
              );
              notify("Profil kaydedildi.");
            }}
            className="pk-glass-card rounded-xl overflow-hidden max-w-xl"
          >
            {profileBanner && (
              <img src={profileBanner} alt="Banner" className="w-full h-32 object-cover" />
            )}
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={profileAvatar || makeAvatar(profileTag)}
                  alt={profileTag}
                  className="w-14 h-14 rounded-2xl object-cover border border-white/15"
                />
                <div>
                  <h1 className="text-xl font-black text-white">{profileTag || "Profil"}</h1>
                  <div className="text-xs text-amber-300">
                    Yetki: {isAdmin ? "Admin" : "Oyuncu"}
                  </div>
                </div>
              </div>
              <input
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                value={profileTag}
                onChange={(e) => setProfileTag(e.target.value)}
                placeholder="Oyuncu adı"
              />
              <div className="flex gap-2">
                <select
                  value={profilePlatform}
                  onChange={(e) => setProfilePlatform(e.target.value)}
                  className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="PS5">PS5</option>
                  <option value="Xbox">Xbox</option>
                </select>
                <input
                  className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  value={profileRole}
                  onChange={(e) => setProfileRole(e.target.value)}
                  placeholder="Rol"
                />
              </div>
              <textarea
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                placeholder="Biyografi"
              />
              <div className="flex flex-wrap gap-2 text-xs">
                <label className={`${glassBtn} px-3 py-2 rounded-xl bg-white/10 border-white/15 cursor-pointer`}>
                  Avatar Seç
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => pickImage(e, setProfileAvatar, 320)}
                  />
                </label>
                <label className={`${glassBtn} px-3 py-2 rounded-xl bg-white/10 border-white/15 cursor-pointer`}>
                  Banner Seç
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => pickImage(e, setProfileBanner, 640)}
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={profileSnowEnabled}
                  onChange={(e) => setProfileSnowEnabled(e.target.checked)}
                />
                Kar efekti
              </label>
              <button
                type="submit"
                className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-100 border-emerald-400/40 flex items-center gap-1.5`}
              >
                <Save className="w-3.5 h-3.5" /> Kaydet
              </button>
            </div>
          </form>
        )}

        {activeTab === "admin" && isAdmin && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "home", label: "Ana Sayfa" },
                { id: "slides", label: "Slaytlar" },
                { id: "news", label: "Haberler" },
                { id: "rules", label: "Kurallar" },
                { id: "tournaments", label: "Turnuvalar" },
                { id: "users", label: "Kullanıcılar" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminSubTab(t.id)}
                  className={`${glassBtn} px-3.5 py-2 rounded-xl text-xs font-bold ${
                    adminSubTab === t.id
                      ? "bg-rose-500/25 text-rose-100 border-rose-400/45"
                      : "bg-white/5 text-slate-300 border-white/10"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {adminSubTab === "home" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await setDoc(doc(db, "homeConfig", "main"), homeForm, { merge: true });
                  setHomeConfig(homeForm);
                  notify("Ana sayfa kaydedildi.");
                }}
                className="pk-glass-card rounded-xl p-6 space-y-3"
              >
                <input
                  className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  value={homeForm.title || ""}
                  onChange={(e) => setHomeForm({ ...homeForm, title: e.target.value })}
                  placeholder="Başlık"
                />
                <input
                  className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  value={homeForm.subtitle || ""}
                  onChange={(e) => setHomeForm({ ...homeForm, subtitle: e.target.value })}
                  placeholder="Alt başlık"
                />
                <input
                  className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  value={homeForm.pinnedNotice || ""}
                  onChange={(e) => setHomeForm({ ...homeForm, pinnedNotice: e.target.value })}
                  placeholder="Sabit duyuru"
                />
                <div className="flex flex-wrap gap-2 text-xs">
                  <label className={`${glassBtn} px-3 py-2 rounded-xl bg-white/10 border-white/15 cursor-pointer`}>
                    Site Logosu
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        pickImage(e, (url) => setHomeForm((f) => ({ ...f, brandLogoUrl: url })), 240)
                      }
                    />
                  </label>
                  <label className={`${glassBtn} px-3 py-2 rounded-xl bg-white/10 border-white/15 cursor-pointer`}>
                    Vitrin Görseli
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        pickImage(e, (url) => setHomeForm((f) => ({ ...f, heroImageUrl: url })), 720)
                      }
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={!!homeForm.winterTheme}
                    onChange={(e) => setHomeForm({ ...homeForm, winterTheme: e.target.checked })}
                  />
                  Kar efekti
                </label>
                <button
                  type="submit"
                  className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-100 border-emerald-400/40`}
                >
                  Kaydet
                </button>
              </form>
            )}

            {adminSubTab === "slides" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!slideImg) return notify("Slayt görseli seç.", "err");
                    await addDoc(collection(db, "homeSlides"), {
                      title: slideTitle.trim() || "PUBG Konsol",
                      imageUrl: slideImg,
                      createdAt: Date.now(),
                    });
                    setSlideTitle("");
                    setSlideImg("");
                    notify("Slayt eklendi.");
                  }}
                  className="pk-glass-card rounded-xl p-4 flex flex-wrap gap-2"
                >
                  <input
                    className="flex-1 min-w-[180px] bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={slideTitle}
                    onChange={(e) => setSlideTitle(e.target.value)}
                    placeholder="Slayt başlığı"
                  />
                  <label className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-bold bg-white/10 border-white/15 cursor-pointer`}>
                    Görsel Seç
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => pickImage(e, setSlideImg, 720)}
                    />
                  </label>
                  <button
                    type="submit"
                    className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    Ekle
                  </button>
                </form>
                {homeSlides.map((s) => (
                  <div key={s.id} className="pk-glass-card rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img src={s.imageUrl} alt={s.title} className="w-16 h-10 rounded object-cover" />
                      <span className="text-sm font-bold">{s.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteDoc(doc(db, "homeSlides", s.id))}
                      className="text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
                      imageUrl: newsImg,
                      createdAt: Date.now(),
                    });
                    setNewsTitle("");
                    setNewsBody("");
                    setNewsImg("");
                    notify("Haber eklendi.");
                  }}
                  className="pk-glass-card rounded-xl p-4 space-y-2"
                >
                  <input
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder="Haber başlığı"
                  />
                  <textarea
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={newsBody}
                    onChange={(e) => setNewsBody(e.target.value)}
                    placeholder="Haber içeriği"
                  />
                  <div className="flex gap-2">
                    <label className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-bold bg-white/10 border-white/15 cursor-pointer`}>
                      Görsel Seç
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => pickImage(e, setNewsImg, 640)}
                      />
                    </label>
                    <button
                      type="submit"
                      className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
                    >
                      Yayınla
                    </button>
                  </div>
                </form>
                {news.map((n) => (
                  <div key={n.id} className="pk-glass-card rounded-xl p-4 flex justify-between">
                    <span className="text-sm font-bold">{n.title}</span>
                    <button
                      type="button"
                      onClick={() => deleteDoc(doc(db, "news", n.id))}
                      className="text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "rules" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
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
                  }}
                  className="pk-glass-card rounded-xl p-4 space-y-2"
                >
                  <input
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    placeholder="Kural başlığı"
                  />
                  <textarea
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={ruleBody}
                    onChange={(e) => setRuleBody(e.target.value)}
                    placeholder="Kural metni"
                  />
                  <button
                    type="submit"
                    className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    Ekle
                  </button>
                </form>
                {rules.map((r) => (
                  <div key={r.id} className="pk-glass-card rounded-xl p-4 flex justify-between">
                    <span className="text-sm font-bold">{r.title}</span>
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

            {adminSubTab === "tournaments" && (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!tourTitle.trim()) return;
                    await addDoc(collection(db, "tournaments"), {
                      title: tourTitle.trim(),
                      date: tourDate.trim(),
                      prize: tourPrize.trim(),
                      imageUrl: tourImg,
                      createdAt: Date.now(),
                    });
                    setTourTitle("");
                    setTourDate("");
                    setTourPrize("");
                    setTourImg("");
                    notify("Turnuva eklendi.");
                  }}
                  className="pk-glass-card rounded-xl p-4 flex flex-wrap gap-2"
                >
                  <input
                    className="flex-1 min-w-[160px] bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    placeholder="Turnuva adı"
                  />
                  <input
                    className="w-36 bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                    placeholder="Tarih"
                  />
                  <input
                    className="w-36 bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                    value={tourPrize}
                    onChange={(e) => setTourPrize(e.target.value)}
                    placeholder="Ödül"
                  />
                  <label className={`${glassBtn} px-3 py-2 rounded-xl text-xs font-bold bg-white/10 border-white/15 cursor-pointer`}>
                    Afiş
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => pickImage(e, setTourImg, 640)}
                    />
                  </label>
                  <button
                    type="submit"
                    className={`${glassBtn} px-4 py-2 rounded-xl text-xs font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
                  >
                    Oluştur
                  </button>
                </form>
                {registrations.map((reg) => (
                  <div
                    key={reg.id}
                    className="pk-glass-card rounded-xl p-4 flex items-center justify-between gap-2"
                  >
                    <span className="text-sm">
                      <b>{reg.teamName}</b> · {reg.tournamentTitle} ({reg.status})
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateDoc(doc(db, "registrations", reg.id), { status: "approved" })}
                        className="px-3 py-1 rounded bg-emerald-500/20 text-emerald-200 text-xs cursor-pointer"
                      >
                        Onayla
                      </button>
                      <button
                        type="button"
                        onClick={() => updateDoc(doc(db, "registrations", reg.id), { status: "rejected" })}
                        className="px-3 py-1 rounded bg-rose-500/20 text-rose-200 text-xs cursor-pointer"
                      >
                        Reddet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "users" && (
              <div className="space-y-2">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="pk-glass-card rounded-xl p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-sm">{u.gamerTag || fallbackTagFromUid(u.id)}</div>
                      <div className="text-xs text-slate-400">{u.platform || "PS5"}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateDoc(doc(db, "users", u.id), { banned: !u.banned })}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-500/20 text-rose-200 cursor-pointer"
                    >
                      {u.banned ? "Yasağı Kaldır" : "Yasakla"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "auth" && !user && (
          <form onSubmit={handleAuth} className="pk-glass-card rounded-2xl p-6 max-w-md mx-auto space-y-3">
            <h1 className="text-xl font-black text-white">
              {authMode === "login" ? "Giriş Yap" : authMode === "register" ? "Kayıt Ol" : "Şifre Sıfırla"}
            </h1>
            {authError && <div className="text-xs text-rose-300">{authError}</div>}
            {authInfo && <div className="text-xs text-emerald-300">{authInfo}</div>}
            <input
              type="email"
              required
              placeholder="E-posta"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
            />
            {authMode !== "reset" && (
              <input
                type="password"
                required
                placeholder="Şifre"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              />
            )}
            {authMode === "register" && (
              <input
                type="text"
                placeholder="Oyuncu adı"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className={`${glassBtn} w-full py-2.5 rounded-xl text-sm font-bold bg-amber-400/25 text-amber-100 border-amber-300/45`}
            >
              {authMode === "login" ? "Giriş" : authMode === "register" ? "Kayıt Ol" : "Gönder"}
            </button>
            <div className="flex justify-between text-xs text-slate-400">
              <button
                type="button"
                onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
                className="cursor-pointer hover:text-white"
              >
                {authMode === "login" ? "Hesap oluştur" : "Girişe dön"}
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("reset")}
                className="cursor-pointer hover:text-white"
              >
                Şifremi unuttum
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
