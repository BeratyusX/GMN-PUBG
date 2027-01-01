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
} from "lucide-react";
import { auth, db, ADMIN_EMAIL } from "./firebase";

const DEFAULT_AVATAR =
  "https://ui-avatars.com/api/?background=1A1D24&color=F2A900&bold=true&name=";

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login"); // login | register
  const [emailInput, setEmailInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [platformInput, setPlatformInput] = useState("PS5");
  const [authError, setAuthError] = useState("");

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

  // Forms
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamLogo, setNewTeamLogo] = useState("");
  const [newTeamBio, setNewTeamBio] = useState("");
  const [editTeamLogo, setEditTeamLogo] = useState("");

  const [profileTag, setProfileTag] = useState("");
  const [profileAvatar, setProfileAvatar] = useState("");
  const [profilePlatform, setProfilePlatform] = useState("PS5");
  const [profileBio, setProfileBio] = useState("");

  const [postType, setPostType] = useState("lft"); // lft | lfp
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");

  // Admin Forms
  const [adminSubTab, setAdminSubTab] = useState("tournaments");
  const [newsTitle, setNewsTitle] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsImg, setNewsImg] = useState("");
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleBody, setRuleBody] = useState("");
  const [tourTitle, setTourTitle] = useState("");
  const [tourDate, setTourDate] = useState("");
  const [tourPrize, setTourPrize] = useState("");
  const [tourLobby, setTourLobby] = useState("");
  const [awardTargetType, setAwardTargetType] = useState("user"); // user | team
  const [awardTargetId, setAwardTargetId] = useState("");
  const [awardText, setAwardText] = useState("");

  const notify = (msg, type = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 3500);
  };

  // Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Firestore Real-time Listeners
  useEffect(() => {
    const unsubs = [
      onSnapshot(collection(db, "users"), (s) =>
        setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, "teams"), (s) =>
        setTeams(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, "tournaments"), (s) =>
        setTournaments(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, "registrations"), (s) =>
        setRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      ),
      onSnapshot(collection(db, "news"), (s) =>
        setNews(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        )
      ),
      onSnapshot(collection(db, "rules"), (s) =>
        setRules(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
        )
      ),
      onSnapshot(collection(db, "posts"), (s) =>
        setPosts(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        )
      ),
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
      setProfileTag(currentProfile.gamerTag || "");
      setProfileAvatar(currentProfile.avatarUrl || "");
      setProfilePlatform(currentProfile.platform || "PS5");
      setProfileBio(currentProfile.bio || "");
    }
  }, [currentProfile]);

  useEffect(() => {
    if (myTeam) setEditTeamLogo(myTeam.logoUrl || "");
  }, [myTeam]);

  // Auth Actions
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      if (authMode === "login") {
        await signInWithEmailAndPassword(auth, emailInput.trim(), passInput);
      } else {
        if (!tagInput.trim()) {
          setAuthError("Lütfen bir oyuncu adı (GamerTag) girin.");
          return;
        }
        const cred = await createUserWithEmailAndPassword(
          auth,
          emailInput.trim(),
          passInput
        );
        await setDoc(doc(db, "users", cred.user.uid), {
          email: cred.user.email,
          gamerTag: tagInput.trim(),
          platform: platformInput,
          avatarUrl: "",
          bio: "",
          teamId: null,
          awards: [],
          banned: false,
          createdAt: Date.now(),
        });
      }
      setEmailInput("");
      setPassInput("");
      setTagInput("");
    } catch (err) {
      setAuthError(err.message || "İşlem başarısız. Bilgileri kontrol edin.");
    }
  };

  // Profile Update
  const saveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    await updateDoc(doc(db, "users", user.uid), {
      gamerTag: profileTag.trim() || currentProfile?.gamerTag,
      avatarUrl: profileAvatar.trim(),
      platform: profilePlatform,
      bio: profileBio.trim(),
    });
    notify("Profil güncellendi.");
  };

  // Team Actions (Strict Max 1 Team Rule)
  const createTeam = async (e) => {
    e.preventDefault();
    if (!user) return notify("Önce giriş yapmalısınız.", "err");
    if (myTeam)
      return notify(
        "Zaten bir takımdasınız! Yeni takım kurmak için önce mevcut takımdan ayrılın.",
        "err"
      );
    if (!newTeamName.trim()) return;

    const ref = await addDoc(collection(db, "teams"), {
      name: newTeamName.trim(),
      logoUrl: newTeamLogo.trim(),
      bio: newTeamBio.trim(),
      captainId: user.uid,
      captainTag: currentProfile?.gamerTag || user.email,
      members: [user.uid],
      awards: [],
      createdAt: Date.now(),
    });
    await updateDoc(doc(db, "users", user.uid), { teamId: ref.id });
    setNewTeamName("");
    setNewTeamLogo("");
    setNewTeamBio("");
    setActiveTab("myteam");
    notify("Takım kuruldu!");
  };

  const joinTeam = async (team) => {
    if (!user) return notify("Önce giriş yapmalısınız.", "err");
    if (myTeam)
      return notify(
        "Maksimum 1 takım kuralı: Başka takıma katılmak için önce mevcut takımdan ayrılın.",
        "err"
      );
    await updateDoc(doc(db, "teams", team.id), {
      members: arrayUnion(user.uid),
    });
    await updateDoc(doc(db, "users", user.uid), { teamId: team.id });
    setActiveTab("myteam");
    notify(`${team.name} takımına katıldınız!`);
  };

  const leaveTeam = async () => {
    if (!myTeam || !user) return;
    if (isCaptain) {
      return notify(
        "Kaptan olarak ayrılamazsınız; önce takımı dağıtabilirsiniz.",
        "err"
      );
    }
    await updateDoc(doc(db, "teams", myTeam.id), {
      members: arrayRemove(user.uid),
    });
    await updateDoc(doc(db, "users", user.uid), { teamId: null });
    setActiveTab("teams");
    notify("Takımdan ayrıldınız.");
  };

  const kickMember = async (memberId) => {
    if (!myTeam || !isCaptain || memberId === user.uid) return;
    await updateDoc(doc(db, "teams", myTeam.id), {
      members: arrayRemove(memberId),
    });
    await updateDoc(doc(db, "users", memberId), { teamId: null });
    notify("Oyuncu takımdan çıkarıldı.");
  };

  const updateTeamLogo = async (e) => {
    e.preventDefault();
    if (!myTeam || !isCaptain) return;
    await updateDoc(doc(db, "teams", myTeam.id), {
      logoUrl: editTeamLogo.trim(),
    });
    notify("Takım logosu güncellendi.");
  };

  const deleteTeam = async (team) => {
    for (const mid of team.members || []) {
      await updateDoc(doc(db, "users", mid), { teamId: null }).catch(() => {});
    }
    await deleteDoc(doc(db, "teams", team.id));
    notify("Takım silindi.");
  };

  // Tournament Registration (Captains Only)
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
      captainTag: currentProfile?.gamerTag || user.email,
      status: "pending",
      createdAt: Date.now(),
    });
    notify("Turnuva başvurusu gönderildi! Admin onayı bekleniyor.");
  };

  // Recruitment Posts (LFT / LFP)
  const createPost = async (e) => {
    e.preventDefault();
    if (!user) return notify("İlan vermek için giriş yapın.", "err");
    if (!postTitle.trim()) return;
    await addDoc(collection(db, "posts"), {
      type: postType,
      title: postTitle.trim(),
      desc: postDesc.trim(),
      authorId: user.uid,
      authorTag: currentProfile?.gamerTag || user.email,
      teamName: myTeam?.name || "",
      createdAt: Date.now(),
    });
    setPostTitle("");
    setPostDesc("");
    notify("İlan yayınlandı.");
  };

  // Admin Actions
  const addNews = async (e) => {
    e.preventDefault();
    if (!newsTitle.trim()) return;
    await addDoc(collection(db, "news"), {
      title: newsTitle.trim(),
      body: newsBody.trim(),
      imageUrl: newsImg.trim(),
      createdAt: Date.now(),
    });
    setNewsTitle("");
    setNewsBody("");
    setNewsImg("");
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

  // Banned Screen
  if (currentProfile?.banned && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-6">
        <div className="bg-[#1A1D24] border border-red-500/40 rounded-2xl p-8 max-w-md text-center">
          <Ban className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-white mb-2">
            Hesabınız Yasaklandı
          </h1>
          <p className="text-gray-400 text-sm mb-6">
            Topluluk kurallarını ihlal ettiğiniz için bu hesaba erişim admin
            tarafından engellendi.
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
    <div className="min-h-screen bg-[#0F1115] text-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0F1115]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex items-center gap-2 cursor-pointer"
            onClick={() => setActiveTab("news")}
          >
            <div className="w-9 h-9 rounded-lg bg-[#F2A900] text-[#0F1115] flex items-center justify-center font-black">
              PK
            </div>
            <div>
              <div className="font-black tracking-wide text-white leading-none">
                PUBG <span className="text-[#F2A900]">KONSOL</span>
              </div>
              <div className="text-[11px] text-gray-400">
                Topluluk & Turnuva Platformu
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
                      ? "bg-[#F2A900] text-[#0F1115]"
                      : "text-gray-300 hover:bg-white/5"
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
                    : "text-gray-300 hover:bg-white/5"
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
                      : "text-gray-300 hover:bg-white/5"
                  }`}
                >
                  <User className="w-4 h-4" />
                  Profil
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
                    Admin Paneli
                  </button>
                )}
                <button
                  onClick={() => signOut(auth)}
                  className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5"
                  title="Çıkış Yap"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setActiveTab("auth")}
                className="bg-[#F2A900] text-[#0F1115] px-3.5 py-1.5 rounded-lg font-bold"
              >
                Giriş / Kayıt
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Notice Toast */}
      {notice && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl font-semibold shadow-lg text-sm ${
            notice.type === "err"
              ? "bg-red-600 text-white"
              : "bg-[#F2A900] text-[#0F1115]"
          }`}
        >
          {notice.msg}
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* AUTH */}
        {activeTab === "auth" && !user && (
          <div className="max-w-md mx-auto bg-[#1A1D24] border border-white/10 rounded-2xl p-6">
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
                    placeholder="Oyuncu Adı (GamerTag / PSN / Xbox)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    required
                  />
                  <select
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    value={platformInput}
                    onChange={(e) => setPlatformInput(e.target.value)}
                  >
                    <option value="PS5">PlayStation 5</option>
                    <option value="PS4">PlayStation 4</option>
                    <option value="Xbox Series X|S">Xbox Series X|S</option>
                    <option value="Xbox One">Xbox One</option>
                  </select>
                </>
              )}
              <input
                type="email"
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="E-posta adresi"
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
              <button className="w-full bg-[#F2A900] text-[#0F1115] font-bold py-2.5 rounded-lg">
                {authMode === "login" ? "Giriş Yap" : "Kayıt Ol"}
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
          <div className="space-y-4">
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Newspaper className="text-[#F2A900]" /> Haberler & Duyurular
            </h1>
            {news.length === 0 ? (
              <div className="bg-[#1A1D24] border border-white/10 rounded-xl p-8 text-center text-gray-400">
                Henüz haber yayınlanmadı. Admin panelinden ilk haberi
                ekleyebilirsiniz.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {news.map((n) => (
                  <article
                    key={n.id}
                    className="bg-[#1A1D24] border border-white/10 rounded-2xl overflow-hidden"
                  >
                    {n.imageUrl && (
                      <img
                        src={n.imageUrl}
                        alt={n.title}
                        className="w-full h-48 object-cover"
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

        {/* TEAM SHOWCASE */}
        {activeTab === "teams" && (
          <div className="space-y-6">
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Users className="text-[#F2A900]" /> Takım Vitrini
            </h1>

            {user && !myTeam && (
              <form
                onSubmit={createTeam}
                className="bg-[#1A1D24] border border-[#F2A900]/30 rounded-2xl p-5 grid md:grid-cols-4 gap-3"
              >
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Yeni Takım Adı"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  required
                />
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Logo Görsel URL (opsiyonel)"
                  value={newTeamLogo}
                  onChange={(e) => setNewTeamLogo(e.target.value)}
                />
                <input
                  className="bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Kısa Açıklama"
                  value={newTeamBio}
                  onChange={(e) => setNewTeamBio(e.target.value)}
                />
                <button className="bg-[#F2A900] text-[#0F1115] font-bold rounded-lg px-4 py-2 text-sm">
                  + Takım Kur
                </button>
              </form>
            )}

            {user && myTeam && (
              <div className="bg-[#1A1D24] border border-amber-500/30 rounded-xl p-3 text-sm text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Tek takım kuralı aktif: <b>{myTeam.name}</b> takımındasınız.
                Başka bir takıma katılamaz veya yeni takım kuramazsınız.
              </div>
            )}

            <div className="grid md:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <img
                        src={t.logoUrl || DEFAULT_AVATAR + encodeURIComponent(t.name)}
                        alt={t.name}
                        className="w-14 h-14 rounded-xl object-cover border border-white/10"
                      />
                      <div>
                        <h3 className="font-bold text-lg">{t.name}</h3>
                        <div className="text-xs text-gray-400">
                          Kaptan: {t.captainTag} • {(t.members || []).length}{" "}
                          Oyuncu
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
                      className="w-full bg-white/10 hover:bg-[#F2A900] hover:text-[#0F1115] font-semibold py-2 rounded-lg text-sm transition"
                    >
                      Takıma Katıl
                    </button>
                  )}
                </div>
              ))}
              {teams.length === 0 && (
                <div className="text-gray-400 text-sm">
                  Henüz kurulmuş takım yok.
                </div>
              )}
            </div>
          </div>
        )}

        {/* MY TEAM */}
        {activeTab === "myteam" && user && myTeam && (
          <div className="space-y-6">
            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={
                    myTeam.logoUrl ||
                    DEFAULT_AVATAR + encodeURIComponent(myTeam.name)
                  }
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
              {isCaptain ? (
                <button
                  onClick={() => deleteTeam(myTeam)}
                  className="bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  Takımı Dağıt
                </button>
              ) : (
                <button
                  onClick={leaveTeam}
                  className="bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  Takımdan Ayrıl
                </button>
              )}
            </div>

            {isCaptain && (
              <form
                onSubmit={updateTeamLogo}
                className="bg-[#1A1D24] border border-white/10 rounded-xl p-4 flex flex-wrap gap-3"
              >
                <input
                  className="flex-1 bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                  placeholder="Takım Logo Görsel URL"
                  value={editTeamLogo}
                  onChange={(e) => setEditTeamLogo(e.target.value)}
                />
                <button className="bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2 rounded-lg text-sm">
                  Logoyu Güncelle
                </button>
              </form>
            )}

            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-5">
              <h2 className="font-bold text-lg mb-4">
                Takım Kadrosu ({(myTeam.members || []).length})
              </h2>
              <div className="space-y-2">
                {(myTeam.members || []).map((mid) => {
                  const m = users.find((u) => u.id === mid);
                  return (
                    <div
                      key={mid}
                      className="flex items-center justify-between bg-[#0F1115] p-3 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            m?.avatarUrl ||
                            DEFAULT_AVATAR +
                              encodeURIComponent(m?.gamerTag || "U")
                          }
                          alt=""
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            {m?.gamerTag || mid}
                            {mid === myTeam.captainId && (
                              <Crown className="w-4 h-4 text-[#F2A900]" />
                            )}
                          </div>
                          <div className="text-xs text-gray-400">
                            {m?.platform}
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

        {/* LFT / LFP MARKET */}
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
                  placeholder="Detay / İletişim (PSN, saat vb.)"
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
                  className="bg-[#1A1D24] border border-white/10 rounded-xl p-4"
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
                      {p.authorTag} {p.teamName ? `(${p.teamName})` : ""}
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
            {tournaments.length === 0 ? (
              <div className="bg-[#1A1D24] border border-white/10 rounded-xl p-8 text-center text-gray-400">
                Aktif turnuva bulunmuyor.
              </div>
            ) : (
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
                          <b>Lobi / Turnuva Bilgileri:</b>{" "}
                          {t.lobbyInfo || "Admin henüz girmedi."}
                        </div>
                      ) : myReg?.status === "pending" ? (
                        <div className="bg-amber-500/15 text-amber-300 text-sm p-3 rounded-xl mb-3">
                          Başvurunuz onay bekliyor. Onaylanınca lobi bilgileri
                          açılacaktır.
                        </div>
                      ) : myReg?.status === "rejected" ? (
                        <div className="bg-red-500/15 text-red-300 text-sm p-3 rounded-xl mb-3">
                          Başvurunuz reddedildi.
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
                      {!isCaptain && !myReg && (
                        <div className="text-xs text-gray-500">
                          Sadece takım kaptanları kayıt yaptırabilir.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* RULES */}
        {activeTab === "rules" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-black flex items-center gap-2">
              <BookOpen className="text-[#F2A900]" /> Topluluk Kuralları
            </h1>
            {rules.length === 0 ? (
              <div className="bg-[#1A1D24] border border-white/10 rounded-xl p-8 text-center text-gray-400">
                Henüz kural eklenmedi.
              </div>
            ) : (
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
            )}
          </div>
        )}

        {/* PROFILE */}
        {activeTab === "profile" && user && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-[#1A1D24] border border-white/10 rounded-2xl p-6 flex flex-wrap items-center gap-5">
              <img
                src={
                  currentProfile?.avatarUrl ||
                  DEFAULT_AVATAR +
                    encodeURIComponent(currentProfile?.gamerTag || "U")
                }
                alt=""
                className="w-24 h-24 rounded-full object-cover border-2 border-[#F2A900]"
              />
              <div>
                <h2 className="text-2xl font-black">
                  {currentProfile?.gamerTag}
                </h2>
                <div className="text-sm text-gray-400">
                  {currentProfile?.platform} • {user.email}
                </div>
                {myTeam && (
                  <div className="inline-flex items-center gap-2 bg-[#0F1115] border border-white/10 rounded-lg px-2.5 py-1 mt-2 text-xs font-semibold">
                    <img
                      src={
                        myTeam.logoUrl ||
                        DEFAULT_AVATAR + encodeURIComponent(myTeam.name)
                      }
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
                placeholder="GamerTag"
                value={profileTag}
                onChange={(e) => setProfileTag(e.target.value)}
              />
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="Profil Fotoğrafı Görsel URL"
                value={profileAvatar}
                onChange={(e) => setProfileAvatar(e.target.value)}
              />
              <select
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                value={profilePlatform}
                onChange={(e) => setProfilePlatform(e.target.value)}
              >
                <option value="PS5">PlayStation 5</option>
                <option value="PS4">PlayStation 4</option>
                <option value="Xbox Series X|S">Xbox Series X|S</option>
                <option value="Xbox One">Xbox One</option>
              </select>
              <textarea
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                rows="3"
                placeholder="Kısa biyografi..."
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
              />
              <button className="bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2.5 rounded-lg text-sm">
                Değişiklikleri Kaydet
              </button>
            </form>
          </div>
        )}

        {/* ADMIN PANEL */}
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
                    placeholder="Lobi ID / Şifre (Onaylananlara görünür)"
                    value={tourLobby}
                    onChange={(e) => setTourLobby(e.target.value)}
                  />
                  <button className="md:col-span-2 bg-[#F2A900] text-[#0F1115] font-bold py-2 rounded-lg text-sm">
                    + Turnuva Oluştur
                  </button>
                </form>

                <div className="bg-[#1A1D24] border border-white/10 rounded-xl p-5 space-y-2">
                  <h3 className="font-bold mb-2">Turnuva Başvuruları</h3>
                  {registrations.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between bg-[#0F1115] p-3 rounded-lg gap-2 text-sm"
                    >
                      <div>
                        <b>{r.teamName}</b> ({r.captainTag}) →{" "}
                        {r.tournamentTitle}{" "}
                        <span className="text-xs text-gray-400">
                          [{r.status}]
                        </span>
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
                  {registrations.length === 0 && (
                    <div className="text-sm text-gray-400">Başvuru yok.</div>
                  )}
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
                  <input
                    className="w-full bg-[#0F1115] border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Kapak Görseli URL (opsiyonel)"
                    value={newsImg}
                    onChange={(e) => setNewsImg(e.target.value)}
                  />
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
                          {u.gamerTag} ({u.email})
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
                        src={
                          t.logoUrl ||
                          DEFAULT_AVATAR + encodeURIComponent(t.name)
                        }
                        alt=""
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                      <div>
                        <b>{t.name}</b> — Kaptan: {t.captainTag}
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
                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between bg-[#1A1D24] p-3 rounded-xl gap-2 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            u.avatarUrl ||
                            DEFAULT_AVATAR +
                              encodeURIComponent(u.gamerTag || "U")
                          }
                          alt=""
                          className="w-9 h-9 rounded-full object-cover"
                        />
                        <div>
                          <b>{u.gamerTag}</b> ({u.email}){" "}
                          {ut && (
                            <span className="text-xs text-[#F2A900]">
                              [{ut.name}]
                            </span>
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
