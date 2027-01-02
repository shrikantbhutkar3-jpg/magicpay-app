import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  ShieldAlert,
  Wallet,
  Headphones,
  Building2,
  Landmark,
  ArrowDownCircle,
  ArrowUpCircle,
  ShoppingBag,
  Percent,
  LogOut,
  Send,
  Paperclip,
  CheckCircle2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth, db, storage } from './firebase';

const INDIAN_BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank',
  'Bank of Baroda',
  'Canara Bank',
  'IndusInd Bank',
  'Yes Bank',
  'Others',
];

const DEPOSIT_TIERS = [
  { id: 'dep_3000', amount: 3000, label: '₹3,000', note: 'Starter Security Deposit' },
  { id: 'dep_7000', amount: 7000, label: '₹7,000', note: 'Growth Security Deposit' },
  { id: 'dep_12000', amount: 12000, label: '₹12,000', note: 'Priority Security Deposit' },
];

const ORDER_TIERS = [
  { id: 'ord_2500', amount: 2500, label: '₹2,500', note: 'Order Tier 1' },
  { id: 'ord_3500', amount: 3500, label: '₹3,500', note: 'Order Tier 2' },
  { id: 'ord_4500', amount: 4500, label: '₹4,500', note: 'Order Tier 3' },
];

const COMMISSION_PLANS = [
  { id: 'gaming', name: 'Gaming Fund', rate: '7.7%', desc: 'Standard settlement cycle' },
  { id: 'stock', name: 'Stock Fund', rate: '16.8%', desc: 'Enhanced daily allocation' },
  { id: 'mix', name: 'Mix Fund', rate: '22.5%', desc: 'Balanced high-yield pool' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Auth form
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Security alert modal (text-based, no image)
  const [showSecurityModal, setShowSecurityModal] = useState(true);

  // Navigation
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard | support | workspace | admin
  const [workspaceView, setWorkspaceView] = useState(null); // null | bank | deposit | withdrawal | order | commission

  // Config from Firestore config/main
  const [mainConfig, setMainConfig] = useState({
    tickerText: 'Welcome to MagicPay — Instant settlements, verified channels, and 24/7 support.',
    qrDeposit: '',
    qrOrders: '',
    telegramLink: 'https://t.me/',
    telegramGiftLink: 'https://t.me/',
    upiId: '',
   supportUrl: '',
  });

  // Transactions & notifications
  const [transactions, setTransactions] = useState([]);
  const [toast, setToast] = useState('');

  // Bank Details state
  const [bankForm, setBankForm] = useState({
    accountType: 'Savings',
    bankName: 'State Bank of India',
    holderName: '',
    mobile: '',
    ifsc: '',
    cardNumber: '',
    accountNumber: '',
    confirmAccountNumber: '',
  });

  // Deposit state
  const [selectedDeposit, setSelectedDeposit] = useState(DEPOSIT_TIERS[0]);
  const [depositUtr, setDepositUtr] = useState('');
  const [depositFile, setDepositFile] = useState(null);
  const [depositSubmitting, setDepositSubmitting] = useState(false);

  // Withdrawal state
  const [withdrawalForm, setWithdrawalForm] = useState({
    holderName: '',
    bankName: 'State Bank of India',
    accountNumber: '',
    ifsc: '',
    amount: '',
  });
  const [withdrawalSubmitting, setWithdrawalSubmitting] = useState(false);
const [lastWithdrawal, setLastWithdrawal] = useState(null);
  // Order state
  const [selectedOrder, setSelectedOrder] = useState(ORDER_TIERS[0]);
  const [orderUtr, setOrderUtr] = useState('');
  const [orderFile, setOrderFile] = useState(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  // Commission state
  const [selectedCommission, setSelectedCommission] = useState(COMMISSION_PLANS[0]);
  const [commissionSending, setCommissionSending] = useState(false);
const [commissionPlans, setCommissionPlans] = useState(COMMISSION_PLANS);
  // Support Hub state
  const [supportChannel, setSupportChannel] = useState('admin'); // admin | team
  const [supportMessage, setSupportMessage] = useState('');
  const [supportFile, setSupportFile] = useState(null);
  const [supportMessages, setSupportMessages] = useState([]);
  const [supportSending, setSupportSending] = useState(false);

  // Admin state
  const [adminDeposits, setAdminDeposits] = useState([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState([]);
  const [adminConfigForm, setAdminConfigForm] = useState({
    tickerText: '',
    qrDeposit: '',
    qrOrders: '',
    upiId: '',
   supportUrl: '',
    telegramLink: '',
    telegramGiftLink: '',
  });

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

// Config listener (config/main + magicpay_config/main)
    useEffect(() => {
      const cfgRef = doc(db, 'config', 'main');
      const magicRef = doc(db, 'magicpay_config', 'main');
      let cfgData = {};
      let magicData = {};

      const applyMerged = () => {
        const merged = {
          tickerText:
            cfgData.tickerText ||
            magicData.tickerText ||
            'Welcome to MagicPay - Instant settlements, verified channels, and 24/7 support.',
          qrDeposit: cfgData.qrDeposit || magicData.qrDeposit || cfgData.qrUrl || magicData.qrUrl || cfgData.qrImageBase64 || magicData.qrImageBase64 || '',
qrOrders: cfgData.qrOrders || magicData.qrOrders || cfgData.qrUrl || magicData.qrUrl || cfgData.qrImageBase64 || magicData.qrImageBase64 || '',
          upiId: cfgData.upiId || magicData.upiId || '',
          telegramLink: cfgData.telegramLink || magicData.telegramLink || 'https://t.me/',
          telegramGiftLink: cfgData.telegramGiftLink || magicData.telegramGiftLink || 'https://t.me/',
          supportUrl: cfgData.supportUrl || magicData.supportUrl || '',
        };
        setMainConfig(merged);
        setAdminConfigForm((prev) => ({ ...prev, ...merged }));
      };

      const unsubCfg = onSnapshot(cfgRef, (snap) => {
        cfgData = snap.exists() ? snap.data() : {};
        applyMerged();
      });
      const unsubMagic = onSnapshot(magicRef, (snap) => {
        magicData = snap.exists() ? snap.data() : {};
        applyMerged();
      });

      return () => {
        unsubCfg();
        unsubMagic();
      };
    }, []);
// Commission plans live listener (commissionPlans/Main)
useEffect(() => {
  const planRef = doc(db, 'commissionPlans', 'Main');
  const unsub = onSnapshot(planRef, (snap) => {
    if (snap.exists()) {
      const d = snap.data();
      setCommissionPlans((prev) =>
        prev.map((plan) => {
          if (plan.id === 'gaming' && d.gamingFund != null) {
            return { ...plan, rate: Number(d.gamingFund) };
          }
          if (plan.id === 'stock' && d.stockFund != null) {
            return { ...plan, rate: Number(d.stockFund) };
          }
          if (plan.id === 'mix' && d.mixFund != null) {
            return { ...plan, rate: Number(d.mixFund) };
          }
          return plan;
        })
      );
    }
  });
  return () => unsub();
}, []);
  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const initialProfile = {
            email: currentUser.email || '',
            fullName: currentUser.displayName || 'MagicPay Member',
            role: 'user',
            totalEarning: 0,
            todayEarning: 0,
            totalCredit: 0,
            totalDebit: 0,
            depositBalance: 0,
            createdAt: serverTimestamp(),
          };
          await setDoc(userRef, initialProfile);
          setProfile(initialProfile);
        }
        onSnapshot(userRef, (uSnap) => {
          if (uSnap.exists()) {
            const d = uSnap.data();
            setProfile(d);
            if (d.bankDetails) {
              setBankForm((prev) => ({
                ...prev,
                ...d.bankDetails,
                confirmAccountNumber: d.bankDetails.accountNumber || '',
              }));
            }
            if (d.withdrawalDetails) {
              setWithdrawalForm((prev) => ({
                ...prev,
                ...d.withdrawalDetails,
              }));
            }
          }
        });
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // User transactions listener
  useEffect(() => {
    if (!user) {
      setTransactions([]);
      return;
    }
    const q = query(
      collection(db, 'transactions'),
      where('uid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );
    return () => unsub();
  }, [user]);

  // Support messages listener
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'supportMessages'),
      where('uid', '==', user.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
          const msgs = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => {
              const ta = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : (Number(a.createdAt) || 0);
              const tb = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : (Number(b.createdAt) || 0);
              return ta - tb;
            });
          setSupportMessages(msgs);
      },
        () => {}
      
    );
    return () => unsub();
  }, [user]);

  // Admin queues listener
  useEffect(() => {
    if (!user || profile?.role !== 'admin') return;
    const depQ = query(collection(db, 'deposits'), orderBy('createdAt', 'desc'));
    const witQ = query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'));
    const unsubDep = onSnapshot(
        depQ,
        (snap) => {
          setAdminDeposits(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        () => {}
      );
      const unsubWit = onSnapshot(
        witQ,
        (snap) => {
          setAdminWithdrawals(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        () => {}
      );
    return () => {
      unsubDep();
      unsubWit();
    };
  }, [user, profile?.role]);

  const filteredSupportMessages = useMemo(
    () => supportMessages.filter((m) => (m.channel || 'admin') === supportChannel),
    [supportMessages, supportChannel]
  );

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await setDoc(doc(db, 'users', cred.user.uid), {
          email: email.trim(),
          fullName: fullName.trim() || 'MagicPay Member',
          role: 'user',
          totalEarning: 0,
          todayEarning: 0,
          totalCredit: 0,
          totalDebit: 0,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setWorkspaceView(null);
    setActiveTab('dashboard');
    notify('Signed out successfully.');
  };

  const uploadProof = async (file, folder) => {
    if (!file || !user) return '';
    const storageRef = ref(storage, `${folder}/${user.uid}/${Date.now()}_${file.name}`);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  };

  const handleSaveBankDetails = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (bankForm.accountNumber !== bankForm.confirmAccountNumber) {
      notify('Account Number and Confirm Account Number must match.');
      return;
    }
    const payload = {
      accountType: bankForm.accountType,
      bankName: bankForm.bankName,
      holderName: bankForm.holderName.trim(),
      mobile: bankForm.mobile.trim(),
      ifsc: bankForm.ifsc.trim().toUpperCase(),
      cardNumber: bankForm.cardNumber.trim(),
      accountNumber: bankForm.accountNumber.trim(),
      updatedAt: new Date().toISOString(),
    };
    await updateDoc(doc(db, 'users', user.uid), { bankDetails: payload });
    notify('Bank details saved.');
  };

  const handleSubmitDeposit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setDepositSubmitting(true);
    try {
      const proofUrl = await uploadProof(depositFile, 'deposits');
      await addDoc(collection(db, 'deposits'), {
        uid: user.uid,
        email: user.email || '',
        tierId: selectedDeposit.id,
        amount: selectedDeposit.amount,
        refundWindowDays: 45,
        utr: depositUtr.trim(),
        proofUrl,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setDepositUtr('');
      setDepositFile(null);
      notify('Deposit request submitted for verification.');
    } catch {
      notify('Failed to submit deposit request.');
    } finally {
      setDepositSubmitting(false);
    }
  };

  const handleSubmitWithdrawal = async (e) => {
    e.preventDefault();
    if (!user) return;
    const amt = Number(withdrawalForm.amount);
    const availableEarnings = Number(profile?.totalEarning ?? 0);
    if (!amt || Number.isNaN(amt) || amt <= 0) {
      notify('Enter a valid withdrawal amount.');
      return;
    }
    if (amt > availableEarnings) {
      notify(`Withdrawal amount cannot exceed available earnings (₹${availableEarnings.toLocaleString('en-IN')}).`);
      return;
    }
    setWithdrawalSubmitting(true);
    try {
      const details = {
        holderName: withdrawalForm.holderName.trim(),
        bankName: withdrawalForm.bankName,
        accountNumber: withdrawalForm.accountNumber.trim(),
        ifsc: withdrawalForm.ifsc.trim().toUpperCase(),
      };
      await updateDoc(doc(db, 'users', user.uid), { withdrawalDetails: details });
      await addDoc(collection(db, 'withdrawals'), {
        uid: user.uid,
        email: user.email || '',
        ...details,
        amount: amt,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'transactions'), {
        uid: user.uid,
        title: 'Withdrawal Request',
        amount: amt,
        type: 'debit',
        status: 'pending',
        note: 'Pending review. Payment will be credited within 24 to 48 hours.',
        createdAt: serverTimestamp(),
      });
      setLastWithdrawal({
        amount: amt,
        status: 'pending',
        message: 'Your withdrawal is pending. Payment will be credited within 24 to 48 hours.',
      });
      setWithdrawalForm((prev) => ({ ...prev, amount: '' }));
      notify('Withdrawal request submitted. Pending review (24–48 hours).');
    } catch {
      notify('Failed to submit withdrawal request.');
    } finally {
      setWithdrawalSubmitting(false);
    }
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!user) return;
    setOrderSubmitting(true);
    try {
      const proofUrl = await uploadProof(orderFile, 'orders');
      await addDoc(collection(db, 'orders'), {
        uid: user.uid,
        email: user.email || '',
        tierId: selectedOrder.id,
        amount: selectedOrder.amount,
        utr: orderUtr.trim(),
        proofUrl,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setOrderUtr('');
      setOrderFile(null);
      notify('Order submitted. Use the Telegram coin gift link if needed.');
    } catch {
      notify('Failed to submit order.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleSendCommissionPlan = async () => {
    if (!user) return;
    setCommissionSending(true);
    try {
      await addDoc(collection(db, 'commissionPlans'), {
        uid: user.uid,
        email: user.email || '',
        planId: selectedCommission.id,
        planName: selectedCommission.name,
        rate: selectedCommission.rate,
        status: 'requested',
        createdAt: serverTimestamp(),
      });
      notify(`${selectedCommission.name} (${selectedCommission.rate}) sent to Support.`);
    } catch {
      notify('Unable to send commission plan.');
    } finally {
      setCommissionSending(false);
    }
  };

  const handleSendSupportMessage = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (!supportMessage.trim() && !supportFile) return;
    setSupportSending(true);
    try {
      const attachmentUrl = await uploadProof(supportFile, 'support');
      await addDoc(collection(db, 'supportMessages'), {
        uid: user.uid,
        email: user.email || '',
        channel: supportChannel,
        sender: 'user',
        text: supportMessage.trim(),
        attachmentUrl,
        createdAt: serverTimestamp(),
      });
      setSupportMessage('');
      setSupportFile(null);
      notify('Message sent to Support.');
    } catch {
      notify('Could not send message.');
    } finally {
      setSupportSending(false);
    }
  };

  const handleAdminUpdateStatus = async (colName, docId, nextStatus) => {
    await updateDoc(doc(db, colName, docId), { status: nextStatus });
    notify(`Marked as ${nextStatus}.`);
  };

  const handleSaveAdminConfig = async (e) => {
    e.preventDefault();
    await Promise.all([
   setDoc(doc(db, 'config', 'main'), adminConfigForm, { merge: true }),
   setDoc(doc(db, 'magicpay_config', 'main'), adminConfigForm, { merge: true }),
 ]);
    notify('Configuration updated.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-royal text-white flex items-center justify-center">
        <div className="text-center space-y-2">
          <img src="/logo.png" alt="MagicPay" className="w-16 h-16 mx-auto rounded-2xl object-cover border border-gold/50" />
          <p className="text-sm text-goldLight font-medium">Loading MagicPay...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Text-Based Security Alert Modal */}
      {showSecurityModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-gold rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-royal">
              <ShieldAlert className="w-7 h-7 text-gold shrink-0" />
              <h2 className="text-lg font-bold">Security Alert</h2>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              Always verify UTR numbers and official MagicPay QR codes inside the app before transferring funds. Never share your password or OTP with anyone.
            </p>
            <button
              onClick={() => setShowSecurityModal(false)}
              className="w-full py-2.5 rounded-xl bg-royal text-goldLight font-semibold hover:bg-royalLight transition"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <header className="bg-royal text-white border-b border-gold/40 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="MagicPay Logo"
              className="w-10 h-10 rounded-xl object-cover border border-gold/60 bg-white"
            />
            <div>
              <h1 className="text-base font-bold tracking-wide text-goldLight">MagicPay</h1>
              <p className="text-[11px] text-purple-200">Royal Banking Workspace</p>
            </div>
          </div>
          {user && (
            <div className="flex items-center gap-2">
              {profile?.role === 'admin' && (
                <button
                  onClick={() => setActiveTab('admin')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gold text-royal"
                >
                  Admin
                </button>
              )}
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg bg-royalLight text-goldLight hover:bg-white/10"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Running Ticker */}
        <div className="bg-royalLight border-t border-gold/20 overflow-hidden py-1.5">
          <div className="magicpay-ticker text-xs text-goldLight font-medium">
            {mainConfig.tickerText}
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 bg-royal text-goldLight border border-gold px-4 py-2 rounded-xl text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 pb-24 space-y-5">
        {!user ? (
          <div className="max-w-md mx-auto mt-6 bg-white rounded-2xl border border-gold/40 shadow-sm p-6 space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-xl font-bold text-royal">
                {authMode === 'login' ? 'Sign In to MagicPay' : 'Create MagicPay Account'}
              </h2>
              <p className="text-xs text-slate-500">100% English Banking Portal</p>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  authMode === 'login' ? 'bg-royal text-goldLight' : 'text-slate-600'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  authMode === 'register' ? 'bg-royal text-goldLight' : 'text-slate-600'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-royal"
                    placeholder="Enter full name"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-royal"
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-royal"
                  placeholder="Minimum 6 characters"
                />
              </div>
              {authError && <p className="text-xs text-red-600 font-medium">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-xl bg-royal text-goldLight font-semibold text-sm hover:bg-royalLight disabled:opacity-60"
              >
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                  ? 'Login'
                  : 'Create Account'}
              </button>
            </form>
          </div>
        ) : activeTab === 'dashboard' ? (
          <section className="space-y-4">
            <div className="bg-gradient-to-r from-royal to-royalLight text-white rounded-2xl p-5 border border-gold/50 shadow">
              <p className="text-xs text-goldLight uppercase tracking-wider">My Total Earning</p>
              <p className="text-3xl font-bold mt-1">
                ₹{Number(profile?.totalEarning || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-purple-200 mt-2">
                Today&apos;s Earning: ₹{Number(profile?.todayEarning || 0).toLocaleString('en-IN')}
              </p>
            </div>
<div className="bg-white rounded-2xl p-4 border border-amber-200 shadow-sm">
  <p className="text-xs text-slate-500 font-medium">Your Deposit</p>
  <p className="text-xl font-bold text-amber-600 mt-1">
    ₹{(Number(profile?.depositBalance || 0)).toLocaleString('en-IN')}
  </p>
</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-2xl p-4 border border-emerald-200 shadow-sm">
                <p className="text-xs text-slate-500 font-medium">Total Credit</p>
                <p className="text-xl font-bold text-emerald-600 mt-1">
                  ₹{Number(profile?.totalCredit || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-rose-200 shadow-sm">
                <p className="text-xs text-slate-500 font-medium">Total Debit</p>
                <p className="text-xl font-bold text-rose-600 mt-1">
                  ₹{Number(profile?.totalDebit || 0).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-bold text-royal">Recent Notifications &amp; Activity</h3>
              {transactions.length === 0 ? (
                <p className="text-xs text-slate-500">No recent transactions yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {transactions.slice(0, 8).map((tx) => (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{tx.title || 'Account Update'}</p>
                        <p className="text-slate-500">{tx.status || 'Completed'}</p>
                        {tx.status === 'pending' && (
                        <p className="text-[11px] text-amber-700">
                          {tx.note || 'Pending review. Payment will be credited within 24 to 48 hours.'}
                        </p>
                      )}
                      </div>
                      <span
                        className={`font-bold ${
                          tx.type === 'debit' ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {tx.type === 'debit' ? '-' : '+'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : activeTab === 'support' ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-royal">Support Hub</h2>
              <a
                href={mainConfig.telegramLink}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-royal text-goldLight text-xs font-semibold"
              >
                Open Telegram
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setSupportChannel('admin')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  supportChannel === 'admin' ? 'bg-royal text-goldLight' : 'text-slate-600'
                }`}
              >
                Admin Support
              </button>
              <button
                onClick={() => setSupportChannel('team')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  supportChannel === 'team' ? 'bg-royal text-goldLight' : 'text-slate-600'
                }`}
              >
                Team Support
              </button>
            </div>

            <div className="h-64 overflow-y-auto border border-slate-200 rounded-xl p-3 space-y-2.5 bg-slate-50">
              {filteredSupportMessages.length === 0 ? (
                <p className="text-xs text-slate-400 text-center mt-20">
                  Start a conversation with {supportChannel === 'admin' ? 'Admin' : 'Team'} Support.
                </p>
              ) : (
                filteredSupportMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`max-w-[80%] rounded-xl p-3 text-xs space-y-1 ${
                      msg.sender === 'admin'
                        ? 'bg-white border border-gold/50 text-slate-800'
                        : 'ml-auto bg-royal text-white'
                    }`}
                  >
                    {msg.text && <p>{msg.text}</p>}
                    {msg.attachmentUrl && (
                      <a
                        href={msg.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline text-goldLight block"
                      >
                        View Attachment
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendSupportMessage} className="space-y-2">
              <div className="flex items-center gap-2">
                <label className="p-2.5 rounded-xl border border-slate-300 text-slate-600 cursor-pointer hover:bg-slate-50">
                  <Paperclip className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setSupportFile(e.target.files?.[0] || null)}
                  />
                </label>
                <input
                  type="text"
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  placeholder="Type your message..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-royal"
                />
                <button
                  type="submit"
                  disabled={supportSending}
                  className="px-4 py-2.5 rounded-xl bg-royal text-goldLight font-semibold text-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </div>
              {supportFile && (
                <p className="text-[11px] text-slate-600">Attached: {supportFile.name}</p>
              )}
            </form>
          </section>
        ) : activeTab === 'workspace' ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-royal">Your Workspace</h2>
              {workspaceView && (
                <button
                  onClick={() => setWorkspaceView(null)}
                  className="flex items-center gap-1 text-xs font-semibold text-royal underline"
                >
                  <X className="w-3.5 h-3.5" /> Back to Menu
                </button>
              )}
            </div>

            {!workspaceView ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { id: 'bank', label: 'Bank Details', icon: Landmark },
                  { id: 'deposit', label: 'Deposit', icon: ArrowDownCircle },
                  { id: 'withdrawal', label: 'Withdrawal', icon: ArrowUpCircle },
                  { id: 'order', label: 'Order', icon: ShoppingBag },
                  { id: 'commission', label: 'Commission', icon: Percent },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setWorkspaceView(item.id)}
                      className="bg-white border border-gold/40 rounded-2xl p-5 flex flex-col items-center justify-center gap-2 hover:border-royal transition shadow-sm"
                    >
                      <Icon className="w-6 h-6 text-royal" />
                      <span className="text-xs font-bold text-slate-800">{item.label}</span>
                    </button>
                  );
                })}
                <button
                  onClick={handleLogout}
                  className="bg-white border border-rose-200 rounded-2xl p-5 flex flex-col items-center justify-center gap-2 hover:bg-rose-50 transition shadow-sm"
                >
                  <LogOut className="w-6 h-6 text-rose-600" />
                  <span className="text-xs font-bold text-rose-600">Logout</span>
                </button>
              </div>
            ) : workspaceView === 'bank' ? (
              <form
                onSubmit={handleSaveBankDetails}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-royal">Bank Details</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Account Type</label>
                    <select
                      value={bankForm.accountType}
                      onChange={(e) => setBankForm({ ...bankForm, accountType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    >
                      <option>Savings</option>
                      <option>Current</option>
                      <option>Corporate</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Bank Name</label>
                    <select
                      value={bankForm.bankName}
                      onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    >
                      {INDIAN_BANKS.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Account Holder Name</label>
                    <input
                      required
                      value={bankForm.holderName}
                      onChange={(e) => setBankForm({ ...bankForm, holderName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Mobile Number</label>
                    <input
                      required
                      value={bankForm.mobile}
                      onChange={(e) => setBankForm({ ...bankForm, mobile: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">IFSC Code</label>
                    <input
                      required
                      value={bankForm.ifsc}
                      onChange={(e) => setBankForm({ ...bankForm, ifsc: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Card Number (Optional)</label>
                    <input
                      value={bankForm.cardNumber}
                      onChange={(e) => setBankForm({ ...bankForm, cardNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Account Number</label>
                    <input
                      required
                      value={bankForm.accountNumber}
                      onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Confirm Account Number</label>
                    <input
                      required
                      value={bankForm.confirmAccountNumber}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, confirmAccountNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-royal text-goldLight font-semibold text-sm"
                >
                  Save Details
                </button>
              </form>
            ) : workspaceView === 'deposit' ? (
              <form
                onSubmit={handleSubmitDeposit}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-royal">Security Deposit</h3>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
                    45-Day Refund Policy
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {DEPOSIT_TIERS.map((tier) => (
                    <button
                      type="button"
                      key={tier.id}
                      onClick={() => setSelectedDeposit(tier)}
                      className={`p-3 rounded-xl border text-left ${
                        selectedDeposit.id === tier.id
                          ? 'border-royal bg-purple-50'
                          : 'border-slate-200'
                      }`}
                    >
                      <p className="text-sm font-bold text-royal">{tier.label}</p>
                      <p className="text-[10px] text-slate-500">{tier.note}</p>
                    </button>
                  ))}
                </div>

                {mainConfig.qrDeposit ? (
                  <div className="p-3 rounded-xl bg-slate-50 border text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700">Pay via Admin Deposit QR</p>
                    <img
                      src={mainConfig.qrDeposit || mainConfig.qrUrl || mainConfig.qrImageBase64}
                      alt="Deposit QR"
                      className="w-40 h-40 mx-auto object-contain rounded-lg bg-white p-2 border"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Admin deposit QR will appear here once configured in <code>config/main</code>.
                  </p>
                )}

                <div className="space-y-2">
  <p className="text-xs font-semibold text-slate-700">Pay via UPI App</p>
  <div className="grid grid-cols-2 gap-2">
    {[
     { name: 'PhonePe', logo: '/Phonepay.jpg' },
{ name: 'Google Pay', logo: '/Gpay.jpg' },
{ name: 'Paytm', logo: '/Paytm.jpg' },
{ name: 'Navi', logo: '/Navi.jpg' },
      
      
      
    ].map((app) => (
      <a
        key={app.name}
        href={
          mainConfig.upiId
            ? `upi://pay?pa=${encodeURIComponent(mainConfig.upiId)}&pn=MagicPay&am=${encodeURIComponent(selectedDeposit.amount)}&cu=INR`
            : '#upi-missing'
        }
        onClick={(e) => {
          if (!mainConfig.upiId) {
            e.preventDefault();
            notify('UPI ID not set yet.');
          }
        }}
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-slate-800"
      >
        <img src={app.logo} alt={app.name} className="h-7 w-7 rounded-lg object-contain bg-white border" />
        <span>{app.name}</span>
      </a>
    ))}
  </div>
</div>

<div className="grid grid-cols-2 gap-2 pt-1">
  <button
    type="button"
    onClick={() => {
      if (!mainConfig.upiId) return notify('UPI ID not set yet.');
      navigator.clipboard?.writeText(mainConfig.upiId);
      notify('UPI ID copied.');
    }}
    className="rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800"
  >
    Copy UPI ID
  </button>
  <button
    type="button"
    onClick={() => {
      const qrDownload = mainConfig.qrDeposit || mainConfig.qrUrl || mainConfig.qrImageBase64; if (!qrDownload) return notify('QR not available.');
      const a = document.createElement('a');
      a.href = qrDownload;
      a.download = 'magicpay-deposit-qr.png';
      a.click();
    }}
    className="rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800"
  >
    Download QR
  </button>
  <a
    href={mainConfig.telegramLink || 'https://t.me/'}
    target="_blank"
    rel="noreferrer"
    className="rounded-xl bg-royal py-2 text-center text-xs font-semibold text-goldLight"
  >
    Telegram
  </a>
  <button
    type="button"
    onClick={() => {
      if (mainConfig.supportUrl) window.open(mainConfig.supportUrl, '_blank', 'noopener,noreferrer');
      else {
        setWorkspaceView(null);
        setActiveTab('support');
      }
    }}
    className="rounded-xl border border-royal py-2 text-xs font-semibold text-royal"
  >
    Support Hub
  </button>
</div>
              </form>
            ) : workspaceView === 'withdrawal' ? (
            <div className="space-y-3">
              <form
                onSubmit={handleSubmitWithdrawal}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-royal">Withdrawal Request</h3>
                <div>
                  <label className="block text-xs font-medium mb-1">Holder Name</label>
                  <input
                    required
                    value={withdrawalForm.holderName}
                    onChange={(e) =>
                      setWithdrawalForm({ ...withdrawalForm, holderName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Bank Name</label>
                  <select
                    value={withdrawalForm.bankName}
                    onChange={(e) =>
                      setWithdrawalForm({ ...withdrawalForm, bankName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                  >
                    {INDIAN_BANKS.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Account Number</label>
                  <input
                    required
                    value={withdrawalForm.accountNumber}
                    onChange={(e) =>
                      setWithdrawalForm({ ...withdrawalForm, accountNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">IFSC Code</label>
                  <input
                    required
                    value={withdrawalForm.ifsc}
                    onChange={(e) =>
                      setWithdrawalForm({ ...withdrawalForm, ifsc: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={withdrawalForm.amount}
                    onChange={(e) =>
                      setWithdrawalForm({ ...withdrawalForm, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={withdrawalSubmitting}
                  className="w-full py-2.5 rounded-xl bg-royal text-goldLight font-semibold text-sm"
                >
                  {withdrawalSubmitting ? 'Saving...' : 'Save & Request Withdrawal'}
                </button>
              </form>
            
            {lastWithdrawal && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">Status: Pending (24-48 hours)</div>
      )}
    </div>
  ) : workspaceView === 'order' ? (
              <form
                onSubmit={handleSubmitOrder}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-royal">Orders</h3>
                  <a
                    href={mainConfig.telegramGiftLink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-royal underline"
                  >
                    Telegram Coin Gift Link
                  </a>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {ORDER_TIERS.map((tier) => (
                    <button
                      type="button"
                      key={tier.id}
                      onClick={() => setSelectedOrder(tier)}
                      className={`p-3 rounded-xl border text-left ${
                        selectedOrder.id === tier.id
                          ? 'border-royal bg-purple-50'
                          : 'border-slate-200'
                      }`}
                    >
                      <p className="text-sm font-bold text-royal">{tier.label}</p>
                      <p className="text-[10px] text-slate-500">{tier.note}</p>
                    </button>
                  ))}
                </div>

                {mainConfig.qrOrders && (
                  <div className="p-3 rounded-xl bg-slate-50 border text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700">Admin Order QR</p>
                    <img
                      src={mainConfig.qrOrders || mainConfig.qrUrl || mainConfig.qrImageBase64}
                      alt="Order QR"
                      className="w-40 h-40 mx-auto object-contain rounded-lg bg-white p-2 border"
                    />
                  </div>
                )}

                <div className="space-y-2">
  <p className="text-xs font-semibold text-slate-700">Pay via UPI App</p>
  <div className="grid grid-cols-2 gap-2">
    {[
    
     { name: 'PhonePe', logo: '/Phonepay.jpg' },
{ name: 'Google Pay', logo: '/Gpay.jpg' },
{ name: 'Paytm', logo: '/Paytm.jpg' },
{ name: 'Navi', logo: '/Navi.jpg' },             
    ].map((app) => (
      <a
        key={app.name}
        href={
          mainConfig.upiId
            ? `upi://pay?pa=${encodeURIComponent(mainConfig.upiId)}&pn=MagicPay&am=${encodeURIComponent(selectedOrder.amount)}&cu=INR`
            : '#upi-missing'
        }
        onClick={(e) => {
          if (!mainConfig.upiId) {
            e.preventDefault();
            notify('UPI ID not set yet.');
          }
        }}
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-slate-800"
      >
        <img src={app.logo} alt={app.name} className="h-7 w-7 rounded-lg object-contain bg-white border" />
        <span>{app.name}</span>
      </a>
    ))}
  </div>
</div>

<div className="grid grid-cols-2 gap-2 pt-1">
  <button
    type="button"
    onClick={() => {
      if (!mainConfig.upiId) return notify('UPI ID not set yet.');
      navigator.clipboard?.writeText(mainConfig.upiId);
      notify('UPI ID copied.');
    }}
    className="rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800"
  >
    Copy UPI ID
  </button>
  <button
    type="button"
    onClick={() => {
      if (!mainConfig.qrOrders) return notify('QR not available.');
      const a = document.createElement('a');
      a.href = mainConfig.qrOrders;
      a.download = 'magicpay-orders-qr.png';
      a.click();
    }}
    className="rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800"
  >
    Download QR
  </button>
  <a
    href={mainConfig.telegramLink || 'https://t.me/'}
    target="_blank"
    rel="noreferrer"
    className="rounded-xl bg-royal py-2 text-center text-xs font-semibold text-goldLight"
  >
    Telegram
  </a>
  <button
    type="button"
    onClick={() => {
      if (mainConfig.supportUrl) window.open(mainConfig.supportUrl, '_blank', 'noopener,noreferrer');
      else {
        setWorkspaceView(null);
        setActiveTab('support');
      }
    }}
    className="rounded-xl border border-royal py-2 text-xs font-semibold text-royal"
  >
    Support Hub
  </button>
</div>
              </form>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h3 className="text-sm font-bold text-royal">Commission Plans</h3>
                <div className="space-y-2.5">
                  {commissionPlans.map((plan) => (
                    <button
                      type="button"
                      key={plan.id}
                      onClick={() => setSelectedCommission(plan)}
                      className={`w-full p-4 rounded-xl border flex items-center justify-between text-left ${
                        selectedCommission.id === plan.id
                          ? 'border-royal bg-purple-50'
                          : 'border-slate-200'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{plan.name}</p>
                        <p className="text-xs text-slate-500">{plan.desc}</p>
                      </div>
                      <span className="text-base font-bold text-royal">{plan.rate}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={commissionSending}
                  onClick={handleSendCommissionPlan}
                  className="w-full py-2.5 rounded-xl bg-royal text-goldLight font-semibold text-sm"
                >
                  {commissionSending ? 'Sending...' : 'Send Commission Plan to Support'}
                </button>
              </div>
            )}
          </section>
        ) : (
          /* Admin Panel */
          <section className="space-y-5">
            <div className="flex items-center gap-2 text-royal">
              <ShieldCheck className="w-5 h-5" />
              <h2 className="text-base font-bold">Admin Panel</h2>
            </div>

            <form
              onSubmit={handleSaveAdminConfig}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-royal">Main Configuration (config/main)</h3>
              <input
                value={adminConfigForm.tickerText}
                onChange={(e) =>
                  setAdminConfigForm({ ...adminConfigForm, tickerText: e.target.value })
                }
                placeholder="Ticker announcement"
                className="w-full px-3 py-2 rounded-xl border text-sm"
              />
              <input
                value={adminConfigForm.qrDeposit}
                onChange={(e) =>
                  setAdminConfigForm({ ...adminConfigForm, qrDeposit: e.target.value })
                }
                placeholder="Deposit QR Image URL"
                className="w-full px-3 py-2 rounded-xl border text-sm"
              />
              <input
                value={adminConfigForm.qrOrders}
                onChange={(e) =>
                  setAdminConfigForm({ ...adminConfigForm, qrOrders: e.target.value })
                }
                placeholder="Orders QR Image URL"
                className="w-full px-3 py-2 rounded-xl border text-sm"
              />
              <input
                value={adminConfigForm.telegramLink}
                onChange={(e) =>
                  setAdminConfigForm({ ...adminConfigForm, telegramLink: e.target.value })
                }
                placeholder="Telegram Support URL"
                className="w-full px-3 py-2 rounded-xl border text-sm"
              />
              <input
                value={adminConfigForm.telegramGiftLink}
                onChange={(e) =>
                  setAdminConfigForm({ ...adminConfigForm, telegramGiftLink: e.target.value })
                }
                placeholder="Telegram Coin Gift URL"
                className="w-full px-3 py-2 rounded-xl border text-sm"
              />
              <input
        value={adminConfigForm.upiId}
        onChange={(e) =>
          setAdminConfigForm({ ...adminConfigForm, upiId: e.target.value })
        }
        placeholder="UPI ID (e.g. magicpay@okaxis)"
        className="w-full px-3 py-2 rounded-xl border text-sm"
      />
      <input
        value={adminConfigForm.supportUrl}
        onChange={(e) =>
          setAdminConfigForm({ ...adminConfigForm, supportUrl: e.target.value })
        }
        placeholder="Support Hub URL (https://...)"
        className="w-full px-3 py-2 rounded-xl border text-sm"
      />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-royal text-goldLight text-xs font-semibold"
              >
                Save Config
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-royal">Pending &amp; Recent Deposits</h3>
              {adminDeposits.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {d.email} — ₹{d.amount} ({d.status})
                    </p>
                    <p className="text-slate-500">UTR: {d.utr || 'N/A'}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleAdminUpdateStatus('deposits', d.id, 'approved')}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleAdminUpdateStatus('deposits', d.id, 'rejected')}
                      className="px-2.5 py-1 rounded bg-rose-600 text-white"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-royal">Pending &amp; Recent Withdrawals</h3>
              {adminWithdrawals.map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {w.email} — ₹{w.amount} ({w.status})
                    </p>
                    <p className="text-slate-500">
                      {w.bankName} • {w.accountNumber}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleAdminUpdateStatus('withdrawals', w.id, 'approved')}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleAdminUpdateStatus('withdrawals', w.id, 'rejected')}
                      className="px-2.5 py-1 rounded bg-rose-600 text-white"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Bottom Navigation */}
      {user && (
        <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30">
          <div className="max-w-4xl mx-auto grid grid-cols-3">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`py-2.5 flex flex-col items-center gap-0.5 text-xs font-semibold ${
                activeTab === 'dashboard' ? 'text-royal' : 'text-slate-500'
              }`}
            >
              <Wallet className="w-5 h-5" />
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab('support')}
              className={`py-2.5 flex flex-col items-center gap-0.5 text-xs font-semibold ${
                activeTab === 'support' ? 'text-royal' : 'text-slate-500'
              }`}
            >
              <Headphones className="w-5 h-5" />
              Support Hub
            </button>
            <button
              onClick={() => setActiveTab('workspace')}
              className={`py-2.5 flex flex-col items-center gap-0.5 text-xs font-semibold ${
                activeTab === 'workspace' ? 'text-royal' : 'text-slate-500'
              }`}
            >
              <Building2 className="w-5 h-5" />
              Workspace
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
