import React, { useState, useEffect, useMemo } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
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
  Sparkles,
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
} from "lucide-react";
import { auth, db, ADMIN_EMAIL } from "./firebase";

const makeAvatar = (label = "PK") =>
  `https://ui-avatars.com/api/?background=1A1D24&color=F2A900&bold=true&name=${encodeURIComponent(
    (label || "PK").slice(0, 16)
  )}`;

const fallbackTagFromUid = (uid = "") => `Konsolcu_${uid.slice(0, 5) || "Yeni"}`;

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

function fileToCompressedDataUrl(file, maxSize = 440, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Lütfen geçerli bir görsel dosyası seçin."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Dosya okunamadı."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Görsel işlenemedi."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL("image/jpeg", quality);
        if (out.length > 850000) {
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

const DEFAULT_HOME = {
  badge: "Konsol Rekabet Merkezi",
  title: "PUBG Konsol Topluluğu",
  subtitle:
    "Takımları incele, kadro ilanlarından oyuncu profillerine gir, özel DM veya takım sohbetiyle organize ol ve turnuvalara kayıt yaptır.",
  heroImageUrl: "",
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login"); // login | register | reset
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
  const [news, setNews] = useState([]);
  const [rules, setRules] = useState([]);
  const [posts, setPosts] = useState([]);
  const [globalMessages, setGlobalMessages] = useState([]);
  const [teamMessages, setTeamMessages] = useState([]);
  const [dmMessages, setDmMessages] = useState([]);
  const [homeConfig, setHomeConfig] = useState(DEFAULT_HOME);
  const [homeSlides, setHomeSlides] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);

  // Navigation, search & modals
  const [activeTab, setActiveTab] = useState("home");
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerPlatformFilter, setPlayerPlatformFilter] = useState("ALL");
  const [selectedNews, setSelectedNews] = useState(null);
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
  const [profileAvatarData, setProfileAvatarData] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileRole, setProfileRole] = useState("Fragger / Saldırı");
  const [profileBio, setProfileBio] = useState("");

  const [postType, setPostType] = useState("lft");
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  // Admin forms
  const [adminSubTab, setAdminSubTab] = useState("users");
  const [homeBadgeInput, setHomeBadgeInput] = useState(DEFAULT_HOME.badge);
  const [homeTitleInput, setHomeTitleInput] = useState(DEFAULT_HOME.title);
  const [homeSubtitleInput, setHomeSubtitleInput] = useState(DEFAULT_HOME.subtitle);
  const [homeHeroImgData, setHomeHeroImgData] = useState("");
  const [slideTitleInput, setSlideTitleInput] = useState("");
  const [slideImgData, setSlideImgData] = useState("");

  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsImgData, setNewsImgData] = useState("");
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleBody, setRuleBody] = useState("");
  const [tourTitle, setTourTitle] = useState("");
  const [tourDate, setTourDate] = useState("");
  const [tourPrize, setTourPrize] = useState("");
  const [tourLobby, setTourLobby] = useState("");
  const [tourImgData, setTourImgData] = useState("");
  const [awardTargetType, setAwardTargetType] = useState("user");
  const [awardTargetId, setAwardTargetId] = useState("");
  const [awardText, setAwardText] = useState("");

  const notify = (msg, type = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 3600);
  };

  const resetLocalState = () => {
    setProfileTag("");
    setProfileAvatarData("");
    setProfileBio("");
    setNewTeamName("");
    setNewTeamLogoData("");
    setNewTeamBio("");
    setDmPeerId("");
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        resetLocalState();
      } else if (u.emailVerified) {
        try {
          await setDoc(
            doc(db, "users", u.uid),
            {
              email: (u.email || "").toLowerCase(),
              gamerTag: fallbackTagFromUid(u.uid),
              platform: "PS5",
              role: "Squad Oyuncusu",
              bio: "PUBG Konsol oyuncusu.",
              banned: false,
            },
            { merge: true }
          );
        } catch {
          // Arayüzü kilitleme
        }
      }
      setAuthLoading(false);
    });
    return () => unsub();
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
      safeSub("registrations", setRegistrations),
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
            setHomeBadgeInput(merged.badge);
            setHomeTitleInput(merged.title);
            setHomeSubtitleInput(merged.subtitle);
            setHomeHeroImgData(merged.heroImageUrl || "");
          }
        },
        () => {}
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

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

  const currentProfile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  const isAdmin =
    !!user?.email &&
    user.email.toLowerCase() === (ADMIN_EMAIL || "").toLowerCase();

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
      return tag.includes(q) || role.includes(q);
    });
  }, [users, playerSearch, playerPlatformFilter]);

  useEffect(() => {
    if (!user) return;
    setProfileTag(currentProfile?.gamerTag || fallbackTagFromUid(user.uid));
    setProfileAvatarData(currentProfile?.avatarUrl || "");
    setProfilePlatform(currentProfile?.platform || "PS5");
    setProfileRole(currentProfile?.role || "Squad Oyuncusu");
    setProfileBio(currentProfile?.bio || "");
  }, [user, currentProfile]);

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
            avatarUrl: "",
            bio: "Yeni PUBG Konsol oyuncusu.",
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
        notify("Henüz doğrulanmamış görünüyor. Maildeki bağlantıya tıkla.", "err");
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
      await setDoc(
        doc(db, "users", user.uid),
        {
          gamerTag:
            profileTag.trim() ||
            currentProfile?.gamerTag ||
            fallbackTagFromUid(user.uid),
          avatarUrl: profileAvatarData,
          platform: profilePlatform,
          role: profileRole,
          bio: profileBio.trim(),
        },
        { merge: true }
      );
      notify("Profil kaydedildi.");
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
    const exists = registrations.find(
      (r) => r.tournamentId === tour.id && r.teamId === myTeam.id
    );
    if (exists) return notify("Takımınız bu turnuvaya zaten başvurdu.", "err");
    await addDoc(collection(db, "registrations"), {
      tournamentId: tour.id,
      tournamentTitle: tour.title,
      teamId: myTeam.id,
      teamName: myTeam.name,
      captainId: user.uid,
      captainTag: currentProfile?.gamerTag || fallbackTagFromUid(user.uid),
      status: "pending",
      createdAt: Date.now(),
    });
    notify("Başvuru gönderildi!");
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
      await setDoc(
        doc(db, "homeConfig", "main"),
        {
          badge: homeBadgeInput.trim() || DEFAULT_HOME.badge,
          title: homeTitleInput.trim() || DEFAULT_HOME.title,
          subtitle: homeSubtitleInput.trim() || DEFAULT_HOME.subtitle,
          heroImageUrl: homeHeroImgData || "",
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      notify("Ana sayfa güncellendi.");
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
      lobbyInfo: tourLobby.trim(),
      imageUrl: tourImgData,
      createdAt: Date.now(),
    });
    setTourTitle("");
    setTourDate("");
    setTourPrize("");
    setTourLobby("");
    setTourImgData("");
    notify("Turnuva oluşturuldu.");
  };

  const giveAward = async (e) => {
    e.preventDefault();
    if (!awardTargetId || !awardText.trim()) return;
    const col = awardTargetType === "user" ? "users" : "teams";
    await updateDoc(doc(db, col, awardTargetId), {
      awards: arrayUnion(awardText.trim()),
    });
    setAwardText("");
    notify("Ödül tanımlandı!");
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
    const ids = new Set();
    dmMessages.forEach((m) => {
      if (m.participants?.includes(user.uid)) {
        m.participants.forEach((id) => {
          if (id !== user.uid) ids.add(id);
        });
      }
    });
    if (dmPeerId && dmPeerId !== user.uid) ids.add(dmPeerId);
    return Array.from(ids);
  }, [dmMessages, user, dmPeerId]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0F1115] text-[#F2A900] flex items-center justify-center font-bold">
        Yükleniyor...
      </div>
    );
  }

  if ((currentProfile?.banned || isDeletedAccount) && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-6">
        <div className="bg-[#1A1D24] border border-red-500/40 rounded-2xl p-8 max-w-md text-center">
          <Ban className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-white mb-2">
            {isDeletedAccount ? "Hesabınız Silindi" : "Hesabınız Yasaklandı"}
          </h1>
          <button
            onClick={handleLogout}
            className={`bg-red-600 text-white px-5 py-2.5 rounded-lg font-semibold mt-4 ${btnAnim}`}
          >
            Çıkış Yap
          </button>
        </div>
      </div>
    );
  }

  if (user && !user.emailVerified && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0F1115] text-gray-100 flex items-center justify-center p-6">
        <div className="bg-[#1A1D24] border border-[#F2A900]/40 rounded-2xl p-8 max-w-md text-center space-y-4">
          <MailCheck className="w-12 h-12 text-[#F2A900] mx-auto" />
          <h1 className="text-2xl font-black">E-posta Doğrulaması Gerekli</h1>
          <p className="text-sm text-gray-300">
            <b>{user.email}</b> adresine doğrulama bağlantısı gönderildi. Onayladıktan sonra
            aşağıdan durumu yenile.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={refreshVerificationStatus}
              disabled={busy}
              className={`bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-1.5 ${btnAnim}`}
            >
              <RefreshCw className="w-4 h-4" /> Doğruladım, Yenile
            </button>
            <button
              onClick={resendVerification}
              disabled={busy}
              className={`bg-white/10 text-white font-semibold px-4 py-2.5 rounded-xl text-sm ${btnAnim}`}
            >
              Tekrar Gönder
            </button>
            <button
              onClick={handleLogout}
              className={`bg-red-600/20 text-red-300 font-semibold px-4 py-2.5 rounded-xl text-sm ${btnAnim}`}
            >
              Çıkış
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeSlide = homeSlides[slideIndex] || null;

  return (
    <div
      className="min-h-screen bg-[#0F1115] text-gray-100 relative overflow-x-hidden"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% -10%, rgba(242,169,0,0.16), transparent 45%), linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 36px 36px, 36px 36px",
      }}
    >
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0F1115]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              setSelectedNews(null);
              setActiveTab("home");
            }}
            className={`flex items-center gap-2.5 text-left ${btnAnim}`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#F2A900] text-[#0F1115] flex items-center justify-center font-black shadow-[0_0_20px_rgba(242,169,0,0.3)]">
              PK
            </div>
            <div>
              <div className="font-black tracking-wide text-white leading-none flex items-center gap-1.5">
                PUBG <span className="text-[#F2A900]">KONSOL</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <div className="text-[11px] text-gray-400">
                {teams.length} Takım • {users.length} Oyuncu
              </div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1.5 text-sm">
            {[
              { id: "home", label: "Ana Sayfa", icon: Home },
              { id: "players", label: "Oyuncular", icon: UserCheck },
              { id: "news", label: "Haberler", icon: Newspaper },
              { id: "teams", label: "Takımlar", icon: Users },
              { id: "market", label: "İlanlar", icon: Search },
              { id: "tournaments", label: "Turnuvalar", icon: Trophy },
              { id: "chat", label: "Sohbet", icon: MessageSquare },
              { id: "rules", label: "Kurallar", icon: BookOpen },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedNews(null);
                    setActiveTab(item.id);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${btnAnim} ${
                    activeTab === item.id
                      ? "bg-[#F2A900] text-[#0F1115] shadow-[0_0_15px_rgba(242,169,0,0.25)]"
                      : "text-gray-300 hover:bg-white/10"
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
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${btnAnim} ${
                  activeTab === "myteam"
                    ? "bg-[#F2A900] text-[#0F1115]"
                    : "text-gray-300 hover:bg-white/10"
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
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${btnAnim} ${
                    activeTab === "profile"
                      ? "bg-[#F2A900] text-[#0F1115]"
                      : "text-gray-300 hover:bg-white/10"
                  }`}
                >
                  <User className="w-4 h-4" />
                  {currentProfile?.gamerTag || "Profil"}
                </button>
                {isAdmin && (
                  <button
                    onClick={() => setActiveTab("admin")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${btnAnim} ${
                      activeTab === "admin"
                        ? "bg-red-600 text-white"
                        : "bg-red-600/20 text-red-400 hover:bg-red-600/30"
                    }`}
                  >
                    <Lock className="w-4 h-4" />
                    Admin
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className={`p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 ${btnAnim}`}
                  title="Çıkış Yap"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setActiveTab("auth")}
                className={`bg-[#F2A900] text-[#0F1115] px-3.5 py-1.5 rounded-lg font-bold ${btnAnim}`}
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
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl font-semibold shadow-2xl text-sm ${
            notice.type === "err"
              ? "bg-red-600 text-white"
              : "bg-[#F2A900] text-[#0F1115]"
          }`}
        >
          {notice.msg}
        </div>
      )}

      {/* Team Inspection Modal */}
      {inspectedTeam && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1A1D24] border border-[#F2A900]/40 rounded-2xl max-w-xl w-full p-6 space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <img
                  src={inspectedTeam.logoUrl || makeAvatar(inspectedTeam.name)}
                  alt=""
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#F2A900]"
                />
                <div>
                  <h2 className="text-2xl font-black">{inspectedTeam.name}</h2>
                  <div className="text-xs text-gray-400">
                    Kaptan: {inspectedTeam.captainTag} • {(inspectedTeam.members || []).length} Oyuncu
                  </div>
                </div>
              </div>
              <button
                onClick={() => setInspectedTeamId(null)}
                className={`p-2 rounded-lg bg-white/5 hover:bg-white/15 ${btnAnim}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectedTeam.bio && (
              <p className="text-sm text-gray-300 bg-[#0F1115] p-3.5 rounded-xl">
                {inspectedTeam.bio}
              </p>
            )}

            <div>
              <h3 className="text-sm font-bold text-[#F2A900] mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Kazandığı Ödüller
              </h3>
              {(inspectedTeam.awards || []).length === 0 ? (
                <div className="text-xs text-gray-500">Henüz ödül yok.</div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {inspectedTeam.awards.map((a, i) => (
                    <span
                      key={i}
                      className="bg-[#F2A900]/15 text-[#F2A900] border border-[#F2A900]/30 text-xs font-semibold px-3 py-1 rounded-full"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold text-white mb-2">Kadro</h3>
              <div className="space-y-2">
                {(inspectedTeam.members || []).map((mid) => {
                  const m = users.find((u) => u.id === mid);
                  const tag = m?.gamerTag || fallbackTagFromUid(mid);
                  return (
                    <button
                      key={mid}
                      onClick={() => {
                        setInspectedTeamId(null);
                        setInspectedUserId(mid);
                      }}
                      className={`w-full flex items-center justify-between bg-[#0F1115] hover:border-[#F2A900]/50 border border-white/10 p-3 rounded-xl text-left ${btnAnim}`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={m?.avatarUrl || makeAvatar(tag)}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            {tag}
                            {mid === inspectedTeam.captainId && (
                              <Crown className="w-4 h-4 text-[#F2A900]" />
                            )}
                          </div>
                          <div className="text-xs text-gray-400">
                            {m?.platform || "PS5"} • {m?.role || "Oyuncu"}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs text-[#F2A900]">Profil →</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {user && !myTeam && (
                <button
                  onClick={() => joinTeam(inspectedTeam)}
                  className={`bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2 rounded-lg text-sm ${btnAnim}`}
                >
                  Takıma Katıl
                </button>
              )}
              <button
                onClick={() => setInspectedTeamId(null)}
                className={`bg-white/10 px-4 py-2 rounded-lg text-sm font-semibold ${btnAnim}`}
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
          <div className="bg-[#1A1D24] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <img
                  src={
                    inspectedUser.avatarUrl ||
                    makeAvatar(inspectedUser.gamerTag || fallbackTagFromUid(inspectedUser.id))
                  }
                  alt=""
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#F2A900]"
                />
                <div>
                  <h2 className="text-xl font-black">
                    {inspectedUser.gamerTag || fallbackTagFromUid(inspectedUser.id)}
                  </h2>
                  <div className="text-xs text-gray-400">
                    {inspectedUser.platform || "PS5"} • {inspectedUser.role || "Oyuncu"}
                  </div>
                  {userTeamOf(inspectedUser) && (
                    <div className="text-xs text-[#F2A900] font-semibold mt-0.5">
                      Takım: {userTeamOf(inspectedUser).name}
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={() => setInspectedUserId(null)}
                className={`p-2 rounded-lg bg-white/5 ${btnAnim}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-gray-300 bg-[#0F1115] p-3.5 rounded-xl">
              {inspectedUser.bio || "Biyografi eklenmemiş."}
            </p>

            {(inspectedUser.awards || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {inspectedUser.awards.map((a, i) => (
                  <span
                    key={i}
                    className="bg-[#F2A900]/15 text-[#F2A900] text-xs font-semibold px-2.5 py-0.5 rounded-full"
                  >
                    {a}
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              {user && inspectedUser.id !== user.uid && (
                <button
                  onClick={() => openDmWith(inspectedUser.id)}
                  className={`flex-1 bg-[#F2A900] text-[#0F1115] font-bold py-2.5 rounded-lg text-sm flex items-center justify-center gap-1.5 ${btnAnim}`}
                >
                  <Send className="w-4 h-4" /> Özel Mesaj (DM) Gönder
                </button>
              )}
              <button
                onClick={() => setInspectedUserId(null)}
                className={`bg-white/10 px-4 py-2.5 rounded-lg text-sm font-semibold ${btnAnim}`}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-7 space-y-6">
        {/* AUTH */}
        {activeTab === "auth" && !user && (
          <div className="max-w-md mx-auto bg-[#1A1D24]/95 border border-white/10 rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-4 text-center">
              {authMode === "login"
                ? "Giriş Yap"
                : authMode === "register"
                ? "Hesap Oluştur"
                : "Şifre Sıfırlama"}
            </h2>
            {authError && (
              <div className="bg-red-500/15 border border-red-500/40 text-red-300 text-sm p-3 rounded-lg mb-4">
                {authError}
              </div>
            )}
            {authInfo && (
              <div className="bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-sm p-3 rounded-lg mb-4">
                {authInfo}
              </div>
            )}
            <form onSubmit={handleAuth} className="space-y-3">
              {authMode === "register" && (
                <>
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Oyuncu Adı (PSN / Xbox Tag)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                      value={platformInput}
                      onChange={(e) => setPlatformInput(e.target.value)}
                    >
                      <option value="PS5">PlayStation 5</option>
                      <option value="PS4">PlayStation 4</option>
                      <option value="Xbox Series X|S">Xbox Series X|S</option>
                      <option value="Xbox One">Xbox One</option>
                    </select>
                    <select
                      className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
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
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="Gerçek e-posta adresi (doğrulama gider)"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
              {authMode !== "reset" && (
                <input
                  type="password"
                  className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Şifre (en az 6 karakter)"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  required
                />
              )}
              <button
                disabled={busy}
                className={`w-full bg-[#F2A900] text-[#0F1115] font-bold py-2.5 rounded-lg flex items-center justify-center gap-1.5 ${btnAnim}`}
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
                  onClick={() => {
                    setAuthError("");
                    setAuthInfo("");
                    setAuthMode(authMode === "login" ? "register" : "login");
                  }}
                  className={`text-gray-400 hover:text-[#F2A900] ${btnAnim}`}
                >
                  {authMode === "login" ? "Hesabın yok mu? Kayıt ol" : "Giriş yap"}
                </button>
              )}
              <button
                onClick={() => {
                  setAuthError("");
                  setAuthInfo("");
                  setAuthMode(authMode === "reset" ? "login" : "reset");
                }}
                className={`text-gray-400 hover:text-[#F2A900] ${btnAnim}`}
              >
                {authMode === "reset" ? "Giriş ekranına dön" : "Şifremi unuttum"}
              </button>
            </div>
          </div>
        )}

        {/* HOME */}
        {activeTab === "home" && (
          <div className="space-y-6">
            <section className="relative overflow-hidden bg-gradient-to-r from-[#1A1D24] via-[#221F18] to-[#1A1D24] border border-[#F2A900]/35 rounded-3xl p-7 flex flex-wrap items-center justify-between gap-6">
              {homeConfig.heroImageUrl && (
                <img
                  src={homeConfig.heroImageUrl}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
                />
              )}
              <div className="relative z-10 space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F2A900] bg-[#F2A900]/15 px-3 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" /> {homeConfig.badge}
                </div>
                <h1 className="text-3xl md:text-4xl font-black text-white">
                  {homeConfig.title}
                </h1>
                <p className="text-sm text-gray-200">{homeConfig.subtitle}</p>
              </div>
              <div className="relative z-10 flex flex-wrap gap-3">
                <button
                  onClick={() => setActiveTab("players")}
                  className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-3 rounded-xl text-sm ${btnAnim}`}
                >
                  Oyuncu Listesi
                </button>
                <button
                  onClick={() => setActiveTab("teams")}
                  className={`bg-white/10 hover:bg-white/15 text-white font-semibold px-5 py-3 rounded-xl text-sm ${btnAnim}`}
                >
                  Takımları Keşfet
                </button>
              </div>
            </section>

            {homeSlides.length > 0 && activeSlide && (
              <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#1A1D24] h-72 md:h-96">
                <img
                  key={activeSlide.id}
                  src={activeSlide.imageUrl}
                  alt={activeSlide.title}
                  className="w-full h-full object-cover transition-opacity duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F1115] via-black/25 to-transparent flex items-end p-6">
                  <div className="flex items-center justify-between w-full gap-4">
                    <div>
                      <div className="text-xs font-bold text-[#F2A900] uppercase">
                        Öne Çıkan Slayt
                      </div>
                      <div className="text-xl md:text-2xl font-black text-white">
                        {activeSlide.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setSlideIndex(
                            (prev) => (prev - 1 + homeSlides.length) % homeSlides.length
                          )
                        }
                        className={`p-2 rounded-full bg-black/60 text-white hover:bg-[#F2A900] hover:text-[#0F1115] ${btnAnim}`}
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() =>
                          setSlideIndex((prev) => (prev + 1) % homeSlides.length)
                        }
                        className={`p-2 rounded-full bg-black/60 text-white hover:bg-[#F2A900] hover:text-[#0F1115] ${btnAnim}`}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="absolute top-4 right-4 flex gap-1.5">
                  {homeSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      onClick={() => setSlideIndex(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === slideIndex ? "w-7 bg-[#F2A900]" : "w-2 bg-white/50"
                      }`}
                    />
                  ))}
                </div>
              </section>
            )}

            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-gray-400">Aktif Takım</div>
                <div className="text-3xl font-black text-[#F2A900] mt-1">{teams.length}</div>
              </div>
              <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-gray-400">Kayıtlı Oyuncu</div>
                <div className="text-3xl font-black text-white mt-1">{users.length}</div>
              </div>
              <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-gray-400">Turnuva</div>
                <div className="text-3xl font-black text-emerald-400 mt-1">
                  {tournaments.length}
                </div>
              </div>
            </div>

            {news[0] && (
              <div
                onClick={() => {
                  setSelectedNews(news[0]);
                  setActiveTab("news");
                }}
                className={`bg-[#1A1D24] border border-white/10 hover:border-[#F2A900]/50 rounded-2xl overflow-hidden grid md:grid-cols-2 ${btnAnim}`}
              >
                {news[0].imageUrl && (
                  <img
                    src={news[0].imageUrl}
                    alt=""
                    className="w-full h-56 object-cover"
                  />
                )}
                <div className="p-6 flex flex-col justify-center">
                  <span className="text-xs font-bold text-[#F2A900] mb-1">
                    SON DUYURU
                  </span>
                  <h2 className="text-2xl font-black mb-2">{news[0].title}</h2>
                  <p className="text-sm text-gray-300 line-clamp-3">{news[0].body}</p>
                  <span className="text-xs text-[#F2A900] font-semibold mt-4">
                    Haberi detaylı oku →
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PLAYERS LIST */}
        {activeTab === "players" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black flex items-center gap-2">
                <UserCheck className="text-[#F2A900]" /> Oyuncu Listesi ({filteredPlayers.length})
              </h1>
              <div className="flex flex-wrap gap-2">
                <input
                  className="bg-[#1A1D24] border border-white/10 rounded-xl px-3.5 py-2 text-sm"
                  placeholder="Oyuncu veya rol ara..."
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                />
                <select
                  className="bg-[#1A1D24] border border-white/10 rounded-xl px-3 py-2 text-sm"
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
                return (
                  <div
                    key={p.id}
                    className="bg-[#1A1D24] border border-white/10 hover:border-[#F2A900]/40 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={p.avatarUrl || makeAvatar(tag)}
                        alt={tag}
                        className="w-12 h-12 rounded-full object-cover border border-[#F2A900]/50"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{tag}</div>
                        <div className="text-xs text-gray-400 truncate">
                          {p.platform || "PS5"} • {p.role || "Squad Oyuncusu"}
                        </div>
                        <div className="text-[11px] text-[#F2A900] truncate">
                          {ut ? `Takım: ${ut.name}` : "Takımsız"}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => setInspectedUserId(p.id)}
                        className={`flex-1 bg-white/10 hover:bg-white/20 text-xs font-semibold py-2 rounded-lg flex items-center justify-center gap-1 ${btnAnim}`}
                      >
                        <Eye className="w-3.5 h-3.5" /> Profil
                      </button>
                      {user && p.id !== user.uid && (
                        <button
                          onClick={() => openDmWith(p.id)}
                          className={`bg-[#F2A900] text-[#0F1115] text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1 ${btnAnim}`}
                        >
                          <Send className="w-3.5 h-3.5" /> DM
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NEWS + DETAIL */}
        {activeTab === "news" && (
          <div className="space-y-5">
            {selectedNews ? (
              <div className="space-y-4">
                <button
                  onClick={() => setSelectedNews(null)}
                  className={`inline-flex items-center gap-1.5 bg-[#1A1D24] border border-white/10 px-4 py-2 rounded-xl text-sm font-semibold ${btnAnim}`}
                >
                  <ArrowLeft className="w-4 h-4" /> Tüm Haberlere Dön
                </button>
                <article className="bg-[#1A1D24] border border-white/10 rounded-2xl overflow-hidden">
                  {selectedNews.imageUrl && (
                    <img
                      src={selectedNews.imageUrl}
                      alt={selectedNews.title}
                      className="w-full max-h-[420px] object-cover"
                    />
                  )}
                  <div className="p-7 space-y-3">
                    <h1 className="text-3xl font-black text-white">
                      {selectedNews.title}
                    </h1>
                    <p className="text-gray-200 leading-relaxed whitespace-pre-wrap">
                      {selectedNews.body}
                    </p>
                  </div>
                </article>
              </div>
            ) : (
              <>
                <h1 className="text-2xl font-black flex items-center gap-2">
                  <Newspaper className="text-[#F2A900]" /> Haberler & Duyurular
                </h1>
                <div className="grid md:grid-cols-2 gap-4">
                  {news.map((n) => (
                    <article
                      key={n.id}
                      onClick={() => setSelectedNews(n)}
                      className={`bg-[#1A1D24] border border-white/10 hover:border-[#F2A900]/50 rounded-2xl overflow-hidden ${btnAnim}`}
                    >
                      {n.imageUrl && (
                        <img
                          src={n.imageUrl}
                          alt={n.title}
                          className="w-full h-52 object-cover"
                        />
                      )}
                      <div className="p-5">
                        <h2 className="text-lg font-bold text-white mb-2">{n.title}</h2>
                        <p className="text-gray-300 text-sm line-clamp-3">{n.body}</p>
                        <div className="text-xs text-[#F2A900] font-semibold mt-3">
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
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Users className="text-[#F2A900]" /> Takım Vitrini
            </h1>
            {user && !myTeam && (
              <form
                onSubmit={createTeam}
                className="bg-[#1A1D24] border border-[#F2A900]/35 rounded-2xl p-5 grid md:grid-cols-4 gap-3"
              >
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2.5 text-sm"
                  placeholder="Yeni Takım Adı"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  required
                />
                <label
                  className={`flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded-lg px-3 py-2.5 text-sm ${btnAnim}`}
                >
                  <Upload className="w-4 h-4 text-[#F2A900]" />
                  <span>{newTeamLogoData ? "Logo Seçildi" : "Logo Yükle"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImagePick(e, setNewTeamLogoData)}
                  />
                </label>
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2.5 text-sm"
                  placeholder="Kısa Açıklama"
                  value={newTeamBio}
                  onChange={(e) => setNewTeamBio(e.target.value)}
                />
                <button
                  disabled={busy}
                  className={`bg-[#F2A900] text-[#0F1115] font-bold rounded-lg px-4 py-2.5 text-sm ${btnAnim}`}
                >
                  + Takım Kur
                </button>
              </form>
            )}
            {user && myTeam && (
              <div className="bg-[#1A1D24] border border-amber-500/30 rounded-xl p-3 text-sm text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Tek takım kuralı aktif: <b>{myTeam.name}</b> kadrosundasınız.
              </div>
            )}
            <div className="grid md:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#1A1D24] border border-white/10 hover:border-[#F2A900]/40 rounded-2xl p-5 flex flex-col justify-between transition"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <img
                        src={t.logoUrl || makeAvatar(t.name)}
                        alt={t.name}
                        className="w-14 h-14 rounded-xl object-cover border border-[#F2A900]/40"
                      />
                      <div>
                        <h3 className="font-bold text-lg">{t.name}</h3>
                        <div className="text-xs text-gray-400">
                          Kaptan: {t.captainTag || "Kaptan"} • {(t.members || []).length} Oyuncu
                        </div>
                      </div>
                    </div>
                    {(t.awards || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {t.awards.map((a, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 bg-[#F2A900]/15 text-[#F2A900] text-xs px-2 py-0.5 rounded-full font-semibold"
                          >
                            <Award className="w-3 h-3" /> {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => setInspectedTeamId(t.id)}
                      className={`flex-1 bg-white/10 hover:bg-white/20 font-semibold py-2 rounded-lg text-sm flex items-center justify-center gap-1.5 ${btnAnim}`}
                    >
                      <Eye className="w-4 h-4" /> İncele
                    </button>
                    {user && !myTeam && (
                      <button
                        onClick={() => joinTeam(t)}
                        className={`bg-[#F2A900] text-[#0F1115] font-bold px-3 py-2 rounded-lg text-sm ${btnAnim}`}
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
            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={myTeam.logoUrl || makeAvatar(myTeam.name)}
                  alt=""
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#F2A900]"
                />
                <div>
                  <h1 className="text-2xl font-black">{myTeam.name}</h1>
                  <p className="text-gray-400 text-sm">{myTeam.bio}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {isCaptain ? (
                  <>
                    <label
                      className={`bg-[#F2A900] text-[#0F1115] px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 ${btnAnim}`}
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
                      onClick={() => deleteTeam(myTeam)}
                      className={`bg-red-600/20 text-red-400 px-4 py-2 rounded-lg text-sm font-semibold ${btnAnim}`}
                    >
                      Takımı Dağıt
                    </button>
                  </>
                ) : (
                  <button
                    onClick={leaveTeam}
                    className={`bg-red-600/20 text-red-400 px-4 py-2 rounded-lg text-sm font-semibold ${btnAnim}`}
                  >
                    Takımdan Ayrıl
                  </button>
                )}
              </div>
            </div>
            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5 space-y-2">
              {(myTeam.members || []).map((mid) => {
                const m = users.find((u) => u.id === mid);
                const tag = m?.gamerTag || fallbackTagFromUid(mid);
                return (
                  <div
                    key={mid}
                    className="flex items-center justify-between bg-[#0F1115] p-3 rounded-xl"
                  >
                    <button
                      onClick={() => setInspectedUserId(mid)}
                      className={`flex items-center gap-3 text-left ${btnAnim}`}
                    >
                      <img
                        src={m?.avatarUrl || makeAvatar(tag)}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div>
                        <div className="font-semibold flex items-center gap-1.5">
                          {tag}
                          {mid === myTeam.captainId && (
                            <Crown className="w-4 h-4 text-[#F2A900]" />
                          )}
                        </div>
                        <div className="text-xs text-gray-400">
                          {m?.platform || "PS5"} • {m?.role || "Squad Oyuncusu"}
                        </div>
                      </div>
                    </button>
                    {isCaptain && mid !== user.uid && (
                      <button
                        onClick={() => kickMember(mid)}
                        className={`text-xs bg-red-600/20 text-red-400 px-3 py-1.5 rounded-lg flex items-center gap-1 ${btnAnim}`}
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
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Megaphone className="text-[#F2A900]" /> Oyuncu Ara / Takım Ara
            </h1>
            {user && (
              <form
                onSubmit={createPost}
                className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5 grid md:grid-cols-4 gap-3"
              >
                <select
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value)}
                >
                  <option value="lft">Takım Arıyorum</option>
                  <option value="lfp">Oyuncu Arıyoruz</option>
                </select>
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Başlık"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  required
                />
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Detay"
                  value={postDesc}
                  onChange={(e) => setPostDesc(e.target.value)}
                />
                <button
                  className={`bg-[#F2A900] text-[#0F1115] font-bold rounded-lg px-4 py-2 text-sm ${btnAnim}`}
                >
                  İlan Yayınla
                </button>
              </form>
            )}
            <div className="grid md:grid-cols-2 gap-4">
              {posts.map((p) => {
                const author = users.find((u) => u.id === p.authorId);
                return (
                  <div
                    key={p.id}
                    className="bg-[#1A1D24] border border-white/10 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#F2A900]">
                        {p.type === "lft" ? "TAKIM ARIYOR" : "OYUNCU ARIYOR"}
                      </span>
                      <button
                        onClick={() => setInspectedUserId(p.authorId)}
                        className={`flex items-center gap-2 text-gray-200 hover:text-[#F2A900] font-semibold ${btnAnim}`}
                      >
                        <img
                          src={author?.avatarUrl || makeAvatar(p.authorTag)}
                          alt=""
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        {p.authorTag}
                      </button>
                    </div>
                    <h3 className="font-bold text-white">{p.title}</h3>
                    <p className="text-sm text-gray-300">{p.desc}</p>
                    {user && p.authorId !== user.uid && (
                      <button
                        onClick={() => openDmWith(p.authorId)}
                        className={`text-xs bg-white/10 hover:bg-[#F2A900] hover:text-[#0F1115] font-semibold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 ${btnAnim}`}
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
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Trophy className="text-[#F2A900]" /> Turnuvalar
            </h1>
            <div className="grid md:grid-cols-2 gap-4">
              {tournaments.map((t) => {
                const myReg = myTeam
                  ? registrations.find(
                      (r) => r.tournamentId === t.id && r.teamId === myTeam.id
                    )
                  : null;
                return (
                  <div
                    key={t.id}
                    className="bg-[#1A1D24] border border-white/10 rounded-2xl overflow-hidden"
                  >
                    {t.imageUrl && (
                      <img
                        src={t.imageUrl}
                        alt={t.title}
                        className="w-full h-44 object-cover"
                      />
                    )}
                    <div className="p-5">
                      <h2 className="text-xl font-bold">{t.title}</h2>
                      <div className="text-sm text-gray-400 mt-1 mb-3">
                        Tarih: {t.date} • Ödül: {t.prize}
                      </div>
                      {(myReg?.status === "approved" || isAdmin) && (
                        <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3 text-sm text-emerald-200 mb-3">
                          <b>Lobi Bilgileri:</b> {t.lobbyInfo || "Henüz girilmedi."}
                        </div>
                      )}
                      {!myReg && isCaptain && (
                        <button
                          onClick={() => registerForTournament(t)}
                          className={`bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2 rounded-lg text-sm ${btnAnim}`}
                        >
                          Takımını Kaydet ({myTeam.name})
                        </button>
                      )}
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
              <h1 className="text-2xl font-black flex items-center gap-2">
                <MessageSquare className="text-[#F2A900]" /> Sohbet Kanalları
              </h1>
              <div className="flex gap-2">
                {[
                  { id: "global", label: "Global Chat" },
                  { id: "team", label: "Takım Chat" },
                  { id: "dm", label: "Özel DM" },
                ].map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setChatChannel(ch.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold ${btnAnim} ${
                      chatChannel === ch.id
                        ? "bg-[#F2A900] text-[#0F1115]"
                        : "bg-[#1A1D24] text-gray-300 border border-white/10"
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-4 gap-4">
              {chatChannel === "dm" && (
                <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-3 space-y-1.5">
                  <div className="text-xs font-bold text-gray-400 px-2 py-1">Kişiler</div>
                  {users
                    .filter((u) => u.id !== user?.uid && !u.banned)
                    .sort((a, b) =>
                      dmContacts.includes(b.id) ? 1 : dmContacts.includes(a.id) ? -1 : 0
                    )
                    .map((u) => {
                      const tag = u.gamerTag || fallbackTagFromUid(u.id);
                      return (
                        <button
                          key={u.id}
                          onClick={() => setDmPeerId(u.id)}
                          className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left text-sm ${btnAnim} ${
                            dmPeerId === u.id
                              ? "bg-[#F2A900]/20 text-[#F2A900] border border-[#F2A900]/40"
                              : "hover:bg-white/5"
                          }`}
                        >
                          <img
                            src={u.avatarUrl || makeAvatar(tag)}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <span className="truncate font-medium">{tag}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              <div
                className={`${
                  chatChannel === "dm" ? "md:col-span-3" : "md:col-span-4"
                } bg-[#1A1D24] border border-white/10 rounded-2xl flex flex-col h-[500px]`}
              >
                <div className="px-4 py-3 border-b border-white/10 text-sm font-bold text-[#F2A900]">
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

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                        className={`flex items-start gap-2.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <button
                            onClick={() => setInspectedUserId(m.senderId)}
                            className={`shrink-0 ${btnAnim}`}
                            title={`${senderName} profilini aç`}
                          >
                            <img
                              src={senderAvatar}
                              alt={senderName}
                              className="w-9 h-9 rounded-full object-cover border border-[#F2A900]/40"
                            />
                          </button>
                        )}
                        <div
                          className={`max-w-md px-3.5 py-2.5 rounded-2xl text-sm ${
                            isMine
                              ? "bg-[#F2A900] text-[#0F1115] font-medium"
                              : "bg-[#0F1115] text-gray-100 border border-white/10"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <button
                              type="button"
                              onClick={() => setInspectedUserId(m.senderId)}
                              className={`text-[11px] font-black tracking-wide ${
                                isMine
                                  ? "text-[#0F1115] underline"
                                  : "text-[#F2A900] hover:underline"
                              }`}
                            >
                              {senderName}
                            </button>
                            {isMine && (
                              <span className="text-[10px] bg-black/15 px-1.5 py-0.5 rounded font-bold">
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
                  className="p-3 border-t border-white/10 flex gap-2"
                >
                  <input
                    className="flex-1 bg-[#0F1115] border border-white/10 rounded-xl px-3.5 py-2 text-sm"
                    placeholder={
                      user ? "Mesaj yaz..." : "Mesaj göndermek için giriş yapın"
                    }
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    disabled={!user}
                  />
                  <button
                    disabled={!user}
                    className={`bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2 rounded-xl text-sm flex items-center gap-1.5 disabled:opacity-40 ${btnAnim}`}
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
            <h1 className="text-2xl font-black flex items-center gap-2">
              <BookOpen className="text-[#F2A900]" /> Topluluk Kuralları
            </h1>
            {rules.map((r, i) => (
              <div
                key={r.id}
                className="bg-[#1A1D24] border border-white/10 rounded-xl p-5"
              >
                <h3 className="font-bold text-[#F2A900] mb-1">
                  {i + 1}. {r.title}
                </h3>
                <p className="text-sm text-gray-300 whitespace-pre-wrap">{r.body}</p>
              </div>
            ))}
          </div>
        )}

        {/* PROFILE */}
        {activeTab === "profile" && user && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex items-center gap-5">
              <img
                src={
                  profileAvatarData ||
                  makeAvatar(profileTag || fallbackTagFromUid(user.uid))
                }
                alt=""
                className="w-24 h-24 rounded-full object-cover border-2 border-[#F2A900]"
              />
              <div>
                <h2 className="text-2xl font-black">
                  {profileTag || fallbackTagFromUid(user.uid)}
                </h2>
                <div className="text-sm text-gray-400 flex items-center gap-1.5 mt-0.5">
                  <Gamepad2 className="w-4 h-4 text-[#F2A900]" />
                  {profilePlatform} • {profileRole}
                </div>
                <p className="text-xs text-gray-300 mt-1.5">{profileBio}</p>
                {myTeam && (
                  <div className="inline-flex items-center gap-2 bg-[#0F1115] border border-white/10 rounded-lg px-2.5 py-1 mt-2 text-xs font-semibold">
                    <img
                      src={myTeam.logoUrl || makeAvatar(myTeam.name)}
                      alt=""
                      className="w-5 h-5 rounded object-cover"
                    />
                    {myTeam.name}
                  </div>
                )}
              </div>
            </div>
            <form
              onSubmit={saveProfile}
              className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 space-y-3"
            >
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                value={profileTag}
                onChange={(e) => setProfileTag(e.target.value)}
                placeholder="Oyuncu Adı"
              />
              <label
                className={`flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded-lg px-3 py-3 text-sm ${btnAnim}`}
              >
                <Upload className="w-4 h-4 text-[#F2A900]" />
                <span>Profil Fotoğrafı Yükle</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImagePick(e, setProfileAvatarData)}
                />
              </label>
              <textarea
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                rows="3"
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
              />
              <button
                className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2.5 rounded-lg text-sm ${btnAnim}`}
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
                { id: "users", label: "Oyuncular (Ban / Sil)" },
                { id: "home", label: "Ana Sayfa & Slayt" },
                { id: "tournaments", label: "Turnuva & Onay" },
                { id: "news", label: "Haber" },
                { id: "rules", label: "Kurallar" },
                { id: "awards", label: "Ödül Ver" },
                { id: "teams", label: "Takımlar" },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setAdminSubTab(s.id)}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold ${btnAnim} ${
                    adminSubTab === s.id
                      ? "bg-red-600 text-white"
                      : "bg-[#1A1D24] text-gray-300"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {adminSubTab === "users" && (
              <div className="space-y-2">
                {users.map((u) => {
                  const ut = userTeamOf(u);
                  const tag = u.gamerTag || fallbackTagFromUid(u.id);
                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap justify-between items-center gap-2 bg-[#1A1D24] p-3 rounded text-sm"
                    >
                      <span>
                        <b>{tag}</b> {u.email && `(${u.email})`}{" "}
                        {ut && `[${ut.name}]`}{" "}
                        {u.banned && (
                          <span className="text-red-400 font-bold">BANLI</span>
                        )}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), { avatarUrl: "" })
                          }
                          className={`bg-amber-600/20 text-amber-300 px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
                        >
                          <ImageOff className="w-3.5 h-3.5" /> Fotoğrafı Kaldır
                        </button>
                        <button
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), { banned: !u.banned })
                          }
                          className={`bg-red-600/20 text-red-400 px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
                        >
                          <Ban className="w-3.5 h-3.5" />{" "}
                          {u.banned ? "Banı Kaldır" : "Banla"}
                        </button>
                        {u.id !== user.uid && (
                          <button
                            onClick={() => deleteUserCompletely(u)}
                            className={`bg-red-700 text-white px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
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

            {adminSubTab === "home" && (
              <div className="grid md:grid-cols-2 gap-5">
                <form
                  onSubmit={saveHomeConfig}
                  className="bg-[#1A1D24] border border-white/10 p-5 rounded-xl space-y-3"
                >
                  <h2 className="font-bold text-[#F2A900] flex items-center gap-2">
                    <Home className="w-4 h-4" /> Ana Sayfa Metin & Görseli
                  </h2>
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Üst Rozet"
                    value={homeBadgeInput}
                    onChange={(e) => setHomeBadgeInput(e.target.value)}
                  />
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Ana Başlık"
                    value={homeTitleInput}
                    onChange={(e) => setHomeTitleInput(e.target.value)}
                  />
                  <textarea
                    className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    rows="3"
                    placeholder="Açıklama Metni"
                    value={homeSubtitleInput}
                    onChange={(e) => setHomeSubtitleInput(e.target.value)}
                  />
                  <label
                    className={`flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded px-3 py-2.5 text-sm ${btnAnim}`}
                  >
                    <Upload className="w-4 h-4 text-[#F2A900]" />
                    <span>
                      {homeHeroImgData ? "Arka Plan Görseli Seçildi" : "Arka Plan Görseli Yükle"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setHomeHeroImgData, 680)}
                    />
                  </label>
                  <button
                    className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded text-sm ${btnAnim}`}
                  >
                    Ana Sayfayı Kaydet
                  </button>
                </form>

                <div className="bg-[#1A1D24] border border-white/10 p-5 rounded-xl space-y-4">
                  <form onSubmit={addHomeSlide} className="space-y-3">
                    <h2 className="font-bold text-[#F2A900] flex items-center gap-2">
                      <Images className="w-4 h-4" /> Slayt Görseli Ekle
                    </h2>
                    <input
                      className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                      placeholder="Slayt Başlığı"
                      value={slideTitleInput}
                      onChange={(e) => setSlideTitleInput(e.target.value)}
                    />
                    <label
                      className={`flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded px-3 py-2.5 text-sm ${btnAnim}`}
                    >
                      <Upload className="w-4 h-4 text-[#F2A900]" />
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
                      className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded text-sm ${btnAnim}`}
                    >
                      + Slayt Ekle
                    </button>
                  </form>

                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {homeSlides.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between bg-[#0F1115] p-2.5 rounded-lg text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={s.imageUrl}
                            alt=""
                            className="w-14 h-9 rounded object-cover"
                          />
                          <span className="font-medium truncate">{s.title}</span>
                        </div>
                        <button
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
                  className="bg-[#1A1D24] p-5 rounded-xl grid md:grid-cols-2 gap-3"
                >
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Turnuva Adı"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    required
                  />
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Tarih"
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                  />
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Ödül"
                    value={tourPrize}
                    onChange={(e) => setTourPrize(e.target.value)}
                  />
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Lobi Bilgisi"
                    value={tourLobby}
                    onChange={(e) => setTourLobby(e.target.value)}
                  />
                  <label
                    className={`md:col-span-2 flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded px-3 py-2.5 text-sm ${btnAnim}`}
                  >
                    <Upload className="w-4 h-4 text-[#F2A900]" />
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
                    className={`md:col-span-2 bg-[#F2A900] text-[#0F1115] font-bold py-2 rounded text-sm ${btnAnim}`}
                  >
                    + Turnuva Oluştur
                  </button>
                </form>
                {registrations.map((r) => (
                  <div
                    key={r.id}
                    className="flex justify-between items-center bg-[#1A1D24] p-3 rounded-lg text-sm"
                  >
                    <span>
                      <b>{r.teamName}</b> → {r.tournamentTitle} [{r.status}]
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          updateDoc(doc(db, "registrations", r.id), {
                            status: "approved",
                          })
                        }
                        className={`bg-emerald-600/20 text-emerald-400 px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Onayla
                      </button>
                      <button
                        onClick={() =>
                          updateDoc(doc(db, "registrations", r.id), {
                            status: "rejected",
                          })
                        }
                        className={`bg-red-600/20 text-red-400 px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reddet
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "news" && (
              <form
                onSubmit={addNews}
                className="bg-[#1A1D24] p-5 rounded-xl space-y-3"
              >
                <input
                  className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                  placeholder="Haber Başlığı"
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  required
                />
                <label
                  className={`flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded px-3 py-2.5 text-sm ${btnAnim}`}
                >
                  <Upload className="w-4 h-4 text-[#F2A900]" />
                  <span>{newsImgData ? "Kapak Seçildi" : "Kapak Yükle"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImagePick(e, setNewsImgData, 640)}
                  />
                </label>
                <textarea
                  className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                  rows="4"
                  value={newsBody}
                  onChange={(e) => setNewsBody(e.target.value)}
                />
                <button
                  className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded text-sm ${btnAnim}`}
                >
                  Haber Yayınla
                </button>
              </form>
            )}

            {adminSubTab === "rules" && (
              <div className="space-y-3">
                <form
                  onSubmit={addRule}
                  className="bg-[#1A1D24] p-5 rounded-xl space-y-3"
                >
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    placeholder="Kural Başlığı"
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    required
                  />
                  <textarea
                    className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                    rows="2"
                    value={ruleBody}
                    onChange={(e) => setRuleBody(e.target.value)}
                  />
                  <button
                    className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded text-sm ${btnAnim}`}
                  >
                    + Kural Ekle
                  </button>
                </form>
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="flex justify-between items-center bg-[#1A1D24] p-3 rounded text-sm"
                  >
                    <span>{r.title}</span>
                    <button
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
              <form
                onSubmit={giveAward}
                className="bg-[#1A1D24] p-5 rounded-xl space-y-3 max-w-xl"
              >
                <select
                  className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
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
                  className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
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
                  className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                  placeholder="Ödül Adı"
                  value={awardText}
                  onChange={(e) => setAwardText(e.target.value)}
                  required
                />
                <button
                  className={`bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded text-sm flex items-center gap-1.5 ${btnAnim}`}
                >
                  <Plus className="w-4 h-4" /> Ödülü Tanımla
                </button>
              </form>
            )}

            {adminSubTab === "teams" && (
              <div className="space-y-2">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="flex justify-between items-center bg-[#1A1D24] p-3 rounded text-sm"
                  >
                    <span>
                      <b>{t.name}</b> — {t.captainTag}
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          updateDoc(doc(db, "teams", t.id), { logoUrl: "" })
                        }
                        className={`bg-amber-600/20 text-amber-300 px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
                      >
                        <ImageOff className="w-3.5 h-3.5" /> Logoyu Kaldır
                      </button>
                      <button
                        onClick={() => deleteTeam(t)}
                        className={`bg-red-600/20 text-red-400 px-3 py-1 rounded flex items-center gap-1 ${btnAnim}`}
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
