import React, { useState, useEffect, useMemo } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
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
  Shield,
  Users,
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
} from "lucide-react";
import { auth, db, ADMIN_EMAIL } from "./firebase";

const makeAvatar = (label = "PK") => {
  const safe = encodeURIComponent((label || "PK").slice(0, 16));
  return `https://ui-avatars.com/api/?background=1A1D24&color=F2A900&bold=true&name=${safe}`;
};

// Kartsız / ücretsiz plan için görseli tarayıcıda küçültüp Firestore'a sığdırır
function fileToCompressedDataUrl(file, maxSize = 420, quality = 0.72) {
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
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (dataUrl.length > 850000) {
          reject(new Error("Görsel boyutu çok büyük, daha küçük bir dosya seçin."));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const fallbackTagFromUid = (uid = "") => `Konsolcu_${uid.slice(0, 5) || "Yeni"}`;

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
  const [busy, setBusy] = useState(false);

  // Firestore Collections
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [news, setNews] = useState([]);
  const [rules, setRules] = useState([]);
  const [posts, setPosts] = useState([]);

  // Navigation & Feedback
  const [activeTab, setActiveTab] = useState("news");
  const [notice, setNotice] = useState(null);

  // Team creation / edit
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamLogoData, setNewTeamLogoData] = useState("");
  const [newTeamBio, setNewTeamBio] = useState("");

  // Profile edit
  const [profileTag, setProfileTag] = useState("");
  const [profileAvatarData, setProfileAvatarData] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileRole, setProfileRole] = useState("Fragger / Saldırı");
  const [profileBio, setProfileBio] = useState("");

  // Market
  const [postType, setPostType] = useState("lft");
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  // Admin
  const [adminSubTab, setAdminSubTab] = useState("tournaments");
  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsImgData, setNewsImgData] = useState("");
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleBody, setRuleBody] = useState("");
  const [tourTitle, setTourTitle] = useState("");
  const [tourDate, setTourDate] = useState("");
  const [tourPrize, setTourPrize] = useState("");
  const [tourLobby, setTourLobby] = useState("");
  const [awardTargetType, setAwardTargetType] = useState("user");
  const [awardTargetId, setAwardTargetId] = useState("");
  const [awardText, setAwardText] = useState("");

  const notify = (msg, type = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 3600);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          await setDoc(
            doc(db, "users", u.uid),
            {
              gamerTag: fallbackTagFromUid(u.uid),
              platform: "PS5",
              role: "Squad Oyuncusu",
              bio: "PUBG Konsol oyuncusu.",
              banned: false,
            },
            { merge: true }
          );
        } catch {
          // Kurallar veya ağ hatasında arayüzü kilitleme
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

    const unsubs = [
      safeSub("users", setUsers),
      safeSub("teams", setTeams),
      safeSub("tournaments", setTournaments),
      safeSub("registrations", setRegistrations),
      safeSub("news", setNews, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      safeSub("rules", setRules, (a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
      safeSub("posts", setPosts, (a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const currentProfile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  const isAdmin =
    !!user?.email &&
    user.email.toLowerCase() === (ADMIN_EMAIL || "").toLowerCase();

  const myTeam = useMemo(
    () => teams.find((t) => t.members?.includes(user?.uid)) || null,
    [teams, user]
  );

  const isCaptain = !!myTeam && myTeam.captainId === user?.uid;

  useEffect(() => {
    if (currentProfile) {
      setProfileTag(currentProfile.gamerTag || fallbackTagFromUid(user?.uid));
      setProfileAvatarData(currentProfile.avatarUrl || "");
      setProfilePlatform(currentProfile.platform || "PS5");
      setProfileRole(currentProfile.role || "Squad Oyuncusu");
      setProfileBio(currentProfile.bio || "");
    }
  }, [currentProfile, user?.uid]);

  const handleImagePick = async (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      setter(dataUrl);
      notify("Görsel hazırlandı.");
    } catch (err) {
      notify(err.message || "Görsel yüklenemedi.", "err");
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    setBusy(true);
    try {
      if (authMode === "login") {
        await signInWithEmailAndPassword(auth, emailInput.trim(), passInput);
        setActiveTab("news");
        notify("Giriş başarılı.");
      } else {
        if (!tagInput.trim()) {
          setAuthError("Lütfen bir oyuncu adı girin.");
          return;
        }
        const cred = await createUserWithEmailAndPassword(
          auth,
          emailInput.trim(),
          passInput
        );
        await setDoc(
          doc(db, "users", cred.user.uid),
          {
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
        setActiveTab("profile");
        notify("Hesabın oluşturuldu! İstersen profil fotoğrafını yükle.");
      }
      setEmailInput("");
      setPassInput("");
      setTagInput("");
    } catch (err) {
      setAuthError(err.message || "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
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
      notify(err.message || "Profil kaydedilemedi.", "err");
    } finally {
      setBusy(false);
    }
  };

  const createTeam = async (e) => {
    e.preventDefault();
    if (!user) return notify("Önce giriş yapmalısınız.", "err");
    if (myTeam) {
      return notify(
        "Zaten bir takımdasınız! Yeni takım kurmak için mevcut takımdan ayrılın.",
        "err"
      );
    }
    const cleanName = newTeamName.trim();
    if (!cleanName) return notify("Takım adı zorunludur.", "err");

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
      notify("Takım başarıyla kuruldu!");
    } catch (err) {
      notify(
        `Takım kurulamadı: ${err.message || "Firestore izinlerini kontrol edin."}`,
        "err"
      );
    } finally {
      setBusy(false);
    }
  };

  const joinTeam = async (team) => {
    if (!user) return notify("Önce giriş yapmalısınız.", "err");
    if (myTeam) {
      return notify("Max 1 takım kuralı: Önce mevcut takımınızdan ayrılın.", "err");
    }
    setBusy(true);
    try {
      await updateDoc(doc(db, "teams", team.id), {
        members: arrayUnion(user.uid),
      });
      await setDoc(doc(db, "users", user.uid), { teamId: team.id }, { merge: true });
      setActiveTab("myteam");
      notify(`${team.name} takımına katıldınız!`);
    } catch (err) {
      notify(err.message || "Takıma katılınamadı.", "err");
    } finally {
      setBusy(false);
    }
  };

  const leaveTeam = async () => {
    if (!myTeam || !user || isCaptain) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "teams", myTeam.id), {
        members: arrayRemove(user.uid),
      });
      await setDoc(doc(db, "users", user.uid), { teamId: null }, { merge: true });
      setActiveTab("teams");
      notify("Takımdan ayrıldınız.");
    } catch (err) {
      notify(err.message || "Ayrılma başarısız.", "err");
    } finally {
      setBusy(false);
    }
  };

  const kickMember = async (memberId) => {
    if (!myTeam || !isCaptain || memberId === user.uid) return;
    try {
      await updateDoc(doc(db, "teams", myTeam.id), {
        members: arrayRemove(memberId),
      });
      await setDoc(doc(db, "users", memberId), { teamId: null }, { merge: true });
      notify("Oyuncu takımdan çıkarıldı.");
    } catch (err) {
      notify(err.message || "İşlem başarısız.", "err");
    }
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
    try {
      for (const mid of team.members || []) {
        await setDoc(doc(db, "users", mid), { teamId: null }, { merge: true }).catch(
          () => {}
        );
      }
      await deleteDoc(doc(db, "teams", team.id));
      if (activeTab === "myteam") setActiveTab("teams");
      notify("Takım silindi.");
    } catch (err) {
      notify(err.message || "Takım silinemedi.", "err");
    }
  };

  const registerForTournament = async (tour) => {
    if (!user || !myTeam || !isCaptain) {
      return notify("Turnuvaya sadece takım kaptanları kayıt olabilir.", "err");
    }
    const exists = registrations.find(
      (r) => r.tournamentId === tour.id && r.teamId === myTeam.id
    );
    if (exists) return notify("Takımınız bu turnuvaya zaten başvurdu.", "err");
    try {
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
      notify("Başvuru gönderildi! Admin onayı bekleniyor.");
    } catch (err) {
      notify(err.message || "Başvuru gönderilemedi.", "err");
    }
  };

  const createPost = async (e) => {
    e.preventDefault();
    if (!user || !postTitle.trim()) return;
    try {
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
    } catch (err) {
      notify(err.message || "İlan yayınlanamadı.", "err");
    }
  };

  const addNews = async (e) => {
    e.preventDefault();
    if (!newsTitle.trim()) return;
    try {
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
    } catch (err) {
      notify(err.message || "Haber eklenemedi.", "err");
    }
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
      createdAt: Date.now(),
    });
    setTourTitle("");
    setTourDate("");
    setTourPrize("");
    setTourLobby("");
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

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0F1115] text-[#F2A900] flex items-center justify-center font-bold">
        Yükleniyor...
      </div>
    );
  }

  if (currentProfile?.banned && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-6">
        <div className="bg-[#1A1D24] border border-red-500/40 rounded-2xl p-8 max-w-md text-center">
          <Ban className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-white mb-2">Hesabınız Yasaklandı</h1>
          <p className="text-gray-400 text-sm mb-6">
            Topluluk kuralları nedeniyle erişiminiz engellendi.
          </p>
          <button
            onClick={() => signOut(auth)}
            className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg font-semibold"
          >
            Çıkış Yap
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#0F1115] text-gray-100 relative overflow-x-hidden"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% -10%, rgba(242,169,0,0.16), transparent 45%), linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 36px 36px, 36px 36px",
      }}
    >
      <header className="sticky top-0 z-30 bg-[#0F1115]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex items-center gap-2.5 cursor-pointer group"
            onClick={() => setActiveTab("news")}
          >
            <div className="w-10 h-10 rounded-xl bg-[#F2A900] text-[#0F1115] flex items-center justify-center font-black shadow-[0_0_20px_rgba(242,169,0,0.35)] group-hover:scale-105 transition">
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
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 text-sm">
            {[
              { id: "news", label: "Haberler", icon: Newspaper },
              { id: "teams", label: "Takım Vitrini", icon: Users },
              { id: "market", label: "İlanlar", icon: Search },
              { id: "tournaments", label: "Turnuvalar", icon: Trophy },
              { id: "rules", label: "Kurallar", icon: BookOpen },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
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
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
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
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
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
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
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
                  onClick={() => signOut(auth)}
                  className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10"
                  title="Çıkış Yap"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setActiveTab("auth")}
                className="bg-[#F2A900] text-[#0F1115] px-3.5 py-1.5 rounded-lg font-bold hover:brightness-110 transition"
              >
                Giriş / Kayıt
              </button>
            )}
          </nav>
        </div>
      </header>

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

      <main className="max-w-6xl mx-auto px-4 py-7">
        {/* AUTH */}
        {activeTab === "auth" && !user && (
          <div className="max-w-md mx-auto bg-[#1A1D24]/95 border border-white/10 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-xl font-bold mb-4 text-center">
              {authMode === "login" ? "Giriş Yap" : "Hesap Oluştur"}
            </h2>
            {authError && (
              <div className="bg-red-500/15 border border-red-500/40 text-red-300 text-sm p-3 rounded-lg mb-4">
                {authError}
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
                placeholder="E-posta (başkalarına görünmez)"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
              <input
                type="password"
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="Şifre (en az 6 karakter)"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                required
              />
              <button
                disabled={busy}
                className="w-full bg-[#F2A900] text-[#0F1115] font-bold py-2.5 rounded-lg hover:brightness-110 transition disabled:opacity-50"
              >
                {busy
                  ? "İşleniyor..."
                  : authMode === "login"
                  ? "Giriş Yap"
                  : "Kayıt Ol"}
              </button>
            </form>
            <button
              onClick={() =>
                setAuthMode(authMode === "login" ? "register" : "login")
              }
              className="w-full text-center text-sm text-gray-400 hover:text-[#F2A900] mt-4"
            >
              {authMode === "login"
                ? "Hesabın yok mu? Kayıt ol"
                : "Zaten hesabın var mı? Giriş yap"}
            </button>
          </div>
        )}

        {/* NEWS */}
        {activeTab === "news" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-black flex items-center gap-2">
                <Sparkles className="text-[#F2A900]" /> Haberler & Duyurular
              </h1>
              {!user && (
                <button
                  onClick={() => setActiveTab("auth")}
                  className="text-xs bg-[#F2A900]/15 text-[#F2A900] border border-[#F2A900]/40 px-3 py-1.5 rounded-lg font-semibold hover:bg-[#F2A900]/25 transition"
                >
                  Kadroya katılmak için giriş yap →
                </button>
              )}
            </div>
            {news.length === 0 ? (
              <div className="bg-[#1A1D24]/90 border border-white/10 rounded-2xl p-10 text-center text-gray-400">
                Henüz haber yayınlanmadı. Admin panelinden ilk duyuruyu
                ekleyebilirsin.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {news.map((n) => (
                  <article
                    key={n.id}
                    className="bg-[#1A1D24]/95 border border-white/10 hover:border-[#F2A900]/50 hover:-translate-y-0.5 rounded-2xl overflow-hidden transition duration-200"
                  >
                    {n.imageUrl && (
                      <img
                        src={n.imageUrl}
                        alt={n.title}
                        className="w-full h-52 object-cover"
                      />
                    )}
                    <div className="p-5">
                      <h2 className="text-lg font-bold text-white mb-2">
                        {n.title}
                      </h2>
                      <p className="text-gray-300 text-sm whitespace-pre-wrap">
                        {n.body}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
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
                className="bg-[#1A1D24]/95 border border-[#F2A900]/35 rounded-2xl p-5 grid md:grid-cols-4 gap-3 items-center"
              >
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2.5 text-sm"
                  placeholder="Yeni Takım Adı"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  required
                />
                <label className="flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 hover:border-[#F2A900] rounded-lg px-3 py-2.5 text-sm cursor-pointer transition">
                  <Upload className="w-4 h-4 text-[#F2A900]" />
                  <span>{newTeamLogoData ? "Logo Seçildi ✓" : "Logo Yükle"}</span>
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
                  type="submit"
                  disabled={busy}
                  className="bg-[#F2A900] text-[#0F1115] font-bold rounded-lg px-4 py-2.5 text-sm hover:brightness-110 transition disabled:opacity-50"
                >
                  {busy ? "Kuruluyor..." : "+ Takım Kur"}
                </button>
              </form>
            )}

            {user && myTeam && (
              <div className="bg-[#1A1D24] border border-amber-500/30 rounded-xl p-3 text-sm text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Tek takım kuralı aktif: <b>{myTeam.name}</b> kadrosundasınız.
              </div>
            )}

            <div className="grid md:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#1A1D24]/95 border border-white/10 hover:border-[#F2A900]/50 hover:-translate-y-0.5 rounded-2xl p-5 flex flex-col justify-between transition duration-200"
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
                          Kaptan: {t.captainTag || "Kaptan"} •{" "}
                          {(t.members || []).length} Oyuncu
                        </div>
                      </div>
                    </div>
                    {t.bio && (
                      <p className="text-sm text-gray-300 mb-3">{t.bio}</p>
                    )}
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
                  {user && !myTeam && (
                    <button
                      onClick={() => joinTeam(t)}
                      disabled={busy}
                      className="w-full bg-white/10 hover:bg-[#F2A900] hover:text-[#0F1115] font-semibold py-2 rounded-lg text-sm transition"
                    >
                      Takıma Katıl
                    </button>
                  )}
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
                  alt={myTeam.name}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-[#F2A900]"
                />
                <div>
                  <h1 className="text-2xl font-black">{myTeam.name}</h1>
                  <p className="text-gray-400 text-sm">{myTeam.bio}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(myTeam.awards || []).map((a, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 bg-[#F2A900]/20 text-[#F2A900] text-xs px-2.5 py-0.5 rounded-full font-semibold"
                      >
                        <Award className="w-3 h-3" /> {a}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {isCaptain ? (
                  <>
                    <label className="cursor-pointer bg-[#F2A900] text-[#0F1115] px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5">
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
                      className="bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white px-4 py-2 rounded-lg text-sm font-semibold"
                    >
                      Takımı Dağıt
                    </button>
                  </>
                ) : (
                  <button
                    onClick={leaveTeam}
                    className="bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white px-4 py-2 rounded-lg text-sm font-semibold"
                  >
                    Takımdan Ayrıl
                  </button>
                )}
              </div>
            </div>

            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5">
              <h2 className="font-bold text-lg mb-4">
                Takım Kadrosu ({(myTeam.members || []).length})
              </h2>
              <div className="space-y-2">
                {(myTeam.members || []).map((mid) => {
                  const m = users.find((u) => u.id === mid);
                  const tag = m?.gamerTag || fallbackTagFromUid(mid);
                  return (
                    <div
                      key={mid}
                      className="flex items-center justify-between bg-[#0F1115] p-3 rounded-xl"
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
                            {mid === myTeam.captainId && (
                              <Crown className="w-4 h-4 text-[#F2A900]" />
                            )}
                          </div>
                          <div className="text-xs text-gray-400">
                            {m?.platform || "PS5"} • {m?.role || "Squad Oyuncusu"}
                          </div>
                        </div>
                      </div>
                      {isCaptain && mid !== user.uid && (
                        <button
                          onClick={() => kickMember(mid)}
                          className="text-xs bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white px-3 py-1.5 rounded-lg flex items-center gap-1"
                        >
                          <UserMinus className="w-3.5 h-3.5" /> At
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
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
                  placeholder="Başlık (ör: Aktif IGL aranıyor)"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  required
                />
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Detay (PSN/Xbox tag, saatler)"
                  value={postDesc}
                  onChange={(e) => setPostDesc(e.target.value)}
                />
                <button className="bg-[#F2A900] text-[#0F1115] font-bold rounded-lg px-4 py-2 text-sm">
                  İlan Yayınla
                </button>
              </form>
            )}
            <div className="grid md:grid-cols-2 gap-4">
              {posts.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#1A1D24] border border-white/10 hover:border-[#F2A900]/40 rounded-xl p-4 transition"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        p.type === "lft"
                          ? "bg-blue-500/20 text-blue-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      {p.type === "lft" ? "TAKIM ARIYOR" : "OYUNCU ARIYOR"}
                    </span>
                    <span className="text-xs text-gray-400">
                      {p.authorTag} ({p.authorPlatform || "Konsol"})
                      {p.teamName ? ` • ${p.teamName}` : ""}
                    </span>
                  </div>
                  <h3 className="font-bold text-white">{p.title}</h3>
                  <p className="text-sm text-gray-300 mt-1">{p.desc}</p>
                </div>
              ))}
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
                    className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5"
                  >
                    <h2 className="text-xl font-bold">{t.title}</h2>
                    <div className="text-sm text-gray-400 mt-1 mb-3">
                      Tarih: {t.date} • Ödül: {t.prize}
                    </div>
                    {myReg?.status === "approved" || isAdmin ? (
                      <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3 text-sm text-emerald-200 mb-3">
                        <b>Lobi Bilgileri:</b> {t.lobbyInfo || "Henüz girilmedi."}
                      </div>
                    ) : myReg?.status === "pending" ? (
                      <div className="bg-amber-500/15 text-amber-300 text-sm p-3 rounded-xl mb-3">
                        Başvurunuz onay bekliyor.
                      </div>
                    ) : null}
                    {!myReg && isCaptain && (
                      <button
                        onClick={() => registerForTournament(t)}
                        className="bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2 rounded-lg text-sm"
                      >
                        Takımını Kaydet ({myTeam.name})
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* RULES */}
        {activeTab === "rules" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-black flex items-center gap-2">
              <BookOpen className="text-[#F2A900]" /> Topluluk Kuralları
            </h1>
            <div className="space-y-3">
              {rules.map((r, i) => (
                <div
                  key={r.id}
                  className="bg-[#1A1D24] border border-white/10 rounded-xl p-5"
                >
                  <h3 className="font-bold text-[#F2A900] mb-1">
                    {i + 1}. {r.title}
                  </h3>
                  <p className="text-sm text-gray-300 whitespace-pre-wrap">
                    {r.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PROFILE */}
        {activeTab === "profile" && user && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex flex-wrap items-center gap-5">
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
                {(currentProfile?.awards || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {currentProfile.awards.map((a, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 bg-[#F2A900]/20 text-[#F2A900] text-xs px-2.5 py-0.5 rounded-full font-semibold"
                      >
                        <Award className="w-3 h-3" /> {a}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={saveProfile}
              className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 space-y-3"
            >
              <h3 className="font-bold text-lg mb-2">Profili Düzenle</h3>
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="Oyuncu Adı (GamerTag)"
                value={profileTag}
                onChange={(e) => setProfileTag(e.target.value)}
              />
              <label className="flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 hover:border-[#F2A900] rounded-lg px-3 py-3 text-sm cursor-pointer transition">
                <Upload className="w-4 h-4 text-[#F2A900]" />
                <span>Cihazdan Profil Fotoğrafı Yükle</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImagePick(e, setProfileAvatarData)}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  value={profilePlatform}
                  onChange={(e) => setProfilePlatform(e.target.value)}
                >
                  <option value="PS5">PlayStation 5</option>
                  <option value="PS4">PlayStation 4</option>
                  <option value="Xbox Series X|S">Xbox Series X|S</option>
                  <option value="Xbox One">Xbox One</option>
                </select>
                <select
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  value={profileRole}
                  onChange={(e) => setProfileRole(e.target.value)}
                >
                  <option value="IGL / Kaptan">IGL / Kaptan</option>
                  <option value="Fragger / Saldırı">Fragger / Saldırı</option>
                  <option value="DMR / Keskin Nişancı">DMR / Keskin Nişancı</option>
                  <option value="Destek / Araç">Destek / Araç</option>
                </select>
              </div>
              <textarea
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                rows="3"
                placeholder="Kısa biyografi..."
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
              />
              <button
                disabled={busy}
                className="bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2.5 rounded-lg text-sm"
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
                { id: "tournaments", label: "Turnuva & Onay" },
                { id: "news", label: "Haber Yönetimi" },
                { id: "rules", label: "Kurallar" },
                { id: "awards", label: "Ödül Ver" },
                { id: "teams", label: "Takım Moderasyon" },
                { id: "users", label: "Oyuncu & Ban" },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setAdminSubTab(s.id)}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold ${
                    adminSubTab === s.id
                      ? "bg-red-600 text-white"
                      : "bg-[#1A1D24] text-gray-300"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {adminSubTab === "tournaments" && (
              <div className="space-y-5">
                <form
                  onSubmit={addTournament}
                  className="bg-[#1A1D24] border border-white/10 rounded-xl p-5 grid md:grid-cols-2 gap-3"
                >
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Turnuva Adı"
                    value={tourTitle}
                    onChange={(e) => setTourTitle(e.target.value)}
                    required
                  />
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Tarih / Saat"
                    value={tourDate}
                    onChange={(e) => setTourDate(e.target.value)}
                  />
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Ödül"
                    value={tourPrize}
                    onChange={(e) => setTourPrize(e.target.value)}
                  />
                  <input
                    className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Lobi ID / Şifre"
                    value={tourLobby}
                    onChange={(e) => setTourLobby(e.target.value)}
                  />
                  <button className="md:col-span-2 bg-[#F2A900] text-[#0F1115] font-bold py-2 rounded-lg text-sm">
                    + Turnuva Oluştur
                  </button>
                </form>

                <div className="bg-[#1A1D24] border border-white/10 rounded-xl p-5 space-y-2">
                  {registrations.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between bg-[#0F1115] p-3 rounded-lg gap-2 text-sm"
                    >
                      <div>
                        <b>{r.teamName}</b> ({r.captainTag}) → {r.tournamentTitle}{" "}
                        <span className="text-xs text-gray-400">[{r.status}]</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            updateDoc(doc(db, "registrations", r.id), {
                              status: "approved",
                            })
                          }
                          className="bg-emerald-600/20 text-emerald-400 px-3 py-1 rounded flex items-center gap-1"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Onayla
                        </button>
                        <button
                          onClick={() =>
                            updateDoc(doc(db, "registrations", r.id), {
                              status: "rejected",
                            })
                          }
                          className="bg-red-600/20 text-red-400 px-3 py-1 rounded flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reddet
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === "news" && (
              <div className="space-y-4">
                <form
                  onSubmit={addNews}
                  className="bg-[#1A1D24] border border-white/10 rounded-xl p-5 space-y-3"
                >
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Haber Başlığı"
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    required
                  />
                  <label className="flex items-center justify-center gap-2 bg-[#0F1115] border border-dashed border-white/20 hover:border-[#F2A900] rounded-lg px-3 py-3 text-sm cursor-pointer">
                    <Upload className="w-4 h-4 text-[#F2A900]" />
                    <span>{newsImgData ? "Kapak Seçildi ✓" : "Kapak Görseli Yükle"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e, setNewsImgData)}
                    />
                  </label>
                  <textarea
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    rows="3"
                    placeholder="Haber içeriği..."
                    value={newsBody}
                    onChange={(e) => setNewsBody(e.target.value)}
                  />
                  <button className="bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded-lg text-sm">
                    Haber Yayınla
                  </button>
                </form>
                {news.map((n) => (
                  <div
                    key={n.id}
                    className="flex justify-between items-center bg-[#1A1D24] p-3 rounded-lg text-sm"
                  >
                    <span>{n.title}</span>
                    <button
                      onClick={() => deleteDoc(doc(db, "news", n.id))}
                      className="text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === "rules" && (
              <div className="space-y-4">
                <form
                  onSubmit={addRule}
                  className="bg-[#1A1D24] border border-white/10 rounded-xl p-5 space-y-3"
                >
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Kural Başlığı"
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    required
                  />
                  <textarea
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    rows="2"
                    placeholder="Kural açıklaması..."
                    value={ruleBody}
                    onChange={(e) => setRuleBody(e.target.value)}
                  />
                  <button className="bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded-lg text-sm">
                    + Kural Ekle
                  </button>
                </form>
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="flex justify-between items-center bg-[#1A1D24] p-3 rounded-lg text-sm"
                  >
                    <span>{r.title}</span>
                    <button
                      onClick={() => deleteDoc(doc(db, "rules", r.id))}
                      className="text-red-400"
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
                className="bg-[#1A1D24] border border-white/10 rounded-xl p-5 space-y-3 max-w-xl"
              >
                <select
                  className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  value={awardTargetType}
                  onChange={(e) => {
                    setAwardTargetType(e.target.value);
                    setAwardTargetId("");
                  }}
                >
                  <option value="user">Bireysel Oyuncuya Ver</option>
                  <option value="team">Takıma Ver</option>
                </select>
                <select
                  className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  value={awardTargetId}
                  onChange={(e) => setAwardTargetId(e.target.value)}
                  required
                >
                  <option value="">Seçiniz...</option>
                  {awardTargetType === "user"
                    ? users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.gamerTag || fallbackTagFromUid(u.id)} ({u.platform || "Konsol"})
                        </option>
                      ))
                    : teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                </select>
                <input
                  className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Ödül Adı (ör: Sezon 1 Şampiyonu / MVP)"
                  value={awardText}
                  onChange={(e) => setAwardText(e.target.value)}
                  required
                />
                <button className="bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded-lg text-sm flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Ödülü Tanımla
                </button>
              </form>
            )}

            {adminSubTab === "teams" && (
              <div className="space-y-2">
                {teams.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between bg-[#1A1D24] p-3 rounded-xl gap-2 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={t.logoUrl || makeAvatar(t.name)}
                        alt=""
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                      <div>
                        <b>{t.name}</b> — Kaptan: {t.captainTag || "Kaptan"}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          updateDoc(doc(db, "teams", t.id), { logoUrl: "" })
                        }
                        className="bg-amber-600/20 text-amber-300 px-3 py-1 rounded flex items-center gap-1"
                      >
                        <ImageOff className="w-3.5 h-3.5" /> Logoyu Kaldır
                      </button>
                      <button
                        onClick={() => deleteTeam(t)}
                        className="bg-red-600/20 text-red-400 px-3 py-1 rounded flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Takımı Sil
                      </button>
                    </div>
                  </div>
                ))}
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
                      className="flex flex-wrap items-center justify-between bg-[#1A1D24] p-3 rounded-xl gap-2 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={u.avatarUrl || makeAvatar(tag)}
                          alt=""
                          className="w-9 h-9 rounded-full object-cover"
                        />
                        <div>
                          <b>{tag}</b> ({u.platform || "Konsol"} • {u.role || "Oyuncu"}){" "}
                          {ut && (
                            <span className="text-xs text-[#F2A900]">[{ut.name}]</span>
                          )}
                          {u.banned && (
                            <span className="ml-2 text-xs text-red-400 font-bold">
                              BANLI
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), { avatarUrl: "" })
                          }
                          className="bg-amber-600/20 text-amber-300 px-3 py-1 rounded flex items-center gap-1"
                        >
                          <ImageOff className="w-3.5 h-3.5" /> Fotoğrafı Kaldır
                        </button>
                        <button
                          onClick={() =>
                            updateDoc(doc(db, "users", u.id), {
                              banned: !u.banned,
                            })
                          }
                          className={`px-3 py-1 rounded flex items-center gap-1 ${
                            u.banned
                              ? "bg-emerald-600/20 text-emerald-400"
                              : "bg-red-600/20 text-red-400"
                          }`}
                        >
                          <Ban className="w-3.5 h-3.5" />{" "}
                          {u.banned ? "Banı Kaldır" : "Banla"}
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
    </div>
  );
}
