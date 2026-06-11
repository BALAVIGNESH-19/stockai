import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, ShieldCheck, Zap, Star, CheckCircle2, Lock, ArrowRight,
  TrendingUp, CircleDot, Landmark, Smartphone, AlertCircle, Eye, EyeOff,
  RefreshCw
} from 'lucide-react';
import { cn } from '../utils/cn';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount?: number; // Pre-filled amount, e.g. 999 for Pro upgrade
  onSuccess: (amountAdded: number) => void;
  walletBalance: number;
}

type PaymentStep = 'input' | 'pin' | 'processing' | 'success';

export const PaymentModal: React.FC<PaymentModalProps> = ({ 
  isOpen, 
  onClose, 
  amount: initialAmount, 
  onSuccess,
  walletBalance
}) => {
  const [selectedAmount, setSelectedAmount] = useState<string>(
    initialAmount ? initialAmount.toString() : '5000'
  );
  const [bank, setBank] = useState<'hdfc' | 'sbi' | 'icici'>('hdfc');
  const [paymentMethod, setPaymentMethod] = useState<'gpay' | 'phonepe' | 'paytm' | 'bhim' | 'netbanking'>('gpay');
  const [step, setStep] = useState<PaymentStep>('input');
  
  // PIN Keyboard states
  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  
  // Handshake execution logs
  const [logs, setLogs] = useState<string[]>([]);
  const logIntervalRef = useRef<any>(null);

  useEffect(() => {
    if (initialAmount) {
      setSelectedAmount(initialAmount.toString());
    }
  }, [initialAmount]);

  // Reset modal state on close/open
  useEffect(() => {
    if (isOpen) {
      setStep('input');
      setPin('');
      setLogs([]);
    }
  }, [isOpen]);

  const handlePresetClick = (val: number) => {
    setSelectedAmount(val.toString());
  };

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      setPin(prev => prev + num);
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
  };

  const startProcessingHandshake = (amountToDeposit: number) => {
    setStep('processing');
    setLogs([]);
    let currentLogs: string[] = [];
    
    const appendLog = (msg: string, delay: number) => {
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
          resolve();
        }, delay);
      });
    };

    const runLogs = async () => {
      await appendLog('🚀 Initiating secure payment gateway tunnel (AES-256-GCM)...', 300);
      await appendLog(`🏦 Handshaking with NPCI UPI clearing switch (Merchant ID: ANGEL_ONE_T1)...`, 600);
      await appendLog(`🔒 Verifying 2FA encryption header signature using security token...`, 400);
      await appendLog(`📡 Routing direct debit payload directly to ${bank.toUpperCase()} Core Banking Server...`, 600);
      await appendLog(`💸 Debit signal processed successfully. Reference code: ${Math.random().toString(36).substring(2, 10).toUpperCase()}`, 500);
      await appendLog(`💾 Updating ledger limits of Client Terminal ID: NSE-EQ-${Math.floor(100000 + Math.random() * 900000)}...`, 500);
      await appendLog(`🎉 SUCCESS! ₹${amountToDeposit.toLocaleString()} successfully credited into your trading balance limit.`, 500);
      
      setTimeout(() => {
        setStep('success');
        onSuccess(amountToDeposit);
      }, 800);
    };

    runLogs();
  };

  const handleProceed = () => {
    const numericAmount = parseFloat(selectedAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      alert("Invalid Amount: Please insert a valid amount greater than zero to deposit.");
      return;
    }

    if (paymentMethod === 'netbanking') {
      // Netbanking skips UPI PIN pad but goes to direct processing
      startProcessingHandshake(numericAmount);
    } else {
      setPin('');
      setStep('pin');
    }
  };

  const handlePinSubmit = () => {
    if (pin.length !== 4) {
      alert("Error: Please provide your full 4-digit security UPI Pin to authorize this trade margin debit.");
      return;
    }
    const numericAmount = parseFloat(selectedAmount) || 0;
    startProcessingHandshake(numericAmount);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        {/* Backdrop blur spacer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/85 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 30 }}
          className="relative w-full max-w-md bg-zinc-950 border border-zinc-900 rounded-[32px] overflow-hidden shadow-2xl flex flex-col"
        >
          {/* Angel One Identity Stripe */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 h-1.5 w-full animate-pulse" />

          {/* Render Step Content */}
          {step === 'input' && (
            <div className="p-6 md:p-8 space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                    <Landmark className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                      APEX Funding
                      {initialAmount && (
                        <span className="text-[7.5px] font-black bg-emerald-500 text-black px-1.5 py-0.5 rounded uppercase leading-none">
                          PRO PLAN Upgrade
                        </span>
                      )}
                    </h3>
                    <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">NSE / BSE Trading Account Ledger</p>
                  </div>
                </div>
                <button 
                  onClick={onClose}
                  className="p-2 hover:bg-zinc-900 rounded-xl text-zinc-500 hover:text-white transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Amount Entry Wrapper */}
              <div className="space-y-2 bg-black/60 p-5 rounded-2xl border border-zinc-900">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest block">Enter Credit Amount (INR)</label>
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-black text-zinc-300">₹</span>
                  <input
                    type="number"
                    value={selectedAmount}
                    onChange={(e) => setSelectedAmount(e.target.value)}
                    placeholder="Enter amount"
                    disabled={!!initialAmount}
                    className="w-full text-3xl font-black text-white bg-transparent outline-none border-b border-transparent focus:border-zinc-800 transition-colors placeholder:text-zinc-800 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                {!initialAmount && (
                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-zinc-900/40">
                    {[1000, 5000, 10000, 25000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handlePresetClick(val)}
                        className={cn(
                          "py-1.5 px-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-bold text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer",
                          selectedAmount === val.toString() && "bg-blue-600 border-blue-500 text-white hover:bg-blue-600"
                        )}
                      >
                        +₹{val.toLocaleString()}
                      </button>
                    ))}
                  </div>
                )}
                
                {initialAmount && (
                  <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-tight pt-1">
                    💡 This subscription will debit ₹999 from your bank to unlock institutional-grade AI signals.
                  </p>
                )}
              </div>

              {/* Linked Bank Account Select */}
              <div className="space-y-2.5">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest block">Debit Bank Account Source</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'hdfc', code: 'HDFC', label: 'HDFC Bank savings', ac: '•••• 9102' },
                    { id: 'sbi', code: 'SBI', label: 'St. Bank of India', ac: '•••• 4829' },
                    { id: 'icici', code: 'ICICI', label: 'ICICI Bank premium', ac: '•••• 7183' }
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBank(item.id as any)}
                      className={cn(
                        "p-3 rounded-xl border border-zinc-900 bg-black/20 hover:bg-zinc-900/30 text-left transition-all flex flex-col justify-between h-20 group cursor-pointer",
                        bank === item.id && "bg-zinc-900 border-indigo-500/40"
                      )}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={cn(
                          "text-[9px] font-black tracking-widest px-1 py-0.5 rounded border border-zinc-800 group-hover:text-white transition-colors",
                          bank === item.id ? "bg-indigo-600 text-white border-transparent" : "text-zinc-500"
                        )}>
                          {item.code}
                        </span>
                        <CircleDot className={cn("w-3.5 h-3.5", bank === item.id ? "text-indigo-400" : "text-zinc-800")} />
                      </div>
                      <div>
                        <p className="text-[8px] font-semibold text-zinc-400 truncate w-full">{item.label}</p>
                        <p className="text-[9px] font-mono font-bold text-zinc-500 tracking-tighter mt-0.5">{item.ac}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* UPI & Netbanking gateway selector */}
              <div className="space-y-2">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest block">Choose Secure Secure Interface Gateway</label>
                <div className="space-y-2">
                  {[
                    { id: 'gpay', name: 'Google Pay', icon: '⚡ GPAY', color: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/15' },
                    { id: 'phonepe', name: 'PhonePe UPI App', icon: '🟣 PhonePe', color: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/15' },
                    { id: 'paytm', name: 'Paytm Secure wallet', icon: '🔵 Paytm', color: 'bg-sky-500/10 border-sky-500/20 text-sky-400 hover:bg-sky-500/15' },
                    { id: 'bhim', name: 'BHIM (Govt of India UPI)', icon: '🟠 BHIM UPI', color: 'bg-orange-500/10 border-orange-500/20 text-orange-400 hover:bg-orange-500/15' },
                    { id: 'netbanking', name: 'Net Banking transfer', icon: '🖥️ Netbanking', color: 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800' }
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setPaymentMethod(ch.id as any)}
                      className={cn(
                        "w-full p-3.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-all cursor-pointer",
                        paymentMethod === ch.id 
                          ? "bg-zinc-900 border-indigo-500 text-white outline-none scale-[1.01]" 
                          : "bg-black/40 border-zinc-900 text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className={cn("text-[9px] font-black px-2 py-0.5 rounded-md text-center", ch.color)}>
                          {ch.icon}
                        </span>
                        <span className="text-xs text-zinc-200 tracking-tight font-medium">{ch.name}</span>
                      </div>
                      <div className={cn(
                        "w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all",
                        paymentMethod === ch.id ? "border-indigo-500 bg-indigo-500" : "border-zinc-800 bg-transparent"
                      )}>
                        {paymentMethod === ch.id && <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={handleProceed}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-600/10 rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer group"
              >
                Proceed to Add ₹{parseFloat(selectedAmount || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                <ArrowRight className="w-4 h-4 text-indigo-300 group-hover:translate-x-1 transition-transform" />
              </button>

              <div className="flex items-center justify-center gap-4 text-[9px] font-bold text-zinc-600 uppercase tracking-widest pt-2 border-t border-zinc-900/60">
                <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> PCI-DSS</span>
                <span className="w-1 h-1 rounded-full bg-zinc-800" />
                <span className="flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> NPCI SECURE</span>
              </div>
            </div>
          )}

          {step === 'pin' && (
            <div className="p-6 md:p-8 space-y-6 flex flex-col justify-between">
              {/* UPI PIN Security Keyboard page */}
              <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 text-[10px] font-black">
                    UPI
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-white uppercase tracking-wider">Authorize NPCI payment</h3>
                    <p className="text-[8px] text-zinc-500 font-bold uppercase tracking-widest">Linked: {bank.toUpperCase()} {bank === 'hdfc' ? '•••• 9102' : bank === 'sbi' ? '•••• 4829' : '•••• 7183'}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setStep('input')}
                  className="px-2.5 py-1 text-[8px] font-black uppercase text-zinc-400 bg-zinc-900 border border-zinc-800 hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  Back
                </button>
              </div>

              {/* Payment Context Header */}
              <div className="text-center space-y-2 py-2">
                <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-extrabold">Amount Requested by APEX Terminal</p>
                <p className="text-4xl font-extrabold text-white tracking-tight">₹{parseFloat(selectedAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                <div className="inline-flex items-center gap-1 bg-black/60 px-3 py-1 rounded-full border border-zinc-900 text-[8.5px] uppercase tracking-wider text-zinc-400 font-bold">
                  <Lock className="w-3 h-3 text-emerald-500" /> AES-256 Crypto Shield
                </div>
              </div>

              {/* Pin Entry Indicators */}
              <div className="flex flex-col items-center space-y-3 p-4 bg-black/40 border border-zinc-900 rounded-2xl">
                <p className="text-[9px] uppercase font-black tracking-widest text-zinc-500 flex items-center justify-between w-full px-2">
                  <span>Enter 4-Digit Security UPI Pin</span>
                  <button 
                    onClick={() => setShowPin(!showPin)} 
                    className="hover:text-zinc-300 tracking-normal lowercase text-[8px] flex items-center gap-1 font-sans"
                  >
                    {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showPin ? '[hide code]' : '[view code]'}
                  </button>
                </p>

                <div className="flex items-center gap-4 py-3">
                  {[0, 1, 2, 3].map((index) => {
                    const isActive = pin.length > index;
                    return (
                      <div 
                        key={index} 
                        className={cn(
                          "w-4 h-4 rounded-full border transition-all duration-150 flex items-center justify-center font-mono text-xs font-black",
                          isActive 
                            ? "border-emerald-500 bg-emerald-500/10 text-emerald-400" 
                            : "border-zinc-800 bg-transparent text-zinc-700"
                        )}
                      >
                        {isActive && showPin ? pin[index] : isActive ? '•' : ''}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Custom Numeric Digital Keypad */}
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleKeyPress(digit)}
                      className="py-4 bg-zinc-900/60 active:bg-zinc-800 border border-zinc-900 hover:border-zinc-800 text-white font-black text-sm rounded-xl transition-all font-mono shadow-sm flex items-center justify-center cursor-pointer select-none"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleBackspace}
                    className="py-4 bg-zinc-900/40 active:bg-zinc-850 hover:bg-zinc-800/20 text-zinc-500 hover:text-rose-400 text-xs font-black rounded-xl transition-all cursor-pointer select-none"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeyPress('0')}
                    className="py-4 bg-zinc-900/60 active:bg-zinc-800 border border-zinc-900 hover:border-zinc-800 text-white font-black text-sm rounded-xl transition-all font-mono flex items-center justify-center cursor-pointer select-none"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={handlePinSubmit}
                    disabled={pin.length !== 4}
                    className="py-4 bg-emerald-500 hover:bg-emerald-400 hover:scale-[1.02] disabled:scale-100 placeholder: text-black font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-emerald-500/10 cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-650 disabled:shadow-none flex items-center justify-center select-none"
                  >
                    Submit ✓
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'processing' && (
            <div className="p-8 space-y-6 text-center flex flex-col items-center py-12">
              <div className="relative w-16 h-16 mb-4 flex items-center justify-center">
                <RefreshCw className="w-12 h-12 text-indigo-500 animate-spin" />
                <div className="absolute inset-0 border-4 border-dashed border-indigo-500/10 rounded-full animate-pulse-slow" />
              </div>
              
              <div className="space-y-1">
                <h3 className="text-sm font-black text-white uppercase tracking-widest">Broadcasting Transaction Payload...</h3>
                <p className="text-[9px] text-zinc-500 uppercase font-extrabold tracking-widest">Do not refresh or disconnect from broker bridge</p>
              </div>

              {/* Handshake logs list */}
              <div className="w-full bg-black/90 p-4 rounded-xl border border-zinc-900 font-mono text-[9px] text-zinc-400 text-left min-h-36 max-h-44 overflow-y-auto leading-relaxed space-y-1.5 select-none">
                {logs.map((log, i) => (
                  <p key={i} className={cn(
                    log.includes('SUCCESS') ? "text-emerald-400 font-bold" : "text-zinc-400"
                  )}>
                    {log}
                  </p>
                ))}
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="p-8 space-y-6 text-center flex flex-col items-center py-12 animate-in fade-in zoom-in duration-300">
              <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center mb-2 shadow-2xl shadow-emerald-500/15 animate-bounce">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              </div>
              
              <div className="space-y-2">
                <h3 className="text-xl font-black text-white uppercase tracking-tight">Funds Deposited</h3>
                <p className="text-zinc-400 text-sm leading-relaxed px-4">
                  ₹{parseFloat(selectedAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} has been added successfully to your terminal credit.
                </p>
              </div>

              <div className="w-full p-4 rounded-xl bg-zinc-900/40 border border-zinc-900 text-left text-[11px] text-zinc-400 font-medium space-y-1.5">
                <p>Status: <strong className="text-emerald-400">NSE-EQ Credited</strong></p>
                <p>Transaction ID: <span className="text-zinc-200 font-mono">TXN-SMP-${Math.floor(10000000 + Math.random() * 90000000)}</span></p>
                <p>Settlement Node: <span className="text-zinc-200 uppercase">NPCI-UPI-{bank.toUpperCase()}</span></p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 text-white font-black text-xs uppercase tracking-widest border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
