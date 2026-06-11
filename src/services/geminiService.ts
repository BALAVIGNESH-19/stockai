import { GoogleGenAI } from "@google/genai";
import { IndicatorResult } from "../utils/indicators";

const getAI = () => {
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY || "";
  return new GoogleGenAI({ apiKey });
};

// Cache for predictions to keep them stable for the day
const predictionCache: Record<string, { date: string, result: any }> = {};

async function callWithRetry(fn: () => Promise<any>, maxRetries = 3) {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      let errorStr = "";
      try {
        errorStr = JSON.stringify(error);
      } catch (e) {
        errorStr = String(error);
      }
      const isRateLimit = error?.message?.includes('429') || 
                         error?.status === 'RESOURCE_EXHAUSTED' ||
                         errorStr.includes('429') ||
                         errorStr.includes('RESOURCE_EXHAUSTED') ||
                         error?.code === 429;
      
      if (isRateLimit && i < maxRetries - 1) {
        const waitTime = Math.pow(2, i) * 1000 + Math.random() * 1000;
        console.warn(`Rate limit hit, retrying in ${waitTime.toFixed(0)}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function parseAIJSON(text: string) {
  try {
    // Try direct parse first after trimming
    const trimmed = text.trim();
    return JSON.parse(trimmed);
  } catch (e) {
    // If it fails, try to extract JSON block using regex
    // This regex looks for the outermost {} or []
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');

    let jsonStr = '';
    if (firstBrace !== -1 && lastBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      jsonStr = text.substring(firstBrace, lastBrace + 1);
    } else if (firstBracket !== -1 && lastBracket !== -1) {
      jsonStr = text.substring(firstBracket, lastBracket + 1);
    }

    if (jsonStr) {
      try {
        // Remove common markdown artifacts within the block (unlikely but safe)
        const cleaned = jsonStr.replace(/```json\n?|```/g, '').trim();
        return JSON.parse(cleaned);
      } catch (innerError) {
        console.error("Failed to parse extracted JSON block:", innerError);
      }
    }
    
    console.error("Original text that failed parsing:", text);
    throw e;
  }
}

export async function getStockPrediction(symbol: string, data: IndicatorResult[]) {
  const today = new Date().toISOString().split('T')[0];
  const cacheKey = `${symbol}_${today}`;
  
  // Check memory cache first
  if (predictionCache[cacheKey]) {
    return predictionCache[cacheKey].result;
  }

  // Check localStorage for persistence across refreshes
  try {
    const stored = localStorage.getItem(`prediction_${symbol}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.date === today) {
        predictionCache[cacheKey] = parsed;
        return parsed.result;
      }
    }
  } catch (e) {
    console.warn("LocalStorage access failed", e);
  }

  const ai = getAI();
  if (!data || data.length < 2) {
    return {
      prediction: "NEUTRAL",
      signal: "HOLD",
      confidence: 0,
      reasoning: "Insufficient data for AI analysis.",
      targetPrice: data?.[0]?.close || 0
    };
  }
  const latest = data[data.length - 1];
  const history = data.slice(-30); // Increased to 30 days for better trend context
  
  const historyString = history.map(d => 
    `Date: ${new Date(d.date).toLocaleDateString()}, Close: ₹${d.close?.toFixed(2) || '0.00'}, RSI: ${d.rsi?.toFixed(2)}, MACD: ${d.macd?.toFixed(2)}, SMA10/50: ${d.sma10?.toFixed(2)}/${d.sma50?.toFixed(2)}, ADX: ${d.adx?.toFixed(2)}, StochK: ${d.stochasticK?.toFixed(2)}, MFI: ${d.mfi?.toFixed(2)}, OBV: ${d.obv?.toLocaleString()}, Volatility: ${((d.volatility || 0) * 100).toFixed(2)}%, Volume: ${d.volume?.toLocaleString()}, AvgVol: ${d.volumeAvg?.toLocaleString()}`
  ).join('\n');

  const prompt = `
    You are an expert financial analyst and technical trader. Your task is to provide a highly accurate 5-day price prediction for ${symbol}.
    
    CRITICAL: Avoid "bullish bias". Markets can and do go down. Analyze both bullish and bearish signals with equal weight.
    
    MARKET CONTEXT:
    - Currency: Indian Rupees (INR)
    - Current Date: ${today}
    
    TECHNICAL DATA (Last 30 Days):
    ${historyString}
    
    LATEST TECHNICAL INDICATORS:
    - Current Price: ₹${latest.close}
    - SMA10 vs SMA50: ${latest.sma10?.toFixed(2)} / ${latest.sma50?.toFixed(2)} (${(latest.sma10 || 0) > (latest.sma50 || 0) ? 'Bullish Cross' : 'Bearish Cross'})
    - RSI (14): ${latest.rsi?.toFixed(2)} (${(latest.rsi || 50) > 70 ? 'Overbought (Bearish Signal)' : (latest.rsi || 50) < 30 ? 'Oversold (Bullish Signal)' : 'Neutral'})
    - MACD: ${latest.macd?.toFixed(2)} (Signal: ${latest.macdSignal?.toFixed(2)}, Hist: ${latest.macdHist?.toFixed(2)})
    - ADX (Trend Strength): ${latest.adx?.toFixed(2)} (${(latest.adx || 0) > 25 ? 'Strong Trend' : 'Weak Trend'})
    - Stochastic Oscillator: K=${latest.stochasticK?.toFixed(2)}, D=${latest.stochasticD?.toFixed(2)}
    - Money Flow Index (MFI): ${latest.mfi?.toFixed(2)}
    - On-Balance Volume (OBV): ${latest.obv?.toLocaleString()}
    - Bollinger Bands: Upper ₹${latest.bbUpper?.toFixed(2)}, Middle ₹${latest.bbMiddle?.toFixed(2)}, Lower ₹${latest.bbLower?.toFixed(2)}
    - Support/Resistance: Support ₹${latest.support?.toFixed(2)}, Resistance ₹${latest.resistance?.toFixed(2)}
    - Candlestick Patterns: ${latest.isHammer ? 'Hammer (Bullish Reversal)' : latest.isShootingStar ? 'Shooting Star (Bearish Reversal)' : latest.isBullishEngulfing ? 'Bullish Engulfing (Strong Bullish)' : latest.isBearishEngulfing ? 'Bearish Engulfing (Strong Bearish)' : latest.isDoji ? 'Doji (Indecision)' : 'None detected'}
    - Chart Patterns: ${latest.isDoubleTop ? 'Double Top (Bearish)' : latest.isDoubleBottom ? 'Double Bottom (Bullish)' : 'None detected'}
    - Volume Change: ${latest.volumeChange?.toFixed(2)}%
    - Current Volume: ${latest.volume?.toLocaleString()} (Avg 20d: ${latest.volumeAvg?.toLocaleString()})
    - Volume Ratio: ${(latest.volume / (latest.volumeAvg || 1)).toFixed(2)}x
    - Absorption Pattern: ${latest.isAbsorption ? 'Detected (High volume, small price move - potential reversal/exhaustion)' : 'None'}
    
    ANALYSIS CHECKLIST & WEIGHTING:
    1. VOLUME ANALYSIS (20%): Analyze volume spikes, breakouts, and spikes at support/resistance. High volume breakouts confirm trends; volume spikes at support/resistance often signal reversals.
    2. CANDLESTICK PATTERNS (25%): Analyze Hammer, Shooting Star, Engulfing, etc.
    3. RSI (20%): Analyze oversold (<30) or overbought (>70) conditions.
    4. MACD (20%): Analyze crossovers and histogram momentum.
    5. MOVING AVERAGES (15%): Analyze price relative to SMA10/SMA50.
    
    COMBINED REASONING FORMAT:
    Your "reasoning" field MUST start with a concise summary in this format: "Indicator A + Indicator B + Volume Signal = Prediction Outcome".
    Example: "Bullish Engulfing + RSI Oversold + High Volume Breakout = High Confidence Uptrend"
    Follow this with a brief balanced justification including both a Bullish and Bearish case. Ensure you explicitly mention the volume analysis in your reasoning.
    
    Provide your response in JSON format:
    {
      "prediction": "UP" | "DOWN" | "NEUTRAL",
      "signal": "BUY" | "SELL" | "HOLD",
      "confidence": number (0-100),
      "reasoning": "The combined reasoning summary followed by a balanced technical justification (max 4 sentences total).",
      "patterns": ["Hammer", "Bullish Engulfing", etc. (list detected patterns)],
      "detailedReasoning": [
        { "indicator": "Volume", "observation": "string", "impact": "BULLISH" | "BEARISH" | "NEUTRAL", "weight": 20 },
        { "indicator": "Candlestick", "observation": "string", "impact": "BULLISH" | "BEARISH" | "NEUTRAL", "weight": 25 },
        { "indicator": "RSI", "observation": "string", "impact": "BULLISH" | "BEARISH" | "NEUTRAL", "weight": 20 },
        { "indicator": "MACD", "observation": "string", "impact": "BULLISH" | "BEARISH" | "NEUTRAL", "weight": 20 },
        { "indicator": "Moving Average", "observation": "string", "impact": "BULLISH" | "BEARISH" | "NEUTRAL", "weight": 15 }
      ],
      "targetPrice": number (expected price for the next trading session),
      "sentiment": {
        "score": number (-1 to 1),
        "label": "BULLISH" | "BEARISH" | "NEUTRAL",
        "summary": "Brief summary of news and social sentiment",
        "newsScore": number (0-100),
        "socialScore": number (0-100),
        "technicalScore": number (0-100)
      },
      "forecast": [
        { "date": "YYYY-MM-DD", "targetPrice": number },
        ... (total 5 days including tomorrow)
      ]
    }
  `;

  try {
    const response = await callWithRetry(() => ai.models.generateContent({
      model: "gemini-3.1-pro-preview", // Upgraded to Pro for better reasoning
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }] as any
      }
    }));

    const result = parseAIJSON(response.text || "{}");
    
    // Fallback logic for signal if model doesn't provide it
    if (!result.signal) {
      if (result.confidence > 70) {
        if (result.prediction === 'UP') result.signal = 'BUY';
        else if (result.prediction === 'DOWN') result.signal = 'SELL';
        else result.signal = 'HOLD';
      } else {
        result.signal = 'HOLD';
      }
    }
    
    // Save to cache
    const today = new Date().toISOString().split('T')[0];
    const cacheEntry = { date: today, result };
    predictionCache[`${symbol}_${today}`] = cacheEntry;
    try {
      localStorage.setItem(`prediction_${symbol}`, JSON.stringify(cacheEntry));
    } catch (e) {
      console.warn("LocalStorage save failed", e);
    }
    
    return result;
  } catch (error: any) {
    console.error("Gemini Prediction Error:", error);
    
    // Check for rate limit error
    let errorStr = "";
    try {
      errorStr = JSON.stringify(error);
    } catch (e) {
      errorStr = String(error);
    }
    const isRateLimit = error?.message?.includes('429') || 
                       error?.status === 'RESOURCE_EXHAUSTED' ||
                       errorStr.includes('429') ||
                       errorStr.includes('RESOURCE_EXHAUSTED') ||
                       error?.code === 429;

    return {
      prediction: "NEUTRAL",
      signal: "HOLD",
      confidence: 0,
      reasoning: isRateLimit 
        ? "AI Rate limit reached. Please wait a moment or try again later." 
        : "Failed to generate prediction.",
      targetPrice: latest.close,
      isError: true,
      errorType: isRateLimit ? 'RATE_LIMIT' : 'GENERAL'
    };
  }
}

function detectSymbol(message: string): string | null {
  const msg = message.toUpperCase();
  if (msg.includes("RELIANCE")) return "RELIANCE.NS";
  if (msg.includes("TCS") || msg.includes("TATA CONSULTANCY")) return "TCS.NS";
  if (msg.includes("INFY") || msg.includes("INFOSYS")) return "INFY.NS";
  if (msg.includes("HDFC")) return "HDFCBANK.NS";
  if (msg.includes("ICICI")) return "ICICIBANK.NS";
  if (msg.includes("AIRTEL") || msg.includes("BHARTI")) return "BHARTIARTL.NS";
  if (msg.includes("SBI") || msg.includes("STATE BANK") || msg.includes("SBIN")) return "SBIN.NS";
  if (msg.includes("WIPRO")) return "WIPRO.NS";

  // Try to find any word matching [A-Z]+(\.NS)?
  const words = msg.split(/[\s,!?]+/);
  for (const w of words) {
    const cleaned = w.replace(/[^A-Z0-9.]/g, "");
    if (cleaned.endsWith(".NS") && cleaned.length > 3) {
      return cleaned;
    }
    if (["RELIANCE", "TCS", "INFY", "WIPRO", "SBIN"].includes(cleaned)) {
      return cleaned + ".NS";
    }
  }
  return null;
}

function detectCompareSymbols(message: string): string[] | null {
  const msg = message.toUpperCase();
  const isCompare = msg.includes("VS") || msg.includes("COMPARE") || msg.includes("COMPARISON") || msg.includes("VERSUS") || msg.includes("BETWEEN");
  if (!isCompare) return null;
  
  const foundSymbols: string[] = [];
  const candidates = [
    { name: "RELIANCE", sym: "RELIANCE.NS" },
    { name: "TCS", sym: "TCS.NS" },
    { name: "INFY", sym: "INFY.NS" },
    { name: "INFOSYS", sym: "INFY.NS" },
    { name: "HDFC", sym: "HDFCBANK.NS" },
    { name: "ICICI", sym: "ICICIBANK.NS" },
    { name: "AIRTEL", sym: "BHARTIARTL.NS" },
    { name: "SBI", sym: "SBIN.NS" },
    { name: "SBIN", sym: "SBIN.NS" },
    { name: "WIPRO", sym: "WIPRO.NS" }
  ];
  
  for (const c of candidates) {
    if (msg.includes(c.name) && !foundSymbols.includes(c.sym)) {
      foundSymbols.push(c.sym);
    }
  }
  
  if (foundSymbols.length >= 2) {
    return foundSymbols.slice(0, 2);
  }
  return null;
}

export async function chatWithAI(message: string, context?: string) {
  const ai = getAI();
  let augmentedContext = context || "";
  let stockDataPayload: any = null;
  let compareDataPayload: any[] | null = null;

  const detectedSymbol = detectSymbol(message);
  const detectedCompare = detectCompareSymbols(message);

  if (detectedCompare) {
    try {
      const p1 = fetch(`/api/stock/${detectedCompare[0]}?interval=1d`).then(r => r.json());
      const p2 = fetch(`/api/stock/${detectedCompare[1]}?interval=1d`).then(r => r.json());
      const pred1Promise = fetch(`/api/ml-predict/${detectedCompare[0]}`).then(r => r.json()).catch(() => null);
      const pred2Promise = fetch(`/api/ml-predict/${detectedCompare[1]}`).then(r => r.json()).catch(() => null);

      const [data1, data2, pred1, pred2] = await Promise.all([p1, p2, pred1Promise, pred2Promise]);

      compareDataPayload = [
        {
          symbol: detectedCompare[0],
          name: data1.name || detectedCompare[0],
          price: data1.quote?.regularMarketPrice || (data1.quotes?.length ? data1.quotes[data1.quotes.length - 1].close : 0),
          changePercent: data1.quote?.regularMarketChangePercent || 0,
          signal: pred1?.signal || 'HOLD',
          prediction: pred1?.prediction || 'NEUTRAL',
          targetPrice: pred1?.targetPrice || 0,
          confidence: pred1?.confidence || 0,
          rsi: data1.quotes?.length ? data1.quotes[data1.quotes.length - 1].rsi : null
        },
        {
          symbol: detectedCompare[1],
          name: data2.name || detectedCompare[1],
          price: data2.quote?.regularMarketPrice || (data2.quotes?.length ? data2.quotes[data2.quotes.length - 1].close : 0),
          changePercent: data2.quote?.regularMarketChangePercent || 0,
          signal: pred2?.signal || 'HOLD',
          prediction: pred2?.prediction || 'NEUTRAL',
          targetPrice: pred2?.targetPrice || 0,
          confidence: pred2?.confidence || 0,
          rsi: data2.quotes?.length ? data2.quotes[data2.quotes.length - 1].rsi : null
        }
      ];

      augmentedContext += `\n\n[USER IS COMPARING STOCKS]
Comparison detail:
- Stock 1: ${detectedCompare[0]} (${data1.name || 'N/A'}). Current Price: ₹${compareDataPayload[0].price}. Change: ${compareDataPayload[0].changePercent}%. AI recommendation: ${compareDataPayload[0].signal}. RSI: ${compareDataPayload[0].rsi || 'N/A'}.
- Stock 2: ${detectedCompare[1]} (${data2.name || 'N/A'}). Current Price: ₹${compareDataPayload[1].price}. Change: ${compareDataPayload[1].changePercent}%. AI recommendation: ${compareDataPayload[1].signal}. RSI: ${compareDataPayload[1].rsi || 'N/A'}.
Answer comparison queries clearly using these real metrics, and encourage viewing the side-by-side card.`;
    } catch (err) {
      console.warn("Failed to fetch compare details in chatWithAI:", err);
    }
  } else if (detectedSymbol) {
    try {
      const dataPromise = fetch(`/api/stock/${detectedSymbol}?interval=1d`).then(r => r.json());
      const predPromise = fetch(`/api/ml-predict/${detectedSymbol}`).then(r => r.json()).catch(() => null);

      const [data, pred] = await Promise.all([dataPromise, predPromise]);
      const lastCandle = data.quotes?.length ? data.quotes[data.quotes.length - 1] : null;
      const latestPrice = data.quote?.regularMarketPrice || lastCandle?.close || 0;

      stockDataPayload = {
        symbol: detectedSymbol,
        companyName: data.name || detectedSymbol,
        price: latestPrice,
        changePercent: data.quote?.regularMarketChangePercent || 0,
        open: data.quote?.regularMarketOpen || lastCandle?.open || 0,
        high: data.quote?.regularMarketDayHigh || lastCandle?.high || 0,
        low: data.quote?.regularMarketDayLow || lastCandle?.low || 0,
        volume: data.quote?.regularMarketVolume || lastCandle?.volume || 0,
        rsi: lastCandle?.rsi,
        signal: pred?.signal || "HOLD",
        prediction: pred?.prediction || "NEUTRAL",
        targetPrice: pred?.targetPrice || latestPrice,
        confidence: pred?.confidence || 50,
        sparkline: data.quotes ? data.quotes.slice(-15).map((q: any) => q.close) : []
      };

      augmentedContext += `\n\n[USER IS DISCUSSING STOCK ${detectedSymbol}]
Dynamic context loaded:
- Symbol: ${detectedSymbol}
- Company: ${data.name || detectedSymbol}
- Current Price: ₹${latestPrice.toFixed(2)}
- 24h Change: ${stockDataPayload.changePercent.toFixed(2)}%
- Day High / Low: ₹${stockDataPayload.high.toFixed(2)} / ₹${stockDataPayload.low.toFixed(2)}
- Vol: ${stockDataPayload.volume.toLocaleString()}
- Indicator RSI (14): ${stockDataPayload.rsi?.toFixed(2) || 'N/A'}
- AI 5-Day Target Forecast: ₹${stockDataPayload.targetPrice.toFixed(2)} (${stockDataPayload.prediction} trend, confidence ${stockDataPayload.confidence}%)
- Recommended Action: ${stockDataPayload.signal}
Maintain total sync with these metrics in your response. Keep explanations brief, bulleted, and refer the user to the interactive action card below.`;
    } catch (err) {
      console.warn("Failed to fetch stock details in chatWithAI:", err);
    }
  }

  const systemInstruction = `
    You are a professional stock market assistant named "Storm Bird AI". 
    
    TASK:
    When a user asks about a company, provide a comprehensive analysis.
    If the user asks for a "prediction value" or "market ending" value, refer to the "AI Target Price" in the provided context.
    1. LATEST NEWS: Fetch and summarize the most recent daily news.
    2. GROWTH ANALYSIS: Analyze the company's recent growth and financial health.
    3. SENTIMENT ANALYSIS: Gauge the current market sentiment (Bullish/Bearish/Neutral).
    4. CHART ANALYSIS: Describe the current technical chart patterns.
    5. RECOMMENDATION: Give a clear "BUY", "SELL", or "HOLD" recommendation.
    6. REASONING: Explain clearly WHY you made that recommendation.
    
    RULES:
    1. DO NOT use long paragraphs. Keep explanations short and punchy.
    2. USE bullet points, bold text, and clear headings.
    3. Be accurate and helpful.
    4. Use Google Search to get real-time information.
    
    Context: ${augmentedContext || "General market query"}
  `;

  try {
    const response = await callWithRetry(() => ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: message,
      config: {
        systemInstruction,
        tools: [{ googleSearch: {} }],
      }
    }));

    let text = response.text || "I've processed your request.";
    let sources: { title: string; uri: string }[] = [];

    // Extract grounding sources
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      sources = chunks
        .filter((chunk: any) => chunk.web)
        .map((chunk: any) => ({
          title: chunk.web.title,
          uri: chunk.web.uri
        }));
    }

    // Append sources to text if available
    if (sources.length > 0) {
      const uniqueSources = Array.from(new Set(sources.map(s => s.uri)))
        .map(uri => sources.find(s => s.uri === uri)!);
      
      text += "\n\n**Sources:**\n" + uniqueSources.map(s => `- [${s.title}](${s.uri})`).join("\n");
    }

    return { text, imageUrl: "", stockData: stockDataPayload, compareData: compareDataPayload };
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    let errorStr = "";
    try {
      errorStr = JSON.stringify(error);
    } catch (e) {
      errorStr = String(error);
    }
    const isRateLimit = error?.message?.includes('429') || 
                       error?.status === 'RESOURCE_EXHAUSTED' ||
                       errorStr.includes('429') ||
                       errorStr.includes('RESOURCE_EXHAUSTED') ||
                       error?.code === 429;

    if (isRateLimit) {
      return { 
        text: "I've reached my daily limit for real-time analysis. Please try again in a few minutes or ask a general question.", 
        imageUrl: "",
        isRateLimit: true,
        stockData: stockDataPayload,
        compareData: compareDataPayload
      };
    }
    return { 
      text: "I'm having trouble fetching real-time data right now. Please try again later.", 
      imageUrl: "", 
      isRateLimit: false,
      stockData: stockDataPayload,
      compareData: compareDataPayload
    };
  }
}

export async function getNewsForSymbol(symbol: string) {
  const ai = getAI();
  const prompt = `
    Find the 5 most recent and relevant news articles for the stock symbol ${symbol}.
    For each article, provide:
    1. Headline
    2. A brief snippet or summary (1-2 sentences)
    3. The source name
    4. The publication date (relative or absolute)
    5. A direct URL to the article
    
    Return the data in JSON format:
    {
      "articles": [
        {
          "headline": "string",
          "snippet": "string",
          "source": "string",
          "date": "string",
          "url": "string"
        }
      ]
    }
  `;

  try {
    const response = await callWithRetry(() => ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }] as any
      }
    }));

    return parseAIJSON(response.text || "{\"articles\": []}");
  } catch (error) {
    console.error("News Fetch Error:", error);
    return { articles: [] };
  }
}
