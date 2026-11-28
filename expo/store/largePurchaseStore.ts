import { create } from 'zustand';

export interface PurchaseScenario {
  name: string;
  netCost: number;
  monthlyPayment?: number;
  totalPayments?: number;
  investmentGrowth?: number;
  timeToSave?: number;
  netWorthImpact: number;
  /** true when the scenario can't happen with the inputs (e.g. $0 monthly savings) */
  unavailable?: boolean;
}

export interface PurchaseCalculation {
  scenarios: {
    lumpSum: PurchaseScenario;
    finance: PurchaseScenario;
    saveFirst: PurchaseScenario;
  };
  bestScenario: string;
  breakEvenRate?: number;
}

interface LargePurchaseStore {
  // Purchase Details
  purchaseAmount: number;
  downPayment: number;
  loanRate: number;
  loanTerm: number;
  
  // Investment Assumptions
  expectedReturn: number;
  savingsRate: number;
  timeHorizon: number;
  
  // Savings Strategy
  monthlySavings: number;
  inflationRate: number;
  
  calculation: PurchaseCalculation | null;
  
  // Setters
  setPurchaseAmount: (amount: number) => void;
  setDownPayment: (amount: number) => void;
  setLoanRate: (rate: number) => void;
  setLoanTerm: (term: number) => void;
  setExpectedReturn: (rate: number) => void;
  setSavingsRate: (rate: number) => void;
  setTimeHorizon: (years: number) => void;
  setMonthlySavings: (amount: number) => void;
  setInflationRate: (rate: number) => void;
  
  calculateScenarios: () => void;
  resetCalculation: () => void;
}

// Financial calculation helpers
function calculatePMT(rate: number, nper: number, pv: number): number {
  if (!(nper > 0) || !(pv > 0)) return 0;
  if (!(rate > 0)) return pv / (nper * 12);
  const monthlyRate = rate / 12;
  const numPayments = nper * 12;
  return (pv * monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / 
         (Math.pow(1 + monthlyRate, numPayments) - 1);
}

export const useLargePurchaseStore = create<LargePurchaseStore>((set, get) => ({
  // Initial values
  purchaseAmount: 50000,
  downPayment: 10000,
  loanRate: 0.06,
  loanTerm: 5,
  expectedReturn: 0.07,
  savingsRate: 0.05,
  timeHorizon: 10,
  monthlySavings: 1000,
  inflationRate: 0.03,
  calculation: null,
  
  // Setters
  setPurchaseAmount: (amount: number) => set({ purchaseAmount: amount }),
  setDownPayment: (amount: number) => set({ downPayment: amount }),
  setLoanRate: (rate: number) => set({ loanRate: rate }),
  setLoanTerm: (term: number) => set({ loanTerm: term }),
  setExpectedReturn: (rate: number) => set({ expectedReturn: rate }),
  setSavingsRate: (rate: number) => set({ savingsRate: rate }),
  setTimeHorizon: (years: number) => set({ timeHorizon: years }),
  setMonthlySavings: (amount: number) => set({ monthlySavings: amount }),
  setInflationRate: (rate: number) => set({ inflationRate: rate }),
  
  calculateScenarios: () => {
    const {
      purchaseAmount,
      downPayment,
      loanRate,
      loanTerm,
      expectedReturn,
      savingsRate,
      monthlySavings,
      inflationRate
    } = get();
    
    // All three scenarios are measured the same way: change in net worth after
    // `years`, versus keeping the full purchase amount invested and not buying.
    // The item itself is valued at its price today in every scenario.
    const price = Math.max(0, purchaseAmount);
    const down = Math.min(Math.max(0, downPayment), price);
    const years = loanTerm > 0 ? loanTerm : 5;
    const r = Math.max(-0.99, expectedReturn) / 12;
    const months = years * 12;
    const growth = Math.pow(1 + r, months);
    const fvAnnuity = (pmt: number) => (r === 0 ? pmt * months : (pmt * (growth - 1)) / r);
    const baseline = price * growth;

    // Scenario A: pay cash now -> nothing left invested
    const lumpSum: PurchaseScenario = {
      name: 'Pay Lump Sum Now',
      netCost: price,
      netWorthImpact: 0 + price - baseline,
    };

    // Scenario B: pay the down payment, invest the rest, make loan payments out of the investment
    const loanAmount = price - down;
    const monthlyPayment = calculatePMT(Math.max(0, loanRate), years, loanAmount);
    const totalPayments = monthlyPayment * months;
    const investmentGrowth = loanAmount * growth;
    const financeEndWealth = investmentGrowth - fvAnnuity(monthlyPayment);
    const finance: PurchaseScenario = {
      name: 'Finance + Invest',
      netCost: totalPayments + down,
      monthlyPayment,
      totalPayments,
      investmentGrowth,
      netWorthImpact: financeEndWealth + price - baseline,
    };

    // Scenario C: keep saving each month (earning the savings rate) until the inflated price is reached
    const futurePriceAt = (y: number) => price * Math.pow(1 + inflationRate, y);
    let timeToSaveYears: number | undefined;
    if (monthlySavings > 0) {
      const sr = Math.max(0, savingsRate) / 12;
      let saved = 0;
      for (let m = 1; m <= 600; m++) {
        saved = saved * (1 + sr) + monthlySavings;
        if (saved >= futurePriceAt(m / 12)) {
          timeToSaveYears = m / 12;
          break;
        }
      }
    }
    const saveFirst: PurchaseScenario = timeToSaveYears !== undefined
      ? {
          name: 'Save First, Buy Later',
          netCost: futurePriceAt(timeToSaveYears),
          timeToSave: timeToSaveYears,
          netWorthImpact: -(futurePriceAt(timeToSaveYears) - price),
        }
      : {
          name: 'Save First, Buy Later',
          netCost: price,
          netWorthImpact: 0,
          unavailable: true,
        };

    const scenarios = [lumpSum, finance, saveFirst].filter((sc) => !sc.unavailable);
    const bestScenario = scenarios.reduce((best, current) =>
      current.netWorthImpact > best.netWorthImpact ? current : best
    ).name;

    // Financing beats paying cash when the investment return beats the loan rate
    const breakEvenRate = Math.max(0, loanRate);

    const calculation: PurchaseCalculation = {
      scenarios: {
        lumpSum,
        finance,
        saveFirst
      },
      bestScenario,
      breakEvenRate
    };
    
    set({ calculation });
  },
  
  resetCalculation: () => set({
    purchaseAmount: 50000,
    downPayment: 10000,
    loanRate: 0.06,
    loanTerm: 5,
    expectedReturn: 0.07,
    savingsRate: 0.05,
    timeHorizon: 10,
    monthlySavings: 1000,
    inflationRate: 0.03,
    calculation: null
  })
}));