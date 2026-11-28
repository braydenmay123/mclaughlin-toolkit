import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { persist, createJSONStorage } from "zustand/middleware";

// Define contribution limits by year
const CONTRIBUTION_LIMITS = {
  2009: 5000,
  2010: 5000,
  2011: 5000,
  2012: 5000,
  2013: 5500,
  2014: 5500,
  2015: 10000,
  2016: 5500,
  2017: 5500,
  2018: 5500,
  2019: 6000,
  2020: 6000,
  2021: 6000,
  2022: 6000,
  2023: 6500,
  2024: 7000,
  2025: 7000,
  2026: 7000,
  2027: 7500,
};

export const TFSA_LIMITS: Readonly<Record<number, number>> = CONTRIBUTION_LIMITS;
export const TFSA_CURRENT_YEAR = 2027;
export const TFSA_CURRENT_LIMIT = 7500;

// Maximum cumulative TFSA room for someone eligible since 2009:
// $109,000 by 2026 and $116,500 by 2027 (2027 limit $7,500).
export const MAX_CUMULATIVE_TFSA_ROOM_2026 = 109000;
export const MAX_CUMULATIVE_TFSA_ROOM_2027 = 116500;

// Cumulative contribution room: room accrues each year from the year you turn 18
// AND are a Canadian resident (TFSA started in 2009).
export const calculateCumulativeRoom = (
  birthYear: number,
  currentYear = TFSA_CURRENT_YEAR,
  residentSince = 2009
): number => {
  const eligibilityYear = Math.max(birthYear + 18, residentSince, 2009);
  
  // Calculate total contribution room
  let totalRoom = 0;
  for (let year = eligibilityYear; year <= currentYear; year++) {
    if (CONTRIBUTION_LIMITS[year as keyof typeof CONTRIBUTION_LIMITS]) {
      totalRoom += CONTRIBUTION_LIMITS[year as keyof typeof CONTRIBUTION_LIMITS];
    }
  }
  
  return totalRoom;
};

interface ContributionRecord {
  year: number;
  amount: number;
}

interface WithdrawalRecord {
  year: number;
  amount: number;
}

interface TFSAState {
  // Personal information
  birthYear: number;
  canadianResidentSince: number;
  
  // Contribution tracking
  currentTFSARoom: number;
  pastContributions: ContributionRecord[];
  pastWithdrawals: WithdrawalRecord[];
  
  // Calculated values
  contributionRoom: number;
  hasOvercontributed: boolean;
  overcontributionAmount: number;
  
  // Actions
  setBirthYear: (value: number) => void;
  setCanadianResidentSince: (value: number) => void;
  setCurrentTFSARoom: (value: number) => void;
  addContribution: (year: number, amount: number) => void;
  addWithdrawal: (year: number, amount: number) => void;
  removeContribution: (index: number) => void;
  removeWithdrawal: (index: number) => void;
  calculateContributionRoom: () => void;
  resetCalculator: () => void;
}

const initialState = {
  // Personal information
  birthYear: new Date().getFullYear() - 30, // Default to 30 years old
  canadianResidentSince: 2009, // Default to TFSA inception
  
  // Contribution tracking
  currentTFSARoom: 0, // User will enter their current room
  pastContributions: [] as ContributionRecord[],
  pastWithdrawals: [] as WithdrawalRecord[],
  
  // Calculated values
  contributionRoom: 0,
  hasOvercontributed: false,
  overcontributionAmount: 0,
};

export const useTFSAStore = create<TFSAState>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      setBirthYear: (value: number) => {
        set({ birthYear: value });
        get().calculateContributionRoom();
      },
      
      setCanadianResidentSince: (value: number) => {
        set({ canadianResidentSince: value });
        get().calculateContributionRoom();
      },
      
      setCurrentTFSARoom: (value: number) => {
        set({ currentTFSARoom: value });
        get().calculateContributionRoom();
      },
      
      addContribution: (year: number, amount: number) => {
        const pastContributions = [...get().pastContributions, { year, amount }];
        set({ pastContributions });
        get().calculateContributionRoom();
      },
      
      addWithdrawal: (year: number, amount: number) => {
        const pastWithdrawals = [...get().pastWithdrawals, { year, amount }];
        set({ pastWithdrawals });
        get().calculateContributionRoom();
      },
      
      removeContribution: (index: number) => {
        const pastContributions = [...get().pastContributions];
        pastContributions.splice(index, 1);
        set({ pastContributions });
        get().calculateContributionRoom();
      },
      
      removeWithdrawal: (index: number) => {
        const pastWithdrawals = [...get().pastWithdrawals];
        pastWithdrawals.splice(index, 1);
        set({ pastWithdrawals });
        get().calculateContributionRoom();
      },
      
      calculateContributionRoom: () => {
        const { birthYear, canadianResidentSince, pastContributions, pastWithdrawals, currentTFSARoom } = get();
        const currentYear = TFSA_CURRENT_YEAR;
        const sum = (records: { amount: number }[]) =>
          records.reduce((total, record) => total + (Number.isFinite(record.amount) ? record.amount : 0), 0);

        let remainingRoom: number;
        if (currentTFSARoom > 0) {
          // The CRA figure (My Account, as of Jan 1) already includes every contribution and
          // withdrawal made before this year, so only this year's activity changes it.
          // Withdrawals made this year come back on January 1 of next year, not now.
          const thisYearContributions = sum(pastContributions.filter((r) => r.year >= currentYear));
          remainingRoom = currentTFSARoom - thisYearContributions;
        } else {
          // Estimate from eligibility: every annual limit since 18 / residency,
          // minus all contributions, plus withdrawals from previous years.
          const totalRoom = calculateCumulativeRoom(birthYear, currentYear, canadianResidentSince);
          const withdrawalsRestored = sum(pastWithdrawals.filter((r) => r.year < currentYear));
          remainingRoom = totalRoom - sum(pastContributions) + withdrawalsRestored;
        }
        const hasOvercontributed = remainingRoom < 0;
        
        set({ 
          contributionRoom: remainingRoom,
          hasOvercontributed,
          overcontributionAmount: hasOvercontributed ? Math.abs(remainingRoom) : 0,
        });
      },
      
      resetCalculator: () => set(initialState),
    }),
    {
      name: "tfsa-storage",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);