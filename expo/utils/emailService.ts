import { Share } from 'react-native';
import { submitContact } from '@/lib/backend';

export interface EmailData {
  name: string;
  email: string;
  calculatorType: string;
  results: any;
  timestamp: string;
}

export interface AnalyticsData {
  calculatorType: string;
  userInfo: {
    name: string;
    email: string;
  };
  results: any;
  timestamp: string;
  sessionId: string;
}

const generateSessionId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

const storeAnalytics = async (data: AnalyticsData): Promise<void> => {
  try {
    const existingData = await getStoredAnalytics();
    const newData = [...existingData, data];
    const limitedData = newData.slice(-1000);
    
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem('calculator_analytics', JSON.stringify(limitedData));
    }
  } catch {
    // Local history is best effort.
  }
};

const summarizeResults = (results: unknown): string => {
  if (!results || typeof results !== 'object') return '';
  const lines: string[] = [];
  const walk = (obj: Record<string, unknown>, prefix: string) => {
    for (const [key, value] of Object.entries(obj)) {
      if (lines.length >= 40) return;
      const label = prefix ? `${prefix} ${key}` : key;
      if (typeof value === 'number' && Number.isFinite(value)) {
        lines.push(`${label}: ${Math.round(value * 100) / 100}`);
      } else if (typeof value === 'string' && value.length < 200) {
        lines.push(`${label}: ${value}`);
      } else if (typeof value === 'boolean') {
        lines.push(`${label}: ${value ? 'yes' : 'no'}`);
      } else if (value && typeof value === 'object' && !Array.isArray(value) && !prefix) {
        walk(value as Record<string, unknown>, key);
      }
    }
  };
  walk(results as Record<string, unknown>, '');
  return lines.join('\n').slice(0, 1900);
};

/**
 * Keeps a local copy and sends the lead (with a short results summary) to the advisor.
 * Throws when the advisor could not be reached, so callers can tell the user the truth.
 */
export const storeUserAnalytics = async (data: EmailData): Promise<void> => {
  await storeAnalytics({
    calculatorType: data.calculatorType,
    userInfo: { name: data.name, email: data.email },
    results: data.results || {},
    timestamp: data.timestamp,
    sessionId: generateSessionId(),
  });

  const pageSource = typeof window !== 'undefined' && window.location ? window.location.pathname : 'app';
  const summary = summarizeResults(data.results);
  await submitContact({
    name: data.name,
    email: data.email,
    interest: data.calculatorType || 'Calculator',
    notes: summary ? `Results from ${data.calculatorType}:\n${summary}` : `Used the ${data.calculatorType}`,
    pageSource,
    honeypot: '',
  });
};

export const getStoredAnalytics = async (): Promise<AnalyticsData[]> => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem('calculator_analytics');
      return stored ? JSON.parse(stored) : [];
    }
    return [];
  } catch {
    return [];
  }
};

export const generatePDFContent = (data: EmailData): string => {
  const { name, calculatorType, results, timestamp } = data;
  const safeResults = results && typeof results === 'object' ? results : {};
  
  const formatValue = (key: string, value: any): string => {
    if (typeof value === 'number') {
      if (key.toLowerCase().includes('amount') || 
          key.toLowerCase().includes('cost') || 
          key.toLowerCase().includes('payment') || 
          key.toLowerCase().includes('savings') || 
          key.toLowerCase().includes('value') ||
          key.toLowerCase().includes('income') ||
          key.toLowerCase().includes('room') ||
          key.toLowerCase().includes('contribution')) {
        return new Intl.NumberFormat('en-CA', {
          style: 'currency',
          currency: 'CAD'
        }).format(value);
      }
      if (key.toLowerCase().includes('rate') || key.toLowerCase().includes('percent')) {
        return `${value}%`;
      }
      return value.toLocaleString();
    }
    return String(value || 'N/A');
  };
  
  const formatKey = (key: string): string => {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .replace(/\b\w/g, l => l.toUpperCase());
  };
  
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${calculatorType} Results</title></head><body><h1>${calculatorType} Results for ${name}</h1><div>${Object.entries(safeResults).map(([key, value]) => `<p><strong>${formatKey(key)}:</strong> ${formatValue(key, value)}</p>`).join('')}</div><p>Generated on ${new Date(timestamp).toLocaleString()}</p></body></html>`;
};

/**
 * Web: downloads the results as an HTML file. iOS/Android: opens the share sheet with a text summary.
 * Does not re-send the lead (that already happened when the user entered their details).
 */
export const downloadPDF = async (data: EmailData): Promise<void> => {
  await storeAnalytics({
    calculatorType: data.calculatorType,
    userInfo: { name: data.name, email: data.email },
    results: data.results || {},
    timestamp: data.timestamp,
    sessionId: generateSessionId(),
  });

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([generatePDFContent(data)], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${data.calculatorType.replace(/\s+/g, '_')}_Results.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      window.alert('Your browser blocked the download. Please try again.');
    }
    return;
  }

  const summary = summarizeResults(data.results);
  try {
    await Share.share({
      title: `${data.calculatorType} Results`,
      message: `${data.calculatorType} results for ${data.name}\n\n${summary}\n\nMcLaughlin Financial`,
    });
  } catch {
    // User dismissed the share sheet.
  }
};

export const getAnalyticsSummary = async () => {
  try {
    const combined = await getStoredAnalytics();

    const calculatorUsage = combined.reduce<Record<string, number>>((acc, cur) => {
      acc[cur.calculatorType] = (acc[cur.calculatorType] || 0) + 1;
      return acc;
    }, {});

    const topCalculators = Object.entries(calculatorUsage)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const recentActivity = combined.slice(-50).reverse();

    return {
      totalUsers: combined.length,
      calculatorUsage,
      recentActivity,
      topCalculators,
    };
  } catch {
    return {
      totalUsers: 0,
      calculatorUsage: {},
      recentActivity: [],
      topCalculators: []
    };
  }
};