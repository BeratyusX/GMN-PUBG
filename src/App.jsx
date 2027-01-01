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
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt ||
