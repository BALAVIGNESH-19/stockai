import React, { useState, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  ReferenceLine, 
  Cell, 
  CartesianGrid 
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, 
  TrendingDown, 
  HelpCircle, 
  Info,
  Layers,
  Award,
  AlertTriangle,
  RotateCcw,
  Percent,
  CheckCircle2,
  PieChart as PieIcon,
  Calendar,
  Clock,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { Holding, Order } from '../types';

interface PortfolioPnLChartProps {
  holdings: Holding[];
  orders: Order[];
}

// Format millisecond duration into elegant human-readable strings
const formatDuration = (ms: number): string => {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) {
    if (days >= 365) {
      const years = (days / 365).toFixed(1);
      return `${years} yr${Number(years) > 1 ? 's' : ''}`;
    }
    if (days >= 30) {
      const months = Math.floor(days / 30);
      const remainingDays = days % 30;
      if (remainingDays === 0) return `${months} mo${months > 1 ? 's' : ''}`;
      return `${months} mo${months > 1 ? 's' : ''}, ${remainingDays} d`;
    }
    return `${days} day${days > 1 ? 's' : ''}`;
  }
  if (hours > 0) {
    const remainingMins = minutes % 60;
    if (remainingMins === 0) return `${hours} hr${hours > 1 ? 's' : ''}`;
    return `${hours} hr${hours > 1 ? 's' : ''}, ${remainingMins} min`;
  }
  if (minutes > 0) {
    return `${minutes} min${minutes > 1 ? 's' : ''}`;
  }
  return "Less than a min";
};

// Mock data featuring simulated entry / exit dates to calculate durations when user is in simulation/demo mode
const SAMPLE_HOLDINGS = [
  { symbol: 'RELIANCE.NS', label: 'RELIANCE', pnl: 12450.50, pnlPercent: 8.54, type: 'Holding', quantity: 50, invested: 145700, currentValue: 158150.5, avgBuyPrice: 2914.00, currentPrice: 3163.00, entryDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'TCS.NS', label: 'TCS', pnl: -6200.00, pnlPercent: -3.85, type: 'Holding', quantity: 40, invested: 161200, currentValue: 155000, avgBuyPrice: 4030.00, currentPrice: 3875.00, entryDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'INFY.NS', label: 'INFY', pnl: 8100.00, pnlPercent: 12.14, type: 'Holding', quantity: 45, invested: 66720, currentValue: 74820, avgBuyPrice: 1482.66, currentPrice: 1662.66, entryDate: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'HDFCBANK.NS', label: 'HDFCBANK', pnl: -3500.00, pnlPercent: -1.98, type: 'Holding', quantity: 110, invested: 176500, currentValue: 173000, avgBuyPrice: 1604.54, currentPrice: 1572.72, entryDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'WIPRO.NS', label: 'WIPRO', pnl: 4120.00, pnlPercent: 9.42, type: 'Holding', quantity: 90, invested: 43740, currentValue: 47860, avgBuyPrice: 486.00, currentPrice: 531.77, entryDate: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000).toISOString() }
];

const SAMPLE_ORDERS = [
  { symbol: 'RELIANCE.NS', label: 'RELIANCE (18 May)', pnl: 5800.00, pnlPercent: 15.2, type: 'Closed', quantity: 15, invested: 38150, currentValue: 43950, avgBuyPrice: 2543.33, currentPrice: 2930.00, entryDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(), exitDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'SBIN.NS', label: 'SBIN (19 May)', pnl: 2950.00, pnlPercent: 8.9, type: 'Closed', quantity: 50, invested: 33150, currentValue: 36100, avgBuyPrice: 663.00, currentPrice: 722.00, entryDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(), exitDate: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'ICICIBANK.NS', label: 'ICICI (21 May)', pnl: -1850.00, pnlPercent: -4.2, type: 'Closed', quantity: 40, invested: 44050, currentValue: 42200, avgBuyPrice: 1101.25, currentPrice: 1055.00, entryDate: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000).toISOString(), exitDate: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString() },
  { symbol: 'BHARTIARTL.NS', label: 'AIRTEL (22 May)', pnl: 7200.00, pnlPercent: 18.4, type: 'Closed', quantity: 30, invested: 39120, currentValue: 46320, avgBuyPrice: 1304.00, currentPrice: 1544.00, entryDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(), exitDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() }
];

export const PortfolioPnLChart: React.FC<PortfolioPnLChartProps> = ({ holdings, orders }) => {
  const [activeTab, setActiveTab] = useState<'holdings' | 'closed'>('holdings');
  const [useSampleData, setUseSampleData] = useState(false);

  // Determine if we are forced to use sample data due to empty real state
  const isRealStateEmpty = useMemo(() => {
    const hasHoldings = holdings && holdings.length > 0;
    const hasClosed = orders && orders.some(o => o.type === 'SELL' && o.realizedPnL !== undefined);
    return !hasHoldings && !hasClosed;
  }, [holdings, orders]);

  // Activate sample data either if empty or forced
  const isDemoActive = isRealStateEmpty || useSampleData;

  // Process data for the active positions tab
  const activePositionsData = useMemo(() => {
    const source = isDemoActive ? SAMPLE_HOLDINGS : holdings;
    if (!source || source.length === 0) return [];
    
    return source.map(h => {
      // For types, differentiate raw firestore output or sample formatting
      const pnl = 'unrealizedPnL' in h ? h.unrealizedPnL : (h as any).pnl || 0;
      const pnlPercent = 'unrealizedPnLPercent' in h ? h.unrealizedPnLPercent : (h as any).pnlPercent || 0;
      const invested = 'investedValue' in h ? h.investedValue : (h as any).invested || 0;
      const currentVal = 'currentValue' in h ? h.currentValue : (h as any).currentValue || 0;
      const avgPrice = 'avgBuyPrice' in h ? h.avgBuyPrice : (h as any).avgBuyPrice || 0;
      const curPrice = 'currentPrice' in h ? h.currentPrice : (h as any).currentPrice || 0;

      // Extract trade timestamps to output timeline info inside interactive tooltips
      let entryDateStr = 'N/A';
      let durationStr = 'N/A';

      if (isDemoActive) {
        if ((h as any).entryDate) {
          const entryDateObj = new Date((h as any).entryDate);
          entryDateStr = entryDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          durationStr = formatDuration(Date.now() - entryDateObj.getTime());
        }
      } else {
        // Search user's historical BUY orders for the matching asset to get authentic start dates.
        const matchesOfAsset = orders.filter(o => o.symbol === h.symbol && o.type === 'BUY');
        if (matchesOfAsset.length > 0) {
          const earliestBuy = matchesOfAsset.reduce((earliest, cur) => {
            const dateE = earliest.timestamp?.toDate ? earliest.timestamp.toDate() : new Date(earliest.timestamp);
            const dateC = cur.timestamp?.toDate ? cur.timestamp.toDate() : new Date(cur.timestamp);
            return dateC < dateE ? cur : earliest;
          });
          const entryDateObj = earliestBuy.timestamp?.toDate ? earliestBuy.timestamp.toDate() : new Date(earliestBuy.timestamp);
          entryDateStr = entryDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          durationStr = formatDuration(Date.now() - entryDateObj.getTime());
        } else {
          // If orders fetch was empty but they hold positions, fallback elegantly
          entryDateStr = 'Unknown';
          durationStr = 'Ongoing';
        }
      }

      return {
        id: `holding-${h.symbol}`,
        symbol: h.symbol,
        label: h.symbol.split('.')[0],
        pnl,
        pnlPercent,
        type: 'Holding',
        quantity: h.quantity,
        invested,
        currentValue: currentVal,
        avgBuyPrice: avgPrice,
        currentPrice: curPrice,
        entryDateStr,
        exitDateStr: 'Present (Open Position)',
        durationStr
      };
    });
  }, [holdings, orders, isDemoActive]);

  // Process data for the completed closed trades tab
  const closedTradesData = useMemo(() => {
    if (isDemoActive) {
      return SAMPLE_ORDERS.map(o => {
        let entryDateStr = 'N/A';
        let exitDateStr = 'N/A';
        let durationStr = 'N/A';

        if (o.entryDate) {
          const entryDateObj = new Date(o.entryDate);
          entryDateStr = entryDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          if (o.exitDate) {
            const exitDateObj = new Date(o.exitDate);
            exitDateStr = exitDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
            durationStr = formatDuration(exitDateObj.getTime() - entryDateObj.getTime());
          }
        }

        return {
          ...o,
          id: `sell-${o.symbol}-${o.label}`,
          entryDateStr,
          exitDateStr,
          durationStr
        };
      });
    }

    if (!orders || orders.length === 0) return [];

    return orders
      .filter(o => o.type === 'SELL' && o.realizedPnL !== undefined)
      .map(o => {
        let exitDateStr = 'N/A';
        const exitDateObj = o.timestamp?.toDate ? o.timestamp.toDate() : new Date(o.timestamp);
        try {
          exitDateStr = exitDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        } catch (e) {
          console.warn("Date error format", e);
        }
        
        const pnl = o.realizedPnL || 0;
        const totalSellValue = o.totalValue - (o.fee || 0);
        const costBasis = totalSellValue - pnl;
        const pnlPercent = costBasis > 0 ? (pnl / costBasis) * 100 : 0;

        // Match the Sell trade with its original corresponding Buy trade to parse duration and cost elements
        let entryDateStr = 'N/A';
        let durationStr = 'N/A';

        const preSellBuyOrders = orders.filter(
          b => b.symbol === o.symbol && b.type === 'BUY' && (
            b.timestamp && o.timestamp ? (b.timestamp.toDate ? b.timestamp.toDate() : new Date(b.timestamp)) < exitDateObj : true
          )
        );

        if (preSellBuyOrders.length > 0) {
          const earliestBuy = preSellBuyOrders.reduce((earliest, cur) => {
            const dateE = earliest.timestamp?.toDate ? earliest.timestamp.toDate() : new Date(earliest.timestamp);
            const dateC = cur.timestamp?.toDate ? cur.timestamp.toDate() : new Date(cur.timestamp);
            return dateC < dateE ? cur : earliest;
          });
          const entryDateObj = earliestBuy.timestamp?.toDate ? earliestBuy.timestamp.toDate() : new Date(earliestBuy.timestamp);
          entryDateStr = entryDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          durationStr = formatDuration(exitDateObj.getTime() - entryDateObj.getTime());
        } else {
          entryDateStr = 'Unknown';
          durationStr = 'Inconclusive';
        }

        return {
          id: `sell-${o.id}`,
          symbol: o.symbol,
          label: `${o.symbol.split('.')[0]} (${exitDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})`,
          pnl,
          pnlPercent,
          type: 'Closed',
          quantity: o.quantity,
          invested: costBasis,
          currentValue: totalSellValue,
          avgBuyPrice: costBasis / o.quantity,
          currentPrice: o.price,
          entryDateStr,
          exitDateStr,
          durationStr
        };
      });
  }, [orders, isDemoActive]);

  // Active dataset according to selected tab
  const chartData = useMemo(() => {
    return activeTab === 'holdings' ? activePositionsData : closedTradesData;
  }, [activeTab, activePositionsData, closedTradesData]);

  // Perform advanced analytics metrics on selected dataset
  const metrics = useMemo(() => {
    if (chartData.length === 0) {
      return {
        best: null,
        worst: null,
        winRate: 0,
        totalProfits: 0,
        totalLosses: 0,
        profitableCount: 0,
        unprofitableCount: 0
      };
    }

    let best = chartData[0];
    let worst = chartData[0];
    let totalProfits = 0;
    let totalLosses = 0;
    let profitableCount = 0;

    chartData.forEach(item => {
      if (item.pnl > best.pnl) best = item;
      if (item.pnl < worst.pnl) worst = item;

      if (item.pnl >= 0) {
        totalProfits += item.pnl;
        profitableCount++;
      } else {
        totalLosses += item.pnl;
      }
    });

    const winRate = (profitableCount / chartData.length) * 100;

    return {
      best,
      worst,
      winRate,
      totalProfits,
      totalLosses,
      profitableCount,
      unprofitableCount: chartData.length - profitableCount
    };
  }, [chartData]);

  // Visual custom tooltip for the bar chart
  const CustomTooltipInner = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const isProfit = data.pnl >= 0;
      return (
        <div className={`bg-zinc-950/98 border border-zinc-805 rounded-xl shadow-2xl p-4 space-y-3.5 max-w-sm backdrop-blur-lg transition-all duration-200 border-l-4 ${isProfit ? 'border-l-emerald-500' : 'border-l-rose-500'}`}>
          {/* Header */}
          <div className="flex items-center gap-2 justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black text-white tracking-tight">{data.symbol}</span>
            </div>
            <span className={`text-[9px] font-mono tracking-widest font-extrabold uppercase px-2 py-0.5 rounded ${isProfit ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
              {data.type}
            </span>
          </div>

          {/* Profits indicator banner */}
          <div className="bg-zinc-900/50 p-2.5 rounded-lg border border-zinc-800/80 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-widest">Calculated PnL</span>
              <span className={`text-base font-black font-mono leading-none mt-1 ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isProfit ? '+' : ''}₹{data.pnl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[9px] text-zinc-500 font-extrabold uppercase tracking-widest">ROI Return</span>
              <span className={`text-sm font-black font-mono leading-none mt-1 flex items-center ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isProfit ? <ArrowUpRight className="w-3.5 h-3.5 shrink-0" /> : <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />}
                {isProfit ? '+' : ''}{data.pnlPercent.toFixed(2)}%
              </span>
            </div>
          </div>
          
          {/* Detailed Pricing Data */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-zinc-400 leading-none pb-2 border-b border-zinc-900">
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase text-zinc-500 tracking-wider">Position Size</span>
              <span className="text-zinc-200 font-mono font-bold">{data.quantity} units</span>
            </div>
            <div className="flex flex-col gap-1 items-end">
              <span className="text-[9px] font-black uppercase text-zinc-500 tracking-wider">Invested Capital</span>
              <span className="text-zinc-200 font-mono font-bold text-right">₹{data.invested.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase text-zinc-500 tracking-wider">Avg Entry Price</span>
              <span className="text-emerald-400 font-mono font-bold">₹{data.avgBuyPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex flex-col gap-1 items-end">
              <span className="text-[9px] font-black uppercase text-zinc-500 tracking-wider">{data.type === 'Holding' ? 'Current/Live Price' : 'Exit/Sell Price'}</span>
              <span className="text-sky-400 font-mono font-bold text-right">₹{data.currentPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
            </div>
          </div>

          {/* Timeline and Holding Duration */}
          <div className="bg-zinc-950/20 py-1.5 space-y-1 text-[11px] leading-tight flex flex-col justify-between">
            <div className="flex items-center justify-between text-zinc-400 text-[10px]">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                <span>Timeline:</span>
              </span>
              <span className="font-bold text-zinc-300 font-mono">
                {data.entryDateStr} → {data.exitDateStr}
              </span>
            </div>
            
            <div className="flex items-center justify-between text-zinc-400 text-[10px] pt-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                <span>Trade Duration:</span>
              </span>
              <span className="font-extrabold text-white font-mono bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded">
                {data.durationStr}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-6 shadow-xl space-y-6"
    >
      {/* Chart controls with headers */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-900 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-tight">Trade Profit &amp; Loss Breakdown</h2>
              <p className="text-xs text-zinc-500 font-medium mt-0.5">Individual visual analysis of returns and margins</p>
            </div>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Simulation mode info state */}
          {isDemoActive && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/5 border border-amber-500/15 rounded-xl text-[10px] font-bold text-amber-500 uppercase tracking-widest animate-pulse">
              <Info className="w-3.5 h-3.5 shrink-0" />
              Demo Simulation Mode
            </div>
          )}

          {/* If they are using real data, allow them to toggle demo database for comparison */}
          {!isRealStateEmpty && (
            <button
              onClick={() => setUseSampleData(!useSampleData)}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border flex items-center gap-1.5 cursor-pointer ${
                useSampleData 
                  ? 'bg-zinc-800 border-zinc-700 text-white' 
                  : 'bg-zinc-950 border-zinc-900 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              {useSampleData ? "Show My Real Trades" : "See Demo Trades"}
            </button>
          )}

          {/* Tab selector */}
          <div className="bg-black/40 p-1 rounded-xl border border-zinc-800 flex items-center">
            <button
              onClick={() => setActiveTab('holdings')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                activeTab === 'holdings' 
                  ? 'bg-zinc-805 bg-zinc-800 text-white shadow-md' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Holdings (Unrealized)
            </button>
            <button
              onClick={() => setActiveTab('closed')}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                activeTab === 'closed' 
                  ? 'bg-zinc-800 text-white shadow-md' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Completed Sells (Realized)
            </button>
          </div>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="h-72 border border-zinc-800 border-dashed rounded-xl flex flex-col items-center justify-center p-6 text-center">
          <AlertTriangle className="w-10 h-10 text-zinc-700 mb-3" />
          <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest">No Trade Data Available</h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-sm">
            {activeTab === 'holdings' 
              ? "You do not have any open stock holding positions yet. Place a BUY order in the dashboard to populate these statistics."
              : "No closed trades recorded. Once you sell an item from your portfolio, its realized Profit/Loss trade calculation will appear here."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Recharts Bar Chart Container */}
          <div className="lg:col-span-3 bg-black/30 border border-zinc-800/60 rounded-xl p-4 relative">
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 20, right: 10, left: -20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1f2937" opacity={0.3} />
                  <XAxis 
                    dataKey="label" 
                    stroke="#52525b" 
                    fontSize={10} 
                    fontWeight="800"
                    tickLine={false}
                    axisLine={{ stroke: '#3f3f46', opacity: 0.4 }}
                  />
                  <YAxis 
                    stroke="#52525b" 
                    fontSize={10} 
                    fontWeight="800"
                    tickLine={false}
                    axisLine={{ stroke: '#3f3f46', opacity: 0.4 }}
                    tickFormatter={(value) => `₹${value.toLocaleString()}`}
                  />
                  <Tooltip content={<CustomTooltipInner />} cursor={{ fill: '#27272a', opacity: 0.15 }} />
                  <ReferenceLine y={0} stroke="#52525b" strokeWidth={1} strokeDasharray="4 4" />
                  
                  {/* P&L Display Bar */}
                  <Bar dataKey="pnl" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, index) => {
                      const isUp = entry.pnl >= 0;
                      return (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={isUp ? "#10b981" : "#f43f5e"}
                          fillOpacity={0.8}
                          stroke={isUp ? "#34d399" : "#fda4af"}
                          strokeWidth={1.5}
                          className="transition-all duration-300 hover:fill-opacity-100"
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            
            {/* Visual bottom reference color indicator */}
            <div className="flex items-center gap-4 justify-center mt-3 text-[10px] font-mono font-bold tracking-widest text-zinc-500">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-1.5 bg-emerald-500 rounded" />
                PROFITS (₹)
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-1.5 bg-rose-500 rounded" />
                LOSSES (₹)
              </div>
            </div>
          </div>

          {/* Trade performance analytics bento section */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">Performance IQ</h3>
            
            {/* Win rate card */}
            <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-4 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest block">Win Ratio</span>
                <span className="text-2xl font-black text-white font-mono">{metrics.winRate.toFixed(1)}%</span>
                <span className="text-[9px] text-zinc-500 block mt-1">
                  {metrics.profitableCount} profit of {chartData.length} records
                </span>
              </div>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                metrics.winRate >= 50 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
              }`}>
                <Percent className="w-6 h-6 animate-pulse" />
              </div>
            </div>

            {/* Best performing trade card */}
            {metrics.best && (
              <div className="bg-zinc-950/60 border border-emerald-500/20 rounded-xl p-4 space-y-3 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-emerald-500 uppercase font-black tracking-widest">Top Winning Trade</span>
                  <Award className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-white">{metrics.best.symbol}</span>
                    <span className="text-sm font-mono font-black text-emerald-400">
                      +₹{metrics.best.pnl.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-zinc-500 mt-1">
                    <span>{metrics.best.label}</span>
                    <span className="text-emerald-500 font-black">+{metrics.best.pnlPercent.toFixed(1)}% ROI</span>
                  </div>
                </div>
              </div>
            )}

            {/* Worst performing trade card */}
            {metrics.worst && metrics.worst.pnl < 0 && (
              <div className="bg-zinc-950/60 border border-rose-500/20 rounded-xl p-4 space-y-3 relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-16 h-16 bg-rose-500/5 rounded-full blur-xl group-hover:scale-125 transition-transform" />
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-rose-400 uppercase font-black tracking-widest">Max Drawdown Trade</span>
                  <TrendingDown className="w-4 h-4 text-rose-400" />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-white">{metrics.worst.symbol}</span>
                    <span className="text-sm font-mono font-black text-rose-400">
                      -₹{Math.abs(metrics.worst.pnl).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-zinc-500 mt-1">
                    <span>{metrics.worst.label}</span>
                    <span className="text-rose-400 font-black">{metrics.worst.pnlPercent.toFixed(1)}% ROI</span>
                  </div>
                </div>
              </div>
            )}

            {/* Info and Tips section */}
            <div className="bg-zinc-900/40 border border-zinc-800 p-3.5 rounded-xl flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block">Pro Portfolio Tip</span>
                <p className="text-[10px] text-zinc-500 leading-relaxed font-medium">
                  Aim for a high Win Ratio, but manage risk. Your portfolio dashboard updates these calculations instantly when live web sockets update stock trade indexes.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
