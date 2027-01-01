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
import { Shield, Users, LogOut, User, Upload, AlertTriangle } from "lucide-react";
import { auth, db, ADMIN_EMAIL } from "./firebase";

const makeAvatar = (label = "PK") =>
  `https://ui-avatars.com/api/?background=1A1D24&color=F2A900&bold=true&name=${encodeURIComponent(
    (label || "PK").slice(0, 16)
  )}`;

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Geçerli bir görsel seçin."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 360 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL("image/jpeg", 0.7);
        if (out.length > 800000) {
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

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gamerTag, setGamerTag] = useState("");
  const [authError, setAuthError] = useState("");

  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [tab, setTab] = useState("teams");
  const [notice, setNotice] = useState(null);

  const [teamName, setTeamName] = useState("");
  const [teamLogo, setTeamLogo] = useState("");
  const [profileTag, setProfileTag] = useState("");
  const [profileAvatar, setProfileAvatar] = useState("");
  const [profileBio, setProfileBio] = useState("");

  const notify = (msg, type = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 4500);
  };

  const resetLocalProfileState = () => {
    setProfileTag("");
    setProfileAvatar("");
    setProfileBio("");
    setTeamName("");
    setTeamLogo("");
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        resetLocalProfileState();
        setTab("auth");
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const u1 = onSnapshot(
      collection(db, "users"),
      (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => notify(`Kullanıcı okuma hatası: ${err.code}`, "err")
    );
    const u2 = onSnapshot(
      collection(db, "teams"),
      (s) => setTeams(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => notify(`Takım okuma hatası: ${err.code}`, "err")
    );
    return () => {
      u1();
      u2();
    };
  }, [user]);

  const profile = useMemo(
    () => users.find((u) => u.id === user?.uid) || null,
    [users, user]
  );

  useEffect(() => {
    if (!user) return;
    setProfileTag(profile?.gamerTag || `Oyuncu_${user.uid.slice(0, 5)}`);
    setProfileAvatar(profile?.avatarUrl || "");
    setProfileBio(profile?.bio || "");
  }, [user, profile]);

  const myTeam = useMemo(
    () => teams.find((t) => t.members?.includes(user?.uid)) || null,
    [teams, user]
  );

  const isAdmin =
    !!user?.email &&
    user.email.toLowerCase() === (ADMIN_EMAIL || "").toLowerCase();

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    resetLocalProfileState();
    try {
      if (authMode === "login") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await setDoc(doc(db, "users", cred.user.uid), {
          gamerTag: gamerTag.trim() || `Oyuncu_${cred.user.uid.slice(0, 5)}`,
          avatarUrl: "",
          bio: "PUBG Konsol oyuncusu.",
          teamId: null,
          banned: false,
        });
      }
      setEmail("");
      setPassword("");
      setGamerTag("");
      setTab("teams");
    } catch (err) {
      setAuthError(`${err.code || "hata"}: ${err.message}`);
    }
  };

  const handleLogout = async () => {
    resetLocalProfileState();
    setUsers([]);
    setTeams([]);
    await signOut(auth);
  };

  const createTeam = async (e) => {
    e.preventDefault();
    if (!user) return notify("Önce giriş yapın.", "err");
    if (myTeam) return notify("Zaten bir takımdasınız (max 1 takım).", "err");
    if (!teamName.trim()) return;

    try {
      const capTag = profileTag.trim() || `Oyuncu_${user.uid.slice(0, 5)}`;
      const ref = await addDoc(collection(db, "teams"), {
        name: teamName.trim(),
        logoUrl: teamLogo,
        captainId: user.uid,
        captainTag: capTag,
        members: [user.uid],
        createdAt: Date.now(),
      });
      await setDoc(
        doc(db, "users", user.uid),
        { gamerTag: capTag, teamId: ref.id },
        { merge: true }
      );
      setTeamName("");
      setTeamLogo("");
      setTab("myteam");
      notify("Takım kuruldu.");
    } catch (err) {
      notify(`Takım kurulamadı (${err.code || "hata"}): ${err.message}`, "err");
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    try {
      await setDoc(
        doc(db, "users", user.uid),
        {
          gamerTag: profileTag.trim() || `Oyuncu_${user.uid.slice(0, 5)}`,
          avatarUrl: profileAvatar,
          bio: profileBio.trim(),
        },
        { merge: true }
      );
      notify("Profil kaydedildi.");
    } catch (err) {
      notify(`Profil kaydedilemedi (${err.code || "hata"})`, "err");
    }
  };

  const leaveTeam = async () => {
    if (!user || !myTeam) return;
    try {
      if (myTeam.captainId === user.uid) {
        await deleteDoc(doc(db, "teams", myTeam.id));
      } else {
        await updateDoc(doc(db, "teams", myTeam.id), {
          members: arrayRemove(user.uid),
        });
      }
      await setDoc(doc(db, "users", user.uid), { teamId: null }, { merge: true });
      setTab("teams");
      notify("Takımdan çıkıldı.");
    } catch (err) {
      notify(`Çıkış hatası (${err.code || "hata"})`, "err");
    }
  };

  if (authLoading) {
    return <div className="min-h-screen bg-[#0F1115] text-[#F2A900] p-8">Yükleniyor...</div>;
  }

  return (
    <div className="min-h-screen bg-[#0F1115] text-gray-100">
      <header className="border-b border-white/10 bg-[#1A1D24] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-[#F2A900]">PUBG KONSOL</div>
        <div className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              <button onClick={() => setTab("teams")} className="px-3 py-1.5 rounded bg-white/10">
                Takımlar
              </button>
              {myTeam && (
                <button onClick={() => setTab("myteam")} className="px-3 py-1.5 rounded bg-white/10">
                  Takımım
                </button>
              )}
              <button onClick={() => setTab("profile")} className="px-3 py-1.5 rounded bg-[#F2A900] text-[#0F1115] font-bold">
                {profileTag || "Profil"}
              </button>
              {isAdmin && <span className="text-xs text-red-400 font-bold">ADMIN</span>}
              <button onClick={handleLogout} className="p-1.5 text-gray-300" title="Çıkış">
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button onClick={() => setTab("auth")} className="px-3 py-1.5 rounded bg-[#F2A900] text-[#0F1115] font-bold">
              Giriş / Kayıt
            </button>
          )}
        </div>
      </header>

      {notice && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl text-sm font-semibold ${
            notice.type === "err" ? "bg-red-600 text-white" : "bg-[#F2A900] text-[#0F1115]"
          }`}
        >
          {notice.msg}
        </div>
      )}

      <main className="max-w-4xl mx-auto p-5 space-y-6">
        {(!user || tab === "auth") && !user && (
          <form onSubmit={handleAuth} className="max-w-md mx-auto bg-[#1A1D24] p-6 rounded-2xl space-y-3 border border-white/10">
            <h2 className="text-lg font-bold">{authMode === "login" ? "Giriş" : "Kayıt"}</h2>
            {authError && (
              <div className="bg-red-500/20 text-red-200 text-xs p-3 rounded flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {authError}
              </div>
            )}
            {authMode === "register" && (
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                placeholder="Oyuncu Adı"
                value={gamerTag}
                onChange={(e) => setGamerTag(e.target.value)}
                required
              />
            )}
            <input
              type="email"
              className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
              placeholder="E-posta"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
              placeholder="Şifre"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button className="w-full bg-[#F2A900] text-[#0F1115] font-bold py-2 rounded">
              {authMode === "login" ? "Giriş Yap" : "Kayıt Ol"}
            </button>
            <button
              type="button"
              onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
              className="w-full text-xs text-gray-400"
            >
              {authMode === "login" ? "Hesap aç" : "Girişe dön"}
            </button>
          </form>
        )}

        {user && tab === "teams" && (
          <div className="space-y-4">
            {!myTeam && (
              <form onSubmit={createTeam} className="bg-[#1A1D24] p-4 rounded-2xl border border-[#F2A900]/30 flex flex-wrap gap-3">
                <input
                  className="flex-1 min-w-[180px] bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
                  placeholder="Takım Adı"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  required
                />
                <label className="flex items-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded px-3 py-2 text-sm cursor-pointer">
                  <Upload className="w-4 h-4 text-[#F2A900]" />
                  <span>{teamLogo ? "Logo Hazır" : "Logo Yükle"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      try {
                        setTeamLogo(await fileToDataUrl(e.target.files?.[0]));
                      } catch (err) {
                        notify(err.message, "err");
                      }
                    }}
                  />
                </label>
                <button className="bg-[#F2A900] text-[#0F1115] font-bold px-4 py-2 rounded text-sm">
                  Takım Kur
                </button>
              </form>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              {teams.map((t) => (
                <div key={t.id} className="bg-[#1A1D24] p-4 rounded-xl border border-white/10 flex items-center gap-3">
                  <img src={t.logoUrl || makeAvatar(t.name)} alt="" className="w-12 h-12 rounded-lg object-cover" />
                  <div>
                    <div className="font-bold">{t.name}</div>
                    <div className="text-xs text-gray-400">Kaptan: {t.captainTag}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {user && tab === "myteam" && myTeam && (
          <div className="bg-[#1A1D24] p-6 rounded-2xl border border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img src={myTeam.logoUrl || makeAvatar(myTeam.name)} alt="" className="w-16 h-16 rounded-xl object-cover" />
              <div>
                <h2 className="text-xl font-black">{myTeam.name}</h2>
                <div className="text-xs text-gray-400">{(myTeam.members || []).length} üye</div>
              </div>
            </div>
            <button onClick={leaveTeam} className="bg-red-600/20 text-red-300 px-4 py-2 rounded text-sm font-semibold">
              {myTeam.captainId === user.uid ? "Takımı Dağıt" : "Ayrıl"}
            </button>
          </div>
        )}

        {user && tab === "profile" && (
          <form onSubmit={saveProfile} className="max-w-lg mx-auto bg-[#1A1D24] p-6 rounded-2xl border border-white/10 space-y-3">
            <div className="flex items-center gap-4">
              <img src={profileAvatar || makeAvatar(profileTag)} alt="" className="w-16 h-16 rounded-full object-cover border border-[#F2A900]" />
              <label className="flex items-center gap-2 bg-[#0F1115] border border-dashed border-white/20 rounded px-3 py-2 text-sm cursor-pointer">
                <Upload className="w-4 h-4 text-[#F2A900]" /> Fotoğraf Yükle
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    try {
                      setProfileAvatar(await fileToDataUrl(e.target.files?.[0]));
                    } catch (err) {
                      notify(err.message, "err");
                    }
                  }}
                />
              </label>
            </div>
            <input
              className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
              value={profileTag}
              onChange={(e) => setProfileTag(e.target.value)}
              placeholder="Oyuncu Adı"
            />
            <textarea
              className="w-full bg-[#0F1115] border border-white/10 rounded px-3 py-2 text-sm"
              rows="3"
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              placeholder="Biyografi"
            />
            <button className="bg-[#F2A900] text-[#0F1115] font-bold px-5 py-2 rounded text-sm">
              Kaydet
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
