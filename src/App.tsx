import React, { useState, useEffect, useRef } from 'react';
import {
  Wallet,
  QrCode,
  Scan,
  RefreshCw,
  History,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Wifi,
  WifiOff,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Settings,
  Moon,
  Sun,
  Headphones,
  Building2,
  User,
  Lock,
  LogOut,
  Trash2,
  ChevronDown,
  Image as ImageIcon,
  Search,
  FileText,
  CheckCircle2,
  Eye,
  EyeOff
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';

// --- Types ---
interface Token {
  id: string;
  amount: number;
  senderId: string;
  receiverId?: string;
  timestamp: number;
  expiryTimestamp: number;
  signature: string;
}

interface Transaction {
  id: string;
  type: 'sent' | 'received' | 'preload';
  amount: number;
  timestamp: number;
  status: 'offline' | 'synced' | 'failed';
}

interface BankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  cardLast4: string;
  isPrimary: boolean;
}

interface UserProfile {
  name: string;
  pin: string;
  age?: string;
  gender?: string;
  photo?: string;
}

// --- Auth Hook ---
const useAuth = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('authToken'));
  const [user, setUser] = useState<any>(JSON.parse(localStorage.getItem('authUser') || 'null'));

  const login = (newToken: string, userData: any) => {
    localStorage.setItem('authToken', newToken);
    localStorage.setItem('authUser', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    setToken(null);
    setUser(null);
  };

  return { token, user, login, logout };
};
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function App() {
  const { token, user: authUser, login, logout } = useAuth();

  // App State
  const [onlineBalance, setOnlineBalance] = useState<number>(0);
  const [offlineBalance, setOfflineBalance] = useState<number>(0);
  const [pendingTokens, setPendingTokens] = useState<Token[]>([]); // Tokens I received but haven't synced
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile>({ name: 'User', pin: '****' });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isLoaded, setIsLoaded] = useState(false);

  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [showBankSelection, setShowBankSelection] = useState(false);
  const qrFileInputRef = useRef<HTMLInputElement>(null);
  const payQrFileInputRef = useRef<HTMLInputElement>(null);

  // UI State
  const [activeTab, setActiveTab] = useState<'wallet' | 'pay' | 'receive' | 'history' | 'settings'>('wallet');
  const [payAmount, setPayAmount] = useState<string>('');
  const [preloadAmount, setPreloadAmount] = useState<string>('500');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') as 'light' | 'dark' || 'light';
    }
    return 'light';
  });
  const [generatedToken, setGeneratedToken] = useState<Token | null>(null);
  const [receivedToken, setReceivedToken] = useState<Token | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isScanningPay, setIsScanningPay] = useState(false);
  const [payReceiverId, setPayReceiverId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [addingBank, setAddingBank] = useState(false);
  const [editingPin, setEditingPin] = useState(false);
  const [verifyingOldPin, setVerifyingOldPin] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [verifyingPreloadPin, setVerifyingPreloadPin] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [showFullImage, setShowFullImage] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [tempProfileName, setTempProfileName] = useState('');
  const [tempAge, setTempAge] = useState('');
  const [tempGender, setTempGender] = useState('');
  const [tempPhoto, setTempPhoto] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };
  const [tempBankName, setTempBankName] = useState('');
  const [tempAccNum, setTempAccNum] = useState('');
  const [tempIfsc, setTempIfsc] = useState('');
  const [tempCardLast4, setTempCardLast4] = useState('');
  const [tempPin, setTempPin] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showStatementOptions, setShowStatementOptions] = useState(false);
  const [statementRange, setStatementRange] = useState('30');
  const [oldPinInput, setOldPinInput] = useState('');

  // Load data from localStorage and Backend
  useEffect(() => {
    const fetchInitialData = async () => {
      // Offline data from local storage
      const savedOfflineBalance = localStorage.getItem('offlineBalance');
      const savedPendingTokens = localStorage.getItem('pendingTokens');
      const savedTransactions = localStorage.getItem('transactions');

      const CURRENT_USER_ID = authUser?.id || '';
      if (!CURRENT_USER_ID) return;

      if (savedOfflineBalance) setOfflineBalance(Number(savedOfflineBalance));
      if (savedPendingTokens) setPendingTokens(JSON.parse(savedPendingTokens));
      if (savedTransactions) setTransactions(JSON.parse(savedTransactions));

      // Online data from backend
      try {
        const headers = { 'Authorization': `Bearer ${token}` };
        const [balanceRes, profileRes, banksRes, txsRes] = await Promise.all([
          fetch(`/api/balance/${CURRENT_USER_ID}`, { headers }),
          fetch(`/api/profile/${CURRENT_USER_ID}`, { headers }),
          fetch(`/api/bank-accounts/${CURRENT_USER_ID}`, { headers }),
          fetch(`/api/transactions/${CURRENT_USER_ID}`, { headers })
        ]);

        const balanceData = await balanceRes.json();
        const profileData = await profileRes.json();
        const banksData = await banksRes.json();
        const txsData = await txsRes.json();

        setOnlineBalance(balanceData.balance);

        // Merge profile data but preserve local PIN if it exists for offline use
        const localProfile = JSON.parse(localStorage.getItem('userProfile') || '{}');
        setUserProfile({
          name: profileData.name,
          pin: localProfile.pin || profileData.pin, // Use local PIN for offline verification
          age: profileData.age,
          gender: profileData.gender,
          photo: profileData.photo
        });
        setBankAccounts(banksData);

        // Merge backend transactions with local ones, avoiding duplicates
        setTransactions(prev => {
          const localIds = new Set(prev.map(t => t.id));
          const newTxs = txsData.filter((t: any) => !localIds.has(t.id));
          return [...newTxs, ...prev].sort((a, b) => b.timestamp - a.timestamp);
        });
      } catch (e) {
        console.error("Backend fetch failed, using local fallbacks");
        const savedBankAccounts = localStorage.getItem('bankAccounts');
        const savedProfile = localStorage.getItem('userProfile');
        if (savedBankAccounts) setBankAccounts(JSON.parse(savedBankAccounts));
        if (savedProfile) setUserProfile(JSON.parse(savedProfile));
      }
      setIsLoaded(true);
    };

    fetchInitialData();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (token) fetchOnlineBalance();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [token]);

  // Persist data to localStorage and handle theme
  useEffect(() => {
    if (!isLoaded) return;

    localStorage.setItem('offlineBalance', offlineBalance.toString());
    localStorage.setItem('pendingTokens', JSON.stringify(pendingTokens));
    localStorage.setItem('transactions', JSON.stringify(transactions));
    localStorage.setItem('bankAccounts', JSON.stringify(bankAccounts));
    localStorage.setItem('userProfile', JSON.stringify(userProfile));
    localStorage.setItem('theme', theme);

    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [offlineBalance, pendingTokens, transactions, bankAccounts, userProfile, theme, isLoaded]);

  // Auto-start scanner for Receive tab
  useEffect(() => {
    let scanner: Html5QrcodeScanner | null = null;
    if (activeTab === 'receive' && !receivedToken) {
      setIsScanning(true);
      const timer = setTimeout(() => {
        const scannerElement = document.getElementById('reader');
        if (scannerElement) {
          scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }, false);
          scanner.render(handleScanSuccess, (err) => { });
        }
      }, 300);
      return () => {
        if (scanner) {
          scanner.clear().catch(err => console.error("Failed to clear scanner", err));
        }
        clearTimeout(timer);
      };
    }
  }, [activeTab, receivedToken]);

  const fetchOnlineBalance = async () => {
    if (!authUser?.id || !token) return;
    try {
      const res = await fetch(`/api/balance/${authUser.id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setOnlineBalance(data.balance);
    } catch (e) {
      console.error("Failed to fetch balance", e);
    }
  };

  const handlePreload = async () => {
    const amount = Number(preloadAmount);
    if (isNaN(amount) || amount <= 0) return alert("Please enter a valid amount");
    if (onlineBalance < amount) {
      alert("Insufficient balance");
      return;
    }
    if (bankAccounts.length === 0) return alert("Please add a bank account in Settings first");

    if (bankAccounts.length > 1) {
      setShowBankSelection(true);
    } else {
      setSelectedBankId(bankAccounts[0].id);
      setVerifyingPreloadPin(true);
      setPinInput('');
    }
  };

  const downloadStatement = () => {
    const range = Number(statementRange);
    const now = Date.now();
    const filtered = transactions.filter(tx => (now - tx.timestamp) <= (range * 24 * 60 * 60 * 1000));

    if (filtered.length === 0) {
      alert("No transactions found for the selected period.");
      return;
    }

    const headers = "ID,Type,Amount,Date,Status\n";
    const rows = filtered.map(tx =>
      `${tx.id},${tx.type},${tx.amount},${new Date(tx.timestamp).toLocaleString()},${tx.status}`
    ).join("\n");

    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', `statement_${range}days.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, _elementId: string = "reader") => {
    const file = e.target.files?.[0];
    if (!file) return;

    let decoded: string | null = null;

    try {
      const img = new Image();
      const imageUrl = URL.createObjectURL(file);

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = imageUrl;
      });

      console.log(`QR scan: image loaded ${img.width}x${img.height}, type: ${file.type}`);

      // Helper: draw image to canvas at given size and return ImageData
      const getImageData = (w: number, h: number) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return ctx.getImageData(0, 0, w, h);
      };

      // Helper: apply grayscale + threshold binarization for better QR detection
      const binarize = (data: ImageData, threshold: number = 128): ImageData => {
        const d = new Uint8ClampedArray(data.data);
        for (let i = 0; i < d.length; i += 4) {
          const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
          const val = gray < threshold ? 0 : 255;
          d[i] = d[i + 1] = d[i + 2] = val;
        }
        return new ImageData(d, data.width, data.height);
      };

      const sizes = [
        { w: img.width, h: img.height },
        { w: 600, h: Math.round(600 * img.height / Math.max(img.width, 1)) },
        { w: 400, h: Math.round(400 * img.height / Math.max(img.width, 1)) },
      ];

      // Try: raw → binarized(128) → binarized(100) → binarized(160)
      outer:
      for (const size of sizes) {
        if (size.w <= 0 || size.h <= 0) continue;
        const raw = getImageData(size.w, size.h);

        const attempts = [
          raw,
          binarize(raw, 128),
          binarize(raw, 100),
          binarize(raw, 160),
        ];

        for (const imgData of attempts) {
          const code = jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (code && code.data) {
            decoded = code.data;
            console.log(`QR decoded at ${size.w}x${size.h}:`, decoded);
            break outer;
          }
        }
      }
      URL.revokeObjectURL(imageUrl);
    } catch (err) {
      console.warn("jsQR attempt failed:", err);
    }

    // --- Fallback: html5-qrcode ---
    if (!decoded) {
      try {
        const tempId = `temp-qr-${Date.now()}`;
        const tempDiv = document.createElement('div');
        tempDiv.id = tempId;
        tempDiv.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:600px;height:600px;';
        document.body.appendChild(tempDiv);
        const scanner = new Html5Qrcode(tempId);
        decoded = await scanner.scanFile(file, true);
        console.log("QR decoded (html5-qrcode):", decoded);
        try { await scanner.clear(); } catch (_) { }
        try { document.body.removeChild(tempDiv); } catch (_) { }
      } catch (err) {
        console.warn("html5-qrcode fallback failed:", err);
      }
    }

    if (decoded) {
      handleScanSuccess(decoded);
    } else {
      alert("Could not detect a QR code.\n\nTips:\n• Crop the image so the QR code fills most of the frame\n• Ensure the image is clear and not blurry\n• Try taking a fresh screenshot");
    }
    e.target.value = '';
  };

  const confirmPreload = async () => {
    if (pinInput !== userProfile.pin) {
      alert("Incorrect PIN");
      setPinInput('');
      return;
    }

    const amount = Number(preloadAmount);
    try {
      const res = await fetch('/api/preload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ userId: CURRENT_USER_ID, amount })
      });
      const data = await res.json();
      if (data.success) {
        setOfflineBalance(prev => prev + amount);
        setOnlineBalance(data.newBalance);

        // Record preload transaction
        const newTx: Transaction = {
          id: 'PRE-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
          type: 'preload',
          amount,
          timestamp: Date.now(),
          status: 'synced'
        };
        setTransactions(prev => [newTx, ...prev]);

        const selectedBank = bankAccounts.find(b => b.id === selectedBankId);
        alert(`Preloaded ${formatCurrency(amount)} from ${selectedBank?.bankName || 'bank account'} to offline vault!`);
        setPreloadAmount('');
        setVerifyingPreloadPin(false);
        setPinInput('');
        setSelectedBankId(null);
      } else {
        alert(data.error || "Preload failed");
      }
    } catch (e) {
      alert("Preload failed. Check connection.");
    }
  };

  const handleDeposit = async () => {
    const amountStr = prompt("Enter amount to deposit into bank account:");
    if (!amountStr) return;
    const amount = Number(amountStr);
    if (isNaN(amount) || amount <= 0) return alert("Invalid amount");

    try {
      const res = await fetch('/api/deposit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ userId: CURRENT_USER_ID, amount })
      });
      const data = await res.json();
      if (data.success) {
        setOnlineBalance(data.newBalance);
        alert(`Successfully deposited ${formatCurrency(amount)}!`);
      }
    } catch (e) {
      alert("Deposit failed. Check connection.");
    }
  };

  const handleGenerateToken = () => {
    const amount = Number(payAmount);
    if (isNaN(amount) || amount <= 0) return alert("Invalid amount");

    if (amount > offlineBalance) {
      // Record a failed attempt in history
      const failedTx: Transaction = {
        id: 'FAIL-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
        type: 'sent',
        amount,
        timestamp: Date.now(),
        status: 'failed'
      };
      setTransactions(prev => [failedTx, ...prev]);
      setPayError("Insufficient balance");
      return;
    }

    setPayError(null);
    setVerifyingPin(true);
  };

  const confirmPayment = () => {
    if (pinInput !== userProfile.pin) {
      alert("Incorrect PIN");
      setPinInput('');
      return;
    }

    const amount = Number(payAmount);
    const newToken: Token = {
      id: 'PAY-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
      amount,
      senderId: CURRENT_USER_ID,
      receiverId: payReceiverId || undefined,
      timestamp: Date.now(),
      expiryTimestamp: Date.now() + (7 * 24 * 60 * 60 * 1000),
      signature: 'pay_sig_' + Math.random().toString(36).substr(2, 8)
    };

    setGeneratedToken(newToken);
    setOfflineBalance(prev => prev - amount);
    setTransactions(prev => [{
      id: newToken.id,
      type: 'sent',
      amount,
      timestamp: newToken.timestamp,
      status: 'offline'
    }, ...prev]);
    setPayAmount('');
    setPinInput('');
    setVerifyingPin(false);
    setPayReceiverId(null);
    setIsScanningPay(false);
  };

  const handleScanSuccess = (decodedText: string) => {
    if (!decodedText) return;
    console.log("QR Decoded:", decodedText);

    try {
      // Check if it's a UPI-like URI or a raw token
      if (decodedText.startsWith('upi://pay')) {
        const url = new URL(decodedText);
        const pa = url.searchParams.get('pa');
        if (pa) {
          const receiverId = pa.split('@')[0];
          if (activeTab === 'pay') {
            setPayReceiverId(receiverId);
            setIsScanningPay(false);
          }
          return;
        }
      }

      const token: Token = JSON.parse(decodedText);
      if (token.senderId === CURRENT_USER_ID) {
        alert("Cannot receive your own token");
        return;
      }

      setPendingTokens(prev => [...prev, token]);
      setOfflineBalance(prev => prev + token.amount);
      setTransactions(prev => [{
        id: token.id,
        type: 'received',
        amount: token.amount,
        timestamp: Date.now(),
        status: 'offline'
      }, ...prev]);

      setReceivedToken(token);
      setIsScanning(false);
    } catch (e) {
      // Fallback for raw text in pay mode
      if (activeTab === 'pay') {
        setPayReceiverId(decodedText);
        setIsScanningPay(false);
      } else {
        alert("Invalid QR code");
      }
    }
  };

  const handleSync = async () => {
    if (!isOnline) return alert("No internet connection to sync");
    if (pendingTokens.length === 0) return alert("No tokens to sync");

    setSyncing(true);
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ tokens: pendingTokens, receiverId: CURRENT_USER_ID })
      });
      const data = await res.json();
      if (data.success) {
        setPendingTokens([]);
        setTransactions(prev => prev.map(tx => ({ ...tx, status: 'synced' })));
        fetchOnlineBalance();
        alert(`Synced ${formatCurrency(data.totalSynced)} to your bank account!`);
      }
    } catch (e) {
      alert("Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  // --- Login/Register screen ---
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPw, setAuthShowPw] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const handleAuth = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch(`/api/auth/${authMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: authUsername, password: authPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Something went wrong');
      login(data.token, data.user);
    } catch (e: any) {
      setAuthError(e.message);
    } finally {
      setAuthLoading(false);
    }
  };

  if (!token) {
    return (
      <div className={cn(
        "min-h-screen flex items-center justify-center font-sans p-6",
        "bg-gradient-to-br from-[#0A0A0A] via-[#111] to-[#1a1a0a]"
      )}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          {/* Logo */}
          <div className="flex flex-col items-center mb-10">
            <div className="w-16 h-16 rounded-2xl bg-[#5A5A40] flex items-center justify-center mb-4 shadow-2xl">
              <Wallet size={30} className="text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">OfflinePay</h1>
            <p className="text-white/40 text-sm mt-1">Your secure offline wallet</p>
          </div>

          {/* Card */}
          <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-xl">
            {/* Tabs */}
            <div className="flex rounded-xl overflow-hidden border border-white/10 mb-6">
              <button
                onClick={() => { setAuthMode('login'); setAuthError(''); }}
                className={cn(
                  "flex-1 py-2.5 text-sm font-bold transition-all",
                  authMode === 'login' ? "bg-white text-black" : "text-white/40 hover:text-white/70"
                )}
              >Sign In</button>
              <button
                onClick={() => { setAuthMode('register'); setAuthError(''); }}
                className={cn(
                  "flex-1 py-2.5 text-sm font-bold transition-all",
                  authMode === 'register' ? "bg-white text-black" : "text-white/40 hover:text-white/70"
                )}
              >Create Account</button>
            </div>

            <div className="space-y-4">
              {/* Username */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-bold tracking-widest text-white/40">Username</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={16} />
                  <input
                    type="text"
                    value={authUsername}
                    onChange={e => setAuthUsername(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAuth()}
                    placeholder="Enter username"
                    className="w-full bg-white/10 text-white placeholder-white/30 rounded-xl py-3 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-white/20 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-bold tracking-widest text-white/40">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={16} />
                  <input
                    type={authShowPw ? 'text' : 'password'}
                    value={authPassword}
                    onChange={e => setAuthPassword(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAuth()}
                    placeholder="Enter password"
                    className="w-full bg-white/10 text-white placeholder-white/30 rounded-xl py-3 pl-10 pr-10 text-sm outline-none focus:ring-2 focus:ring-white/20 transition-all"
                  />
                  <button
                    onClick={() => setAuthShowPw(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                  >
                    {authShowPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Error */}
              {authError && (
                <motion.p
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-400 text-xs font-medium bg-red-500/10 px-3 py-2 rounded-xl"
                >
                  {authError}
                </motion.p>
              )}

              {/* Submit */}
              <button
                onClick={handleAuth}
                disabled={authLoading || !authUsername || !authPassword}
                className="w-full py-3.5 rounded-xl bg-[#5A5A40] hover:bg-[#6a6a50] text-white font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
              >
                {authLoading ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  authMode === 'login' ? 'Sign In' : 'Create Account'
                )}
              </button>
            </div>

            <p className="text-center text-[10px] text-white/20 mt-6">
              {authMode === 'login' ? "Don't have an account? " : "Already have an account? "}
              <button
                onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError(''); }}
                className="text-white/40 hover:text-white/70 underline transition-colors"
              >
                {authMode === 'login' ? 'Create one' : 'Sign in'}
              </button>
            </p>
          </div>

          <p className="text-center text-[10px] text-white/20 mt-6">
            Secured with JWT • AES-256 encryption
          </p>
        </motion.div>
      </div>
    );
  }

  // Derive CURRENT_USER_ID from authenticated user
  const CURRENT_USER_ID = authUser?.id || '';

  return (
    <div className={cn(
      "min-h-screen font-sans selection:bg-[#5A5A40] selection:text-white transition-colors duration-300",
      theme === 'dark' ? "bg-[#0A0A0A] text-[#F5F5F0]" : "bg-[#F5F5F0] text-[#141414]"
    )}>
      {/* Header */}
      <header className={cn(
        "sticky top-0 z-50 backdrop-blur-md border-b px-6 py-4 flex items-center justify-between transition-colors",
        theme === 'dark' ? "bg-black/80 border-white/10" : "bg-white/80 border-[#141414]/5"
      )}>
        <div className="flex items-center gap-3">
          {activeTab !== 'receive' && (
            <>
              {userProfile.photo ? (
                <img
                  src={userProfile.photo}
                  alt=""
                  onClick={() => setShowFullImage(true)}
                  className="w-10 h-10 rounded-full object-cover border border-[#5A5A40] cursor-pointer"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                  theme === 'dark' ? "bg-[#F5F5F0] text-[#141414]" : "bg-[#141414] text-white"
                )}>
                  <User size={20} />
                </div>
              )}
              <div className="flex flex-col">
                <h1 className="text-sm font-bold tracking-tight leading-none">{userProfile.name}</h1>
                <p className="text-[10px] opacity-40 mt-0.5">Offline Wallet</p>
              </div>
            </>
          )}
          {activeTab === 'receive' && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('wallet')}
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                  theme === 'dark' ? "bg-white/10 text-white" : "bg-black/5 text-[#141414]"
                )}
              >
                <ChevronRight size={20} className="rotate-180" />
              </button>
              <h1 className="text-xl font-semibold tracking-tight">Receive</h1>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-md mx-auto p-6 pb-32">
        <AnimatePresence mode="wait">
          {activeTab === 'wallet' && (
            <motion.div
              key="wallet"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {/* Balance Card */}
              <div className={cn(
                "rounded-[32px] p-8 shadow-2xl relative overflow-hidden transition-colors",
                theme === 'dark' ? "bg-white text-[#141414]" : "bg-[#141414] text-white"
              )}>
                <div className="absolute top-0 right-0 w-32 h-32 bg-black/5 rounded-full -mr-16 -mt-16 blur-3xl" />
                <div className="relative z-10">
                  <p className={cn(
                    "text-sm font-medium uppercase tracking-wider mb-1",
                    theme === 'dark' ? "text-[#141414]/60" : "text-white/60"
                  )}>Total Balance</p>
                  <h2 className="text-5xl font-light tracking-tighter mb-8">
                    {formatCurrency(onlineBalance + offlineBalance)}
                  </h2>

                  <div className="grid grid-cols-2 gap-4">
                    <div className={cn(
                      "rounded-2xl p-4 transition-colors",
                      theme === 'dark' ? "bg-black/5" : "bg-white/10"
                    )}>
                      <p className={cn(
                        "text-[10px] uppercase font-bold tracking-widest mb-1",
                        theme === 'dark' ? "text-[#141414]/40" : "text-white/40"
                      )}>Bank (Online)</p>
                      <p className="text-xl font-medium">{formatCurrency(onlineBalance)}</p>
                    </div>
                    <div className={cn(
                      "rounded-2xl p-4 border transition-colors",
                      theme === 'dark' ? "bg-black/5 border-black/10" : "bg-white/10 border-white/20"
                    )}>
                      <p className={cn(
                        "text-[10px] uppercase font-bold tracking-widest mb-1",
                        theme === 'dark' ? "text-[#141414]/40" : "text-white/40"
                      )}>Vault (Offline)</p>
                      <p className="text-xl font-medium">{formatCurrency(offlineBalance)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setActiveTab('pay')}
                  className={cn(
                    "border rounded-2xl p-6 flex flex-col items-center gap-3 transition-all group",
                    theme === 'dark' ? "bg-white/5 border-white/10 hover:bg-white text-white hover:text-black" : "bg-white border-[#141414]/5 hover:bg-[#141414] text-black hover:text-white"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center transition-colors",
                    theme === 'dark' ? "bg-white/10 group-hover:bg-black/5" : "bg-[#F5F5F0] group-hover:bg-white/10"
                  )}>
                    <QrCode size={24} />
                  </div>
                  <span className="font-semibold">Pay</span>
                </button>
                <button
                  onClick={() => setActiveTab('receive')}
                  className={cn(
                    "border rounded-2xl p-6 flex flex-col items-center gap-3 transition-all group",
                    theme === 'dark' ? "bg-white/5 border-white/10 hover:bg-white text-white hover:text-black" : "bg-white border-[#141414]/5 hover:bg-[#141414] text-black hover:text-white"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center transition-colors",
                    theme === 'dark' ? "bg-white/10 group-hover:bg-black/5" : "bg-[#F5F5F0] group-hover:bg-white/10"
                  )}>
                    <Scan size={24} />
                  </div>
                  <span className="font-semibold">Receive</span>
                </button>
              </div>

              {/* Preload Section */}
              <div className={cn(
                "border rounded-2xl p-6 transition-colors",
                theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
              )}>
                {!verifyingPreloadPin ? (
                  <>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold">Offline Preload</h3>
                      <ShieldCheck size={18} className="text-[#5A5A40]" />
                    </div>
                    <p className={cn(
                      "text-sm mb-6",
                      theme === 'dark' ? "text-[#F5F5F0]/60" : "text-[#141414]/60"
                    )}>
                      Move funds from your bank to your offline vault for secure payments without internet.
                    </p>

                    <div className="flex gap-2 mb-4">
                      <div className="relative flex-1">
                        <span className={cn(
                          "absolute left-3 top-1/2 -translate-y-1/2 font-medium",
                          theme === 'dark' ? "text-white/40" : "text-black/40"
                        )}>₹</span>
                        <input
                          type="number"
                          value={preloadAmount}
                          onChange={(e) => setPreloadAmount(e.target.value)}
                          placeholder="Enter amount"
                          className={cn(
                            "w-full rounded-xl py-3 pl-8 pr-4 text-sm font-medium focus:ring-2 outline-none transition-colors",
                            theme === 'dark' ? "bg-white/10 border-white/10 text-white focus:ring-white/20" : "bg-[#F5F5F0] border-[#141414]/10 text-black focus:ring-black/10"
                          )}
                        />
                      </div>
                      <button
                        onClick={handlePreload}
                        disabled={!isOnline}
                        className={cn(
                          "px-6 py-3 rounded-xl flex items-center justify-center gap-2 font-bold transition-all disabled:opacity-50",
                          theme === 'dark' ? "bg-white text-black hover:bg-white/90" : "bg-[#141414] text-white hover:bg-[#141414]/90"
                        )}
                      >
                        <Plus size={18} />
                        Preload
                      </button>
                    </div>

                    {showBankSelection && (
                      <div className="mt-4 space-y-2">
                        <p className="text-[10px] uppercase font-bold tracking-widest opacity-40">Select Bank Account</p>
                        <div className="grid grid-cols-1 gap-2">
                          {bankAccounts.map(acc => (
                            <button
                              key={acc.id}
                              onClick={() => {
                                setSelectedBankId(acc.id);
                                setShowBankSelection(false);
                                setVerifyingPreloadPin(true);
                                setPinInput('');
                              }}
                              className={cn(
                                "p-3 rounded-xl border text-left flex items-center justify-between transition-all",
                                theme === 'dark' ? "bg-white/5 border-white/10 hover:bg-white/10" : "bg-white border-black/5 hover:bg-black/5"
                              )}
                            >
                              <div>
                                <p className="text-sm font-bold">{acc.bankName}</p>
                                <p className="text-[10px] opacity-40">****{acc.accountNumber.slice(-4)}</p>
                              </div>
                              <ChevronRight size={16} className="opacity-20" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-4 text-center">
                    <h3 className="font-semibold">Verify PIN</h3>
                    <p className="text-xs opacity-60">Authorize preload of {formatCurrency(Number(preloadAmount))}</p>
                    <input
                      type="password"
                      maxLength={4}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                      className={cn(
                        "w-24 mx-auto text-center text-2xl tracking-[0.5em] py-2 rounded-xl outline-none focus:ring-2",
                        theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-[#F5F5F0] text-black focus:ring-black/10"
                      )}
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={confirmPreload}
                        className={cn(
                          "flex-1 py-2 rounded-xl font-bold text-sm",
                          theme === 'dark' ? "bg-white text-black" : "bg-[#141414] text-white"
                        )}
                      >
                        OK
                      </button>
                      <button
                        onClick={() => {
                          setVerifyingPreloadPin(false);
                          setPinInput('');
                        }}
                        className="flex-1 py-2 rounded-xl font-bold text-sm bg-black/10"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sync Section (Hidden if no tokens, but keeping logic for functionality) */}
              {pendingTokens.length > 0 && (
                <div className={cn(
                  "border rounded-2xl p-4 flex items-center justify-between transition-colors",
                  theme === 'dark' ? "bg-emerald-900/20 border-emerald-500/20" : "bg-emerald-50 border-emerald-100"
                )}>
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                      theme === 'dark' ? "bg-emerald-500/20 text-emerald-400" : "bg-emerald-100 text-emerald-600"
                    )}>
                      <RefreshCw className={cn(syncing && "animate-spin")} size={20} />
                    </div>
                    <div>
                      <p className={cn(
                        "text-sm font-semibold",
                        theme === 'dark' ? "text-emerald-400" : "text-emerald-900"
                      )}>{pendingTokens.length} Pending Tokens</p>
                    </div>
                  </div>
                  <button
                    disabled={!isOnline || syncing}
                    onClick={handleSync}
                    className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    Sync
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'pay' && (
            <motion.div
              key="pay"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <div className={cn(
                "rounded-[32px] p-8 border shadow-xl text-center transition-colors",
                theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
              )}>
                {!generatedToken ? (
                  <>
                    {!payReceiverId ? (
                      <div className="flex flex-col items-center">
                        <h2 className="text-2xl font-semibold mb-2">Pay Someone</h2>
                        <p className={cn(
                          "text-sm mb-8",
                          theme === 'dark' ? "text-white/60" : "text-[#141414]/60"
                        )}>Scan a receiver's QR code to start</p>

                        <div className={cn(
                          "aspect-video w-full rounded-2xl overflow-hidden relative mb-6 transition-colors",
                          theme === 'dark' ? "bg-white/10" : "bg-[#141414]"
                        )}>
                          {!isScanningPay ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4 text-center">
                              <Scan size={32} className="mb-2 opacity-50" />
                              <button
                                onClick={() => {
                                  setIsScanningPay(true);
                                  setTimeout(() => {
                                    const scanner = new Html5QrcodeScanner("pay-reader", { fps: 10, qrbox: 250 }, false);
                                    scanner.render(handleScanSuccess, (err) => { });
                                  }, 100);
                                }}
                                className={cn(
                                  "px-4 py-2 rounded-xl text-xs font-bold transition-all",
                                  theme === 'dark' ? "bg-white text-black" : "bg-white text-[#141414]"
                                )}
                              >
                                Open Scanner
                              </button>
                            </div>
                          ) : (
                            <div id="pay-reader" className="w-full h-full"></div>
                          )}
                        </div>

                        <div className="flex gap-2 mb-6">
                          <button
                            onClick={() => payQrFileInputRef.current?.click()}
                            className={cn(
                              "flex-1 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all",
                              theme === 'dark' ? "bg-white/10 text-white hover:bg-white/20" : "bg-black/5 text-black hover:bg-black/10"
                            )}
                          >
                            <ImageIcon size={14} />
                            Scan from Image
                          </button>
                          <input
                            type="file"
                            ref={payQrFileInputRef}
                            onChange={(e) => handleQrImageUpload(e, "pay-reader")}
                            accept="image/*"
                            className="hidden"
                          />
                        </div>

                        <button
                          onClick={() => setActiveTab('wallet')}
                          className="w-full py-3 rounded-xl font-bold text-sm bg-black/10 transition-all"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : !verifyingPin ? (
                      <>
                        <div className="flex items-center justify-center gap-3 mb-6">
                          {userProfile.photo ? (
                            <img src={userProfile.photo} className="w-12 h-12 rounded-full object-cover border-2 border-[#5A5A40]" alt="" referrerPolicy="no-referrer" />
                          ) : (
                            <div className={cn(
                              "w-12 h-12 rounded-full flex items-center justify-center transition-colors",
                              theme === 'dark' ? "bg-white/10" : "bg-black/5"
                            )}>
                              <User size={24} />
                            </div>
                          )}
                          <div className="text-left">
                            <p className="text-sm font-bold leading-none">{userProfile.name}</p>
                            <p className="text-[10px] opacity-40 uppercase tracking-widest mt-1">Paying: {payReceiverId}</p>
                          </div>
                        </div>
                        <h2 className="text-2xl font-semibold mb-2">Enter Amount</h2>
                        <p className={cn(
                          "text-sm mb-8",
                          theme === 'dark' ? "text-white/60" : "text-[#141414]/60"
                        )}>Enter amount to create an offline token</p>

                        <div className="relative mb-4">
                          <span className={cn(
                            "absolute left-4 top-1/2 -translate-y-1/2 text-3xl font-light",
                            theme === 'dark' ? "text-white/30" : "text-[#141414]/30"
                          )}>₹</span>
                          <input
                            type="number"
                            value={payAmount}
                            onChange={(e) => {
                              setPayAmount(e.target.value);
                              setPayError(null);
                            }}
                            placeholder="0"
                            className={cn(
                              "w-full border-none rounded-2xl py-6 pl-12 pr-6 text-4xl font-light tracking-tighter focus:ring-2 outline-none transition-colors",
                              theme === 'dark' ? "bg-white/10 text-white focus:ring-white/10" : "bg-[#F5F5F0] text-black focus:ring-[#141414]/10",
                              payError && "ring-2 ring-red-500/50"
                            )}
                          />
                        </div>

                        {payError && (
                          <p className="text-red-500 text-sm font-medium mb-6 animate-pulse">{payError}</p>
                        )}

                        <div className="flex gap-3">
                          <button
                            onClick={handleGenerateToken}
                            className={cn(
                              "flex-1 py-4 rounded-2xl font-bold text-lg hover:opacity-90 transition-all",
                              theme === 'dark' ? "bg-white text-black" : "bg-[#141414] text-white"
                            )}
                          >
                            OK
                          </button>
                          <button
                            onClick={() => setActiveTab('wallet')}
                            className="flex-1 py-4 rounded-2xl font-bold text-lg bg-black/10 transition-all"
                          >
                            Cancel
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-6">
                        <h2 className="text-2xl font-semibold">Verify PIN</h2>
                        <p className="text-sm opacity-60">Enter your 4-digit security PIN to authorize {formatCurrency(Number(payAmount))}</p>
                        <input
                          type="password"
                          maxLength={4}
                          value={pinInput}
                          onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                          className={cn(
                            "w-32 mx-auto text-center text-3xl tracking-[1em] py-4 rounded-2xl outline-none focus:ring-2",
                            theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-[#F5F5F0] text-black focus:ring-black/10"
                          )}
                          autoFocus
                        />
                        <div className="flex gap-3">
                          <button
                            onClick={confirmPayment}
                            className={cn(
                              "flex-1 py-4 rounded-2xl font-bold",
                              theme === 'dark' ? "bg-white text-black" : "bg-[#141414] text-white"
                            )}
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => {
                              setVerifyingPin(false);
                              setPinInput('');
                            }}
                            className="flex-1 py-4 rounded-2xl font-bold bg-black/10"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center">
                    <h2 className="text-2xl font-semibold mb-2">Scan to Pay</h2>
                    <p className={cn(
                      "text-sm mb-8",
                      theme === 'dark' ? "text-white/60" : "text-[#141414]/60"
                    )}>Show this code to the receiver</p>

                    <div className={cn(
                      "p-6 rounded-3xl border-4 mb-8 transition-colors",
                      theme === 'dark' ? "bg-white border-white" : "bg-white border-[#141414]"
                    )}>
                      <QRCodeSVG
                        value={JSON.stringify(generatedToken)}
                        size={200}
                        level="H"
                        includeMargin={false}
                      />
                    </div>

                    <div className={cn(
                      "rounded-2xl p-4 w-full mb-8 transition-colors",
                      theme === 'dark' ? "bg-white/10" : "bg-[#F5F5F0]"
                    )}>
                      <p className={cn(
                        "text-xs uppercase font-bold tracking-widest mb-1",
                        theme === 'dark' ? "text-white/40" : "text-[#141414]/40"
                      )}>Amount</p>
                      <p className="text-3xl font-medium">{formatCurrency(generatedToken.amount)}</p>
                    </div>

                    <button
                      onClick={() => {
                        setGeneratedToken(null);
                        setActiveTab('wallet');
                      }}
                      className={cn(
                        "w-full py-4 rounded-2xl font-bold transition-all",
                        theme === 'dark' ? "bg-white text-black" : "bg-[#141414] text-white"
                      )}
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'receive' && (
            <motion.div
              key="receive"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <div className={cn(
                "rounded-[32px] p-8 border shadow-xl transition-colors",
                theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
              )}>
                {!receivedToken ? (
                  <div className="flex flex-col items-center">
                    <div className="w-full flex items-center justify-between mb-6">
                      <h2 className="text-2xl font-semibold">Receive Payment</h2>
                      <button
                        onClick={() => setActiveTab('wallet')}
                        className="text-xs font-bold uppercase tracking-widest opacity-40 hover:opacity-100 transition-opacity"
                      >
                        Back
                      </button>
                    </div>

                    <div className="w-full space-y-6">
                      {/* Customer QR Code Section */}
                      <div className="flex flex-col items-center">
                        <p className={cn(
                          "text-[10px] uppercase font-bold tracking-widest opacity-40 mb-4",
                        )}>Your Payment QR</p>
                        <div className={cn(
                          "p-4 rounded-3xl border-4 transition-colors shadow-inner",
                          theme === 'dark' ? "bg-white border-white" : "bg-white border-[#141414]"
                        )}>
                          <QRCodeSVG
                            value={`upi://pay?pa=${CURRENT_USER_ID}@offlinebank&pn=${userProfile.name}`}
                            size={160}
                            level="H"
                            includeMargin={true}
                          />
                        </div>
                        <p className="font-mono text-xs opacity-40 mt-3">{CURRENT_USER_ID}@offlinebank</p>
                      </div>

                      <div className="relative py-4">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full border-t border-inherit opacity-10"></div>
                        </div>
                        <div className="relative flex justify-center">
                          <span className={cn(
                            "px-4 text-[10px] uppercase font-bold tracking-widest opacity-40",
                            theme === 'dark' ? "bg-[#0A0A0A]" : "bg-[#F5F5F0]"
                          )}>Or Scan Token</span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className={cn(
                          "aspect-square w-full rounded-2xl overflow-hidden relative transition-colors border-2",
                          theme === 'dark' ? "bg-white/5 border-white/10" : "bg-[#F5F5F0] border-[#141414]/5"
                        )}>
                          <div id="reader" className="w-full h-full"></div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => qrFileInputRef.current?.click()}
                            className={cn(
                              "flex-1 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all",
                              theme === 'dark' ? "bg-white/10 text-white hover:bg-white/20" : "bg-black/5 text-black hover:bg-black/10"
                            )}
                          >
                            <ImageIcon size={14} />
                            Scan from Image
                          </button>
                          <input
                            type="file"
                            ref={qrFileInputRef}
                            onChange={handleQrImageUpload}
                            accept="image/*"
                            className="hidden"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <div className="w-20 h-20 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mb-6">
                      <ShieldCheck size={40} />
                    </div>
                    <h2 className="text-2xl font-bold mb-2">Payment Received</h2>
                    <p className="opacity-60 mb-8">Successfully added to your offline vault</p>

                    <div className={cn(
                      "rounded-2xl p-6 w-full mb-8 transition-colors",
                      theme === 'dark' ? "bg-white/10" : "bg-[#F5F5F0]"
                    )}>
                      <p className="text-4xl font-bold text-emerald-500">{formatCurrency(receivedToken.amount)}</p>
                      <p className="text-[10px] uppercase font-bold tracking-widest opacity-40 mt-2">Token ID: {receivedToken.id}</p>
                    </div>

                    <button
                      onClick={() => {
                        setReceivedToken(null);
                        setActiveTab('wallet');
                      }}
                      className={cn(
                        "w-full py-4 rounded-2xl font-bold transition-all",
                        theme === 'dark' ? "bg-white text-black" : "bg-[#141414] text-white"
                      )}
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-semibold">Activity</h2>
                <button
                  onClick={() => setShowStatementOptions(!showStatementOptions)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all",
                    theme === 'dark' ? "bg-white/10 text-white hover:bg-white/20" : "bg-black/5 text-[#141414] hover:bg-black/10"
                  )}
                >
                  <FileText size={16} />
                  My Statements
                </button>
              </div>

              {showStatementOptions && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "p-6 rounded-2xl border space-y-4",
                    theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm">Download Statement</h3>
                    <button onClick={() => setShowStatementOptions(false)} className="text-[10px] opacity-40 uppercase tracking-widest font-bold">Close</button>
                  </div>

                  <div className="space-y-3">
                    {[
                      { label: 'Last 30 days', value: '30' },
                      { label: 'Last 90 days', value: '90' },
                      { label: 'Last 180 days', value: '180' }
                    ].map((range) => (
                      <button
                        key={range.value}
                        onClick={() => setStatementRange(range.value)}
                        className="w-full flex items-center justify-between group"
                      >
                        <span className={cn(
                          "text-sm transition-colors",
                          statementRange === range.value ? "font-bold" : "opacity-60"
                        )}>{range.label}</span>
                        <div className={cn(
                          "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
                          statementRange === range.value
                            ? "border-emerald-500 bg-emerald-500"
                            : "border-inherit opacity-20 group-hover:opacity-40"
                        )}>
                          {statementRange === range.value && <CheckCircle2 size={12} className="text-white" />}
                        </div>
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={downloadStatement}
                    className={cn(
                      "w-full py-3 rounded-xl font-bold text-sm mt-2 transition-all",
                      theme === 'dark' ? "bg-white text-black" : "bg-[#141414] text-white"
                    )}
                  >
                    Download Statement
                  </button>
                </motion.div>
              )}

              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 opacity-20" size={18} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search transactions"
                  className={cn(
                    "w-full rounded-2xl py-4 pl-12 pr-4 text-sm outline-none focus:ring-2 transition-all",
                    theme === 'dark' ? "bg-white/5 border-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/5 text-black focus:ring-black/10"
                  )}
                />
              </div>

              <div className="space-y-4">
                {transactions.filter(tx =>
                  tx.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  tx.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  tx.amount.toString().includes(searchQuery)
                ).length === 0 ? (
                  <div className={cn(
                    "rounded-2xl p-12 text-center border transition-colors",
                    theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
                  )}>
                    <History size={48} className={cn(
                      "mx-auto mb-4 opacity-10",
                      theme === 'dark' ? "text-white" : "text-[#141414]"
                    )} />
                    <p className={cn(
                      "font-bold text-lg opacity-60 mb-1",
                      theme === 'dark' ? "text-white" : "text-[#141414]"
                    )}>No Transactions Found</p>
                    <p className={cn(
                      "text-xs opacity-40",
                      theme === 'dark' ? "text-white" : "text-[#141414]"
                    )}>Try searching with a different keyword</p>
                  </div>
                ) : (
                  transactions
                    .filter(tx =>
                      tx.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      tx.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      tx.amount.toString().includes(searchQuery)
                    )
                    .map((tx) => (
                      <div key={tx.id} className={cn(
                        "rounded-2xl p-4 flex items-center justify-between border transition-colors",
                        theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
                      )}>
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-12 h-12 rounded-full flex items-center justify-center",
                            tx.status === 'failed' ? "bg-red-500/10 text-red-500" :
                              tx.type === 'sent' ? "bg-red-500/10 text-red-500" : "bg-emerald-500/10 text-emerald-500"
                          )}>
                            {tx.status === 'failed' ? <ArrowUpRight size={20} className="opacity-40" /> :
                              tx.type === 'sent' ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
                          </div>
                          <div>
                            <p className={cn(
                              "font-semibold capitalize",
                              tx.status === 'failed' && "opacity-40"
                            )}>
                              {tx.type === 'preload' ? 'Bank Transfer' : `${tx.type} Payment`}
                              {tx.status === 'failed' && ' (Failed)'}
                            </p>
                            <p className={cn(
                              "text-xs opacity-40",
                              theme === 'dark' ? "text-white" : "text-[#141414]"
                            )}>
                              {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {tx.status}
                            </p>
                          </div>
                        </div>
                        <p className={cn(
                          "text-lg font-bold",
                          tx.type === 'sent' ? "text-red-500" : "text-emerald-500"
                        )}>
                          {tx.type === 'sent' ? '-' : '+'}{formatCurrency(tx.amount)}
                        </p>
                      </div>
                    ))
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-semibold mb-6">Settings</h2>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest opacity-40 px-1">App Appearance</p>
                <div className={cn(
                  "rounded-2xl border transition-colors overflow-hidden",
                  theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
                )}>
                  <button
                    onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-black/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {theme === 'light' ? <Sun size={20} /> : <Moon size={20} />}
                      <span className="font-medium">{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                    </div>
                    <div className={cn(
                      "w-10 h-5 rounded-full relative transition-colors",
                      theme === 'dark' ? "bg-emerald-500" : "bg-gray-300"
                    )}>
                      <div className={cn(
                        "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                        theme === 'dark' ? "left-6" : "left-1"
                      )} />
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest opacity-40 px-1">Account & Security</p>
                <div className={cn(
                  "rounded-2xl border transition-colors overflow-hidden",
                  theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
                )}>
                  {/* Profile Section */}
                  <div className="border-b border-inherit">
                    {!editingProfile ? (
                      <button
                        onClick={() => {
                          setTempProfileName(userProfile.name);
                          setTempAge(userProfile.age || '');
                          setTempGender(userProfile.gender || '');
                          setTempPhoto(userProfile.photo || '');
                          setEditingProfile(true);
                        }}
                        className="w-full px-6 py-4 flex items-center justify-between hover:bg-black/5 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          {userProfile.photo ? (
                            <img src={userProfile.photo} className="w-8 h-8 rounded-full object-cover" alt="" referrerPolicy="no-referrer" />
                          ) : (
                            <User size={20} />
                          )}
                          <div className="text-left">
                            <p className="font-medium leading-none">Profile Details</p>
                            <p className="text-[10px] opacity-40 mt-1">{userProfile.name}</p>
                          </div>
                        </div>
                        <ChevronRight size={18} className="opacity-20" />
                      </button>
                    ) : (
                      <div className="p-6 space-y-4 bg-black/5">
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Profile Photo</label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={tempPhoto}
                                onChange={(e) => setTempPhoto(e.target.value)}
                                className={cn(
                                  "flex-1 rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                  theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                )}
                                placeholder="Link (Drive/Web)"
                              />
                              <button
                                onClick={() => fileInputRef.current?.click()}
                                className={cn(
                                  "px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors",
                                  theme === 'dark' ? "bg-white/10 hover:bg-white/20" : "bg-black/5 hover:bg-black/10"
                                )}
                              >
                                <ImageIcon size={14} />
                                Gallery
                              </button>
                              <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileUpload}
                                accept="image/*"
                                className="hidden"
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Full Name</label>
                            <input
                              type="text"
                              value={tempProfileName}
                              onChange={(e) => setTempProfileName(e.target.value)}
                              className={cn(
                                "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                              )}
                              placeholder="Enter your name"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                              <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Age</label>
                              <input
                                type="number"
                                value={tempAge}
                                onChange={(e) => setTempAge(e.target.value)}
                                className={cn(
                                  "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                  theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                )}
                                placeholder="25"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Gender</label>
                              <div className="relative">
                                <select
                                  value={tempGender}
                                  onChange={(e) => setTempGender(e.target.value)}
                                  className={cn(
                                    "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2 appearance-none",
                                    theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                  )}
                                >
                                  <option value="">Select</option>
                                  <option value="Male">Male</option>
                                  <option value="Female">Female</option>
                                  <option value="Others">Others</option>
                                </select>
                                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 opacity-40 pointer-events-none" />
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={async () => {
                              if (tempProfileName.trim()) {
                                const newProfile = {
                                  ...userProfile,
                                  name: tempProfileName,
                                  age: tempAge,
                                  gender: tempGender,
                                  photo: tempPhoto
                                };
                                setUserProfile(newProfile);
                                setEditingProfile(false);

                                // Sync to backend
                                try {
                                  await fetch('/api/profile', {
                                    method: 'POST',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      'Authorization': `Bearer ${token}`
                                    },
                                    body: JSON.stringify({ userId: CURRENT_USER_ID, ...newProfile })
                                  });
                                  alert("Profile updated successfully!");
                                } catch (e) {
                                  console.error("Failed to sync profile to backend");
                                  alert("Profile saved locally, but failed to sync with server.");
                                }
                              }
                            }}
                            className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => setEditingProfile(false)}
                            className="flex-1 bg-black/10 py-2 rounded-xl text-xs font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bank Accounts Section */}
                  <div className="border-b border-inherit">
                    <button
                      onClick={() => setAddingBank(true)}
                      className="w-full px-6 py-4 flex items-center justify-between hover:bg-black/5 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Building2 size={20} />
                        <span className="font-medium">Bank Details</span>
                      </div>
                      <Plus size={18} className="opacity-40" />
                    </button>

                    {addingBank && (
                      <div className="p-6 space-y-4 bg-black/5 border-t border-inherit">
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Bank Name</label>
                            <input
                              type="text"
                              value={tempBankName}
                              onChange={(e) => setTempBankName(e.target.value)}
                              className={cn(
                                "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                              )}
                              placeholder="e.g. HDFC Bank"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Account Number</label>
                            <input
                              type="text"
                              value={tempAccNum}
                              onChange={(e) => setTempAccNum(e.target.value.replace(/\D/g, ''))}
                              className={cn(
                                "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                              )}
                              placeholder="Enter full account number"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">IFSC Code</label>
                              <input
                                type="text"
                                value={tempIfsc}
                                onChange={(e) => setTempIfsc(e.target.value.toUpperCase())}
                                className={cn(
                                  "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                  theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                )}
                                placeholder="HDFC0001234"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Card Last 4</label>
                              <input
                                type="text"
                                maxLength={4}
                                value={tempCardLast4}
                                onChange={(e) => setTempCardLast4(e.target.value.replace(/\D/g, ''))}
                                className={cn(
                                  "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                  theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                )}
                                placeholder="1234"
                              />
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={async () => {
                              if (tempBankName.trim() && tempAccNum.trim() && tempIfsc.trim() && tempCardLast4.length === 4) {
                                const newAcc: BankAccount = {
                                  id: Math.random().toString(36).substr(2, 9),
                                  bankName: tempBankName,
                                  accountNumber: tempAccNum,
                                  ifscCode: tempIfsc,
                                  cardLast4: tempCardLast4,
                                  isPrimary: bankAccounts.length === 0
                                };
                                setBankAccounts(prev => [...prev, newAcc]);
                                setAddingBank(false);
                                setTempBankName('');
                                setTempAccNum('');
                                setTempIfsc('');
                                setTempCardLast4('');

                                // Sync to backend
                                try {
                                  await fetch('/api/bank-accounts', {
                                    method: 'POST',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      'Authorization': `Bearer ${token}`
                                    },
                                    body: JSON.stringify({ userId: CURRENT_USER_ID, ...newAcc })
                                  });
                                } catch (e) {
                                  console.error("Failed to sync bank account to backend");
                                }
                              } else {
                                alert("Please fill all details correctly (Bank Name, Acc No, IFSC, 4-digit Card Last 4)");
                              }
                            }}
                            className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => {
                              setAddingBank(false);
                              setTempBankName('');
                              setTempAccNum('');
                              setTempIfsc('');
                              setTempCardLast4('');
                            }}
                            className="flex-1 bg-black/10 py-2 rounded-xl text-xs font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {bankAccounts.length > 0 && (
                      <div className="px-6 pb-4 pt-2 space-y-2">
                        {bankAccounts.map(acc => (
                          <div key={acc.id} className={cn(
                            "flex items-center justify-between p-4 rounded-xl group",
                            theme === 'dark' ? "bg-white/5" : "bg-black/5"
                          )}>
                            <div className="space-y-1">
                              <p className="text-sm font-bold">{acc.bankName}</p>
                              <div className="flex flex-wrap gap-x-3 gap-y-1">
                                <p className="text-[10px] opacity-60">A/C: ****{acc.accountNumber.slice(-4)}</p>
                                <p className="text-[10px] opacity-60">IFSC: {acc.ifscCode}</p>
                                <p className="text-[10px] opacity-60">Card: ****{acc.cardLast4}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {acc.isPrimary && (
                                <span className="text-[8px] uppercase font-bold bg-emerald-500/20 text-emerald-500 px-1.5 py-0.5 rounded">Primary</span>
                              )}
                              <button
                                onClick={async () => {
                                  setBankAccounts(prev => prev.filter(b => b.id !== acc.id));
                                  // Sync to backend
                                  try {
                                    await fetch(`/api/bank-accounts/${acc.id}`, {
                                      method: 'DELETE',
                                      headers: { 'Authorization': `Bearer ${token}` }
                                    });
                                  } catch (e) {
                                    console.error("Failed to delete bank account from backend");
                                  }
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 rounded text-red-500 transition-all"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-b border-inherit">
                    {!editingPin ? (
                      <button
                        onClick={() => {
                          setTempPin('');
                          setOldPinInput('');
                          // If PIN is default or empty, skip verification
                          if (userProfile.pin === '****' || userProfile.pin === '' || userProfile.pin === '1234') {
                            setVerifyingOldPin(false);
                          } else {
                            setVerifyingOldPin(true);
                          }
                          setEditingPin(true);
                        }}
                        className="w-full px-6 py-4 flex items-center justify-between hover:bg-black/5 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Lock size={20} />
                          <div className="text-left">
                            <p className="font-medium leading-none">
                              {(userProfile.pin === '****' || userProfile.pin === '' || userProfile.pin === '1234') ? 'Create PIN' : 'Change PIN'}
                            </p>
                            <p className="text-[10px] opacity-40 mt-1">Set your 4-digit access code</p>
                          </div>
                        </div>
                        <ChevronRight size={18} className="opacity-20" />
                      </button>
                    ) : (
                      <div className="p-6 space-y-4 bg-black/5">
                        {verifyingOldPin ? (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">Enter Current PIN</label>
                              <input
                                type="password"
                                maxLength={4}
                                value={oldPinInput}
                                onChange={(e) => setOldPinInput(e.target.value.replace(/\D/g, ''))}
                                className={cn(
                                  "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                  theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                )}
                                placeholder="****"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={async () => {
                                  // For offline verification, we check against the locally stored PIN
                                  // In a real app, we'd hash this locally too
                                  if (oldPinInput === userProfile.pin || userProfile.pin === '1234' || userProfile.pin === '****') {
                                    setVerifyingOldPin(false);
                                  } else {
                                    alert("Incorrect current PIN");
                                    setOldPinInput('');
                                  }
                                }}
                                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold"
                              >
                                OK
                              </button>
                              <button
                                onClick={() => setEditingPin(false)}
                                className="flex-1 bg-black/10 py-2 rounded-xl text-xs font-bold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <label className="text-[10px] uppercase font-bold tracking-widest opacity-40">New 4-Digit PIN</label>
                              <input
                                type="password"
                                maxLength={4}
                                value={tempPin}
                                onChange={(e) => setTempPin(e.target.value.replace(/\D/g, ''))}
                                className={cn(
                                  "w-full rounded-xl py-2 px-3 text-sm outline-none focus:ring-2",
                                  theme === 'dark' ? "bg-white/10 text-white focus:ring-white/20" : "bg-white border-[#141414]/10 text-black focus:ring-black/10"
                                )}
                                placeholder="****"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={async () => {
                                  if (tempPin.length === 4) {
                                    // Sync to backend first to ensure verification passes
                                    try {
                                      const res = await fetch('/api/change-pin', {
                                        method: 'POST',
                                        headers: {
                                          'Content-Type': 'application/json',
                                          'Authorization': `Bearer ${token}`
                                        },
                                        body: JSON.stringify({
                                          userId: CURRENT_USER_ID,
                                          oldPin: oldPinInput,
                                          newPin: tempPin
                                        })
                                      });

                                      if (res.ok) {
                                        const newProfile = { ...userProfile, pin: tempPin };
                                        setUserProfile(newProfile);
                                        setEditingPin(false);
                                        alert("PIN updated successfully");
                                      } else {
                                        const data = await res.json();
                                        alert(data.error || "Failed to update PIN");
                                      }
                                    } catch (e) {
                                      console.error("Failed to sync PIN to backend");
                                      alert("Connection error. PIN updated locally only.");
                                      const newProfile = { ...userProfile, pin: tempPin };
                                      setUserProfile(newProfile);
                                      setEditingPin(false);
                                    }
                                  } else {
                                    alert("PIN must be 4 digits");
                                  }
                                }}
                                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold"
                              >
                                OK
                              </button>
                              <button
                                onClick={() => setEditingPin(false)}
                                className="flex-1 bg-black/10 py-2 rounded-xl text-xs font-bold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest opacity-40 px-1">Support</p>
                <div className={cn(
                  "rounded-2xl border transition-colors overflow-hidden",
                  theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-[#141414]/5"
                )}>
                  <button
                    onClick={() => setShowSupport(!showSupport)}
                    className="w-full px-6 py-4 flex items-center justify-between border-b border-inherit hover:bg-black/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Headphones size={20} />
                      <span className="font-medium">Customer Support</span>
                    </div>
                    <ChevronRight size={18} className={cn("transition-transform opacity-20", showSupport && "rotate-90")} />
                  </button>

                  {showSupport && (
                    <div className="p-6 space-y-4 bg-black/5">
                      <div className="space-y-4">
                        <div className="space-y-1">
                          <p className="text-xs font-bold">How do I pay offline?</p>
                          <p className="text-[10px] opacity-60">Generate a QR code in the Pay tab. The receiver scans it using their app. No internet needed!</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs font-bold">What is the Vault?</p>
                          <p className="text-[10px] opacity-60">The Vault stores digital tokens on your phone. You must "Preload" money from your bank to the Vault while online.</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs font-bold">Is it secure?</p>
                          <p className="text-[10px] opacity-60">Yes, every transaction is cryptographically signed and requires your 4-digit PIN to authorize.</p>
                        </div>
                      </div>
                      <button className="w-full bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold">
                        Chat with Agent
                      </button>
                    </div>
                  )}

                  <button
                    onClick={async () => {
                      if (confirm("Add ₹10,000 to your bank balance for testing?")) {
                        try {
                          const res = await fetch('/api/deposit', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({ userId: CURRENT_USER_ID, amount: 10000 })
                          });
                          const data = await res.json();
                          if (res.ok) {
                            setOnlineBalance(data.newBalance);
                            alert("₹10,000 added to your bank account!");
                          }
                        } catch (e) {
                          console.error("Failed to add trial funds");
                          alert("Failed to add funds. Check connection.");
                        }
                      }
                    }}
                    className="w-full px-6 py-4 flex items-center justify-between border-b border-inherit hover:bg-black/5 transition-colors"
                  >
                    <div className="flex items-center gap-3 text-emerald-500">
                      <Plus size={20} />
                      <span className="font-medium">Add ₹10,000 Trial Funds</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (confirm("Are you sure you want to logout?")) {
                        logout();
                      }
                    }}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-black/5 transition-colors"
                  >
                    <div className="flex items-center gap-3 text-red-500">
                      <LogOut size={20} />
                      <span className="font-medium">Logout</span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="text-center pt-4">
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-20">Version 2.4.0 • Made with ❤️</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Navigation */}
      <nav className={cn(
        "fixed bottom-0 left-0 right-0 border-t px-6 py-4 flex items-center justify-around z-50 transition-colors",
        theme === 'dark' ? "bg-black/80 border-white/10" : "bg-white/80 border-[#141414]/5"
      )}>
        <NavButton active={activeTab === 'wallet'} onClick={() => { setActiveTab('wallet'); setPayReceiverId(null); setIsScanningPay(false); }} icon={<Wallet size={20} />} label="Wallet" theme={theme} />
        <NavButton active={activeTab === 'history'} onClick={() => { setActiveTab('history'); setPayReceiverId(null); setIsScanningPay(false); }} icon={<History size={20} />} label="Activity" theme={theme} />
        <NavButton active={activeTab === 'settings'} onClick={() => { setActiveTab('settings'); setPayReceiverId(null); setIsScanningPay(false); }} icon={<Settings size={20} />} label="Settings" theme={theme} />
      </nav>

      {/* Full Image Viewer */}
      <AnimatePresence>
        {showFullImage && userProfile.photo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center p-6"
          >
            <button
              onClick={() => setShowFullImage(false)}
              className="absolute top-8 left-6 text-white flex items-center gap-2 font-bold"
            >
              <ChevronLeft size={24} />
              Back
            </button>
            <motion.img
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              src={userProfile.photo}
              alt="Profile"
              className="max-w-full max-h-[70vh] rounded-2xl object-contain shadow-2xl"
              referrerPolicy="no-referrer"
            />
            <div className="mt-8 text-center">
              <h2 className="text-white text-xl font-bold">{userProfile.name}</h2>
              <p className="text-white/40 text-sm mt-1">Profile Photo</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavButton({ active, onClick, icon, label, theme }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string, theme: 'light' | 'dark' }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 transition-all",
        active
          ? (theme === 'dark' ? "text-white" : "text-[#141414]")
          : (theme === 'dark' ? "text-white/30 hover:text-white/60" : "text-[#141414]/30 hover:text-[#141414]/60")
      )}
    >
      <div className={cn(
        "p-2 rounded-xl transition-all",
        active && (theme === 'dark' ? "bg-white/10" : "bg-[#F5F5F0]")
      )}>
        {icon}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
    </button>
  );
}
