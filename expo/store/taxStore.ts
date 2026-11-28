import { create } from 'zustand';

export interface TaxBracket {
  min: number;
  max: number | null;
  rate: number;
}

export interface SurtaxTier {
  threshold: number;
  rate: number;
}

export interface ProvincialTaxData {
  name: string;
  basicPersonalAmount?: number;
  brackets: TaxBracket[];
  surtax?: SurtaxTier | SurtaxTier[];
  healthPremium?: {
    brackets: { min: number; max: number | null; rate: number; }[];
  };
}

export interface TaxCalculation {
  federalTax: number;
  provincialTax: number;
  totalTax: number;
  marginalRate: number;
  averageRate: number;
  breakdown: {
    federal: { bracket: number; tax: number; }[];
    provincial: { bracket: number; tax: number; }[];
  };
}

interface TaxStore {
  taxableIncome: number;
  selectedProvince: string;
  otherDeductions: number;
  calculation: TaxCalculation | null;
  setTaxableIncome: (income: number) => void;
  setSelectedProvince: (province: string) => void;
  setOtherDeductions: (deductions: number) => void;
  calculateTax: () => void;
  resetCalculation: () => void;
}

// Tax year shown throughout the app
export const TAX_YEAR = 2027;

// Federal tax brackets for 2027 (CRA T4127, 124th ed., indexed 2.6%)
export const FEDERAL_BRACKETS: TaxBracket[] = [
  { min: 0, max: 60044, rate: 0.14 },
  { min: 60044, max: 120088, rate: 0.205 },
  { min: 120088, max: 186157, rate: 0.26 },
  { min: 186157, max: 265203, rate: 0.29 },
  { min: 265203, max: null, rate: 0.33 }
];

// Federal basic personal amount (maximum) for 2027
export const FEDERAL_BPA_2027 = 16879;

// Provincial/Territorial tax data for 2027 (CRA T4127 effective Jan 1, 2027).
// Quebec: Revenu Québec has not yet published 2027 indexation; 2026 figures retained.
export const PROVINCIAL_TAX_DATA: Record<string, ProvincialTaxData> = {
  'BC': {
    name: 'British Columbia',
    basicPersonalAmount: 13216,
    brackets: [
      { min: 0, max: 50363, rate: 0.056 },
      { min: 50363, max: 100728, rate: 0.077 },
      { min: 100728, max: 115648, rate: 0.105 },
      { min: 115648, max: 140430, rate: 0.1229 },
      { min: 140430, max: 190405, rate: 0.147 },
      { min: 190405, max: 265545, rate: 0.168 },
      { min: 265545, max: null, rate: 0.205 }
    ]
  },
  'AB': {
    name: 'Alberta',
    basicPersonalAmount: 23225,
    brackets: [
      { min: 0, max: 62424, rate: 0.08 },
      { min: 62424, max: 157344, rate: 0.1 },
      { min: 157344, max: 188813, rate: 0.12 },
      { min: 188813, max: 251750, rate: 0.13 },
      { min: 251750, max: 377625, rate: 0.14 },
      { min: 377625, max: null, rate: 0.15 }
    ]
  },
  'ON': {
    name: 'Ontario',
    basicPersonalAmount: 13261,
    brackets: [
      { min: 0, max: 55023, rate: 0.0505 },
      { min: 55023, max: 110049, rate: 0.0915 },
      { min: 110049, max: 150000, rate: 0.1116 },
      { min: 150000, max: 220000, rate: 0.1216 },
      { min: 220000, max: null, rate: 0.1316 }
    ],
    surtax: [
      { threshold: 5940, rate: 0.20 },
      { threshold: 7603, rate: 0.36 }
    ],
    healthPremium: {
      brackets: [
        { min: 0, max: 20000, rate: 0 },
        { min: 20000, max: 25000, rate: 0 },
        { min: 25000, max: 36000, rate: 300 },
        { min: 36000, max: 48000, rate: 450 },
        { min: 48000, max: 72000, rate: 600 },
        { min: 72000, max: 200000, rate: 750 },
        { min: 200000, max: null, rate: 900 }
      ]
    }
  },
  'QC': {
    name: 'Quebec',
    basicPersonalAmount: 18571,
    brackets: [
      { min: 0, max: 54345, rate: 0.14 },
      { min: 54345, max: 108680, rate: 0.19 },
      { min: 108680, max: 132245, rate: 0.24 },
      { min: 132245, max: null, rate: 0.2575 }
    ]
  },
  'SK': {
    name: 'Saskatchewan',
    basicPersonalAmount: 21411,
    brackets: [
      { min: 0, max: 55950, rate: 0.105 },
      { min: 55950, max: 159856, rate: 0.125 },
      { min: 159856, max: null, rate: 0.145 }
    ]
  },
  'MB': {
    name: 'Manitoba',
    basicPersonalAmount: 15780,
    brackets: [
      { min: 0, max: 47000, rate: 0.108 },
      { min: 47000, max: 100000, rate: 0.1275 },
      { min: 100000, max: null, rate: 0.174 }
    ]
  },
  'NB': {
    name: 'New Brunswick',
    basicPersonalAmount: 14019,
    brackets: [
      { min: 0, max: 53693, rate: 0.094 },
      { min: 53693, max: 107388, rate: 0.14 },
      { min: 107388, max: 198902, rate: 0.16 },
      { min: 198902, max: null, rate: 0.195 }
    ]
  },
  'NS': {
    name: 'Nova Scotia',
    basicPersonalAmount: 12350,
    brackets: [
      { min: 0, max: 32080, rate: 0.0879 },
      { min: 32080, max: 64160, rate: 0.1495 },
      { min: 64160, max: 100827, rate: 0.1667 },
      { min: 100827, max: 162624, rate: 0.175 },
      { min: 162624, max: null, rate: 0.21 }
    ]
  },
  'PE': {
    name: 'Prince Edward Island',
    basicPersonalAmount: 15000,
    brackets: [
      { min: 0, max: 33928, rate: 0.095 },
      { min: 33928, max: 65820, rate: 0.1347 },
      { min: 65820, max: 106890, rate: 0.166 },
      { min: 106890, max: 142520, rate: 0.1762 },
      { min: 142520, max: 200000, rate: 0.19 },
      { min: 200000, max: null, rate: 0.2 }
    ]
  },
  'NL': {
    name: 'Newfoundland and Labrador',
    basicPersonalAmount: 15495,
    brackets: [
      { min: 0, max: 46152, rate: 0.087 },
      { min: 46152, max: 92303, rate: 0.145 },
      { min: 92303, max: 164792, rate: 0.158 },
      { min: 164792, max: 230710, rate: 0.178 },
      { min: 230710, max: 294734, rate: 0.198 },
      { min: 294734, max: 589469, rate: 0.208 },
      { min: 589469, max: 1178938, rate: 0.213 },
      { min: 1178938, max: null, rate: 0.218 }
    ]
  },
  'YT': {
    name: 'Yukon',
    basicPersonalAmount: 16879,
    brackets: [
      { min: 0, max: 60044, rate: 0.064 },
      { min: 60044, max: 120088, rate: 0.09 },
      { min: 120088, max: 186157, rate: 0.109 },
      { min: 186157, max: 500000, rate: 0.128 },
      { min: 500000, max: null, rate: 0.15 }
    ]
  },
  'NT': {
    name: 'Northwest Territories',
    basicPersonalAmount: 18672,
    brackets: [
      { min: 0, max: 54381, rate: 0.059 },
      { min: 54381, max: 108765, rate: 0.086 },
      { min: 108765, max: 176827, rate: 0.122 },
      { min: 176827, max: null, rate: 0.1405 }
    ]
  },
  'NU': {
    name: 'Nunavut',
    basicPersonalAmount: 20170,
    brackets: [
      { min: 0, max: 57252, rate: 0.04 },
      { min: 57252, max: 114503, rate: 0.07 },
      { min: 114503, max: 186156, rate: 0.09 },
      { min: 186156, max: null, rate: 0.115 }
    ]
  }
};

function calculateTaxFromBrackets(income: number, brackets: TaxBracket[]): { tax: number; breakdown: { bracket: number; tax: number; }[] } {
  let totalTax = 0;
  const breakdown: { bracket: number; tax: number; }[] = [];
  
  for (let i = 0; i < brackets.length; i++) {
    const bracket = brackets[i];
    const taxableInBracket = Math.min(
      Math.max(0, income - bracket.min),
      bracket.max ? bracket.max - bracket.min : income - bracket.min
    );
    
    if (taxableInBracket > 0) {
      const tax = taxableInBracket * bracket.rate;
      totalTax += tax;
      breakdown.push({ bracket: i + 1, tax });
    }
  }
  
  return { tax: totalTax, breakdown };
}

function getMarginalRate(income: number, federalBrackets: TaxBracket[], provincialBrackets: TaxBracket[]): number {
  let federalRate = 0;
  let provincialRate = 0;
  
  for (const bracket of federalBrackets) {
    if (income > bracket.min && (bracket.max === null || income <= bracket.max)) {
      federalRate = bracket.rate;
      break;
    }
  }
  
  for (const bracket of provincialBrackets) {
    if (income > bracket.min && (bracket.max === null || income <= bracket.max)) {
      provincialRate = bracket.rate;
      break;
    }
  }
  
  return federalRate + provincialRate;
}

export const useTaxStore = create<TaxStore>((set, get) => ({
  taxableIncome: 0,
  selectedProvince: 'ON',
  otherDeductions: 0,
  calculation: null,
  
  setTaxableIncome: (income: number) => set({ taxableIncome: income }),
  setSelectedProvince: (province: string) => set({ selectedProvince: province }),
  setOtherDeductions: (deductions: number) => set({ otherDeductions: deductions }),
  
  calculateTax: () => {
    const { taxableIncome, selectedProvince, otherDeductions } = get();
    const adjustedIncome = Math.max(0, taxableIncome - otherDeductions);
    
    if (adjustedIncome <= 0) {
      set({ calculation: null });
      return;
    }
    
    const provincialData = PROVINCIAL_TAX_DATA[selectedProvince];
    if (!provincialData) {
      set({ calculation: null });
      return;
    }
    
    const federalResult = calculateTaxFromBrackets(adjustedIncome, FEDERAL_BRACKETS);
    const provincialResult = calculateTaxFromBrackets(adjustedIncome, provincialData.brackets);

    // Non-refundable basic personal amount credits (credit = BPA × lowest rate)
    const federalCredit = FEDERAL_BPA_2027 * FEDERAL_BRACKETS[0].rate;
    const provincialCredit = (provincialData.basicPersonalAmount ?? 0) * provincialData.brackets[0].rate;
    const federalTax = Math.max(0, federalResult.tax - federalCredit);
    const basicProvincialTax = Math.max(0, provincialResult.tax - provincialCredit);
    
    let totalTax = federalTax + basicProvincialTax;
    
    // Add Ontario health premium if applicable
    if (selectedProvince === 'ON' && provincialData.healthPremium) {
      totalTax += ontarioHealthPremium(adjustedIncome);
    }
    
    // Add Ontario surtax if applicable (supports one or more tiers)
    if (selectedProvince === 'ON' && provincialData.surtax) {
      const tiers = Array.isArray(provincialData.surtax) ? provincialData.surtax : [provincialData.surtax];
      for (const tier of tiers) {
        if (basicProvincialTax > tier.threshold) {
          totalTax += (basicProvincialTax - tier.threshold) * tier.rate;
        }
      }
    }
    
    // Includes the Ontario surtax and credit clawbacks, not just the bracket rates
    const marginalRate = computeIncomeTax(adjustedIncome, selectedProvince).marginalRate;
    const averageRate = totalTax / adjustedIncome;
    
    const calculation: TaxCalculation = {
      federalTax,
      provincialTax: totalTax - federalTax,
      totalTax,
      marginalRate,
      averageRate,
      breakdown: {
        federal: federalResult.breakdown,
        provincial: provincialResult.breakdown
      }
    };
    
    set({ calculation });
  },
  
  resetCalculation: () => set({ 
    taxableIncome: 0,
    selectedProvince: 'ON',
    otherDeductions: 0,
    calculation: null 
  })
}));

export const getProvinceOptions = () => {
  return Object.entries(PROVINCIAL_TAX_DATA).map(([code, data]) => ({
    value: code,
    label: data.name
  }));
};
export interface IncomeTaxResult {
  federal: number;
  provincial: number;
  total: number;
  /** Combined marginal rate (0–1), measured numerically so surtaxes and credits are included */
  marginalRate: number;
  averageRate: number;
}

function bracketTax(income: number, brackets: TaxBracket[]): number {
  return calculateTaxFromBrackets(income, brackets).tax;
}

function rawIncomeTax(income: number, provinceCode: string): { federal: number; provincial: number } {
  const prov = PROVINCIAL_TAX_DATA[provinceCode] ?? PROVINCIAL_TAX_DATA.ON;
  const inc = Math.max(0, income);
  const federal = Math.max(0, bracketTax(inc, FEDERAL_BRACKETS) - FEDERAL_BPA_2027 * FEDERAL_BRACKETS[0].rate);
  const basicProv = Math.max(0, bracketTax(inc, prov.brackets) - (prov.basicPersonalAmount ?? 0) * prov.brackets[0].rate);
  let provincial = basicProv;
  if (prov.surtax) {
    const tiers = Array.isArray(prov.surtax) ? prov.surtax : [prov.surtax];
    for (const tier of tiers) {
      if (basicProv > tier.threshold) provincial += (basicProv - tier.threshold) * tier.rate;
    }
  }
  return { federal, provincial };
}

/** Ontario Health Premium with its official gradual phase-in (max $900). */
export function ontarioHealthPremium(income: number): number {
  if (income <= 20000) return 0;
  if (income <= 36000) return Math.min(300, 0.06 * (income - 20000));
  if (income <= 48000) return Math.min(450, 300 + 0.06 * (income - 36000));
  if (income <= 72000) return Math.min(600, 450 + 0.25 * (income - 48000));
  if (income <= 200000) return Math.min(750, 600 + 0.25 * (income - 72000));
  return Math.min(900, 750 + 0.25 * (income - 200000));
}

/** Full 2027 personal income tax estimate for a province (basic personal amounts, surtax, health premium). */
export function computeIncomeTax(income: number, provinceCode: string): IncomeTaxResult {
  const base = rawIncomeTax(income, provinceCode);
  const premium = provinceCode === 'ON' ? ontarioHealthPremium(Math.max(0, income)) : 0;
  const provincial = base.provincial + premium;
  const total = base.federal + provincial;
  // Marginal rate excludes the flat health premium, as is standard
  const step = 100;
  const up = rawIncomeTax(income + step, provinceCode);
  const marginalRate = Math.max(0, (up.federal + up.provincial - base.federal - base.provincial) / step);
  return {
    federal: base.federal,
    provincial,
    total,
    marginalRate,
    averageRate: income > 0 ? total / income : 0,
  };
}

export const RRSP_DOLLAR_LIMIT_2027 = 35390;
export const RRSP_DOLLAR_LIMIT_2026 = 33810;
