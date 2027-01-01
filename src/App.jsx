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
  const [invites, setInvites] = useState([]);
  const [news, setNews] = useState([]);
  const [rules, setRules] = useState([]);
  const [homeSlides, setHomeSlides] = useState([]);
  const [globalMessages, setGlobalMessages] = useState([]);
  const [teamMessages, setTeamMessages] = useState([]);
  const [dmMessages, setDmMessages] = useState([]);
  const [deletedUsersMap, setDeletedUsersMap] = useState({});
  const [collectionsReady, setCollectionsReady] = useState(false);

  const [homeConfig, setHomeConfig
